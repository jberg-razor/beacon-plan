// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

// The parts of GitHub's REST payloads this service reads. Field names are GitHub's.

export interface GhUser {
  id?: number;
  login: string;
  avatar_url: string;
  name?: string | null;
}

export interface GhLabel {
  name: string;
  color: string;
  description?: string | null;
}

export type GhStateReason = 'completed' | 'not_planned' | 'reopened' | 'duplicate' | null;

export interface GhIssue {
  /** The database id: sub-issue and dependency writes take this, not `number`. */
  id: number;
  number: number;
  title: string;
  body: string | null;
  state: 'open' | 'closed';
  state_reason?: GhStateReason;
  labels: (GhLabel | string)[];
  assignee: GhUser | null;
  assignees?: GhUser[];
  user: GhUser | null;
  comments: number;
  created_at: string;
  updated_at: string;
  html_url: string;
  pull_request?: unknown;
  reactions?: { '+1'?: number; total_count?: number };
  issue_dependencies_summary?: { total_blocked_by?: number; blocked_by?: number };
}

export interface GhIssuePatch {
  title?: string;
  body?: string;
  state?: 'open' | 'closed';
  state_reason?: 'completed' | 'not_planned' | 'reopened' | null;
  labels?: string[];
  assignees?: string[];
}

export interface GhIssueCreate {
  title: string;
  body?: string;
  labels?: string[];
  assignees?: string[];
}

export interface GhReaction {
  id: number;
  content: string;
  user: GhUser | null;
}

export interface GhComment {
  id: number;
  body?: string;
  user: GhUser | null;
  created_at: string;
}

export interface GhContent {
  type: 'file' | 'dir' | 'symlink' | 'submodule';
  name: string;
  path: string;
  sha: string;
  size: number;
  content?: string;
  encoding?: string;
}

export function labelNamesOf(issue: Pick<GhIssue, 'labels'>): string[] {
  return issue.labels.map((label) => (typeof label === 'string' ? label : label.name));
}

/** Closed as not planned is how this service deletes; such issues are never shown. */
export function isDeleted(issue: Pick<GhIssue, 'state' | 'state_reason'>): boolean {
  return issue.state === 'closed' && issue.state_reason === 'not_planned';
}
