// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

/** Done is not a label: a work issue is done when it is closed as completed. */
export type IssueStatus = 'triage' | 'todo' | 'progress' | 'review' | 'done';

export type Priority = 'urgent' | 'high' | 'medium' | 'low' | 'none';

export type IdeaStatus = 'draft' | 'discussing' | 'accepted' | 'parked';

export type Horizon = 'now' | 'next' | 'later';

export type Kind = 'idea' | 'roadmap' | 'issue';

export const ISSUE_STATUSES: readonly IssueStatus[] = [
  'triage',
  'todo',
  'progress',
  'review',
  'done',
];
export const PRIORITIES: readonly Priority[] = ['urgent', 'high', 'medium', 'low', 'none'];
export const IDEA_STATUSES: readonly IdeaStatus[] = ['draft', 'discussing', 'accepted', 'parked'];
export const HORIZONS: readonly Horizon[] = ['now', 'next', 'later'];

export const DRAFT_LABEL = 'draft';
export const IDEA_LABEL = 'kind:idea';
export const ROADMAP_LABEL = 'kind:roadmap';

const SYSTEM_PREFIXES = ['kind:', 'status:', 'priority:', 'idea:', 'horizon:'] as const;

export const DEFAULT_IDEA_STATUS: IdeaStatus = 'draft';
export const DEFAULT_HORIZON: Horizon = 'later';
export const DEFAULT_ISSUE_STATUS: IssueStatus = 'triage';

export function isSystemLabel(name: string): boolean {
  return name === DRAFT_LABEL || SYSTEM_PREFIXES.some((prefix) => name.startsWith(prefix));
}

/** The labels a person chose, without the ones this service manages. */
export function userLabels(names: readonly string[]): string[] {
  return names.filter((name) => !isSystemLabel(name));
}

export function kindOf(names: readonly string[]): Kind {
  if (names.includes(IDEA_LABEL)) {
    return 'idea';
  }
  if (names.includes(ROADMAP_LABEL)) {
    return 'roadmap';
  }
  return 'issue';
}

function valueOf<T extends string>(
  names: readonly string[],
  prefix: string,
  allowed: readonly T[],
): T | undefined {
  for (const name of names) {
    if (name.startsWith(prefix)) {
      const value = name.slice(prefix.length) as T;
      if (allowed.includes(value)) {
        return value;
      }
    }
  }
  return undefined;
}

export function issueStatusOf(
  names: readonly string[],
  state: 'open' | 'closed',
  stateReason?: string | null,
): IssueStatus {
  if (state === 'closed' && stateReason !== 'not_planned') {
    return 'done';
  }
  const open = ISSUE_STATUSES.filter((status) => status !== 'done');
  return valueOf(names, 'status:', open) ?? DEFAULT_ISSUE_STATUS;
}

export function priorityOf(names: readonly string[]): Priority {
  return valueOf(names, 'priority:', PRIORITIES) ?? 'none';
}

export function ideaStatusOf(names: readonly string[]): IdeaStatus {
  return valueOf(names, 'idea:', IDEA_STATUSES) ?? DEFAULT_IDEA_STATUS;
}

export function horizonOf(names: readonly string[]): Horizon {
  return valueOf(names, 'horizon:', HORIZONS) ?? DEFAULT_HORIZON;
}

/** Replaces every `prefix…` label with `prefix+value`, or just removes them when no value. */
export function withLabel(names: readonly string[], prefix: string, value?: string): string[] {
  const kept = names.filter((name) => !name.startsWith(prefix));
  return value === undefined ? kept : [...kept, `${prefix}${value}`];
}

/** The status label for a work issue; done is the closed state, so it has none. */
export function withIssueStatus(names: readonly string[], status: IssueStatus): string[] {
  return withLabel(names, 'status:', status === 'done' ? undefined : status);
}

export function withPriority(names: readonly string[], priority: Priority): string[] {
  return withLabel(names, 'priority:', priority === 'none' ? undefined : priority);
}

/** Keeps the system labels and swaps in a new set of user labels. */
export function withUserLabels(names: readonly string[], labels: readonly string[]): string[] {
  return [...names.filter(isSystemLabel), ...labels.filter((name) => !isSystemLabel(name))];
}

export function priorityRank(priority: Priority): number {
  return PRIORITIES.indexOf(priority);
}
