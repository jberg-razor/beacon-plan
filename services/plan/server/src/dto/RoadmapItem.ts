// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import type { Horizon } from '../domain/labels.js';
import type { IssueNumber } from './IssueNumber.js';
import type { Person } from './Person.js';

export interface RoadmapItemSummary {
  number: number;
  title: string;
  summary: string;
  horizon: Horizon;
  /** 1-based position in the ranked roadmap. */
  rank: number;
  owner?: Person;
  /** Free text, such as `2027-Q1`. */
  target?: string;
  /** Closed sub-issues. */
  done: number;
  /** All sub-issues. */
  total: number;
  /** Ideas that feed this item. */
  ideas: number[];
  labels: string[];
  updatedAt: string;
}

export interface RoadmapItem extends RoadmapItemSummary {
  body: string;
}

export interface CreateRoadmapItemRequest {
  /**
   * @minLength 1
   * @maxLength 256
   */
  title: string;
  /** @maxLength 65536 */
  body?: string;
  horizon?: Horizon;
  /** Login of the owner. */
  owner?: string;
  /** @maxLength 64 */
  target?: string;
  labels?: string[];
}

/** Absent fields are left alone; `null` clears. */
export interface UpdateRoadmapItemRequest {
  /**
   * @minLength 1
   * @maxLength 256
   */
  title?: string;
  /** @maxLength 65536 */
  body?: string;
  horizon?: Horizon;
  owner?: string | null;
  /** @maxLength 64 */
  target?: string | null;
  labels?: string[];
}

export interface RankRoadmapItemsRequest {
  /** Roadmap item numbers, highest priority first. Items left out keep their order after these. */
  order: IssueNumber[];
}
