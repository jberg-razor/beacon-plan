// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import type { CdkDragDrop } from '@angular/cdk/drag-drop';
import { DragDropModule } from '@angular/cdk/drag-drop';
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
import type { IssueSummary } from '@api-client';
import { DraftsFilter, IssueStatus, IssueStatusFilter } from '@api-client';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';

import { updateArraySignal } from '../../core/array-signals';
import { ErrorService } from '../../core/errors';
import { IssueService } from '../../domain/issue.service';
import type { Option } from '../../domain/labels';
import { ISSUE_STATUS_META, ISSUE_STATUSES } from '../../domain/labels';
import { tryStringParam } from '../../domain/query-params';
import { RoadmapService } from '../../domain/roadmap.service';
import { Avatar } from '../../shared/atoms/avatar';
import { StatusIcon } from '../../shared/atoms/status-icon';

interface BoardColumn {
  status: IssueStatus;
  issues: IssueSummary[];
}

/** Work issues in status columns; drag a card to change its status. Drafts never show here. */
@Component({
  selector: 'app-board-page',
  imports: [
    DragDropModule,
    FormsModule,
    RouterLink,
    ButtonModule,
    SelectModule,
    TagModule,
    Avatar,
    StatusIcon,
  ],
  templateUrl: './board-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BoardPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly issues = inject(IssueService);
  private readonly roadmap = inject(RoadmapService);
  private readonly errors = inject(ErrorService);

  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });

  protected readonly STATUS = ISSUE_STATUS_META;
  protected readonly roadmapItem = computed(() => {
    const value = tryStringParam(this.params(), 'roadmapItem');
    return value && /^(\d+|none)$/.test(value) ? value : undefined;
  });
  protected readonly roadmapOptions = computed<Option<string | null>[]>(() => [
    { value: null, label: 'All roadmap items' },
    { value: 'none', label: 'Not on the roadmap' },
    ...this.roadmap.items().map((i) => ({ value: String(i.number), label: i.title })),
  ]);

  protected readonly list = signal<IssueSummary[]>([]);
  protected readonly loading = signal(true);
  protected readonly columns = computed<BoardColumn[]>(() =>
    ISSUE_STATUSES.map((status) => ({
      status,
      issues: this.list().filter((i) => i.status === status),
    })),
  );

  public constructor() {
    effect(() => {
      void this.load(this.roadmapItem());
    });
  }

  protected roadmapTitle(number: number | undefined): string | undefined {
    return this.roadmap.title(number);
  }

  protected setRoadmapItem(value: string | null): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { roadmapItem: value },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected async drop(event: CdkDragDrop<IssueStatus, IssueStatus, IssueSummary>): Promise<void> {
    const issue = event.item.data;
    const status = event.container.data;
    if (issue.status === status) {
      return;
    }
    const before = issue.status;
    const setStatus = (next: IssueStatus): void =>
      updateArraySignal(
        this.list,
        (i) => i.number === issue.number,
        (i) => ({ ...i, status: next }),
      );
    setStatus(status);
    try {
      await this.issues.updateIssue(issue.number, { status });
      this.errors.success(`#${issue.number} moved to ${ISSUE_STATUS_META[status].label}`);
      if (status === IssueStatus.Done || before === IssueStatus.Done) {
        void this.roadmap.loadItems().catch(() => undefined);
      }
    } catch (err) {
      setStatus(before);
      await this.errors.report(err, `move #${issue.number}`);
    }
  }

  private async load(roadmapItem: string | undefined): Promise<void> {
    this.loading.set(true);
    try {
      this.list.set(
        await this.issues.listIssues({
          status: IssueStatusFilter.All,
          drafts: DraftsFilter.Hide,
          roadmapItem,
        }),
      );
    } catch (err) {
      this.list.set([]);
      await this.errors.report(err, 'load the board');
    } finally {
      this.loading.set(false);
    }
  }
}
