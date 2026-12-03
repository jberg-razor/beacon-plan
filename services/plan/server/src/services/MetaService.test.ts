// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { describe, expect, it } from 'vitest';

import { AttachmentStore } from '../repositories/AttachmentStore.js';
import { ContentsRepository } from '../repositories/ContentsRepository.js';
import { GhError } from '../repositories/GhClient.js';
import { GitHubRepository } from '../repositories/GitHubRepository.js';
import { RankStore } from '../repositories/RankStore.js';
import { FakeGitHub, REPO } from '../test/FakeGitHub.js';
import { createHarness, USER } from '../test/harness.js';
import { seedPlan } from '../test/seed.js';
import { PlanCache } from './PlanCache.js';

describe('MetaService', () => {
  it('returns the repo, people and the non-system labels with a # color', async () => {
    const fake = new FakeGitHub();
    fake.labels = [
      { name: 'ui', color: 'db2777' },
      { name: 'kind:idea', color: 'ffffff' },
      { name: 'draft', color: 'ffffff' },
      { name: 'bug', color: 'dc2626' },
    ];
    const meta = await createHarness(fake).meta.getMeta();
    expect(meta).toEqual({
      repo: 'acme/plan',
      people: [{ login: 'jberkeley', avatarUrl: 'https://avatars.example/jberkeley' }],
      labels: [
        { name: 'bug', color: '#dc2626' },
        { name: 'ui', color: '#db2777' },
      ],
    });
  });

  it('looks the viewer up once, and again after a failure', async () => {
    const fake = new FakeGitHub();
    const { meta } = createHarness(fake);
    fake.failure = new GhError('GitHub request failed: no token');
    await expect(meta.getViewer()).rejects.toBeInstanceOf(GhError);
    fake.failure = undefined;
    await expect(meta.getViewer()).resolves.toMatchObject({
      login: 'jberkeley',
      name: 'J Berkeley',
    });
    await meta.getViewer();
    expect(fake.calls.filter((c) => c.path === 'user')).toHaveLength(2);
  });
});

describe('CommentService', () => {
  it('lists and adds comments on any kind of record', async () => {
    const h = createHarness(seedPlan());
    const comment = await h.comments.createComment(12, 'Looks good', USER);
    expect(comment).toMatchObject({ body: 'Looks good', author: { login: 'jberkeley' } });
    await expect(h.comments.listComments(12)).resolves.toEqual([comment]);
  });

  it('404s for a deleted record', async () => {
    const h = createHarness(seedPlan());
    await expect(h.comments.listComments(133)).rejects.toMatchObject({ name: 'NotFoundError' });
  });
});

describe('PlanCache', () => {
  it('reloads after the TTL', async () => {
    const fake = seedPlan();
    const github = new GitHubRepository(fake, REPO);
    const contents = new ContentsRepository(fake, REPO);
    let now = 0;
    const cache = new PlanCache(
      github,
      new AttachmentStore(contents),
      new RankStore(contents),
      1000,
      600_000,
      () => now,
    );
    const listCalls = (): number => fake.calls.filter((c) => c.path.includes('state=all')).length;
    await cache.current().issues();
    now = 999;
    await cache.current().issues();
    expect(listCalls()).toBe(1);
    now = 1000;
    await cache.current().issues();
    expect(listCalls()).toBe(2);
  });

  it('retries a failed load', async () => {
    const fake = seedPlan();
    const h = createHarness(fake);
    fake.failure = new GhError('down');
    await expect(h.issues.listIssues({})).rejects.toBeInstanceOf(GhError);
    fake.failure = undefined;
    await expect(h.issues.listIssues({})).resolves.toHaveLength(4);
  });
});
