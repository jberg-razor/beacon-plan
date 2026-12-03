// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import type { IssueStatus, Priority } from '../domain/labels.js';
import type { IssueNumber } from './IssueNumber.js';
import type { Person } from './Person.js';

export interface IssueSummary {
  number: number;
  title: string;
  status: IssueStatus;
  priority: Priority;
  assignee?: Person;
  /** Labels a person chose; the plan's own (kind:, status:, draft, ...) are left out. */
  labels: string[];
  roadmapItem?: number;
  idea?: number;
  draft: boolean;
  /** Issues that must be finished first. */
  blockedBy: number[];
  comments: number;
  updatedAt: string;
  createdAt: string;
}

export interface Issue extends IssueSummary {
  body: string;
  subIssues: IssueSummary[];
  /** The issue on GitHub. */
  url: string;
}

export interface CreateIssueRequest {
  /**
   * @minLength 1
   * @maxLength 256
   */
  title: string;
  /** @maxLength 65536 */
  body?: string;
  status?: IssueStatus;
  priority?: Priority;
  assignee?: string;
  labels?: string[];
  roadmapItem?: IssueNumber;
  idea?: IssueNumber;
  blockedBy?: IssueNumber[];
}

/** Absent fields are left alone; `null` clears. */
export interface UpdateIssueRequest {
  /**
   * @minLength 1
   * @maxLength 256
   */
  title?: string;
  /** @maxLength 65536 */
  body?: string;
  status?: IssueStatus;
  priority?: Priority;
  assignee?: string | null;
  labels?: string[];
  roadmapItem?: IssueNumber | null;
  idea?: IssueNumber | null;
  blockedBy?: IssueNumber[];
}

export type IssueStatusFilter = 'open' | 'all' | IssueStatus;

export type DraftsFilter = 'hide' | 'include' | 'only';

export type IssueSort = 'updated' | 'priority' | 'newest';
