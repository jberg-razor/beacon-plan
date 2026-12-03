// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { IssueSummary } from '@api-client';
import { CommitDraftsRequestStatusEnum } from '@api-client';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';

import { ErrorService } from '../../core/errors';
import { IdeaService } from '../../domain/idea.service';
import type { Option } from '../../domain/labels';
import { RoadmapService } from '../../domain/roadmap.service';
import { FieldRow } from '../../shared/field-row/field-row';

/** Commit to Work: turns checked drafts into work issues, optionally under a roadmap item. */
@Component({
  selector: 'app-commit-dialog',
  imports: [
    FormsModule,
    ButtonModule,
    CheckboxModule,
    DialogModule,
    SelectModule,
    SelectButtonModule,
    FieldRow,
  ],
  templateUrl: './commit-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommitDialog {
  private readonly ideas = inject(IdeaService);
  private readonly roadmap = inject(RoadmapService);
  private readonly errors = inject(ErrorService);

  public readonly visible = model<boolean>(false);
  public readonly idea = input.required<number>();
  public readonly drafts = input.required<IssueSummary[]>();
  public readonly defaultRoadmapItem = input<number | undefined>(undefined);
  public readonly committed = output<IssueSummary[]>();

  protected readonly checked = signal<ReadonlySet<number>>(new Set());
  protected readonly roadmapItem = signal<number | null>(null);
  protected readonly status = signal(CommitDraftsRequestStatusEnum.Todo);
  protected readonly acceptIdea = signal(true);
  protected readonly saving = signal(false);

  protected readonly roadmapOptions = computed<Option<number | null>[]>(() => [
    { value: null, label: 'None' },
    ...this.roadmap.items().map((item) => ({ value: item.number, label: item.title })),
  ]);
  protected readonly statusOptions: Option<CommitDraftsRequestStatusEnum>[] = [
    { value: CommitDraftsRequestStatusEnum.Todo, label: 'Todo' },
    { value: CommitDraftsRequestStatusEnum.Triage, label: 'Triage' },
  ];

  public constructor() {
    // Each opening starts from every draft checked and the idea's own roadmap item.
    effect(() => {
      if (this.visible()) {
        this.checked.set(new Set(this.drafts().map((d) => d.number)));
        this.roadmapItem.set(this.defaultRoadmapItem() ?? null);
        this.status.set(CommitDraftsRequestStatusEnum.Todo);
        this.acceptIdea.set(true);
      }
    });
  }

  protected toggle(number: number, on: boolean): void {
    const next = new Set(this.checked());
    if (on) {
      next.add(number);
    } else {
      next.delete(number);
    }
    this.checked.set(next);
  }

  protected async commit(): Promise<void> {
    const issues = this.drafts()
      .map((d) => d.number)
      .filter((n) => this.checked().has(n));
    if (issues.length === 0) {
      this.errors.info('Check at least one draft');
      return;
    }
    this.saving.set(true);
    try {
      const committed = await this.ideas.commitDrafts(this.idea(), {
        issues,
        roadmapItem: this.roadmapItem() ?? undefined,
        status: this.status(),
        acceptIdea: this.acceptIdea(),
      });
      this.visible.set(false);
      this.committed.emit(committed);
    } catch (err) {
      await this.errors.report(err, 'commit the drafts');
    } finally {
      this.saving.set(false);
    }
  }
}
