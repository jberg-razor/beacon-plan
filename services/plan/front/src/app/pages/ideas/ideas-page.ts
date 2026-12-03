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
import type { IdeaSummary, ListIdeasRequest } from '@api-client';
import { IdeaLinkFilter, IdeaSort, IdeaStatus } from '@api-client';
import { ButtonModule } from 'primeng/button';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';

import { updateArraySignal } from '../../core/array-signals';
import { ErrorService } from '../../core/errors';
import { IdeaService } from '../../domain/idea.service';
import type { Option } from '../../domain/labels';
import { IDEA_STATUS_META, toOptions } from '../../domain/labels';
import { tryEnumParam, tryStringParam } from '../../domain/query-params';
import { RoadmapService } from '../../domain/roadmap.service';
import { ShortDatePipe } from '../../shared/atoms/age.pipe';
import type { FilterPill } from '../../shared/filters/filter-pills';
import { FilterPills } from '../../shared/filters/filter-pills';
import { SearchBox } from '../../shared/filters/search-box';
import { ToolbarFilter } from '../../shared/filters/toolbar-filter';

const LINKED_LABELS: Record<IdeaLinkFilter, string> = {
  [IdeaLinkFilter.Roadmap]: 'A roadmap item',
  [IdeaLinkFilter.Issue]: 'An issue only',
  [IdeaLinkFilter.None]: 'Nothing yet',
};

@Component({
  selector: 'app-ideas-page',
  imports: [
    FormsModule,
    RouterLink,
    ButtonModule,
    InputGroupModule,
    InputTextModule,
    SelectModule,
    TagModule,
    FilterPills,
    ToolbarFilter,
    SearchBox,
    ShortDatePipe,
  ],
  templateUrl: './ideas-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IdeasPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly ideas = inject(IdeaService);
  private readonly roadmap = inject(RoadmapService);
  private readonly errors = inject(ErrorService);

  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });

  protected readonly STATUS = IDEA_STATUS_META;
  protected readonly statusOptions: Option<IdeaStatus | null>[] = [
    { value: null, label: 'Any status' },
    ...toOptions(IDEA_STATUS_META),
  ];
  protected readonly linkedOptions: Option<IdeaLinkFilter | null>[] = [
    { value: null, label: 'Anything' },
    ...(Object.keys(LINKED_LABELS) as IdeaLinkFilter[]).map((value) => ({
      value,
      label: LINKED_LABELS[value],
    })),
  ];
  protected readonly sortOptions: Option<IdeaSort>[] = [
    { value: IdeaSort.Votes, label: 'Most votes' },
    { value: IdeaSort.Newest, label: 'Newest' },
  ];

  protected readonly filter = computed<ListIdeasRequest>(() => {
    const params = this.params();
    return {
      q: tryStringParam(params, 'q'),
      status: tryEnumParam(params, 'status', IdeaStatus),
      linked: tryEnumParam(params, 'linked', IdeaLinkFilter),
      sort: tryEnumParam(params, 'sort', IdeaSort) ?? IdeaSort.Votes,
    };
  });
  protected readonly pills = computed<FilterPill[]>(() => {
    const { status, linked } = this.filter();
    const pills: FilterPill[] = [];
    if (status) {
      pills.push({ key: 'status', label: `Status: ${IDEA_STATUS_META[status].label}` });
    }
    if (linked) {
      pills.push({ key: 'linked', label: `Linked to: ${LINKED_LABELS[linked].toLowerCase()}` });
    }
    return pills;
  });

  protected readonly list = signal<IdeaSummary[]>([]);
  protected readonly loading = signal(true);
  protected readonly voting = signal<number | undefined>(undefined);

  public constructor() {
    effect(() => {
      void this.load(this.filter());
    });
  }

  protected roadmapTitle(number: number | undefined): string | undefined {
    return this.roadmap.title(number);
  }

  protected setParam(key: string, value: string | null | undefined): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { [key]: value || null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected async toggleVote(idea: IdeaSummary): Promise<void> {
    if (this.voting() !== undefined) {
      return;
    }
    this.voting.set(idea.number);
    try {
      const next = await this.ideas.setVote(idea.number, !idea.voted);
      updateArraySignal(
        this.list,
        (i) => i.number === idea.number,
        () => next,
      );
    } catch (err) {
      await this.errors.report(err, 'save your vote');
    } finally {
      this.voting.set(undefined);
    }
  }

  private async load(filter: ListIdeasRequest): Promise<void> {
    this.loading.set(true);
    try {
      this.list.set(await this.ideas.listIdeas(filter));
    } catch (err) {
      this.list.set([]);
      await this.errors.report(err, 'load ideas');
    } finally {
      this.loading.set(false);
    }
  }
}
