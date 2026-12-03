// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import {
  DRAFT_LABEL,
  horizonOf,
  ideaStatusOf,
  issueStatusOf,
  kindOf,
  priorityOf,
  userLabels,
} from '../domain/labels.js';
import { parseBody } from '../domain/metadata.js';
import { summarize } from '../domain/summary.js';
import type { Comment } from '../dto/Comment.js';
import type { Idea, IdeaSummary } from '../dto/Idea.js';
import type { IssueSummary } from '../dto/Issue.js';
import type { Person } from '../dto/Person.js';
import type { RoadmapItem, RoadmapItemSummary } from '../dto/RoadmapItem.js';
import type { GhComment, GhIssue, GhReaction, GhUser } from '../repositories/githubTypes.js';
import { isDeleted, labelNamesOf } from '../repositories/githubTypes.js';
import type { ParentRef, PlanView } from './PlanCache.js';

const GHOST: Person = { login: 'ghost', avatarUrl: '' };

export function toPerson(user: GhUser | null | undefined): Person {
  if (!user) {
    return GHOST;
  }
  return {
    login: user.login,
    avatarUrl: user.avatar_url,
    ...(user.name ? { name: user.name } : {}),
  };
}

export function isDraft(issue: GhIssue): boolean {
  return labelNamesOf(issue).includes(DRAFT_LABEL);
}

/** Overrides for what the snapshot may not know yet, right after a write. */
export interface IssueContext {
  parent?: ParentRef | null;
  blockedBy?: number[];
}

export function toIssueSummary(
  issue: GhIssue,
  view: PlanView,
  context: IssueContext = {},
): IssueSummary {
  const names = labelNamesOf(issue);
  const { metadata } = parseBody(issue.body);
  const parent =
    context.parent === undefined ? view.relations.parentOf.get(issue.number) : context.parent;
  const roadmapItem = parent?.kind === 'roadmap' ? parent.number : undefined;
  const idea = metadata.idea ?? (parent?.kind === 'idea' ? parent.number : undefined);
  const assignee = issue.assignee ?? issue.assignees?.[0];
  return {
    number: issue.number,
    title: issue.title,
    status: issueStatusOf(names, issue.state, issue.state_reason),
    priority: priorityOf(names),
    ...(assignee ? { assignee: toPerson(assignee) } : {}),
    labels: userLabels(names),
    ...(roadmapItem !== undefined ? { roadmapItem } : {}),
    ...(idea !== undefined ? { idea } : {}),
    draft: names.includes(DRAFT_LABEL),
    blockedBy: context.blockedBy ?? view.blockedBy.get(issue.number) ?? [],
    comments: issue.comments,
    updatedAt: issue.updated_at,
    createdAt: issue.created_at,
  };
}

export interface IdeaContext {
  upvotes: Map<number, GhReaction[]>;
  attachmentCounts: Map<number, number>;
  login: string;
}

export function toIdeaSummary(issue: GhIssue, view: PlanView, context: IdeaContext): IdeaSummary {
  const names = labelNamesOf(issue);
  const { body, metadata } = parseBody(issue.body);
  const reactions = context.upvotes.get(issue.number) ?? [];
  const children = view.relations.childrenOf.get(issue.number) ?? [];
  return {
    number: issue.number,
    title: issue.title,
    summary: summarize(body),
    status: ideaStatusOf(names),
    votes: issue.reactions?.['+1'] ?? reactions.length,
    voted: reactions.some((reaction) => reaction.user?.login === context.login),
    author: toPerson(issue.user),
    createdAt: issue.created_at,
    updatedAt: issue.updated_at,
    comments: issue.comments,
    labels: userLabels(names),
    ...(metadata.roadmap !== undefined ? { roadmapItem: metadata.roadmap } : {}),
    issues: metadata.issues ?? [],
    draftCount: children.filter((child) => !isDeleted(child) && isDraft(child)).length,
    attachmentCount: context.attachmentCounts.get(issue.number) ?? 0,
  };
}

export function toIdea(issue: GhIssue, view: PlanView, context: IdeaContext): Idea {
  return { ...toIdeaSummary(issue, view, context), body: parseBody(issue.body).body };
}

export interface RoadmapContext {
  /** 1-based rank of each roadmap item. */
  rank: Map<number, number>;
}

export function toRoadmapItemSummary(
  issue: GhIssue,
  view: PlanView,
  context: RoadmapContext,
): RoadmapItemSummary {
  const names = labelNamesOf(issue);
  const { body, metadata } = parseBody(issue.body);
  const children = (view.relations.childrenOf.get(issue.number) ?? []).filter(
    (child) => !isDeleted(child),
  );
  const ideas = [...view.byNumber.values()]
    .filter(
      (other) =>
        !isDeleted(other) &&
        kindOf(labelNamesOf(other)) === 'idea' &&
        parseBody(other.body).metadata.roadmap === issue.number,
    )
    .map((idea) => idea.number)
    .sort((a, b) => a - b);
  const owner = issue.assignee ?? issue.assignees?.[0];
  return {
    number: issue.number,
    title: issue.title,
    summary: summarize(body),
    horizon: horizonOf(names),
    rank: context.rank.get(issue.number) ?? context.rank.size + 1,
    ...(owner ? { owner: toPerson(owner) } : {}),
    ...(metadata.target ? { target: metadata.target } : {}),
    done: children.filter((child) => child.state === 'closed').length,
    total: children.length,
    ideas,
    labels: userLabels(names),
    updatedAt: issue.updated_at,
  };
}

export function toRoadmapItem(
  issue: GhIssue,
  view: PlanView,
  context: RoadmapContext,
): RoadmapItem {
  return { ...toRoadmapItemSummary(issue, view, context), body: parseBody(issue.body).body };
}

export function toComment(comment: GhComment): Comment {
  return {
    id: comment.id,
    author: toPerson(comment.user),
    body: comment.body ?? '',
    createdAt: comment.created_at,
  };
}
