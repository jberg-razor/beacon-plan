// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import type { Person } from './Person.js';

export interface Comment {
  id: number;
  author: Person;
  /** Markdown. */
  body: string;
  createdAt: string;
}

export interface CreateCommentRequest {
  /**
   * @minLength 1
   * @maxLength 65536
   */
  body: string;
}
