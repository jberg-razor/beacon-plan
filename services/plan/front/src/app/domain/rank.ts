// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import type { Horizon, RoadmapItemSummary } from '@api-client';

import { HORIZONS } from './labels';

/**
 * Moves one roadmap item to `index` within the shown rows of a horizon group and renumbers ranks.
 * `shown` is that group as on screen (it may be filtered); the full ranked list keeps hidden items.
 */
export function placeInRank(
  all: readonly RoadmapItemSummary[],
  moved: number,
  horizon: Horizon,
  shown: readonly number[],
  index: number,
): RoadmapItemSummary[] {
  const item = all.find((i) => i.number === moved);
  if (!item) {
    return [...all];
  }
  const rest = all.filter((i) => i.number !== moved);
  const group = shown.filter((n) => n !== moved);
  const placed = { ...item, horizon };

  let at: number;
  const anchor = group[index];
  if (anchor !== undefined) {
    at = rest.findIndex((i) => i.number === anchor);
  } else if (group.length > 0) {
    at = rest.findIndex((i) => i.number === group[group.length - 1]) + 1;
  } else {
    // An empty group: go after every item of this horizon or an earlier one.
    const limit = HORIZONS.indexOf(horizon);
    at = 0;
    rest.forEach((i, position) => {
      if (HORIZONS.indexOf(i.horizon) <= limit) {
        at = position + 1;
      }
    });
  }
  rest.splice(at < 0 ? rest.length : at, 0, placed);
  return rest.map((i, position) => ({ ...i, rank: position + 1 }));
}
