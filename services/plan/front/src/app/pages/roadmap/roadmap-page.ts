// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import type { CdkDragDrop } from '@angular/cdk/drag-drop';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { Horizon, RoadmapItemSummary } from '@api-client';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { TagModule } from 'primeng/tag';

import { ErrorService } from '../../core/errors';
import type { Option } from '../../domain/labels';
import { HORIZON_META, HORIZONS } from '../../domain/labels';
import { PlanService } from '../../domain/plan.service';
import { tryStringParam } from '../../domain/query-params';
import { placeInRank } from '../../domain/rank';
import { RoadmapService } from '../../domain/roadmap.service';
import { Avatar } from '../../shared/atoms/avatar';
import { Progress } from '../../shared/atoms/progress';
import type { FilterPill } from '../../shared/filters/filter-pills';
import { FilterPills } from '../../shared/filters/filter-pills';
import { SearchBox } from '../../shared/filters/search-box';
import { ToolbarFilter } from '../../shared/filters/toolbar-filter';

type RoadmapView = 'ranked' | 'board';

interface HorizonGroup {
  horizon: Horizon;
  items: RoadmapItemSummary[];
}

/** One ranked list grouped by horizon, or the same as three columns. Drag to re-rank. */
@Component({
  selector: 'app-roadmap-page',
  imports: [
    DragDropModule,
    FormsModule,
    RouterLink,
    ButtonModule,
    SelectModule,
    SelectButtonModule,
    TagModule,
    Avatar,
    FilterPills,
    Progress,
    SearchBox,
    ToolbarFilter,
  ],
  templateUrl: './roadmap-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoadmapPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly roadmap = inject(RoadmapService);
  private readonly plan = inject(PlanService);
  private readonly errors = inject(ErrorService);

  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });

  protected readonly HORIZON = HORIZON_META;
  protected readonly viewOptions: (Option<RoadmapView> & { icon: string })[] = [
    { value: 'ranked', label: 'Ranked', icon: 'bi bi-list-ol' },
    { value: 'board', label: 'Board', icon: 'bi bi-layout-three-columns' },
  ];

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly view = computed<RoadmapView>(() =>
    this.params().get('view') === 'board' ? 'board' : 'ranked',
  );
  protected readonly q = computed(() => tryStringParam(this.params(), 'q'));
  protected readonly owner = computed(() => tryStringParam(this.params(), 'owner'));
  protected readonly ownerOptions = computed<Option<string | null>[]>(() => [
    { value: null, label: 'Anyone' },
    ...this.plan.people().map((p) => ({ value: p.login, label: `@${p.login}` })),
  ]);
  protected readonly pills = computed<FilterPill[]>(() => {
    const owner = this.owner();
    return owner ? [{ key: 'owner', label: `Owner: @${owner}` }] : [];
  });
  protected readonly groups = computed<HorizonGroup[]>(() => {
    const q = this.q()?.toLowerCase();
    const owner = this.owner();
    const shown = this.roadmap
      .items()
      .filter((i) => !q || i.title.toLowerCase().includes(q) || `#${i.number}` === q)
      .filter((i) => !owner || i.owner?.login === owner);
    return HORIZONS.map((horizon) => ({
      horizon,
      items: shown.filter((i) => i.horizon === horizon),
    }));
  });

  public constructor() {
    void this.reload();
  }

  protected setParam(key: string, value: string | null | undefined): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { [key]: value || null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected async drop(event: CdkDragDrop<Horizon, Horizon, RoadmapItemSummary>): Promise<void> {
    const moved = event.item.data;
    const horizon = event.container.data;
    const sameGroup = event.previousContainer === event.container;
    if (this.saving() || (sameGroup && event.previousIndex === event.currentIndex)) {
      return;
    }
    const shown = this.groups().find((g) => g.horizon === horizon)?.items ?? [];
    const reordered = placeInRank(
      this.roadmap.items(),
      moved.number,
      horizon,
      shown.map((i) => i.number),
      event.currentIndex,
    );
    this.saving.set(true);
    try {
      await this.roadmap.move(reordered, moved.number, moved.horizon !== horizon);
      const rank = reordered.findIndex((i) => i.number === moved.number) + 1;
      this.errors.success(`Rank ${rank} · ${HORIZON_META[horizon].label}`, moved.title);
    } catch (err) {
      const failure = await this.errors.report(err, 'save the new rank');
      if (failure.status === 409) {
        this.errors.info('The roadmap changed', 'Someone else reranked it first. Reloaded.');
      }
      await this.reload();
    } finally {
      this.saving.set(false);
    }
  }

  private async reload(): Promise<void> {
    this.loading.set(true);
    try {
      await this.roadmap.loadItems();
    } catch (err) {
      await this.errors.report(err, 'load the roadmap');
    } finally {
      this.loading.set(false);
    }
  }
}
