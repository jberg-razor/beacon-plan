// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import {
  DEFAULT_HORIZON,
  kindOf,
  ROADMAP_LABEL,
  withLabel,
  withUserLabels,
} from '../domain/labels.js';
import { writeBody } from '../domain/metadata.js';
import type { IssueSummary } from '../dto/Issue.js';
import type {
  CreateRoadmapItemRequest,
  RoadmapItem,
  RoadmapItemSummary,
  UpdateRoadmapItemRequest,
} from '../dto/RoadmapItem.js';
import type { AuditService } from '../lib/audit/AuditService.js';
import type { User } from '../lib/auth/User.js';
import { BadRequestError } from '../lib/errors/BadRequestError.js';
import type { GitHubRepository } from '../repositories/GitHubRepository.js';
import type { GhIssue, GhIssuePatch } from '../repositories/githubTypes.js';
import { isDeleted, labelNamesOf } from '../repositories/githubTypes.js';
import type { RankStore } from '../repositories/RankStore.js';
import { applyRank } from '../repositories/RankStore.js';
import { toIssueSummary, toRoadmapItem, toRoadmapItemSummary } from './mappers.js';
import type { PlanCache } from './PlanCache.js';
import type { RecordService } from './RecordService.js';

export interface RoadmapListQuery {
  /** Login of the owner. */
  owner?: string;
}

/** The new rank file order: the requested order first, then the rest as they were. */
export function mergeRank(requested: readonly number[], current: readonly number[]): number[] {
  const first = [...new Set(requested)];
  return [...first, ...current.filter((n) => !first.includes(n))];
}

export class RoadmapService {
  public constructor(
    private readonly github: GitHubRepository,
    private readonly cache: PlanCache,
    private readonly records: RecordService,
    private readonly rankStore: RankStore,
    private readonly audit: AuditService,
  ) {}

  /** Roadmap items in rank order. */
  public async listRoadmapItems(query: RoadmapListQuery = {}): Promise<RoadmapItemSummary[]> {
    const snapshot = this.cache.current();
    const [issues, view, rankFile] = await Promise.all([
      snapshot.issues(),
      snapshot.view(),
      snapshot.rank(),
    ]);
    const items = issues.filter(
      (issue) => !isDeleted(issue) && kindOf(labelNamesOf(issue)) === 'roadmap',
    );
    // Unranked items follow in the order they were created.
    const byAge = [...items].sort((a, b) => a.number - b.number).map((issue) => issue.number);
    const ordered = applyRank(byAge, rankFile.order);
    const rank = new Map(ordered.map((n, index) => [n, index + 1]));
    const byNumber = new Map(items.map((issue) => [issue.number, issue]));
    return ordered
      .map((n) => byNumber.get(n))
      .filter((issue): issue is GhIssue => issue !== undefined)
      .map((issue) => toRoadmapItemSummary(issue, view, { rank }))
      .filter((item) => query.owner === undefined || item.owner?.login === query.owner);
  }

  public async getRoadmapItem(number: number): Promise<RoadmapItem> {
    const issue = await this.records.load(number, 'roadmap');
    const snapshot = this.cache.current();
    const [view, subIssues] = await Promise.all([
      snapshot.view(),
      this.github.listSubIssues(number),
    ]);
    const rank = new Map((await this.listRoadmapItems()).map((item) => [item.number, item.rank]));
    const liveView = {
      ...view,
      relations: {
        ...view.relations,
        childrenOf: new Map([...view.relations.childrenOf, [number, subIssues]]),
      },
    };
    return toRoadmapItem(issue, liveView, { rank });
  }

  public async createRoadmapItem(
    request: CreateRoadmapItemRequest,
    user: User,
  ): Promise<RoadmapItem> {
    let labels = withUserLabels([ROADMAP_LABEL], request.labels ?? []);
    labels = withLabel(labels, 'horizon:', request.horizon ?? DEFAULT_HORIZON);
    const created = await this.github.createIssue({
      title: request.title,
      body: writeBody(request.body ?? '', { target: request.target }),
      labels,
      ...(request.owner ? { assignees: [request.owner] } : {}),
    });
    this.cache.invalidate();
    await this.audit.create('roadmap-item', String(created.number), created.title, user);
    return await this.getRoadmapItem(created.number);
  }

  public async updateRoadmapItem(
    number: number,
    request: UpdateRoadmapItemRequest,
    user: User,
  ): Promise<RoadmapItem> {
    const issue = await this.records.load(number, 'roadmap');
    const names = labelNamesOf(issue);
    let labels = names;
    if (request.labels !== undefined) {
      labels = withUserLabels(labels, request.labels);
    }
    if (request.horizon !== undefined) {
      labels = withLabel(labels, 'horizon:', request.horizon);
    }
    const patch: GhIssuePatch = {
      ...(request.title !== undefined ? { title: request.title } : {}),
      ...(request.body !== undefined ? { body: request.body } : {}),
      ...(labels !== names ? { labels } : {}),
      ...(request.owner !== undefined ? { assignees: request.owner ? [request.owner] : [] } : {}),
    };
    await this.records.saveMetadata(
      issue,
      (metadata) =>
        request.target === undefined
          ? metadata
          : { ...metadata, target: request.target ?? undefined },
      patch,
    );
    this.cache.invalidate();
    await this.audit.update('roadmap-item', String(number), request.title ?? issue.title, user);
    return await this.getRoadmapItem(number);
  }

  /** Closes the item as not planned; the rank file drops it on the next reorder. */
  public async deleteRoadmapItem(number: number, user: User): Promise<void> {
    const issue = await this.records.load(number, 'roadmap');
    await this.github.updateIssue(number, { state: 'closed', state_reason: 'not_planned' });
    this.cache.invalidate();
    await this.audit.delete('roadmap-item', String(number), issue.title, user);
  }

  /** Throws ConflictError when someone else reranked since the file was read. */
  public async rankRoadmapItems(
    order: readonly number[],
    user: User,
  ): Promise<RoadmapItemSummary[]> {
    const items = await this.listRoadmapItems();
    const known = new Set(items.map((item) => item.number));
    const unknown = order.filter((n) => !known.has(n));
    if (unknown.length > 0) {
      throw new BadRequestError(`Not roadmap items: ${unknown.map((n) => `#${n}`).join(', ')}`);
    }
    const current = await this.rankStore.read();
    const shown = items.map((item) => item.number);
    const next = mergeRank(order, applyRank(shown, current.order));
    await this.rankStore.write(next, current.sha);
    this.cache.invalidate();
    await this.audit.update('rank', 'roadmap', `${next.length} items`, user);
    return await this.listRoadmapItems();
  }

  public async listRoadmapItemIssues(number: number): Promise<IssueSummary[]> {
    await this.records.load(number, 'roadmap');
    const [subIssues, view] = await Promise.all([
      this.github.listSubIssues(number),
      this.cache.current().view(),
    ]);
    return subIssues
      .filter((sub) => !isDeleted(sub))
      .map((sub) => toIssueSummary(sub, view, { parent: { number, kind: 'roadmap' } }));
  }
}
