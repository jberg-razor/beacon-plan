// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { IssueSummary, ListIssuesRequest } from '@api-client';
import { DraftsFilter, IssueSort, IssueStatusFilter } from '@api-client';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';

import { ErrorService } from '../../core/errors';
import { IdeaService } from '../../domain/idea.service';
import { IssueService } from '../../domain/issue.service';
import type { Option } from '../../domain/labels';
import { ISSUE_STATUS_META, ISSUE_STATUSES } from '../../domain/labels';
import { PlanService } from '../../domain/plan.service';
import { tryEnumParam, tryStringParam } from '../../domain/query-params';
import { RoadmapService } from '../../domain/roadmap.service';
import { AgePipe } from '../../shared/atoms/age.pipe';
import { Avatar } from '../../shared/atoms/avatar';
import { LabelTags } from '../../shared/atoms/label-tags';
import { StatusIcon } from '../../shared/atoms/status-icon';
import type { FilterPill } from '../../shared/filters/filter-pills';
import { FilterPills } from '../../shared/filters/filter-pills';
import { SearchBox } from '../../shared/filters/search-box';
import { ToolbarFilter } from '../../shared/filters/toolbar-filter';

const NONE = 'none';

@Component({
  selector: 'app-issues-page',
  imports: [
    FormsModule,
    RouterLink,
    ButtonModule,
    SelectModule,
    TagModule,
    AgePipe,
    Avatar,
    FilterPills,
    LabelTags,
    SearchBox,
    StatusIcon,
    ToolbarFilter,
  ],
  templateUrl: './issues-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IssuesPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly issues = inject(IssueService);
  private readonly ideas = inject(IdeaService);
  private readonly roadmap = inject(RoadmapService);
  private readonly plan = inject(PlanService);
  private readonly errors = inject(ErrorService);

  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });

  protected readonly statusOptions: Option<IssueStatusFilter>[] = [
    { value: IssueStatusFilter.Open, label: 'Open' },
    { value: IssueStatusFilter.All, label: 'Any' },
    ...ISSUE_STATUSES.map((s) => ({
      value: s as string as IssueStatusFilter,
      label: ISSUE_STATUS_META[s].label,
    })),
  ];
  protected readonly assigneeOptions = computed<Option<string | null>[]>(() => [
    { value: null, label: 'Anyone' },
    { value: NONE, label: 'Unassigned' },
    ...this.plan.people().map((p) => ({ value: p.login, label: `@${p.login}` })),
  ]);
  protected readonly roadmapOptions = computed<Option<string | null>[]>(() => [
    { value: null, label: 'Any' },
    { value: NONE, label: 'Not on the roadmap' },
    ...this.roadmap.items().map((i) => ({ value: String(i.number), label: i.title })),
  ]);
  protected readonly labelOptions = computed<Option<string | null>[]>(() => [
    { value: null, label: 'Any' },
    ...this.plan.labels().map((l) => ({ value: l.name, label: l.name })),
  ]);
  protected readonly draftOptions: Option<DraftsFilter>[] = [
    { value: DraftsFilter.Hide, label: 'Hide' },
    { value: DraftsFilter.Include, label: 'Include' },
    { value: DraftsFilter.Only, label: 'Only drafts' },
  ];
  protected readonly sortOptions: Option<IssueSort>[] = [
    { value: IssueSort.Updated, label: 'Recently updated' },
    { value: IssueSort.Priority, label: 'Priority' },
    { value: IssueSort.Newest, label: 'Newest' },
  ];

  protected readonly filter = computed<ListIssuesRequest>(() => {
    const params = this.params();
    const roadmapItem = tryStringParam(params, 'roadmapItem');
    return {
      q: tryStringParam(params, 'q'),
      status: tryEnumParam(params, 'status', IssueStatusFilter) ?? IssueStatusFilter.Open,
      assignee: tryStringParam(params, 'assignee'),
      roadmapItem: roadmapItem && /^(\d+|none)$/.test(roadmapItem) ? roadmapItem : undefined,
      label: tryStringParam(params, 'label'),
      drafts: tryEnumParam(params, 'drafts', DraftsFilter) ?? DraftsFilter.Hide,
      sort: tryEnumParam(params, 'sort', IssueSort) ?? IssueSort.Updated,
    };
  });
  protected readonly pills = computed<FilterPill[]>(() => {
    const f = this.filter();
    const pills: FilterPill[] = [];
    if (f.status && f.status !== IssueStatusFilter.Open) {
      pills.push({
        key: 'status',
        label: `Status: ${this.optionLabel(this.statusOptions, f.status)}`,
      });
    }
    if (f.assignee) {
      pills.push({
        key: 'assignee',
        label: f.assignee === NONE ? 'Unassigned' : `Assignee: @${f.assignee}`,
      });
    }
    if (f.roadmapItem) {
      pills.push({
        key: 'roadmapItem',
        label:
          f.roadmapItem === NONE
            ? 'Not on the roadmap'
            : `Roadmap: ${this.roadmap.title(Number(f.roadmapItem)) ?? '#' + f.roadmapItem}`,
      });
    }
    if (f.label) {
      pills.push({ key: 'label', label: `Label: ${f.label}` });
    }
    if (f.drafts && f.drafts !== DraftsFilter.Hide) {
      pills.push({
        key: 'drafts',
        label: f.drafts === DraftsFilter.Only ? 'Drafts: only' : 'Drafts: included',
      });
    }
    return pills;
  });

  protected readonly list = signal<IssueSummary[]>([]);
  protected readonly loading = signal(true);
  private readonly ideaTitles = signal<ReadonlyMap<number, string>>(new Map());

  public constructor() {
    effect(() => {
      void this.load(this.filter());
    });
  }

  protected roadmapTitle(number: number | undefined): string | undefined {
    return this.roadmap.title(number);
  }

  protected ideaTitle(number: number | undefined): string {
    return number === undefined ? '' : (this.ideaTitles().get(number) ?? `Idea #${number}`);
  }

  protected setParam(key: string, value: string | null | undefined): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { [key]: value || null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  private optionLabel<T>(options: Option<T>[], value: T): string {
    return options.find((o) => o.value === value)?.label ?? String(value);
  }

  private async load(filter: ListIssuesRequest): Promise<void> {
    this.loading.set(true);
    try {
      const list = await this.issues.listIssues(filter);
      this.list.set(list);
      if (list.some((i) => i.draft) && this.ideaTitles().size === 0) {
        void this.loadIdeaTitles();
      }
    } catch (err) {
      this.list.set([]);
      await this.errors.report(err, 'load issues');
    } finally {
      this.loading.set(false);
    }
  }

  /** Draft rows name their idea; one list call covers all of them. */
  private async loadIdeaTitles(): Promise<void> {
    try {
      const ideas = await this.ideas.listIdeas({});
      this.ideaTitles.set(new Map(ideas.map((i) => [i.number, i.title])));
    } catch {
      // Rows fall back to "Idea #n".
    }
  }
}
