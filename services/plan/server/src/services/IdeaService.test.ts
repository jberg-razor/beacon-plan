// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { beforeEach, describe, expect, it } from 'vitest';

import { parseBody } from '../domain/metadata.js';
import { BadRequestError } from '../lib/errors/BadRequestError.js';
import { NotFoundError } from '../lib/errors/NotFoundError.js';
import type { Harness } from '../test/harness.js';
import { createHarness, USER } from '../test/harness.js';
import { seedPlan } from '../test/seed.js';
import type { IdeaListQuery } from './IdeaService.js';

let h: Harness;

beforeEach(() => {
  h = createHarness(seedPlan());
});

function metadataOf(number: number): ReturnType<typeof parseBody>['metadata'] {
  return parseBody(h.fake.issues.get(number)?.body).metadata;
}

describe('listIdeas', () => {
  it.each<[string, IdeaListQuery, number[]]>([
    ['all, most voted first', {}, [300, 308, 307]],
    ['newest first', { sort: 'newest' }, [307, 308, 300]],
    ['linked to a roadmap item', { linked: 'roadmap' }, [300]],
    ['linked to issues only', { linked: 'issue' }, [308]],
    ['linked to nothing', { linked: 'none' }, [307]],
    ['by status', { status: 'parked' }, [307]],
    ['by text', { q: 'PROPOSED FIX' }, [308]],
  ])('%s', async (_name, query, expected) => {
    const ideas = await h.ideas.listIdeas(query, USER);
    expect(ideas.map((i) => i.number)).toEqual(expected);
  });

  it('maps votes, links, drafts and the summary', async () => {
    const ideas = await h.ideas.listIdeas({}, USER);
    expect(ideas[0]).toMatchObject({
      number: 300,
      summary: 'Use search to suggest links.',
      status: 'discussing',
      votes: 2,
      voted: true,
      author: { login: 'jberkeley' },
      labels: ['ui'],
      roadmapItem: 12,
      issues: [151],
      draftCount: 2,
      attachmentCount: 0,
    });
    expect(ideas[1]).toMatchObject({ number: 308, votes: 1, voted: false, draftCount: 1 });
  });

  it('counts attachments per idea', async () => {
    await h.attachments.addAttachment(308, 'sketch.png', Buffer.from('png'), USER);
    const ideas = await h.ideas.listIdeas({}, USER);
    expect(ideas.find((i) => i.number === 308)?.attachmentCount).toBe(1);
  });
});

describe('ideas CRUD', () => {
  it('creates an idea with its labels and links', async () => {
    const idea = await h.ideas.createIdea(
      { title: 'New idea', body: 'Why', labels: ['ui'], roadmapItem: 18, issues: [162] },
      USER,
    );
    expect(idea).toMatchObject({ status: 'draft', roadmapItem: 18, issues: [162], body: 'Why' });
    expect(h.fake.labelsOf(idea.number).sort()).toEqual(['idea:draft', 'kind:idea', 'ui']);
    expect(metadataOf(162).idea).toBe(idea.number);
    expect(metadataOf(308).issues).toBeUndefined();
  });

  it('updates the status and clears the roadmap item', async () => {
    const idea = await h.ideas.updateIdea(300, { status: 'accepted', roadmapItem: null }, USER);
    expect(idea.status).toBe('accepted');
    expect(idea.roadmapItem).toBeUndefined();
    expect(metadataOf(300).issues).toEqual([151]);
  });

  it('404s for a roadmap item asked for as an idea', async () => {
    await expect(h.ideas.getIdea(12, USER)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('deleting closes the idea and its drafts and unlinks its issues', async () => {
    await h.ideas.deleteIdea(300, USER);
    for (const number of [300, 164, 165]) {
      expect(h.fake.issues.get(number)).toMatchObject({ state_reason: 'not_planned' });
    }
    expect(metadataOf(151).idea).toBeUndefined();
    expect((await h.ideas.listIdeas({}, USER)).map((i) => i.number)).not.toContain(300);
  });
});

describe('votes', () => {
  it("toggles the current user's +1", async () => {
    const voted = await h.ideas.voteForIdea(308, USER);
    expect(voted).toMatchObject({ votes: 2, voted: true });
    const again = await h.ideas.voteForIdea(308, USER);
    expect(again).toMatchObject({ votes: 2, voted: true });
    expect(h.fake.writes().filter((c) => c.path.endsWith('/reactions'))).toHaveLength(1);
    const unvoted = await h.ideas.unvoteIdea(308, USER);
    expect(unvoted).toMatchObject({ votes: 1, voted: false });
    expect(h.fake.reactions.get(308)?.map((r) => r.user?.login)).toEqual(['lpatel']);
  });

  it('unvoting without a vote changes nothing', async () => {
    const result = await h.ideas.unvoteIdea(308, USER);
    expect(result).toMatchObject({ votes: 1, voted: false });
    expect(h.fake.writes()).toEqual([]);
  });

  it('shows the vote in the list after the cache is cleared', async () => {
    await h.ideas.listIdeas({}, USER);
    await h.ideas.voteForIdea(307, USER);
    const ideas = await h.ideas.listIdeas({}, USER);
    expect(ideas.find((i) => i.number === 307)).toMatchObject({ votes: 1, voted: true });
  });
});

describe('drafts', () => {
  it("lists the idea's draft sub-issues", async () => {
    const drafts = await h.ideas.listDrafts(300);
    expect(drafts.map((d) => d.number)).toEqual([164, 165]);
    expect(drafts[0]).toMatchObject({ draft: true, idea: 300, assignee: { login: 'jberkeley' } });
  });

  it('creates a draft as a draft-labeled sub-issue of the idea', async () => {
    const draft = await h.ideas.createDraft(307, { title: 'Try pdf.js', labels: ['ui'] }, USER);
    expect(draft).toMatchObject({ title: 'Try pdf.js', draft: true, idea: 307, labels: ['ui'] });
    expect(h.fake.labelsOf(draft.number).sort()).toEqual(['draft', 'ui']);
    expect(h.fake.parentOf.get(draft.number)).toBe(307);
    const post = h.fake.calls.find((c) => c.path.endsWith('/issues/307/sub_issues'));
    expect(post?.body).toEqual({ sub_issue_id: h.fake.issues.get(draft.number)?.id });
  });
});

describe('commitDrafts', () => {
  it('turns drafts into work under the roadmap item and accepts the idea', async () => {
    const committed = await h.ideas.commitDrafts(
      300,
      { issues: [164, 165], roadmapItem: 18, status: 'todo', acceptIdea: true },
      USER,
    );
    expect(committed.map((c) => c.number)).toEqual([164, 165]);
    for (const issue of committed) {
      expect(issue).toMatchObject({ draft: false, status: 'todo', roadmapItem: 18, idea: 300 });
    }
    expect(h.fake.labelsOf(164).sort()).toEqual(['infra', 'status:todo']);
    expect(h.fake.parentOf.get(164)).toBe(18);
    expect(h.fake.parentOf.get(165)).toBe(18);
    expect(h.fake.childrenOf(300)).toEqual([]);
    expect(metadataOf(164).idea).toBe(300);
    expect(metadataOf(300)).toEqual({ roadmap: 12, issues: [151, 164, 165] });
    expect(h.fake.labelsOf(300)).toContain('idea:accepted');
    expect(h.fake.labelsOf(300)).not.toContain('idea:discussing');
  });

  it('commits without a roadmap item and leaves the idea status alone', async () => {
    const [issue] = await h.ideas.commitDrafts(
      308,
      { issues: [168], status: 'triage', acceptIdea: false },
      USER,
    );
    expect(issue).toMatchObject({ draft: false, status: 'triage', idea: 308 });
    expect(issue?.roadmapItem).toBeUndefined();
    expect(h.fake.parentOf.has(168)).toBe(false);
    expect(h.fake.labelsOf(308)).toContain('idea:discussing');
    expect(metadataOf(308).issues).toEqual([162, 168]);
    expect(metadataOf(308).roadmap).toBeUndefined();
  });

  it('shows committed issues in the issue list, under the roadmap item', async () => {
    await h.issues.listIssues({});
    await h.ideas.commitDrafts(
      300,
      { issues: [164], roadmapItem: 12, status: 'todo', acceptIdea: false },
      USER,
    );
    const listed = await h.issues.listIssues({ roadmapItem: '12' });
    expect(listed.map((i) => i.number)).toContain(164);
    expect((await h.ideas.listDrafts(300)).map((d) => d.number)).toEqual([165]);
  });

  it.each([
    ['a draft of another idea', [168]],
    ['a committed issue', [151]],
    ['nothing', []],
  ])('rejects %s without writing', async (_name, issues) => {
    await expect(
      h.ideas.commitDrafts(300, { issues, status: 'todo', acceptIdea: true }, USER),
    ).rejects.toBeInstanceOf(BadRequestError);
    expect(h.fake.writes()).toEqual([]);
  });

  it('rejects a roadmap item that is not one', async () => {
    await expect(
      h.ideas.commitDrafts(
        300,
        { issues: [164], roadmapItem: 308, status: 'todo', acceptIdea: false },
        USER,
      ),
    ).rejects.toBeInstanceOf(BadRequestError);
  });
});
