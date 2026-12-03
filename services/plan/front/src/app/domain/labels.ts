// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { Horizon, IdeaStatus, IssueStatus, Priority } from '@api-client';

export type TagSeverity = 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast';

export interface Option<T> {
  value: T;
  label: string;
}

export const ISSUE_STATUS_META: Record<IssueStatus, { label: string; icon: string }> = {
  [IssueStatus.Triage]: { label: 'Triage', icon: 'bi-inbox' },
  [IssueStatus.Todo]: { label: 'Todo', icon: 'bi-circle' },
  [IssueStatus.Progress]: { label: 'In progress', icon: 'bi-circle-half' },
  [IssueStatus.Review]: { label: 'In review', icon: 'bi-eye' },
  [IssueStatus.Done]: { label: 'Done', icon: 'bi-check-circle-fill' },
};

export const PRIORITY_META: Record<Priority, { label: string; icon: string; rank: number }> = {
  [Priority.Urgent]: { label: 'Urgent', icon: 'bi-exclamation-square-fill', rank: 0 },
  [Priority.High]: { label: 'High', icon: 'bi-reception-4', rank: 1 },
  [Priority.Medium]: { label: 'Medium', icon: 'bi-reception-3', rank: 2 },
  [Priority.Low]: { label: 'Low', icon: 'bi-reception-1', rank: 3 },
  [Priority.None]: { label: 'No priority', icon: 'bi-dash', rank: 4 },
};

export const IDEA_STATUS_META: Record<IdeaStatus, { label: string; severity: TagSeverity }> = {
  [IdeaStatus.Draft]: { label: 'Draft', severity: 'secondary' },
  [IdeaStatus.Discussing]: { label: 'Discussing', severity: 'warn' },
  [IdeaStatus.Accepted]: { label: 'Accepted', severity: 'success' },
  [IdeaStatus.Parked]: { label: 'Parked', severity: 'contrast' },
};

export const HORIZON_META: Record<Horizon, { label: string; severity: TagSeverity }> = {
  [Horizon.Now]: { label: 'Now', severity: 'success' },
  [Horizon.Next]: { label: 'Next', severity: 'info' },
  [Horizon.Later]: { label: 'Later', severity: 'secondary' },
};

/** Board and list order: the work flow from left to right. */
export const ISSUE_STATUSES: IssueStatus[] = [
  IssueStatus.Triage,
  IssueStatus.Todo,
  IssueStatus.Progress,
  IssueStatus.Review,
  IssueStatus.Done,
];
export const HORIZONS: Horizon[] = [Horizon.Now, Horizon.Next, Horizon.Later];

export function toOptions<T extends string>(meta: Record<T, { label: string }>): Option<T>[] {
  return (Object.keys(meta) as T[]).map((value) => ({ value, label: meta[value].label }));
}
