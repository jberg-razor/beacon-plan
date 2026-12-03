// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { describe, expect, it } from 'vitest';

import { ConflictError } from '../lib/errors/ConflictError.js';
import { FakeGitHub, REPO } from '../test/FakeGitHub.js';
import { ContentsRepository } from './ContentsRepository.js';
import { applyRank, RANK_PATH, RankStore } from './RankStore.js';

function store(fake = new FakeGitHub()): RankStore {
  return new RankStore(new ContentsRepository(fake, REPO));
}

describe('applyRank', () => {
  it.each([
    ['rank order wins', [1, 2, 3], [3, 1, 2], [3, 1, 2]],
    ['unknown items go to the end', [1, 2, 3, 4], [3, 1], [3, 1, 2, 4]],
    ['missing items are dropped', [1, 2], [9, 2, 8, 1], [2, 1]],
    ['duplicates count once', [1, 2], [2, 2, 1], [2, 1]],
    ['no rank keeps the given order', [5, 4], [], [5, 4]],
  ])('%s', (_name, known, order, expected) => {
    expect(applyRank(known, order)).toEqual(expected);
  });
});

describe('RankStore', () => {
  it('reads an empty order when there is no file', async () => {
    await expect(store().read()).resolves.toEqual({ order: [] });
  });

  it.each(['not json', '{"order":"x"}', '{"order":[-1]}'])(
    'reads an invalid file (%s) as empty, keeping its sha',
    async (text) => {
      const fake = new FakeGitHub();
      fake.files.set(RANK_PATH, { content: Buffer.from(text), sha: 'abc' });
      await expect(store(fake).read()).resolves.toEqual({ order: [], sha: 'abc' });
    },
  );

  it('round-trips an order through the contents API', async () => {
    const fake = new FakeGitHub();
    const rank = store(fake);
    await rank.write([3, 1], undefined);
    const read = await rank.read();
    expect(read.order).toEqual([3, 1]);
    await rank.write([1, 3], read.sha);
    expect((await rank.read()).order).toEqual([1, 3]);
  });

  it.each([
    ['a stale sha', 'old'],
    ['no sha for a file that exists', undefined],
  ])('is a ConflictError for %s', async (_name, sha) => {
    const fake = new FakeGitHub();
    fake.files.set(RANK_PATH, { content: Buffer.from('{"order":[]}'), sha: 'current' });
    await expect(store(fake).write([1], sha)).rejects.toBeInstanceOf(ConflictError);
  });
});
