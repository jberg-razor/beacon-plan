// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { describe, expect, it } from 'vitest';

import type { IssueStatus, Priority } from './labels.js';
import {
  horizonOf,
  ideaStatusOf,
  issueStatusOf,
  isSystemLabel,
  kindOf,
  priorityOf,
  userLabels,
  withIssueStatus,
  withLabel,
  withPriority,
  withUserLabels,
} from './labels.js';

describe('label to field', () => {
  it.each([
    [['kind:idea', 'ui'], 'idea'],
    [['kind:roadmap'], 'roadmap'],
    [['bug'], 'issue'],
    [[], 'issue'],
  ])('kindOf(%j) is %s', (names, kind) => {
    expect(kindOf(names)).toBe(kind);
  });

  it.each<[string[], 'open' | 'closed', string | null, IssueStatus]>([
    [[], 'open', null, 'triage'],
    [['status:todo'], 'open', null, 'todo'],
    [['status:progress'], 'open', null, 'progress'],
    [['status:review'], 'open', 'reopened', 'review'],
    [['status:bogus'], 'open', null, 'triage'],
    [['status:done'], 'open', null, 'triage'],
    [['status:review'], 'closed', 'completed', 'done'],
    [[], 'closed', null, 'done'],
    [['status:todo'], 'closed', 'not_planned', 'todo'],
  ])('issueStatusOf(%j, %s, %s) is %s', (names, state, reason, status) => {
    expect(issueStatusOf(names, state, reason)).toBe(status);
  });

  it.each([
    [['priority:urgent'], 'urgent'],
    [['priority:low'], 'low'],
    [['priority:none'], 'none'],
    [[], 'none'],
  ])('priorityOf(%j) is %s', (names, priority) => {
    expect(priorityOf(names)).toBe(priority);
  });

  it.each([
    [['idea:accepted'], 'accepted'],
    [['idea:parked'], 'parked'],
    [[], 'draft'],
  ])('ideaStatusOf(%j) is %s', (names, status) => {
    expect(ideaStatusOf(names)).toBe(status);
  });

  it.each([
    [['horizon:now'], 'now'],
    [['horizon:next'], 'next'],
    [[], 'later'],
  ])('horizonOf(%j) is %s', (names, horizon) => {
    expect(horizonOf(names)).toBe(horizon);
  });

  it.each([
    ['draft', true],
    ['kind:idea', true],
    ['status:todo', true],
    ['priority:high', true],
    ['idea:draft', true],
    ['horizon:now', true],
    ['bug', false],
    ['drafts', false],
    ['ui', false],
  ])('isSystemLabel(%s) is %s', (name, expected) => {
    expect(isSystemLabel(name)).toBe(expected);
  });

  it('userLabels drops the system labels', () => {
    expect(userLabels(['kind:idea', 'draft', 'ui', 'priority:low', 'chat'])).toEqual([
      'ui',
      'chat',
    ]);
  });
});

describe('field to label', () => {
  it.each<[string[], IssueStatus, string[]]>([
    [['bug'], 'todo', ['bug', 'status:todo']],
    [['status:todo', 'bug'], 'review', ['bug', 'status:review']],
    [['status:todo'], 'done', []],
  ])('withIssueStatus(%j, %s)', (names, status, expected) => {
    expect(withIssueStatus(names, status)).toEqual(expected);
  });

  it.each<[string[], Priority, string[]]>([
    [[], 'high', ['priority:high']],
    [['priority:high'], 'none', []],
    [['priority:high', 'ui'], 'low', ['ui', 'priority:low']],
  ])('withPriority(%j, %s)', (names, priority, expected) => {
    expect(withPriority(names, priority)).toEqual(expected);
  });

  it('withLabel replaces a prefixed label', () => {
    expect(withLabel(['idea:draft', 'kind:idea'], 'idea:', 'accepted')).toEqual([
      'kind:idea',
      'idea:accepted',
    ]);
  });

  it('withUserLabels keeps system labels and ignores system names sent as user labels', () => {
    expect(withUserLabels(['kind:idea', 'old'], ['ui', 'kind:roadmap', 'draft'])).toEqual([
      'kind:idea',
      'ui',
    ]);
  });
});
