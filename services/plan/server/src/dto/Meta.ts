// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import type { Person } from './Person.js';

export interface LabelInfo {
  name: string;
  /** CSS color such as `#0891b2`. */
  color: string;
}

export interface Meta {
  /** `owner/name` of the plan repository. */
  repo: string;
  /** People issues can be assigned to. */
  people: Person[];
  /** The repository's labels, without the ones the plan manages (kind:, status:, ...). */
  labels: LabelInfo[];
}
