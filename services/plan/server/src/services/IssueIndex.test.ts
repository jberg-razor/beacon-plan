// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { beforeEach, describe, expect, it } from 'vitest';

import { GhError } from '../repositories/GhClient.js';
import { GitHubRepository } from '../repositories/GitHubRepository.js';
import { FakeGitHub, REPO } from '../test/FakeGitHub.js';
import { IssueIndex } from './IssueIndex.js';

const FULL_SYNC_MS = 600_000;

describe('IssueIndex', () => {
  let fake: FakeGitHub;
  let github: GitHubRepository;
  let now: number;
  let index: IssueIndex;

  const pageCalls = (): string[] =>
    fake.calls.filter((c) => c.path.includes('&page=')).map((c) => c.path);
  const sinceCalls = (): string[] =>
    fake.calls.filter((c) => c.path.includes('since=')).map((c) => c.path);

  beforeEach(() => {
    fake = new FakeGitHub();
    for (let n = 0; n < 250; n++) {
      fake.add({ title: `Issue ${n}` });
    }
    github = new GitHubRepository(fake, REPO);
    now = Date.parse('2026-12-02T00:00:00Z');
    index = new IssueIndex(github, FULL_SYNC_MS, () => now);
  });

  it('loads every page, oldest first, without the pull request', async () => {
    const issues = await index.all();
    expect(issues).toHaveLength(250);
    expect(new Set(issues.map((i) => i.number)).size).toBe(250);
    expect(pageCalls()[0]).toContain('sort=created&direction=asc&per_page=100&page=1');
    // Page 1, then one batch of 8 pages side by side, the last ones empty.
    expect(pageCalls()).toHaveLength(9);
  });

  it('loads a one-page repository with one call', async () => {
    const small = new FakeGitHub();
    small.add();
    const issues = await new IssueIndex(new GitHubRepository(small, REPO), FULL_SYNC_MS).all();
    expect(issues).toHaveLength(1);
    expect(small.calls).toHaveLength(1);
  });

  it('then asks only for issues changed since', async () => {
    await index.all();
    const issue = fake.issues.get(150)!;
    issue.title = 'Renamed on GitHub';
    issue.updated_at = new Date(now + 60_000).toISOString();
    now += 30_000;

    const issues = await index.all();

    expect(issues.find((i) => i.number === 150)?.title).toBe('Renamed on GitHub');
    expect(pageCalls()).toHaveLength(9);
    expect(sinceCalls()).toHaveLength(1);
    // The first query reaches 5 minutes back past the full load, for clock skew.
    expect(sinceCalls()[0]).toContain(`since=${encodeURIComponent('2026-12-01T23:55:00.000Z')}`);
  });

  it('keeps an issue written through the adapter without asking GitHub again', async () => {
    await index.all();
    await github.updateIssue(120, { title: 'Renamed here' });
    const issues = await index.all();
    expect(issues.find((i) => i.number === 120)?.title).toBe('Renamed here');
    expect(fake.calls.filter((c) => c.path.endsWith('/issues/120'))).toHaveLength(1);
  });

  it('refetches an issue whose vote changed, as votes leave updated_at alone', async () => {
    await index.all();
    await github.addUpvote(110);
    const issues = await index.all();
    expect(issues.find((i) => i.number === 110)?.reactions?.['+1']).toBe(1);
    expect(
      fake.calls.filter((c) => c.method === 'GET' && c.path.endsWith('/issues/110')),
    ).toHaveLength(1);
  });

  it('drops an issue that is gone when refetched', async () => {
    await index.all();
    await github.addUpvote(110);
    fake.issues.delete(110);
    const issues = await index.all();
    expect(issues.find((i) => i.number === 110)).toBeUndefined();
  });

  it('reloads everything in the background after the full sync interval', async () => {
    await index.all();
    fake.issues.delete(200);
    now += FULL_SYNC_MS;

    await index.all();
    await index.settled();
    expect((await index.all()).some((i) => i.number === 200)).toBe(false);
    expect(pageCalls().filter((p) => p.endsWith('&page=1'))).toHaveLength(2);
  });

  it('keeps a vote made during a background full load', async () => {
    await index.all();
    now += FULL_SYNC_MS;
    const synced = index.all();
    await github.addUpvote(130);
    await synced;
    await index.settled();
    const issues = await index.all();
    expect(issues.find((i) => i.number === 130)?.reactions?.['+1']).toBe(1);
  });

  it('retries a failed first load, and keeps the list when a later sync fails', async () => {
    fake.failure = new GhError('down');
    await expect(index.all()).rejects.toBeInstanceOf(GhError);
    fake.failure = undefined;
    await expect(index.all()).resolves.toHaveLength(250);

    fake.failure = new GhError('down');
    await expect(index.all()).rejects.toBeInstanceOf(GhError);
    fake.failure = undefined;
    await expect(index.all()).resolves.toHaveLength(250);
    expect(pageCalls().filter((p) => p.endsWith('&page=1'))).toHaveLength(2);
  });
});
