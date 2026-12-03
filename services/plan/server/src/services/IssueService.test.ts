// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { beforeEach, describe, expect, it } from 'vitest';

import { parseBody } from '../domain/metadata.js';
import { BadRequestError } from '../lib/errors/BadRequestError.js';
import { NotFoundError } from '../lib/errors/NotFoundError.js';
import type { Harness } from '../test/harness.js';
import { createHarness, USER } from '../test/harness.js';
import { seedPlan } from '../test/seed.js';
import type { IssueListQuery } from './IssueService.js';

let h: Harness;

beforeEach(() => {
  h = createHarness(seedPlan());
});

function metadataOf(number: number): ReturnType<typeof parseBody>['metadata'] {
  return parseBody(h.fake.issues.get(number)?.body).metadata;
}

describe('listIssues filtering', () => {
  it.each<[string, IssueListQuery, number[]]>([
    ['defaults: open, drafts hidden', {}, [139, 142, 151, 162]],
    ['drafts included', { drafts: 'include' }, [139, 142, 151, 162, 164, 165, 168]],
    ['drafts only', { drafts: 'only' }, [164, 165, 168]],
    ['all statuses, deleted still hidden', { status: 'all' }, [139, 142, 151, 157, 162]],
    ['done', { status: 'done' }, [157]],
    ['one open status', { status: 'progress' }, [142, 151]],
    ['triage is the default status', { status: 'triage' }, [162]],
    ['assignee', { assignee: 'jberkeley' }, [142]],
    ['unassigned', { assignee: 'none' }, [162]],
    ['roadmap item', { roadmapItem: '12' }, [139, 142, 151]],
    ['no roadmap item', { roadmapItem: 'none' }, [162]],
    ['label', { label: 'bug' }, [139, 162]],
    ['text in the title, any case', { q: 'scim' }, [139, 142]],
    ['text in the body', { q: 'switching projects' }, [162]],
    ['the metadata block is not searched', { q: 'beacon-plan' }, []],
  ])('%s', async (_name, query, expected) => {
    const issues = await h.issues.listIssues(query);
    expect(issues.map((i) => i.number).sort((a, b) => a - b)).toEqual(expected);
  });

  it.each<[IssueListQuery['sort'], number[]]>([
    ['updated', [162, 151, 139, 142]],
    ['newest', [162, 151, 139, 142]],
    ['priority', [139, 142, 151, 162]],
  ])('sorts by %s', async (sort, expected) => {
    const issues = await h.issues.listIssues({ sort });
    expect(issues.map((i) => i.number)).toEqual(expected);
  });

  it('never lists ideas, roadmap items or pull requests', async () => {
    const issues = await h.issues.listIssues({ status: 'all', drafts: 'include' });
    expect(issues.map((i) => i.number)).not.toContain(12);
    expect(issues.map((i) => i.number)).not.toContain(300);
    expect(issues.map((i) => i.number)).not.toContain(1);
  });

  it('maps labels, parent, idea and blockers into the summary', async () => {
    const issues = await h.issues.listIssues({ drafts: 'include' });
    const byNumber = new Map(issues.map((i) => [i.number, i]));
    expect(byNumber.get(142)).toMatchObject({
      status: 'progress',
      priority: 'high',
      assignee: { login: 'jberkeley' },
      labels: ['auth'],
      roadmapItem: 12,
      draft: false,
      blockedBy: [139],
    });
    expect(byNumber.get(151)).toMatchObject({ roadmapItem: 12, idea: 300 });
    expect(byNumber.get(164)).toMatchObject({ draft: true, idea: 300, labels: ['infra'] });
    expect(byNumber.get(164)?.roadmapItem).toBeUndefined();
  });
});

describe('getIssue', () => {
  it('returns the body without the metadata block', async () => {
    const issue = await h.issues.getIssue(162);
    expect(issue.body).toBe('Switching projects drops text.');
    expect(issue.idea).toBe(308);
    expect(issue.url).toContain('/issues/162');
  });

  it.each([12, 300, 133, 999])('404s for #%i, not a live work issue', async (number) => {
    await expect(h.issues.getIssue(number)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('createIssue', () => {
  it('sets labels, the roadmap parent, blockers and the idea link', async () => {
    const issue = await h.issues.createIssue(
      {
        title: 'New work',
        body: 'Details',
        status: 'todo',
        priority: 'low',
        labels: ['ui', 'kind:idea'],
        assignee: 'mkim',
        roadmapItem: 18,
        idea: 307,
        blockedBy: [139],
      },
      USER,
    );
    expect(issue).toMatchObject({
      title: 'New work',
      body: 'Details',
      status: 'todo',
      priority: 'low',
      labels: ['ui'],
      assignee: { login: 'mkim' },
      roadmapItem: 18,
      idea: 307,
      blockedBy: [139],
    });
    expect(h.fake.parentOf.get(issue.number)).toBe(18);
    expect(metadataOf(307).issues).toEqual([issue.number]);
  });

  it.each([
    ['a roadmap item that is an idea', { roadmapItem: 300 }],
    ['an idea that is an issue', { idea: 142 }],
    ['a blocker that does not exist', { blockedBy: [999] }],
  ])('rejects %s before writing', async (_name, extra) => {
    await expect(h.issues.createIssue({ title: 'X', ...extra }, USER)).rejects.toBeInstanceOf(
      BadRequestError,
    );
    expect(h.fake.writes()).toEqual([]);
  });
});

describe('updateIssue', () => {
  it('closes as completed for done and reopens for another status', async () => {
    await h.issues.updateIssue(142, { status: 'done' }, USER);
    expect(h.fake.issues.get(142)).toMatchObject({ state: 'closed', state_reason: 'completed' });
    expect(h.fake.labelsOf(142)).not.toContain('status:progress');
    const reopened = await h.issues.updateIssue(142, { status: 'review' }, USER);
    expect(reopened.status).toBe('review');
    expect(h.fake.issues.get(142)?.state).toBe('open');
  });

  it('moves the issue between roadmap items and clears it', async () => {
    await h.issues.updateIssue(142, { roadmapItem: 18 }, USER);
    expect(h.fake.parentOf.get(142)).toBe(18);
    const cleared = await h.issues.updateIssue(142, { roadmapItem: null }, USER);
    expect(h.fake.parentOf.has(142)).toBe(false);
    expect(cleared.roadmapItem).toBeUndefined();
  });

  it('refuses a roadmap item for a draft', async () => {
    await expect(h.issues.updateIssue(164, { roadmapItem: 12 }, USER)).rejects.toBeInstanceOf(
      BadRequestError,
    );
  });

  it('replaces the blockers', async () => {
    const issue = await h.issues.updateIssue(142, { blockedBy: [151, 162] }, USER);
    expect(issue.blockedBy.sort()).toEqual([151, 162]);
    expect(h.fake.blockers.get(142)).toEqual([151, 162]);
  });

  it('keeps the metadata block when the body changes', async () => {
    const issue = await h.issues.updateIssue(151, { body: 'New text' }, USER);
    expect(issue.body).toBe('New text');
    expect(metadataOf(151).idea).toBe(300);
  });

  it('keeps system labels when user labels change', async () => {
    await h.issues.updateIssue(164, { labels: ['docs'] }, USER);
    expect(h.fake.labelsOf(164).sort()).toEqual(['docs', 'draft']);
  });
});

describe('the two-way idea and issue link', () => {
  it('moving an issue to another idea updates both ideas', async () => {
    await h.issues.updateIssue(162, { idea: 300 }, USER);
    expect(metadataOf(162).idea).toBe(300);
    expect(metadataOf(300).issues).toEqual([151, 162]);
    expect(metadataOf(308).issues).toBeUndefined();
  });

  it('clearing the idea removes the issue from it', async () => {
    await h.issues.updateIssue(151, { idea: null }, USER);
    expect(metadataOf(151).idea).toBeUndefined();
    expect(metadataOf(300).issues).toBeUndefined();
    expect(metadataOf(300).roadmap).toBe(12);
  });

  it("setting an idea's issues points each issue at it", async () => {
    await h.ideas.updateIdea(308, { issues: [142] }, USER);
    expect(metadataOf(308).issues).toEqual([142]);
    expect(metadataOf(142).idea).toBe(308);
    expect(metadataOf(162).idea).toBeUndefined();
  });

  it('taking an issue from another idea removes it there', async () => {
    await h.ideas.updateIdea(308, { issues: [162, 151] }, USER);
    expect(metadataOf(151).idea).toBe(308);
    expect(metadataOf(300).issues).toBeUndefined();
  });

  it('deleting an issue closes it as not planned and unlinks it', async () => {
    await h.issues.deleteIssue(162, USER);
    expect(h.fake.issues.get(162)).toMatchObject({ state: 'closed', state_reason: 'not_planned' });
    expect(metadataOf(308).issues).toBeUndefined();
    await expect(h.issues.getIssue(162)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('cache', () => {
  it('serves lists from memory until a change clears it', async () => {
    await h.issues.listIssues({});
    const listed = h.fake.calls.filter((c) => c.path.includes('/issues?state=all')).length;
    await h.issues.listIssues({ status: 'all' });
    expect(h.fake.calls.filter((c) => c.path.includes('/issues?state=all'))).toHaveLength(listed);
    await h.issues.updateIssue(142, { title: 'Renamed' }, USER);
    const after = await h.issues.listIssues({});
    expect(after.find((i) => i.number === 142)?.title).toBe('Renamed');
  });
});
