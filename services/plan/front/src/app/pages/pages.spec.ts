// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { IdeaSummary, IssueSummary } from '@api-client';
import {
  CommentsApi,
  DraftsFilter,
  IdeasApi,
  IdeaStatus,
  IssuesApi,
  IssueSort,
  IssueStatus,
  IssueStatusFilter,
  MetaApi,
  Priority,
  RoadmapApi,
} from '@api-client';
import { MessageService } from 'primeng/api';

import { IdeasPage } from './ideas/ideas-page';
import { IssuesPage } from './issues/issues-page';

const AUTHOR = { login: 'mkim', avatarUrl: '' };

const IDEA: IdeaSummary = {
  number: 300,
  title: 'Suggest the roadmap item when filing an issue',
  summary: 'People rarely search before filing.',
  status: IdeaStatus.Discussing,
  votes: 4,
  voted: false,
  author: AUTHOR,
  createdAt: '2026-11-20T10:00:00Z',
  updatedAt: '2026-11-21T10:00:00Z',
  comments: 2,
  labels: [],
  issues: [162],
  draftCount: 2,
  attachmentCount: 1,
};

const DRAFT: IssueSummary = {
  number: 164,
  title: 'Embed issue titles',
  status: IssueStatus.Todo,
  priority: Priority.None,
  labels: ['backend'],
  idea: 300,
  draft: true,
  blockedBy: [],
  comments: 0,
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-02T10:00:00Z',
};

/** Every generated API class replaced by a fake; tests never reach a server. */
function setup(fakes: { ideas?: object; issues?: object }): void {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'ideas', component: IdeasPage },
        { path: 'issues', component: IssuesPage },
      ]),
      MessageService,
      { provide: IdeasApi, useValue: { listIdeas: vi.fn().mockResolvedValue([]), ...fakes.ideas } },
      {
        provide: IssuesApi,
        useValue: { listIssues: vi.fn().mockResolvedValue([]), ...fakes.issues },
      },
      { provide: RoadmapApi, useValue: { listRoadmapItems: vi.fn().mockResolvedValue([]) } },
      { provide: MetaApi, useValue: {} },
      { provide: CommentsApi, useValue: {} },
    ],
  });
}

describe('IssuesPage', () => {
  it('lists issues with the filters from the URL and shows them as pills', async () => {
    const listIssues = vi.fn().mockResolvedValue([DRAFT]);
    const listIdeas = vi.fn().mockResolvedValue([IDEA]);
    setup({ issues: { listIssues }, ideas: { listIdeas } });

    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/issues?assignee=jb&drafts=include&sort=priority', IssuesPage);
    await vi.waitFor(() =>
      expect(harness.routeNativeElement?.textContent).toContain('Embed issue titles'),
    );

    expect(listIssues).toHaveBeenCalledWith({
      q: undefined,
      status: IssueStatusFilter.Open,
      assignee: 'jb',
      roadmapItem: undefined,
      label: undefined,
      drafts: DraftsFilter.Include,
      sort: IssueSort.Priority,
    });
    const text = harness.routeNativeElement?.textContent ?? '';
    expect(text).toContain('Assignee: @jb');
    expect(text).toContain('Drafts: included');
    expect(text).toContain('Draft');
    await vi.waitFor(() => expect(harness.routeNativeElement?.textContent).toContain(IDEA.title));
  });

  it('ignores a filter value the API does not know', async () => {
    const listIssues = vi.fn().mockResolvedValue([]);
    setup({ issues: { listIssues } });

    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/issues?status=bogus&roadmapItem=abc', IssuesPage);

    await vi.waitFor(() => expect(listIssues).toHaveBeenCalled());
    expect(listIssues).toHaveBeenCalledWith(
      expect.objectContaining({ status: IssueStatusFilter.Open, roadmapItem: undefined }),
    );
    await vi.waitFor(() =>
      expect(harness.routeNativeElement?.textContent).toContain('No issues found'),
    );
  });
});

describe('IdeasPage', () => {
  it('upvotes an idea and shows the new count', async () => {
    const voteForIdea = vi.fn().mockResolvedValue({ ...IDEA, votes: 5, voted: true });
    setup({ ideas: { listIdeas: vi.fn().mockResolvedValue([IDEA]), voteForIdea } });

    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/ideas', IdeasPage);
    await vi.waitFor(() =>
      expect(harness.routeNativeElement?.querySelector('button.upvote')).not.toBeNull(),
    );
    const vote = harness.routeNativeElement?.querySelector<HTMLButtonElement>('button.upvote');
    expect(vote?.textContent?.trim()).toBe('4');

    vote?.click();

    await vi.waitFor(() =>
      expect(harness.routeNativeElement?.querySelector('button.upvote')?.textContent?.trim()).toBe(
        '5',
      ),
    );
    expect(voteForIdea).toHaveBeenCalledWith({ number: 300 });
    expect(harness.routeNativeElement?.querySelector('button.upvote.on')).not.toBeNull();
  });

  it('shows the drafts, attachments and linked issue in the row metrics', async () => {
    setup({ ideas: { listIdeas: vi.fn().mockResolvedValue([IDEA]) } });

    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/ideas', IdeasPage);
    await vi.waitFor(() => expect(harness.routeNativeElement?.textContent).toContain(IDEA.title));

    const metrics = harness.routeNativeElement?.querySelector('.row-metrics')?.textContent ?? '';
    expect(metrics.replace(/\s+/g, ' ')).toContain('2 drafts');
    expect(metrics).toContain('#162');
    expect(metrics).toContain('Discussing');
  });
});
