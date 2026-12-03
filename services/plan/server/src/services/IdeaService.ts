// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import type { IdeaStatus } from '../domain/labels.js';
import {
  DEFAULT_IDEA_STATUS,
  DRAFT_LABEL,
  IDEA_LABEL,
  kindOf,
  withIssueStatus,
  withLabel,
  withUserLabels,
} from '../domain/labels.js';
import { parseBody, writeBody } from '../domain/metadata.js';
import type {
  CommitDraftsRequest,
  CreateDraftRequest,
  CreateIdeaRequest,
  Idea,
  IdeaLinkFilter,
  IdeaSort,
  IdeaSummary,
  UpdateIdeaRequest,
} from '../dto/Idea.js';
import type { IssueSummary } from '../dto/Issue.js';
import type { AuditService } from '../lib/audit/AuditService.js';
import type { User } from '../lib/auth/User.js';
import { BadRequestError } from '../lib/errors/BadRequestError.js';
import type { GitHubRepository } from '../repositories/GitHubRepository.js';
import type { GhIssue, GhIssuePatch, GhReaction } from '../repositories/githubTypes.js';
import { isDeleted, labelNamesOf } from '../repositories/githubTypes.js';
import type { IdeaContext } from './mappers.js';
import { isDraft, toIdea, toIdeaSummary, toIssueSummary } from './mappers.js';
import type { ParentRef, PlanCache } from './PlanCache.js';
import type { RecordService } from './RecordService.js';

export interface IdeaListQuery {
  q?: string;
  status?: IdeaStatus;
  linked?: IdeaLinkFilter;
  sort?: IdeaSort;
}

export function matchesLink(idea: IdeaSummary, linked: IdeaLinkFilter | undefined): boolean {
  switch (linked) {
    case 'roadmap':
      return idea.roadmapItem !== undefined;
    case 'issue':
      return idea.roadmapItem === undefined && idea.issues.length > 0;
    case 'none':
      return idea.roadmapItem === undefined && idea.issues.length === 0;
    default:
      return true;
  }
}

export function filterIdeas(
  ideas: readonly { issue: GhIssue; summary: IdeaSummary }[],
  query: IdeaListQuery,
): IdeaSummary[] {
  const needle = query.q?.trim().toLowerCase();
  const summaries = ideas
    .filter(({ issue, summary }) => {
      if (query.status !== undefined && summary.status !== query.status) {
        return false;
      }
      if (!matchesLink(summary, query.linked)) {
        return false;
      }
      if (needle) {
        const text = `${issue.title}\n${parseBody(issue.body).body}`.toLowerCase();
        return text.includes(needle);
      }
      return true;
    })
    .map(({ summary }) => summary);
  const newest = (a: IdeaSummary, b: IdeaSummary): number => b.createdAt.localeCompare(a.createdAt);
  return query.sort === 'newest'
    ? summaries.sort(newest)
    : summaries.sort((a, b) => b.votes - a.votes || newest(a, b));
}

export class IdeaService {
  public constructor(
    private readonly github: GitHubRepository,
    private readonly cache: PlanCache,
    private readonly records: RecordService,
    private readonly audit: AuditService,
  ) {}

  public async listIdeas(query: IdeaListQuery, user: User): Promise<IdeaSummary[]> {
    const snapshot = this.cache.current();
    const [issues, view, context] = await Promise.all([
      snapshot.issues(),
      snapshot.view(),
      this.ideaContext(user),
    ]);
    const ideas = issues
      .filter((issue) => !isDeleted(issue) && kindOf(labelNamesOf(issue)) === 'idea')
      .map((issue) => ({ issue, summary: toIdeaSummary(issue, view, context) }));
    return filterIdeas(ideas, query);
  }

  public async getIdea(number: number, user: User): Promise<Idea> {
    const issue = await this.records.load(number, 'idea');
    return await this.toLiveIdea(issue, user);
  }

  public async createIdea(request: CreateIdeaRequest, user: User): Promise<Idea> {
    if (request.roadmapItem !== undefined) {
      await this.records.loadReference(request.roadmapItem, 'roadmap');
    }
    let labels = withUserLabels([IDEA_LABEL], request.labels ?? []);
    labels = withLabel(labels, 'idea:', request.status ?? DEFAULT_IDEA_STATUS);
    const created = await this.github.createIssue({
      title: request.title,
      body: writeBody(request.body ?? '', { roadmap: request.roadmapItem }),
      labels,
    });
    if (request.issues?.length) {
      await this.records.setIdeaIssues(created.number, request.issues);
    }
    this.cache.invalidate();
    await this.audit.create('idea', String(created.number), created.title, user);
    return await this.getIdea(created.number, user);
  }

  public async updateIdea(number: number, request: UpdateIdeaRequest, user: User): Promise<Idea> {
    const issue = await this.records.load(number, 'idea');
    if (request.roadmapItem) {
      await this.records.loadReference(request.roadmapItem, 'roadmap');
    }
    const names = labelNamesOf(issue);
    let labels = names;
    if (request.labels !== undefined) {
      labels = withUserLabels(labels, request.labels);
    }
    if (request.status !== undefined) {
      labels = withLabel(labels, 'idea:', request.status);
    }
    const patch: GhIssuePatch = {
      ...(request.title !== undefined ? { title: request.title } : {}),
      ...(request.body !== undefined ? { body: request.body } : {}),
      ...(labels !== names ? { labels } : {}),
    };
    if (request.roadmapItem !== undefined || Object.keys(patch).length > 0) {
      await this.records.saveMetadata(
        issue,
        (metadata) =>
          request.roadmapItem === undefined
            ? metadata
            : { ...metadata, roadmap: request.roadmapItem ?? undefined },
        patch,
      );
    }
    if (request.issues !== undefined) {
      await this.records.setIdeaIssues(number, request.issues);
    }
    this.cache.invalidate();
    await this.audit.update('idea', String(number), request.title ?? issue.title, user);
    return await this.getIdea(number, user);
  }

  /** Closes the idea and its open drafts as not planned, and unlinks its issues. */
  public async deleteIdea(number: number, user: User): Promise<void> {
    const issue = await this.records.load(number, 'idea');
    const drafts = (await this.github.listSubIssues(number)).filter(
      (sub) => sub.state === 'open' && isDraft(sub),
    );
    for (const draft of drafts) {
      await this.github.updateIssue(draft.number, { state: 'closed', state_reason: 'not_planned' });
      await this.audit.delete('issue', String(draft.number), draft.title, user);
    }
    if (parseBody(issue.body).metadata.issues?.length) {
      await this.records.setIdeaIssues(number, []);
    }
    await this.github.updateIssue(number, { state: 'closed', state_reason: 'not_planned' });
    this.cache.invalidate();
    await this.audit.delete('idea', String(number), issue.title, user);
  }

  /** Adds the user's +1; voting twice changes nothing. */
  public async voteForIdea(number: number, user: User): Promise<IdeaSummary> {
    const issue = await this.records.load(number, 'idea');
    let reactions = await this.github.listUpvotes(number);
    if (!reactions.some((reaction) => reaction.user?.login === user.login)) {
      const added = await this.github.addUpvote(number);
      reactions = [...reactions, added];
      this.cache.invalidate();
      await this.audit.update('idea', String(number), issue.title, user);
    }
    return await this.toVotedSummary(issue, reactions, user);
  }

  public async unvoteIdea(number: number, user: User): Promise<IdeaSummary> {
    const issue = await this.records.load(number, 'idea');
    const reactions = await this.github.listUpvotes(number);
    const mine = reactions.filter((reaction) => reaction.user?.login === user.login);
    for (const reaction of mine) {
      await this.github.deleteReaction(number, reaction.id);
    }
    if (mine.length > 0) {
      this.cache.invalidate();
      await this.audit.update('idea', String(number), issue.title, user);
    }
    const remaining = reactions.filter((reaction) => !mine.includes(reaction));
    return await this.toVotedSummary(issue, remaining, user);
  }

  public async listDrafts(number: number): Promise<IssueSummary[]> {
    await this.records.load(number, 'idea');
    const drafts = (await this.github.listSubIssues(number)).filter(
      (sub) => !isDeleted(sub) && isDraft(sub),
    );
    const view = await this.cache.current().view();
    const parent: ParentRef = { number, kind: 'idea' };
    return drafts.map((draft) => toIssueSummary(draft, view, { parent }));
  }

  public async createDraft(
    number: number,
    request: CreateDraftRequest,
    user: User,
  ): Promise<IssueSummary> {
    await this.records.load(number, 'idea');
    const created = await this.github.createIssue({
      title: request.title,
      labels: withUserLabels([DRAFT_LABEL], request.labels ?? []),
      ...(request.assignee ? { assignees: [request.assignee] } : {}),
    });
    await this.github.addSubIssue(number, created.id);
    this.cache.invalidate();
    await this.audit.create('issue', String(created.number), created.title, user);
    const view = await this.cache.current().view();
    return toIssueSummary(created, view, { parent: { number, kind: 'idea' } });
  }

  /**
   * Turns drafts into work: each loses the draft label, gets the status, points at the
   * idea, and moves from the idea's sub-issues to the roadmap item's.
   */
  public async commitDrafts(
    number: number,
    request: CommitDraftsRequest,
    user: User,
  ): Promise<IssueSummary[]> {
    const idea = await this.records.load(number, 'idea');
    const wanted = [...new Set(request.issues)];
    if (wanted.length === 0) {
      throw new BadRequestError('Choose at least one draft to commit');
    }
    const subIssues = await this.github.listSubIssues(number);
    const drafts = wanted.map((n) => {
      const draft = subIssues.find((sub) => sub.number === n);
      if (!draft || isDeleted(draft) || !isDraft(draft)) {
        throw new BadRequestError(`#${n} is not a draft of idea #${number}`);
      }
      return draft;
    });
    const roadmap =
      request.roadmapItem === undefined
        ? undefined
        : await this.records.loadReference(request.roadmapItem, 'roadmap');

    const committed: GhIssue[] = [];
    for (const draft of drafts) {
      const labels = withIssueStatus(
        labelNamesOf(draft).filter((name) => name !== DRAFT_LABEL),
        request.status,
      );
      const updated = await this.records.saveMetadata(
        draft,
        (metadata) => ({ ...metadata, idea: number }),
        { labels },
      );
      await this.github.removeSubIssue(number, draft.id);
      if (roadmap) {
        await this.github.addSubIssue(roadmap.number, draft.id);
      }
      committed.push(updated);
      await this.audit.update('issue', String(draft.number), draft.title, user);
    }

    const ideaLabels = request.acceptIdea
      ? withLabel(labelNamesOf(idea), 'idea:', 'accepted')
      : undefined;
    await this.records.saveMetadata(
      idea,
      (metadata) => ({
        ...metadata,
        issues: [...new Set([...(metadata.issues ?? []), ...wanted])],
        roadmap: metadata.roadmap ?? roadmap?.number,
      }),
      ideaLabels ? { labels: ideaLabels } : {},
    );
    this.cache.invalidate();
    await this.audit.update('idea', String(number), idea.title, user);

    const view = await this.cache.current().view();
    const parent: ParentRef | null = roadmap ? { number: roadmap.number, kind: 'roadmap' } : null;
    return committed.map((issue) => toIssueSummary(issue, view, { parent }));
  }

  private async ideaContext(user: User): Promise<IdeaContext> {
    const snapshot = this.cache.current();
    const [upvotes, attachmentCounts] = await Promise.all([
      snapshot.upvotes(),
      snapshot.attachmentCounts(),
    ]);
    return { upvotes, attachmentCounts, login: user.login };
  }

  private async toLiveIdea(issue: GhIssue, user: User): Promise<Idea> {
    const snapshot = this.cache.current();
    const [view, reactions, context, drafts] = await Promise.all([
      snapshot.view(),
      this.github.listUpvotes(issue.number),
      this.ideaContext(user),
      this.github.listSubIssues(issue.number),
    ]);
    const live: IdeaContext = {
      ...context,
      upvotes: new Map([[issue.number, reactions]]),
    };
    const liveView = {
      ...view,
      relations: {
        ...view.relations,
        childrenOf: new Map([...view.relations.childrenOf, [issue.number, drafts]]),
      },
    };
    return { ...toIdea(issue, liveView, live), votes: reactions.length };
  }

  private async toVotedSummary(
    issue: GhIssue,
    reactions: GhReaction[],
    user: User,
  ): Promise<IdeaSummary> {
    const view = await this.cache.current().view();
    const context = await this.ideaContext(user);
    const summary = toIdeaSummary(issue, view, {
      ...context,
      upvotes: new Map([[issue.number, reactions]]),
    });
    return { ...summary, votes: reactions.length };
  }
}
