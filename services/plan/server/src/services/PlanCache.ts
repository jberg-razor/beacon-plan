// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import type { Kind } from '../domain/labels.js';
import { kindOf } from '../domain/labels.js';
import { mapLimit } from '../lib/mapLimit.js';
import type { AttachmentStore } from '../repositories/AttachmentStore.js';
import type { GitHubRepository } from '../repositories/GitHubRepository.js';
import type { GhIssue, GhReaction } from '../repositories/githubTypes.js';
import { isDeleted, labelNamesOf } from '../repositories/githubTypes.js';
import type { RankFile, RankStore } from '../repositories/RankStore.js';
import { IssueIndex } from './IssueIndex.js';

/** Calls GitHub runs side by side while loading a snapshot. */
const CONCURRENCY = 8;

function blockerCount(issue: GhIssue): number {
  const summary = issue.issue_dependencies_summary;
  return Math.max(summary?.total_blocked_by ?? 0, summary?.blocked_by ?? 0);
}

export interface ParentRef {
  number: number;
  kind: Kind;
}

/** Parent/child links of the plan's own parents: roadmap items and ideas. */
export interface Relations {
  parentOf: Map<number, ParentRef>;
  childrenOf: Map<number, GhIssue[]>;
}

/** Everything the mappers need to turn GitHub issues into DTOs. */
export interface PlanView {
  byNumber: Map<number, GhIssue>;
  relations: Relations;
  blockedBy: Map<number, number[]>;
}

/**
 * One generation of cached GitHub data. Each part loads on first use, so a list of
 * issues never pays for votes or attachments.
 */
export class Snapshot {
  private readonly parts = new Map<string, Promise<unknown>>();

  public constructor(
    private readonly github: GitHubRepository,
    private readonly index: IssueIndex,
    private readonly attachments: AttachmentStore,
    private readonly rankStore: RankStore,
    public readonly loadedAt: number,
  ) {}

  /** Every issue, open and closed, deleted ones included; callers filter. */
  public async issues(): Promise<GhIssue[]> {
    return await this.part('issues', () => this.index.all());
  }

  public async byNumber(): Promise<Map<number, GhIssue>> {
    return await this.part('byNumber', async () => {
      const issues = await this.issues();
      return new Map(issues.map((issue) => [issue.number, issue]));
    });
  }

  public async relations(): Promise<Relations> {
    return await this.part('relations', async () => {
      const parents = (await this.issues()).filter(
        (issue) => !isDeleted(issue) && kindOf(labelNamesOf(issue)) !== 'issue',
      );
      const children = await mapLimit(parents, CONCURRENCY, (parent) =>
        this.github.listSubIssues(parent.number),
      );
      const parentOf = new Map<number, ParentRef>();
      const childrenOf = new Map<number, GhIssue[]>();
      parents.forEach((parent, index) => {
        const subs = children[index] ?? [];
        childrenOf.set(parent.number, subs);
        const kind = kindOf(labelNamesOf(parent));
        for (const sub of subs) {
          parentOf.set(sub.number, { number: parent.number, kind });
        }
      });
      return { parentOf, childrenOf };
    });
  }

  /** Blockers per issue, fetched only for issues GitHub says have any. */
  public async blockedBy(): Promise<Map<number, number[]>> {
    return await this.part('blockedBy', async () => {
      const blocked = (await this.issues()).filter(
        (issue) => !isDeleted(issue) && blockerCount(issue) > 0,
      );
      const blockers = await mapLimit(blocked, CONCURRENCY, (issue) =>
        this.github.listBlockedBy(issue.number),
      );
      return new Map(
        blocked.map((issue, index) => [issue.number, (blockers[index] ?? []).map((b) => b.number)]),
      );
    });
  }

  /** +1 reactions per idea, fetched only for ideas that have any. */
  public async upvotes(): Promise<Map<number, GhReaction[]>> {
    return await this.part('upvotes', async () => {
      const voted = (await this.issues()).filter(
        (issue) =>
          !isDeleted(issue) &&
          kindOf(labelNamesOf(issue)) === 'idea' &&
          (issue.reactions?.['+1'] ?? 0) > 0,
      );
      const reactions = await mapLimit(voted, CONCURRENCY, (issue) =>
        this.github.listUpvotes(issue.number),
      );
      return new Map(voted.map((issue, index) => [issue.number, reactions[index] ?? []]));
    });
  }

  public async attachmentCounts(): Promise<Map<number, number>> {
    return await this.part('attachments', () => this.attachments.countAll());
  }

  public async rank(): Promise<RankFile> {
    return await this.part('rank', () => this.rankStore.read());
  }

  public async view(): Promise<PlanView> {
    const [byNumber, relations, blockedBy] = await Promise.all([
      this.byNumber(),
      this.relations(),
      this.blockedBy(),
    ]);
    return { byNumber, relations, blockedBy };
  }

  private async part<T>(key: string, load: () => Promise<T>): Promise<T> {
    let promise = this.parts.get(key) as Promise<T> | undefined;
    if (!promise) {
      promise = load();
      this.parts.set(key, promise);
      // A failed load must not stick: the next caller tries GitHub again.
      void promise.catch(() => this.parts.delete(key));
    }
    return await promise;
  }
}

/**
 * The in-memory copy of the plan repository. A snapshot is dropped on every change made through
 * this service; the issue list underneath is kept and only brought up to date.
 */
export class PlanCache {
  private snapshot: Snapshot | undefined;
  public readonly index: IssueIndex;

  public constructor(
    private readonly github: GitHubRepository,
    private readonly attachments: AttachmentStore,
    private readonly rankStore: RankStore,
    private readonly ttlMs: number,
    fullSyncMs: number,
    private readonly now: () => number = Date.now,
  ) {
    this.index = new IssueIndex(github, fullSyncMs, now);
  }

  public current(): Snapshot {
    const now = this.now();
    if (!this.snapshot || now - this.snapshot.loadedAt >= this.ttlMs) {
      this.snapshot = new Snapshot(this.github, this.index, this.attachments, this.rankStore, now);
    }
    return this.snapshot;
  }

  public invalidate(): void {
    this.snapshot = undefined;
  }
}
