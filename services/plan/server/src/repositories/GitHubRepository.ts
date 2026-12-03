// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { NotFoundError } from '../lib/errors/NotFoundError.js';
import type { GhApi } from './GhClient.js';
import { GhError } from './GhClient.js';
import type {
  GhComment,
  GhIssue,
  GhIssueCreate,
  GhIssuePatch,
  GhLabel,
  GhReaction,
  GhUser,
} from './githubTypes.js';

const PAGE_SIZE = 100;

/** An issue written through this adapter: the issue GitHub returned, or only its number. */
export type IssueChange = GhIssue | number;

function withoutPullRequests(issues: GhIssue[]): GhIssue[] {
  // The issues endpoint also returns pull requests.
  return issues.filter((issue) => issue.pull_request === undefined);
}

/** The issues side of the GitHub adapter: one method per REST call, no business rules. */
export class GitHubRepository {
  private readonly base: string;
  private readonly listeners: ((change: IssueChange) => void)[] = [];

  public constructor(
    private readonly gh: GhApi,
    public readonly repo: string,
  ) {
    this.base = `repos/${repo}`;
  }

  /** Hears every issue this adapter creates or changes, so a cache can refresh just those. */
  public onChange(listener: (change: IssueChange) => void): void {
    this.listeners.push(listener);
  }

  /**
   * Every issue, open and closed. After the first page, `concurrency` pages load side by side;
   * oldest first, so issues created meanwhile only add pages at the end.
   */
  public async listIssues(concurrency = 8): Promise<GhIssue[]> {
    const page = (n: number): Promise<GhIssue[]> =>
      this.gh.request<GhIssue[]>(
        `${this.base}/issues?state=all&sort=created&direction=asc&per_page=${PAGE_SIZE}&page=${n}`,
      );
    const all = await page(1);
    let full = all.length === PAGE_SIZE;
    for (let first = 2; full; first += concurrency) {
      const pages = await Promise.all(
        Array.from({ length: concurrency }, (_, index) => page(first + index)),
      );
      all.push(...pages.flat());
      full = pages.every((items) => items.length === PAGE_SIZE);
    }
    return withoutPullRequests(all);
  }

  /** Issues, open and closed, updated at or after `since` (ISO 8601). */
  public async listIssuesSince(since: string): Promise<GhIssue[]> {
    return withoutPullRequests(
      await this.gh.paginate<GhIssue>(
        `${this.base}/issues?state=all&sort=updated&direction=asc&since=${encodeURIComponent(since)}&per_page=${PAGE_SIZE}`,
      ),
    );
  }

  /** `undefined` when the number is unknown or is a pull request. */
  public async findIssue(number: number): Promise<GhIssue | undefined> {
    try {
      const issue = await this.gh.request<GhIssue>(`${this.base}/issues/${number}`);
      return issue.pull_request === undefined ? issue : undefined;
    } catch (err) {
      if (err instanceof GhError && (err.upstreamStatus === 404 || err.upstreamStatus === 410)) {
        return undefined;
      }
      throw err;
    }
  }

  public async getIssue(number: number): Promise<GhIssue> {
    const issue = await this.findIssue(number);
    if (!issue) {
      throw new NotFoundError(`Issue #${number} not found`);
    }
    return issue;
  }

  public async createIssue(issue: GhIssueCreate): Promise<GhIssue> {
    const created = await this.gh.request<GhIssue>(`${this.base}/issues`, {
      method: 'POST',
      body: issue,
    });
    this.changed(created);
    return created;
  }

  public async updateIssue(number: number, patch: GhIssuePatch): Promise<GhIssue> {
    const updated = await this.gh.request<GhIssue>(`${this.base}/issues/${number}`, {
      method: 'PATCH',
      body: patch,
    });
    this.changed(updated);
    return updated;
  }

  public async listSubIssues(number: number): Promise<GhIssue[]> {
    return await this.gh.paginate<GhIssue>(`${this.base}/issues/${number}/sub_issues?per_page=100`);
  }

  /** `childId` is the child's database `id`, not its number. */
  public async addSubIssue(parentNumber: number, childId: number): Promise<void> {
    await this.gh.request(`${this.base}/issues/${parentNumber}/sub_issues`, {
      method: 'POST',
      body: { sub_issue_id: childId },
    });
    this.changed(parentNumber);
  }

  public async removeSubIssue(parentNumber: number, childId: number): Promise<void> {
    await this.gh.request(`${this.base}/issues/${parentNumber}/sub_issue`, {
      method: 'DELETE',
      body: { sub_issue_id: childId },
    });
    this.changed(parentNumber);
  }

  public async listBlockedBy(number: number): Promise<GhIssue[]> {
    return await this.gh.paginate<GhIssue>(
      `${this.base}/issues/${number}/dependencies/blocked_by?per_page=100`,
    );
  }

  /** `blockerId` is the blocking issue's database `id`. */
  public async addBlockedBy(number: number, blockerId: number): Promise<void> {
    await this.gh.request(`${this.base}/issues/${number}/dependencies/blocked_by`, {
      method: 'POST',
      body: { issue_id: blockerId },
    });
    this.changed(number);
  }

  public async removeBlockedBy(number: number, blockerId: number): Promise<void> {
    await this.gh.request(`${this.base}/issues/${number}/dependencies/blocked_by/${blockerId}`, {
      method: 'DELETE',
    });
    this.changed(number);
  }

  public async listUpvotes(number: number): Promise<GhReaction[]> {
    return await this.gh.paginate<GhReaction>(
      `${this.base}/issues/${number}/reactions?content=%2B1&per_page=100`,
    );
  }

  public async addUpvote(number: number): Promise<GhReaction> {
    const reaction = await this.gh.request<GhReaction>(`${this.base}/issues/${number}/reactions`, {
      method: 'POST',
      body: { content: '+1' },
    });
    this.changed(number);
    return reaction;
  }

  public async deleteReaction(number: number, reactionId: number): Promise<void> {
    await this.gh.request(`${this.base}/issues/${number}/reactions/${reactionId}`, {
      method: 'DELETE',
    });
    this.changed(number);
  }

  public async listComments(number: number): Promise<GhComment[]> {
    return await this.gh.paginate<GhComment>(`${this.base}/issues/${number}/comments?per_page=100`);
  }

  public async createComment(number: number, body: string): Promise<GhComment> {
    const comment = await this.gh.request<GhComment>(`${this.base}/issues/${number}/comments`, {
      method: 'POST',
      body: { body },
    });
    this.changed(number);
    return comment;
  }

  public async listAssignees(): Promise<GhUser[]> {
    return await this.gh.paginate<GhUser>(`${this.base}/assignees?per_page=100`);
  }

  public async listLabels(): Promise<GhLabel[]> {
    return await this.gh.paginate<GhLabel>(`${this.base}/labels?per_page=100`);
  }

  /** The account of the token gh runs with. */
  public async getViewer(): Promise<GhUser> {
    return await this.gh.request<GhUser>('user');
  }

  private changed(change: IssueChange): void {
    for (const listener of this.listeners) {
      listener(change);
    }
  }
}
