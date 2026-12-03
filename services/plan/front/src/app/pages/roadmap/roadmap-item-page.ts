// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import type { IdeaSummary, IssueSummary, RoadmapItem } from '@api-client';
import { Horizon } from '@api-client';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { TagModule } from 'primeng/tag';

import { ErrorService } from '../../core/errors';
import { required } from '../../core/validators';
import { IdeaService } from '../../domain/idea.service';
import type { Option } from '../../domain/labels';
import { HORIZON_META, IDEA_STATUS_META, toOptions } from '../../domain/labels';
import { PlanService } from '../../domain/plan.service';
import { RoadmapService } from '../../domain/roadmap.service';
import { Avatar } from '../../shared/atoms/avatar';
import { Progress } from '../../shared/atoms/progress';
import { StatusIcon } from '../../shared/atoms/status-icon';
import { Discussion } from '../../shared/discussion/discussion';
import type { RecordMode } from '../../shared/edit-actions/edit-actions';
import { EditActions } from '../../shared/edit-actions/edit-actions';
import { FieldRow } from '../../shared/field-row/field-row';
import { MarkdownEditor } from '../../shared/markdown/markdown-editor';
import { MarkdownView } from '../../shared/markdown/markdown-view';
import { PickDialog } from '../../shared/pick-dialog/pick-dialog';

@Component({
  selector: 'app-roadmap-item-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    ButtonModule,
    InputTextModule,
    SelectModule,
    SelectButtonModule,
    TagModule,
    Avatar,
    Discussion,
    EditActions,
    FieldRow,
    MarkdownEditor,
    MarkdownView,
    PickDialog,
    Progress,
    StatusIcon,
  ],
  templateUrl: './roadmap-item-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoadmapItemPage {
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly confirm = inject(ConfirmationService);
  private readonly errors = inject(ErrorService);
  private readonly roadmap = inject(RoadmapService);
  private readonly ideaService = inject(IdeaService);
  private readonly plan = inject(PlanService);

  /** The route's :number; absent on /roadmap/new. */
  public readonly number = input<string | undefined>(undefined);

  protected readonly HORIZON = HORIZON_META;
  protected readonly IDEA_STATUS = IDEA_STATUS_META;

  protected readonly mode = signal<RecordMode>('view');
  protected readonly item = signal<RoadmapItem | undefined>(undefined);
  protected readonly issues = signal<IssueSummary[]>([]);
  protected readonly ideas = signal<IdeaSummary[]>([]);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly ideaPickOpen = signal(false);
  protected readonly allIdeas = signal<IdeaSummary[] | undefined>(undefined);
  protected readonly linking = signal(false);

  protected readonly form = this.fb.group({
    title: ['', [required, Validators.maxLength(256)]],
    horizon: [Horizon.Next as Horizon],
    owner: [null as string | null],
    target: ['', Validators.maxLength(64)],
    body: ['', Validators.maxLength(65536)],
  });

  protected readonly isNew = computed(() => this.number() === undefined);
  protected readonly rankCount = computed(() => this.roadmap.items().length);
  protected readonly horizonOptions = toOptions(HORIZON_META);
  protected readonly ownerOptions = computed<Option<string | null>[]>(() => [
    { value: null, label: 'No owner' },
    ...this.plan.people().map((p) => ({ value: p.login, label: `@${p.login}` })),
  ]);
  protected readonly ideaOptions = computed<Option<number>[]>(() => {
    const linked = new Set(this.item()?.ideas ?? []);
    return (this.allIdeas() ?? [])
      .filter((i) => !linked.has(i.number))
      .map((i) => ({ value: i.number, label: `#${i.number} ${i.title}` }));
  });

  public constructor() {
    effect(() => {
      const number = this.number();
      untracked(() => void this.open(number));
    });
  }

  protected startEdit(): void {
    const item = this.item();
    if (!item) {
      return;
    }
    this.form.reset({
      title: item.title,
      horizon: item.horizon,
      owner: item.owner?.login ?? null,
      target: item.target ?? '',
      body: item.body,
    });
    this.mode.set('edit');
  }

  protected cancelEdit(): void {
    if (this.isNew()) {
      void this.router.navigate(['/roadmap']);
      return;
    }
    this.mode.set('view');
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.errors.info(
        'Check the form',
        'A title is required; the target is at most 64 characters.',
      );
      return;
    }
    const value = this.form.getRawValue();
    const target = value.target.trim();
    this.saving.set(true);
    try {
      const current = this.item();
      const saved = current
        ? await this.roadmap.updateItem(current.number, {
            title: value.title.trim(),
            body: value.body,
            horizon: value.horizon,
            owner: value.owner,
            target: target || null,
          })
        : await this.roadmap.createItem({
            title: value.title.trim(),
            body: value.body,
            horizon: value.horizon,
            owner: value.owner ?? undefined,
            target: target || undefined,
          });
      this.errors.success(current ? 'Roadmap item saved' : `Created roadmap item #${saved.number}`);
      if (current) {
        this.mode.set('view');
        await this.load(saved.number);
      } else {
        await this.router.navigate(['/roadmap', saved.number], { replaceUrl: true });
      }
    } catch (err) {
      await this.errors.report(err, 'save the roadmap item');
    } finally {
      this.saving.set(false);
    }
  }

  protected askDelete(): void {
    const item = this.item();
    if (!item) {
      return;
    }
    this.confirm.confirm({
      header: 'Delete roadmap item',
      message: `Delete "${item.title}"? It is closed as not planned on GitHub.`,
      icon: 'bi bi-exclamation-triangle',
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { text: true, severity: 'secondary' },
      accept: () => void this.delete(item.number),
    });
  }

  protected openIdeaPicker(): void {
    this.ideaPickOpen.set(true);
    if (this.allIdeas() === undefined) {
      this.ideaService.listIdeas({}).then(
        (ideas) => this.allIdeas.set(ideas),
        (err: unknown) => void this.errors.report(err, 'load the ideas'),
      );
    }
  }

  protected async linkIdea(idea: number): Promise<void> {
    const item = this.item();
    if (!item) {
      return;
    }
    this.linking.set(true);
    try {
      await this.ideaService.updateIdea(idea, { roadmapItem: item.number });
      this.ideaPickOpen.set(false);
      this.errors.success(`Linked idea #${idea}`);
      await this.load(item.number);
    } catch (err) {
      await this.errors.report(err, 'link the idea');
    } finally {
      this.linking.set(false);
    }
  }

  private async open(number: string | undefined): Promise<void> {
    if (number === undefined) {
      this.item.set(undefined);
      this.issues.set([]);
      this.ideas.set([]);
      this.form.reset({
        title: '',
        horizon: Horizon.Next,
        owner: this.plan.me()?.login ?? null,
        target: '',
        body: '',
      });
      this.mode.set('create');
      return;
    }
    this.mode.set('view');
    await this.load(Number(number));
  }

  private async load(number: number): Promise<void> {
    this.loading.set(true);
    try {
      const [item, issues] = await Promise.all([
        this.roadmap.getItem(number),
        this.roadmap.listItemIssues(number),
      ]);
      this.item.set(item);
      this.issues.set(issues);
      const ideas = await Promise.allSettled(item.ideas.map((n) => this.ideaService.getIdea(n)));
      this.ideas.set(ideas.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : [])));
    } catch (err) {
      const failure = await this.errors.report(err, 'load the roadmap item');
      if (failure.status === 404) {
        await this.router.navigate(['/roadmap']);
      }
    } finally {
      this.loading.set(false);
    }
  }

  private async delete(number: number): Promise<void> {
    try {
      await this.roadmap.deleteItem(number);
      this.errors.success('Roadmap item deleted');
      await this.router.navigate(['/roadmap']);
    } catch (err) {
      await this.errors.report(err, 'delete the roadmap item');
    }
  }
}
