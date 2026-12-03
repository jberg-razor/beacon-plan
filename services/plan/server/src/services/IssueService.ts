// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import type { IssueStatus } from '../domain/labels.js';
import {
  DEFAULT_ISSUE_STATUS,
  issueStatusOf,
  kindOf,
  priorityRank,
  withIssueStatus,
  withPriority,
  withUserLabels,
} from '../domain/labels.js';
import { parseBody, writeBody } from '../domain/metadata.js';
import type {
  CreateIssueRequest,
  DraftsFilter,
  Issue,
  IssueSort,
  IssueStatusFilter,
  IssueSummary,
  UpdateIssueRequest,
} from '../dto/Issue.js';
import type { AuditService } from '../lib/audit/AuditService.js';
import type { User } from '../lib/auth/User.js';
import { BadRequestError } from '../lib/errors/BadRequestError.js';
import type { GitHubRepository } from '../repositories/GitHubRepository.js';
import type { GhIssue, GhIssuePatch } from '../repositories/githubTypes.js';
import { isDeleted, labelNamesOf } from '../repositories/githubTypes.js';
import { isDraft, toIssueSummary } from './mappers.js';
import type { ParentRef, PlanCache } from './PlanCache.js';
import type { RecordService } from './RecordService.js';

export interface IssueListQuery {
  q?: string;
  status?: IssueStatusFilter;
  /** A login, or `none` for unassigned. */
  assignee?: string;
  /** A roadmap item number, or `none` for issues without one. */
  roadmapItem?: string;
  label?: string;
  drafts?: DraftsFilter;
  sort?: IssueSort;
}

export function matchesText(issue: GhIssue, q: string | undefined): boolean {
  const needle = q?.trim().toLowerCase();
  if (!needle) {
    return true;
  }
  const { body } = parseBody(issue.body);
  return `${issue.title}\n${body}`.toLowerCase().includes(needle);
}

/** Filters and sorts work-issue summaries in memory; `issues` are already mapped. */
export function filterIssues(
  issues: readonly { issue: GhIssue; summary: IssueSummary }[],
  query: IssueListQuery,
): IssueSummary[] {
  const status = query.status ?? 'open';
  const drafts = query.drafts ?? 'hide';
  const matches = issues.filter(({ issue, summary }) => {
    if (drafts === 'hide' && summary.draft) {
      return false;
    }
    if (drafts === 'only' && !summary.draft) {
      return false;
    }
    if (status === 'open' && issue.state !== 'open') {
      return false;
    }
    if (status !== 'open' && status !== 'all' && summary.status !== status) {
      return false;
    }
    if (query.assignee !== undefined) {
      const login = summary.assignee?.login;
      if (query.assignee === 'none' ? login !== undefined : login !== query.assignee) {
        return false;
      }
    }
    if (query.roadmapItem !== undefined) {
      const wanted = query.roadmapItem === 'none' ? undefined : Number(query.roadmapItem);
      if (summary.roadmapItem !== wanted) {
        return false;
      }
    }
    if (query.label !== undefined && !summary.labels.includes(query.label)) {
      return false;
    }
    return matchesText(issue, query.q);
  });
  const summaries = matches.map(({ summary }) => summary);
  const byUpdated = (a: IssueSummary, b: IssueSummary): number =>
    b.updatedAt.localeCompare(a.updatedAt);
  switch (query.sort ?? 'updated') {
    case 'newest':
      return summaries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    case 'priority':
      return summaries.sort(
        (a, b) => priorityRank(a.priority) - priorityRank(b.priority) || byUpdated(a, b),
      );
    default:
      return summaries.sort(byUpdated);
  }
}

/** GitHub state for a status: done is closed as completed, anything else is open. */
export function stateFor(status: IssueStatus): Pick<GhIssuePatch, 'state' | 'state_reason'> {
  return status === 'done'
    ? { state: 'closed', state_reason: 'completed' }
    : { state: 'open', state_reason: 'reopened' };
}

export class IssueService {
  public constructor(
    private readonly github: GitHubRepository,
    private readonly cache: PlanCache,
    private readonly records: RecordService,
    private readonly audit: AuditService,
  ) {}

  public async listIssues(query: IssueListQuery): Promise<IssueSummary[]> {
    const snapshot = this.cache.current();
    const [issues, view] = await Promise.all([snapshot.issues(), snapshot.view()]);
    const work = issues
      .filter((issue) => !isDeleted(issue) && kindOf(labelNamesOf(issue)) === 'issue')
      .map((issue) => ({ issue, summary: toIssueSummary(issue, view) }));
    return filterIssues(work, query);
  }

  public async getIssue(number: number): Promise<Issue> {
    const issue = await this.records.load(number, 'issue');
    return await this.toIssue(issue);
  }

  /** Summaries of the given records, with the snapshot's links. */
  public async summarize(
    issues: readonly GhIssue[],
    parent?: ParentRef | null,
  ): Promise<IssueSummary[]> {
    const view = await this.cache.current().view();
    return issues
      .filter((issue) => !isDeleted(issue))
      .map((issue) => toIssueSummary(issue, view, parent === undefined ? {} : { parent }));
  }

  public async createIssue(request: CreateIssueRequest, user: User): Promise<Issue> {
    const roadmap = request.roadmapItem
      ? await this.records.loadReference(request.roadmapItem, 'roadmap')
      : undefined;
    if (request.idea !== undefined) {
      await this.records.loadReference(request.idea, 'idea');
    }
    const blockers = await this.loadBlockers(request.blockedBy ?? []);
    const status = request.status ?? DEFAULT_ISSUE_STATUS;
    let labels = withUserLabels([], request.labels ?? []);
    labels = withIssueStatus(labels, status);
    labels = withPriority(labels, request.priority ?? 'none');
    let created = await this.github.createIssue({
      title: request.title,
      body: writeBody(request.body ?? '', {}),
      labels,
      ...(request.assignee ? { assignees: [request.assignee] } : {}),
    });
    if (status === 'done') {
      created = await this.github.updateIssue(created.number, stateFor('done'));
    }
    if (roadmap) {
      await this.github.addSubIssue(roadmap.number, created.id);
    }
    for (const blocker of blockers) {
      await this.github.addBlockedBy(created.number, blocker.id);
    }
    if (request.idea !== undefined) {
      await this.records.setIssueIdea(created.number, request.idea);
    }
    this.cache.invalidate();
    await this.audit.create('issue', String(created.number), created.title, user);
    return await this.getIssue(created.number);
  }

  public async updateIssue(
    number: number,
    request: UpdateIssueRequest,
    user: User,
  ): Promise<Issue> {
    const issue = await this.records.load(number, 'issue');
    const names = labelNamesOf(issue);
    const patch: GhIssuePatch = {};
    if (request.title !== undefined) {
      patch.title = request.title;
    }
    if (request.body !== undefined) {
      patch.body = writeBody(request.body, parseBody(issue.body).metadata);
    }
    let labels = names;
    if (request.labels !== undefined) {
      labels = withUserLabels(labels, request.labels);
    }
    if (request.priority !== undefined) {
      labels = withPriority(labels, request.priority);
    }
    if (request.status !== undefined) {
      labels = withIssueStatus(labels, request.status);
      const current = issueStatusOf(names, issue.state, issue.state_reason);
      if ((request.status === 'done') !== (current === 'done')) {
        Object.assign(patch, stateFor(request.status));
      }
    }
    if (labels !== names) {
      patch.labels = labels;
    }
    if (request.assignee !== undefined) {
      patch.assignees = request.assignee === null ? [] : [request.assignee];
    }
    if (request.roadmapItem !== undefined) {
      await this.moveToRoadmapItem(issue, request.roadmapItem);
    }
    if (request.blockedBy !== undefined) {
      await this.setBlockedBy(issue, request.blockedBy);
    }
    if (Object.keys(patch).length > 0) {
      await this.github.updateIssue(number, patch);
    }
    if (request.idea !== undefined) {
      await this.records.setIssueIdea(number, request.idea ?? undefined);
    }
    this.cache.invalidate();
    await this.audit.update('issue', String(number), request.title ?? issue.title, user);
    return await this.getIssue(number);
  }

  /** Closes the issue as not planned, which hides it, and drops it from its idea's `issues`. */
  public async deleteIssue(number: number, user: User): Promise<void> {
    const issue = await this.records.load(number, 'issue');
    await this.github.updateIssue(number, { state: 'closed', state_reason: 'not_planned' });
    const idea = parseBody(issue.body).metadata.idea;
    if (idea !== undefined) {
      await this.records.removeFromIdea(idea, number);
    }
    this.cache.invalidate();
    await this.audit.delete('issue', String(number), issue.title, user);
  }

  private async toIssue(issue: GhIssue): Promise<Issue> {
    const [view, subIssues, blockers] = await Promise.all([
      this.cache.current().view(),
      this.github.listSubIssues(issue.number),
      this.github.listBlockedBy(issue.number),
    ]);
    const self: ParentRef = { number: issue.number, kind: 'issue' };
    return {
      ...toIssueSummary(issue, view, { blockedBy: blockers.map((b) => b.number) }),
      body: parseBody(issue.body).body,
      subIssues: subIssues
        .filter((sub) => !isDeleted(sub))
        .map((sub) => toIssueSummary(sub, view, { parent: self })),
      url: issue.html_url,
    };
  }

  private async loadBlockers(numbers: readonly number[]): Promise<GhIssue[]> {
    return await Promise.all(
      [...new Set(numbers)].map((n) => this.records.loadReference(n, 'issue')),
    );
  }

  private async moveToRoadmapItem(issue: GhIssue, roadmapItem: number | null): Promise<void> {
    const parent = (await this.cache.current().relations()).parentOf.get(issue.number);
    if (parent?.kind === 'idea' && isDraft(issue)) {
      throw new BadRequestError('Commit the draft to work before giving it a roadmap item');
    }
    const current = parent?.kind === 'roadmap' ? parent.number : undefined;
    if (current === (roadmapItem ?? undefined)) {
      return;
    }
    const target =
      roadmapItem === null ? undefined : await this.records.loadReference(roadmapItem, 'roadmap');
    if (parent) {
      await this.github.removeSubIssue(parent.number, issue.id);
    }
    if (target) {
      await this.github.addSubIssue(target.number, issue.id);
    }
  }

  private async setBlockedBy(issue: GhIssue, numbers: readonly number[]): Promise<void> {
    if (numbers.includes(issue.number)) {
      throw new BadRequestError('An issue cannot block itself');
    }
    const current = await this.github.listBlockedBy(issue.number);
    const wanted = await this.loadBlockers(numbers);
    for (const blocker of current) {
      if (!numbers.includes(blocker.number)) {
        await this.github.removeBlockedBy(issue.number, blocker.id);
      }
    }
    for (const blocker of wanted) {
      if (!current.some((c) => c.number === blocker.number)) {
        await this.github.addBlockedBy(issue.number, blocker.id);
      }
    }
  }
}
