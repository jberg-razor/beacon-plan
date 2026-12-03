// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { beforeEach, describe, expect, it } from 'vitest';

import { parseBody } from '../domain/metadata.js';
import { BadRequestError } from '../lib/errors/BadRequestError.js';
import { ConflictError } from '../lib/errors/ConflictError.js';
import { RANK_PATH } from '../repositories/RankStore.js';
import type { Harness } from '../test/harness.js';
import { createHarness, USER } from '../test/harness.js';
import { seedPlan } from '../test/seed.js';
import { mergeRank } from './RoadmapService.js';

let h: Harness;

beforeEach(() => {
  h = createHarness(seedPlan());
});

function writeRank(order: number[]): void {
  const content = Buffer.from(JSON.stringify({ order }));
  h.fake.files.set(RANK_PATH, { content, sha: `sha-${order.join('-')}` });
}

describe('listRoadmapItems', () => {
  it('without a rank file lists items oldest first', async () => {
    const items = await h.roadmap.listRoadmapItems();
    expect(items.map((i) => [i.number, i.rank])).toEqual([
      [12, 1],
      [18, 2],
      [37, 3],
    ]);
  });

  it('follows the rank file, appends unknown items and drops missing ones', async () => {
    writeRank([37, 999, 12]);
    const items = await h.roadmap.listRoadmapItems();
    expect(items.map((i) => [i.number, i.rank])).toEqual([
      [37, 1],
      [12, 2],
      [18, 3],
    ]);
  });

  it('maps progress, ideas, owner and target', async () => {
    const [item] = await h.roadmap.listRoadmapItems();
    expect(item).toMatchObject({
      number: 12,
      horizon: 'now',
      owner: { login: 'jberkeley' },
      target: '2027-Q1',
      done: 1,
      total: 4,
      ideas: [300],
      labels: ['auth'],
      summary: 'Provision users.',
    });
  });

  it('filters by owner and keeps the overall rank', async () => {
    const items = await h.roadmap.listRoadmapItems({ owner: 'rtorres' });
    expect(items.map((i) => [i.number, i.rank])).toEqual([[18, 2]]);
  });
});

describe('rankRoadmapItems', () => {
  it('writes the new order with the sha it read', async () => {
    writeRank([12, 18, 37]);
    const items = await h.roadmap.rankRoadmapItems([37, 12], USER);
    expect(items.map((i) => i.number)).toEqual([37, 12, 18]);
    const put = h.fake.calls.find((c) => c.method === 'PUT');
    expect(put?.body).toMatchObject({ sha: 'sha-12-18-37' });
    const saved = JSON.parse(h.fake.files.get(RANK_PATH)?.content.toString() ?? '{}') as unknown;
    expect(saved).toEqual({ order: [37, 12, 18] });
  });

  it('creates the file when there is none', async () => {
    await h.roadmap.rankRoadmapItems([18], USER);
    const put = h.fake.calls.find((c) => c.method === 'PUT');
    expect(put?.body).not.toHaveProperty('sha');
    expect((await h.roadmap.listRoadmapItems()).map((i) => i.number)).toEqual([18, 12, 37]);
  });

  it('is a 409 when the file changed since it was read', async () => {
    writeRank([12, 18, 37]);
    // Someone else saves right after every read, so the sha the service holds is stale.
    const store = h.rankStore;
    const read = store.read.bind(store);
    let saves = 0;
    store.read = async () => {
      const file = await read();
      h.fake.files.set(RANK_PATH, {
        content: Buffer.from('{"order":[18]}'),
        sha: `other-${saves++}`,
      });
      return file;
    };
    await expect(h.roadmap.rankRoadmapItems([37], USER)).rejects.toBeInstanceOf(ConflictError);
  });

  it('rejects numbers that are not roadmap items', async () => {
    await expect(h.roadmap.rankRoadmapItems([12, 300], USER)).rejects.toBeInstanceOf(
      BadRequestError,
    );
  });

  it.each([
    [
      [3, 1],
      [1, 2, 3],
      [3, 1, 2],
    ],
    [
      [2, 2],
      [1, 2],
      [2, 1],
    ],
    [[], [1, 2], [1, 2]],
  ])('mergeRank(%j, %j) is %j', (requested, current, expected) => {
    expect(mergeRank(requested, current)).toEqual(expected);
  });
});

describe('roadmap item CRUD', () => {
  it('creates with horizon, owner and target', async () => {
    const item = await h.roadmap.createRoadmapItem(
      { title: 'Billing', horizon: 'next', owner: 'mkim', target: '2027-H2', labels: ['infra'] },
      USER,
    );
    expect(item).toMatchObject({
      horizon: 'next',
      owner: { login: 'mkim' },
      target: '2027-H2',
      rank: 4,
    });
    expect(h.fake.labelsOf(item.number).sort()).toEqual(['horizon:next', 'infra', 'kind:roadmap']);
  });

  it('changes the horizon and clears owner and target', async () => {
    const item = await h.roadmap.updateRoadmapItem(
      12,
      { horizon: 'later', owner: null, target: null },
      USER,
    );
    expect(item.horizon).toBe('later');
    expect(item.owner).toBeUndefined();
    expect(item.target).toBeUndefined();
    expect(item.body).toBe('Provision users.');
    expect(parseBody(h.fake.issues.get(12)?.body).metadata).toEqual({});
  });

  it("lists the item's issues", async () => {
    const issues = await h.roadmap.listRoadmapItemIssues(12);
    expect(issues.map((i) => i.number).sort()).toEqual([139, 142, 151, 157]);
    expect(issues.every((i) => i.roadmapItem === 12)).toBe(true);
  });
});
