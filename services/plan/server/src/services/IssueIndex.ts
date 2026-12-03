// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { getLogger } from '../lib/logger.js';
import { mapLimit } from '../lib/mapLimit.js';
import type { GitHubRepository, IssueChange } from '../repositories/GitHubRepository.js';
import type { GhIssue } from '../repositories/githubTypes.js';

const logger = getLogger(import.meta.url);

/** Calls GitHub runs side by side: pages of a full load, or issues refetched one by one. */
const CONCURRENCY = 8;
/** How far the first changed-issues query reaches back past a full load's start, for clock skew. */
const SKEW_MS = 5 * 60_000;

function updatedMs(issue: GhIssue): number {
  return Date.parse(issue.updated_at);
}

/**
 * Every issue of the repository, kept across snapshots. The first sync downloads them all; later
 * ones ask GitHub only for issues changed since, with a full download in the background every
 * `fullSyncMs` to catch what that misses (deleted or transferred issues, votes made on GitHub).
 */
export class IssueIndex {
  private issues: Map<number, GhIssue> | undefined;
  /** The `since` of the next changed-issues query, in epoch ms. */
  private cursorMs = 0;
  private fullAt = 0;
  private queue: Promise<unknown> = Promise.resolve();
  private background: Promise<void> | undefined;
  /** Issues to refetch one by one: votes and dependencies may leave `updated_at` alone. */
  private readonly stale = new Set<number>();
  /** Changes made while a full load runs, applied again once it lands. */
  private readonly staleDuringFull = new Set<number>();

  public constructor(
    private readonly github: GitHubRepository,
    private readonly fullSyncMs: number,
    private readonly now: () => number = Date.now,
  ) {
    github.onChange((change) => this.record(change));
  }

  /** Syncs with GitHub, then returns every issue, deleted ones included; callers filter. */
  public async all(): Promise<GhIssue[]> {
    // One sync at a time, each after the last: a sync started before a change must not satisfy
    // a caller that came after it.
    const run = this.queue
      .catch(() => undefined)
      .then(async () => {
        await this.sync();
        return [...(this.issues?.values() ?? [])];
      });
    this.queue = run;
    return await run;
  }

  /** Resolves once a background full load, if one runs, has landed. For tests. */
  public async settled(): Promise<void> {
    await this.background;
  }

  private async sync(): Promise<void> {
    if (!this.issues) {
      await this.loadAll();
      return;
    }
    if (!this.background && this.now() - this.fullAt >= this.fullSyncMs) {
      this.background = this.loadAll()
        .catch((err: unknown) => logger.warn({ err }, 'Background reload of the issues failed'))
        .finally(() => {
          this.background = undefined;
        });
    }
    await this.refresh();
  }

  private async loadAll(): Promise<void> {
    const started = this.now();
    const issues = await this.github.listIssues(CONCURRENCY);
    const fresh = new Map(issues.map((issue) => [issue.number, issue]));
    // Keep copies that changed after the page holding them was read.
    for (const [number, current] of this.issues ?? []) {
      const loaded = fresh.get(number);
      if (loaded && updatedMs(current) > updatedMs(loaded)) {
        fresh.set(number, current);
      }
    }
    this.issues = fresh;
    this.fullAt = started;
    this.cursorMs = started - SKEW_MS;
    for (const number of this.staleDuringFull) {
      this.stale.add(number);
    }
    this.staleDuringFull.clear();
    logger.info({ issues: fresh.size, ms: this.now() - started }, 'Loaded every issue');
  }

  private async refresh(): Promise<void> {
    const stale = [...this.stale];
    const [changed, refetched] = await Promise.all([
      this.github.listIssuesSince(new Date(this.cursorMs).toISOString()),
      mapLimit(stale, CONCURRENCY, (number) => this.github.findIssue(number)),
    ]);
    for (const issue of changed) {
      this.put(issue, false);
      this.cursorMs = Math.max(this.cursorMs, updatedMs(issue));
    }
    stale.forEach((number, index) => {
      this.stale.delete(number);
      const issue = refetched[index];
      if (issue) {
        this.put(issue, true);
      } else {
        this.issues?.delete(number);
      }
    });
  }

  /** `force` replaces a copy even when GitHub reports no newer `updated_at`. */
  private put(issue: GhIssue, force: boolean): void {
    const current = this.issues?.get(issue.number);
    if (current && !force && updatedMs(current) > updatedMs(issue)) {
      return;
    }
    this.issues?.set(issue.number, issue);
  }

  private record(change: IssueChange): void {
    const number = typeof change === 'number' ? change : change.number;
    if (typeof change === 'number') {
      this.stale.add(number);
    } else {
      this.put(change, true);
    }
    if (this.background) {
      this.staleDuringFull.add(number);
    }
  }
}
