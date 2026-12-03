// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { createHash } from 'node:crypto';

import type { GhApi, GhRequestOptions } from '../repositories/GhClient.js';
import { GhError } from '../repositories/GhClient.js';
import type {
  GhComment,
  GhIssue,
  GhIssuePatch,
  GhLabel,
  GhReaction,
  GhUser,
} from '../repositories/githubTypes.js';

export const REPO = 'acme/plan';
export const VIEWER = 'jberkeley';

export interface SeedIssue {
  title?: string;
  body?: string;
  labels?: string[];
  state?: 'open' | 'closed';
  state_reason?: GhIssue['state_reason'];
  assignee?: string;
  author?: string;
  created_at?: string;
  updated_at?: string;
  comments?: number;
}

export interface RecordedCall {
  method: string;
  path: string;
  body?: unknown;
}

interface StoredFile {
  content: Buffer;
  sha: string;
}

function user(login: string): GhUser {
  return { login, avatar_url: `https://avatars.example/${login}` };
}

function sha(content: Buffer): string {
  return createHash('sha1').update(content).digest('hex');
}

/** An in-memory GitHub behind the `GhApi` seam, routing the REST paths the adapter uses. */
export class FakeGitHub implements GhApi {
  public readonly calls: RecordedCall[] = [];
  public readonly issues = new Map<number, GhIssue>();
  public readonly parentOf = new Map<number, number>();
  public readonly blockers = new Map<number, number[]>();
  public readonly reactions = new Map<number, GhReaction[]>();
  public readonly comments = new Map<number, GhComment[]>();
  public readonly files = new Map<string, StoredFile>();
  public labels: GhLabel[] = [];
  public assignees: GhUser[] = [user(VIEWER)];
  /** Set to make every call fail as gh would without a token. */
  public failure: GhError | undefined;
  private nextNumber = 100;
  private nextId = 9000;
  private clock = Date.parse('2026-12-01T00:00:00Z');

  public add(seed: SeedIssue = {}, number = this.nextNumber++): GhIssue {
    this.nextNumber = Math.max(this.nextNumber, number + 1);
    const stamp = this.tick();
    const issue: GhIssue = {
      id: this.nextId++,
      number,
      title: seed.title ?? `Issue ${number}`,
      body: seed.body ?? '',
      state: seed.state ?? 'open',
      state_reason: seed.state_reason ?? null,
      labels: (seed.labels ?? []).map((name) => ({ name, color: 'aaaaaa' })),
      assignee: seed.assignee ? user(seed.assignee) : null,
      assignees: seed.assignee ? [user(seed.assignee)] : [],
      user: user(seed.author ?? VIEWER),
      comments: seed.comments ?? 0,
      created_at: seed.created_at ?? stamp,
      updated_at: seed.updated_at ?? stamp,
      html_url: `https://github.com/${REPO}/issues/${number}`,
    };
    this.issues.set(number, issue);
    return issue;
  }

  public link(parent: number, child: number): void {
    this.parentOf.set(child, parent);
  }

  public block(number: number, blocker: number): void {
    this.blockers.set(number, [...(this.blockers.get(number) ?? []), blocker]);
  }

  public upvote(number: number, login: string): void {
    const list = this.reactions.get(number) ?? [];
    list.push({ id: this.nextId++, content: '+1', user: user(login) });
    this.reactions.set(number, list);
  }

  public labelsOf(number: number): string[] {
    return (this.issues.get(number)?.labels ?? []).map((l) => (typeof l === 'string' ? l : l.name));
  }

  public childrenOf(parent: number): number[] {
    return [...this.parentOf].filter(([, p]) => p === parent).map(([child]) => child);
  }

  public writes(): RecordedCall[] {
    return this.calls.filter((call) => call.method !== 'GET');
  }

  public async request<T>(path: string, options: GhRequestOptions = {}): Promise<T> {
    const method = options.method ?? 'GET';
    this.calls.push({ method, path, body: options.body });
    this.assertUp();
    if (method === 'GET' && path.split('?')[0] === `repos/${REPO}/issues`) {
      return structuredClone(this.issueList(path)) as T;
    }
    return structuredClone(this.route(method, path, options.body)) as T;
  }

  public async paginate<T>(path: string): Promise<T[]> {
    this.calls.push({ method: 'GET', path });
    this.assertUp();
    // Copies, as JSON off the wire would be.
    return structuredClone(this.list(path)) as T[];
  }

  public async raw(path: string): Promise<Buffer> {
    this.calls.push({ method: 'GET', path });
    this.assertUp();
    const file = this.files.get(this.contentPath(path));
    if (!file) {
      throw new GhError('Not Found', 404);
    }
    return file.content;
  }

  private assertUp(): void {
    if (this.failure) {
      throw this.failure;
    }
  }

  private tick(): string {
    this.clock += 60_000;
    return new Date(this.clock).toISOString();
  }

  /** A copy with the rollups GitHub computes on read. */
  private view(issue: GhIssue): GhIssue {
    return {
      ...structuredClone(issue),
      reactions: { '+1': this.reactions.get(issue.number)?.length ?? 0 },
      issue_dependencies_summary: {
        total_blocked_by: this.blockers.get(issue.number)?.length ?? 0,
      },
    };
  }

  private mustGet(number: number): GhIssue {
    const issue = this.issues.get(number);
    if (!issue) {
      throw new GhError('Not Found (HTTP 404)', 404);
    }
    return issue;
  }

  private byId(id: unknown): GhIssue {
    const issue = [...this.issues.values()].find((i) => i.id === id);
    if (!issue) {
      throw new GhError('Validation Failed (HTTP 422)', 422);
    }
    return issue;
  }

  private contentPath(path: string): string {
    const prefix = `repos/${REPO}/contents/`;
    return path.slice(prefix.length).split('/').map(decodeURIComponent).join('/');
  }

  private list(path: string): unknown[] {
    const [route] = path.split('?');
    const base = `repos/${REPO}`;
    if (route === `${base}/issues`) {
      return this.issueList(path);
    }
    if (route === `${base}/assignees`) {
      return this.assignees;
    }
    if (route === `${base}/labels`) {
      return this.labels;
    }
    const match = /^repos\/[^/]+\/[^/]+\/issues\/(\d+)\/(.+)$/.exec(route ?? '');
    if (!match) {
      throw new GhError(`Unexpected list ${path}`, 404);
    }
    const number = Number(match[1]);
    this.mustGet(number);
    switch (match[2]) {
      case 'sub_issues':
        return this.childrenOf(number).map((n) => this.view(this.mustGet(n)));
      case 'dependencies/blocked_by':
        return (this.blockers.get(number) ?? []).map((n) => this.view(this.mustGet(n)));
      case 'reactions':
        return this.reactions.get(number) ?? [];
      case 'comments':
        return this.comments.get(number) ?? [];
      default:
        throw new GhError(`Unexpected list ${path}`, 404);
    }
  }

  /** The issues list, with a pull request mixed in, honoring `since`, `sort`, `direction` and `page`. */
  private issueList(path: string): unknown[] {
    const query = new URLSearchParams(path.split('?')[1] ?? '');
    const pr = {
      number: 1,
      title: 'A pull request',
      labels: [],
      pull_request: {},
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    };
    const key = query.get('sort') === 'updated' ? 'updated_at' : 'created_at';
    const since = query.get('since');
    let items = [...[...this.issues.values()].map((i) => this.view(i)), pr]
      .filter((i) => since === null || Date.parse(i.updated_at) >= Date.parse(since))
      .sort((a, b) => Date.parse(a[key]) - Date.parse(b[key]));
    if (query.get('direction') !== 'asc') {
      items = items.reverse();
    }
    const page = query.get('page');
    if (page !== null) {
      const size = Number(query.get('per_page') ?? 30);
      items = items.slice((Number(page) - 1) * size, Number(page) * size);
    }
    return items;
  }

  private route(method: string, path: string, body: unknown): unknown {
    const base = `repos/${REPO}`;
    if (path === 'user') {
      return { ...user(VIEWER), name: 'J Berkeley' };
    }
    if (path.startsWith(`${base}/contents/`)) {
      return this.contents(method, this.contentPath(path), body as Record<string, unknown>);
    }
    if (path === `${base}/issues` && method === 'POST') {
      const create = body as {
        title: string;
        body?: string;
        labels?: string[];
        assignees?: string[];
      };
      return this.view(
        this.add({
          title: create.title,
          body: create.body,
          labels: create.labels,
          assignee: create.assignees?.[0],
        }),
      );
    }
    const match = /^repos\/[^/]+\/[^/]+\/issues\/(\d+)(?:\/(.+))?$/.exec(path);
    if (!match) {
      throw new GhError(`Unexpected ${method} ${path}`, 404);
    }
    const number = Number(match[1]);
    const issue = this.mustGet(number);
    const rest = match[2];
    const payload = (body ?? {}) as Record<string, unknown>;
    if (rest === undefined && method === 'GET') {
      return this.view(issue);
    }
    if (rest === undefined && method === 'PATCH') {
      this.patch(issue, payload);
      return this.view(issue);
    }
    if (rest === 'sub_issues' && method === 'POST') {
      const child = this.byId(payload.sub_issue_id);
      if (this.parentOf.has(child.number)) {
        throw new GhError('Validation Failed (HTTP 422)', 422);
      }
      this.parentOf.set(child.number, number);
      return this.view(issue);
    }
    if (rest === 'sub_issue' && method === 'DELETE') {
      const child = this.byId(payload.sub_issue_id);
      if (this.parentOf.get(child.number) !== number) {
        throw new GhError('Not Found (HTTP 404)', 404);
      }
      this.parentOf.delete(child.number);
      return this.view(child);
    }
    if (rest === 'dependencies/blocked_by' && method === 'POST') {
      this.block(number, this.byId(payload.issue_id).number);
      return this.view(issue);
    }
    const unblock = /^dependencies\/blocked_by\/(\d+)$/.exec(rest ?? '');
    if (unblock && method === 'DELETE') {
      const blocker = this.byId(Number(unblock[1])).number;
      this.blockers.set(
        number,
        (this.blockers.get(number) ?? []).filter((n) => n !== blocker),
      );
      return this.view(issue);
    }
    if (rest === 'reactions' && method === 'POST') {
      this.upvote(number, VIEWER);
      return this.reactions.get(number)?.at(-1);
    }
    const reaction = /^reactions\/(\d+)$/.exec(rest ?? '');
    if (reaction && method === 'DELETE') {
      const id = Number(reaction[1]);
      this.reactions.set(
        number,
        (this.reactions.get(number) ?? []).filter((r) => r.id !== id),
      );
      return undefined;
    }
    if (rest === 'comments' && method === 'POST') {
      const comment: GhComment = {
        id: this.nextId++,
        body: String(payload.body),
        user: user(VIEWER),
        created_at: this.tick(),
      };
      this.comments.set(number, [...(this.comments.get(number) ?? []), comment]);
      issue.comments += 1;
      return comment;
    }
    throw new GhError(`Unexpected ${method} ${path}`, 404);
  }

  private patch(issue: GhIssue, patch: GhIssuePatch): void {
    if (patch.title !== undefined) {
      issue.title = patch.title;
    }
    if (patch.body !== undefined) {
      issue.body = patch.body;
    }
    if (patch.state !== undefined) {
      issue.state = patch.state;
    }
    if (patch.state_reason !== undefined) {
      issue.state_reason = patch.state_reason;
    }
    if (patch.labels !== undefined) {
      issue.labels = patch.labels.map((name) => ({ name, color: 'aaaaaa' }));
    }
    if (patch.assignees !== undefined) {
      issue.assignees = patch.assignees.map(user);
      issue.assignee = issue.assignees[0] ?? null;
    }
    issue.updated_at = this.tick();
  }

  private contents(method: string, path: string, body: Record<string, unknown>): unknown {
    const file = this.files.get(path);
    if (method === 'GET') {
      if (file) {
        return {
          type: 'file',
          name: path.split('/').pop(),
          path,
          sha: file.sha,
          size: file.content.length,
          content: file.content.toString('base64'),
          encoding: 'base64',
        };
      }
      const entries = new Map<string, unknown>();
      for (const [other, stored] of this.files) {
        if (!other.startsWith(`${path}/`)) {
          continue;
        }
        const [name, ...deeper] = other.slice(path.length + 1).split('/');
        entries.set(name ?? '', {
          type: deeper.length > 0 ? 'dir' : 'file',
          name,
          path: `${path}/${name}`,
          sha: stored.sha,
          size: deeper.length > 0 ? 0 : stored.content.length,
        });
      }
      if (entries.size === 0) {
        throw new GhError('Not Found (HTTP 404)', 404);
      }
      return [...entries.values()];
    }
    if (method === 'PUT') {
      if (file && body.sha !== file.sha) {
        throw new GhError(
          body.sha ? 'Conflict (HTTP 409)' : 'Invalid request (HTTP 422)',
          body.sha ? 409 : 422,
        );
      }
      if (!file && body.sha) {
        throw new GhError('Conflict (HTTP 409)', 409);
      }
      const content = Buffer.from(String(body.content), 'base64');
      this.files.set(path, { content, sha: sha(content) });
      return { content: { sha: sha(content) } };
    }
    if (method === 'DELETE') {
      if (!file) {
        throw new GhError('Not Found (HTTP 404)', 404);
      }
      if (body.sha !== file.sha) {
        throw new GhError('Conflict (HTTP 409)', 409);
      }
      this.files.delete(path);
      return {};
    }
    throw new GhError(`Unexpected ${method} ${path}`, 404);
  }
}
