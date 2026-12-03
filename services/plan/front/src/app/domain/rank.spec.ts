// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import type { RoadmapItemSummary } from '@api-client';
import { Horizon } from '@api-client';

import { placeInRank } from './rank';

function item(number: number, horizon: Horizon): RoadmapItemSummary {
  return {
    number,
    horizon,
    title: `Item ${number}`,
    summary: '',
    rank: 0,
    done: 0,
    total: 0,
    ideas: [],
    labels: [],
    updatedAt: '2026-12-01T00:00:00Z',
  };
}

// Ranked: 1 and 2 are Now, 3 and 4 Next, 5 Later.
const ALL = [
  item(1, Horizon.Now),
  item(2, Horizon.Now),
  item(3, Horizon.Next),
  item(4, Horizon.Next),
  item(5, Horizon.Later),
];

describe('placeInRank', () => {
  it.each([
    {
      why: 'down within a group',
      moved: 1,
      to: Horizon.Now,
      shown: [1, 2],
      index: 1,
      order: [2, 1, 3, 4, 5],
    },
    {
      why: 'up within a group',
      moved: 4,
      to: Horizon.Next,
      shown: [3, 4],
      index: 0,
      order: [1, 2, 4, 3, 5],
    },
    {
      why: 'into the middle of another group',
      moved: 5,
      to: Horizon.Now,
      shown: [1, 2],
      index: 1,
      order: [1, 5, 2, 3, 4],
    },
    {
      why: 'to the end of another group',
      moved: 1,
      to: Horizon.Next,
      shown: [3, 4],
      index: 2,
      order: [2, 3, 4, 1, 5],
    },
    {
      why: 'into an empty group after earlier horizons',
      moved: 1,
      to: Horizon.Later,
      shown: [],
      index: 0,
      order: [2, 3, 4, 5, 1],
    },
  ])('moves $why', ({ moved, to, shown, index, order }) => {
    const result = placeInRank(ALL, moved, to, shown, index);
    expect(result.map((i) => i.number)).toEqual(order);
    expect(result.find((i) => i.number === moved)?.horizon).toBe(to);
    expect(result.map((i) => i.rank)).toEqual([1, 2, 3, 4, 5]);
  });

  it('places into an empty Now group at the very top', () => {
    const noNow = [item(3, Horizon.Next), item(5, Horizon.Later)];
    expect(placeInRank(noNow, 5, Horizon.Now, [], 0).map((i) => i.number)).toEqual([5, 3]);
  });

  it('keeps items hidden by a filter in place', () => {
    // A filter hides 2, so Now shows only [1]: dropping 5 after it lands before the hidden 2.
    const result = placeInRank(ALL, 5, Horizon.Now, [1], 1);
    expect(result.map((i) => i.number)).toEqual([1, 5, 2, 3, 4]);
  });

  it('returns the list unchanged for an unknown item', () => {
    expect(placeInRank(ALL, 99, Horizon.Now, [1, 2], 0).map((i) => i.number)).toEqual([
      1, 2, 3, 4, 5,
    ]);
  });

  it('does not mutate its input', () => {
    const copy = structuredClone(ALL);
    placeInRank(ALL, 1, Horizon.Later, [5], 1);
    expect(ALL).toEqual(copy);
  });
});
