// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import type { IdeaStatus } from '../domain/labels.js';
import type { IssueNumber } from './IssueNumber.js';
import type { Person } from './Person.js';

/** `roadmap`: has a roadmap item. `issue`: linked to issues only. `none`: neither. */
export type IdeaLinkFilter = 'roadmap' | 'issue' | 'none';

export type IdeaSort = 'votes' | 'newest';

export interface IdeaSummary {
  number: number;
  title: string;
  /** First paragraph of the body as plain text, at most 200 characters. */
  summary: string;
  status: IdeaStatus;
  votes: number;
  /** Whether the current user upvoted it. */
  voted: boolean;
  author: Person;
  createdAt: string;
  updatedAt: string;
  comments: number;
  labels: string[];
  roadmapItem?: number;
  /** Work issues the idea is an approach for. */
  issues: number[];
  draftCount: number;
  attachmentCount: number;
}

export interface Idea extends IdeaSummary {
  /** Markdown. */
  body: string;
}

export interface CreateIdeaRequest {
  /**
   * @minLength 1
   * @maxLength 256
   */
  title: string;
  /** @maxLength 65536 */
  body?: string;
  status?: IdeaStatus;
  labels?: string[];
  roadmapItem?: IssueNumber;
  issues?: IssueNumber[];
}

/** Absent fields are left alone; `null` clears. */
export interface UpdateIdeaRequest {
  /**
   * @minLength 1
   * @maxLength 256
   */
  title?: string;
  /** @maxLength 65536 */
  body?: string;
  status?: IdeaStatus;
  labels?: string[];
  roadmapItem?: IssueNumber | null;
  issues?: IssueNumber[];
}

export interface CreateDraftRequest {
  /**
   * @minLength 1
   * @maxLength 256
   */
  title: string;
  assignee?: string;
  labels?: string[];
}

export interface CommitDraftsRequest {
  /** The drafts to commit; each must be a draft of this idea. */
  issues: IssueNumber[];
  /** Where the committed issues go; omitted leaves them without a roadmap item. */
  roadmapItem?: IssueNumber;
  status: 'todo' | 'triage';
  /** Also mark the idea Accepted. */
  acceptIdea: boolean;
}
