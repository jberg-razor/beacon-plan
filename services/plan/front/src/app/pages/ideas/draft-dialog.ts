// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  model,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { Issue, IssueSummary } from '@api-client';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';

import { ErrorService } from '../../core/errors';
import { IssueService } from '../../domain/issue.service';
import type { Option } from '../../domain/labels';
import { PlanService } from '../../domain/plan.service';
import { FieldRow } from '../../shared/field-row/field-row';

/** The quick edit of a draft issue: title, assignee and labels. */
@Component({
  selector: 'app-draft-dialog',
  imports: [
    FormsModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    MultiSelectModule,
    SelectModule,
    FieldRow,
  ],
  templateUrl: './draft-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DraftDialog {
  private readonly issues = inject(IssueService);
  private readonly plan = inject(PlanService);
  private readonly errors = inject(ErrorService);

  /** The draft being edited; undefined closes the dialog. */
  public readonly draft = model<IssueSummary | undefined>(undefined);
  public readonly saved = output<Issue>();

  protected readonly title = signal('');
  protected readonly assignee = signal<string | null>(null);
  protected readonly labels = signal<string[]>([]);
  protected readonly saving = signal(false);
  protected readonly titleMissing = signal(false);

  protected readonly peopleOptions = computed<Option<string | null>[]>(() => [
    { value: null, label: 'Unassigned' },
    ...this.plan.people().map((p) => ({ value: p.login, label: `@${p.login}` })),
  ]);
  protected readonly labelOptions = computed(() => {
    const names = new Set([...this.plan.labels().map((l) => l.name), ...this.labels()]);
    return [...names].sort();
  });

  public constructor() {
    effect(() => {
      const draft = this.draft();
      if (draft) {
        this.title.set(draft.title);
        this.assignee.set(draft.assignee?.login ?? null);
        this.labels.set([...draft.labels]);
        this.titleMissing.set(false);
      }
    });
  }

  protected close(): void {
    this.draft.set(undefined);
  }

  protected async save(): Promise<void> {
    const draft = this.draft();
    const title = this.title().trim();
    if (!draft) {
      return;
    }
    if (!title) {
      this.titleMissing.set(true);
      return;
    }
    this.saving.set(true);
    try {
      const issue = await this.issues.updateIssue(draft.number, {
        title,
        assignee: this.assignee(),
        labels: this.labels(),
      });
      this.saved.emit(issue);
      this.close();
    } catch (err) {
      await this.errors.report(err, 'save the draft');
    } finally {
      this.saving.set(false);
    }
  }
}
