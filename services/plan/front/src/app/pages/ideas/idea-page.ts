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
  viewChild,
} from '@angular/core';
import {
  FormsModule,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import type { Attachment, Idea, IssueSummary } from '@api-client';
import { IdeaStatus, IssueStatusFilter } from '@api-client';
import type { MenuItem } from 'primeng/api';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MenuModule } from 'primeng/menu';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';

import { ErrorService } from '../../core/errors';
import { required } from '../../core/validators';
import { IdeaService } from '../../domain/idea.service';
import { IssueService } from '../../domain/issue.service';
import type { Option } from '../../domain/labels';
import { HORIZON_META, IDEA_STATUS_META, toOptions } from '../../domain/labels';
import { PlanService } from '../../domain/plan.service';
import { RoadmapService } from '../../domain/roadmap.service';
import { ShortDatePipe } from '../../shared/atoms/age.pipe';
import { Avatar } from '../../shared/atoms/avatar';
import { LabelTags } from '../../shared/atoms/label-tags';
import { StatusIcon } from '../../shared/atoms/status-icon';
import { Discussion } from '../../shared/discussion/discussion';
import type { RecordMode } from '../../shared/edit-actions/edit-actions';
import { EditActions } from '../../shared/edit-actions/edit-actions';
import { FieldRow } from '../../shared/field-row/field-row';
import { MarkdownEditor } from '../../shared/markdown/markdown-editor';
import { MarkdownView } from '../../shared/markdown/markdown-view';
import { PickDialog } from '../../shared/pick-dialog/pick-dialog';
import { CommitDialog } from './commit-dialog';
import { DraftDialog } from './draft-dialog';
import { IdeaAttachments } from './idea-attachments';

const NEW_IDEA_BODY = '## Problem\n\n## Proposal\n';

@Component({
  selector: 'app-idea-page',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    ButtonModule,
    InputTextModule,
    MenuModule,
    MultiSelectModule,
    SelectModule,
    TagModule,
    Avatar,
    CommitDialog,
    Discussion,
    DraftDialog,
    EditActions,
    FieldRow,
    IdeaAttachments,
    LabelTags,
    MarkdownEditor,
    MarkdownView,
    PickDialog,
    ShortDatePipe,
    StatusIcon,
  ],
  templateUrl: './idea-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IdeaPage {
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly confirm = inject(ConfirmationService);
  private readonly errors = inject(ErrorService);
  private readonly ideas = inject(IdeaService);
  private readonly issueService = inject(IssueService);
  private readonly roadmap = inject(RoadmapService);
  private readonly plan = inject(PlanService);

  /** The route's :number; absent on /ideas/new. */
  public readonly number = input<string | undefined>(undefined);

  private readonly attachmentsEditor = viewChild(IdeaAttachments);

  protected readonly STATUS = IDEA_STATUS_META;
  protected readonly HORIZON = HORIZON_META;

  protected readonly mode = signal<RecordMode>('view');
  protected readonly idea = signal<Idea | undefined>(undefined);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly voting = signal(false);
  protected readonly drafts = signal<IssueSummary[]>([]);
  protected readonly attachments = signal<Attachment[]>([]);
  protected readonly linkedIssues = signal<IssueSummary[]>([]);
  protected readonly newDraftTitle = signal('');
  protected readonly addingDraft = signal(false);
  protected readonly editedDraft = signal<IssueSummary | undefined>(undefined);
  protected readonly commitOpen = signal(false);
  protected readonly roadmapPickOpen = signal(false);
  protected readonly issuePickOpen = signal(false);
  protected readonly linking = signal(false);
  /** Open issues for the Issues field and the "Link to an issue" picker, loaded on demand. */
  protected readonly openIssues = signal<IssueSummary[] | undefined>(undefined);

  protected readonly form = this.fb.group({
    title: ['', [required, Validators.maxLength(256)]],
    status: [IdeaStatus.Draft as IdeaStatus],
    roadmapItem: [null as number | null],
    issues: [[] as number[]],
    labels: [[] as string[]],
    body: ['', Validators.maxLength(65536)],
  });

  protected readonly isNew = computed(() => this.number() === undefined);
  protected readonly roadmapItem = computed(() => {
    const number = this.idea()?.roadmapItem;
    return number === undefined ? undefined : this.roadmap.items().find((i) => i.number === number);
  });
  protected readonly statusOptions = toOptions(IDEA_STATUS_META);
  protected readonly roadmapOptions = computed<Option<number>[]>(() =>
    this.roadmap.items().map((item) => ({ value: item.number, label: item.title })),
  );
  protected readonly roadmapEditOptions = computed<Option<number | null>[]>(() => [
    { value: null, label: 'None' },
    ...this.roadmapOptions(),
  ]);
  protected readonly issueOptions = computed<Option<number>[]>(() => {
    const byNumber = new Map<number, IssueSummary>();
    [...(this.openIssues() ?? []), ...this.linkedIssues()].forEach((i) =>
      byNumber.set(i.number, i),
    );
    return [...byNumber.values()]
      .sort((a, b) => b.number - a.number)
      .map((i) => ({ value: i.number, label: `#${i.number} ${i.title}` }));
  });
  protected readonly unlinkedIssueOptions = computed(() => {
    const linked = new Set(this.idea()?.issues ?? []);
    return this.issueOptions().filter((o) => !linked.has(o.value));
  });
  protected readonly labelOptions = computed(() => {
    const names = new Set([
      ...this.plan.labels().map((l) => l.name),
      ...(this.idea()?.labels ?? []),
    ]);
    return [...names].sort();
  });
  protected readonly linkMenu = computed<MenuItem[]>(() => [
    {
      label: 'Add to a roadmap item',
      icon: 'bi bi-signpost-2',
      command: () => this.roadmapPickOpen.set(true),
    },
    {
      label: 'Link to an issue',
      icon: 'bi bi-list-task',
      command: () => {
        void this.loadOpenIssues();
        this.issuePickOpen.set(true);
      },
    },
    {
      label: 'Create an issue from this idea',
      icon: 'bi bi-plus-lg',
      command: () => void this.createIssueFromIdea(),
    },
  ]);

  public constructor() {
    effect(() => {
      const number = this.number();
      untracked(() => void this.open(number));
    });
  }

  // ---------- view mode ----------

  protected issueTitle(number: number): string {
    return this.linkedIssues().find((i) => i.number === number)?.title ?? '';
  }

  protected async toggleVote(): Promise<void> {
    const idea = this.idea();
    if (!idea || this.voting()) {
      return;
    }
    this.voting.set(true);
    try {
      const next = await this.ideas.setVote(idea.number, !idea.voted);
      this.idea.set({ ...idea, votes: next.votes, voted: next.voted });
    } catch (err) {
      await this.errors.report(err, 'save your vote');
    } finally {
      this.voting.set(false);
    }
  }

  protected askDelete(): void {
    const idea = this.idea();
    if (!idea) {
      return;
    }
    this.confirm.confirm({
      header: 'Delete idea',
      message: `Delete "${idea.title}"? It is closed as not planned on GitHub, with its open drafts.`,
      icon: 'bi bi-exclamation-triangle',
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { text: true, severity: 'secondary' },
      accept: () => void this.delete(idea.number),
    });
  }

  protected async linkRoadmapItem(roadmapItem: number): Promise<void> {
    await this.patchLinks({ roadmapItem }, 'link the roadmap item');
    this.roadmapPickOpen.set(false);
  }

  protected async linkIssue(issue: number): Promise<void> {
    const issues = [...(this.idea()?.issues ?? []), issue];
    await this.patchLinks({ issues }, 'link the issue');
    this.issuePickOpen.set(false);
  }

  // ---------- drafts ----------

  protected async addDraft(): Promise<void> {
    const idea = this.idea();
    const title = this.newDraftTitle().trim();
    if (!idea || !title || this.addingDraft()) {
      return;
    }
    this.addingDraft.set(true);
    try {
      const draft = await this.ideas.createDraft(idea.number, { title });
      this.drafts.update((list) => [...list, draft]);
      this.newDraftTitle.set('');
    } catch (err) {
      await this.errors.report(err, 'add the draft issue');
    } finally {
      this.addingDraft.set(false);
    }
  }

  protected onDraftSaved(issue: IssueSummary): void {
    this.drafts.update((list) => list.map((d) => (d.number === issue.number ? issue : d)));
  }

  protected async deleteDraft(draft: IssueSummary): Promise<void> {
    try {
      await this.issueService.deleteIssue(draft.number);
      this.drafts.update((list) => list.filter((d) => d.number !== draft.number));
      this.errors.success(`Deleted draft #${draft.number}`);
    } catch (err) {
      await this.errors.report(err, 'delete the draft');
    }
  }

  protected async onCommitted(committed: IssueSummary[]): Promise<void> {
    this.errors.success(
      `Committed ${committed.map((i) => `#${i.number}`).join(', ')}`,
      'They are now in the Issues list and on the board.',
    );
    const number = this.idea()?.number;
    if (number !== undefined) {
      await this.load(number);
    }
  }

  // ---------- edit mode ----------

  protected startEdit(): void {
    const idea = this.idea();
    if (!idea) {
      return;
    }
    this.form.reset({
      title: idea.title,
      status: idea.status,
      roadmapItem: idea.roadmapItem ?? null,
      issues: [...idea.issues],
      labels: [...idea.labels],
      body: idea.body,
    });
    void this.loadOpenIssues();
    this.mode.set('edit');
  }

  protected cancelEdit(): void {
    this.attachmentsEditor()?.reset();
    if (this.isNew()) {
      void this.router.navigate(['/ideas']);
      return;
    }
    this.mode.set('view');
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.errors.info('Check the form', 'The idea needs a title of at most 256 characters.');
      return;
    }
    const value = this.form.getRawValue();
    const request = {
      title: value.title.trim(),
      body: value.body,
      status: value.status,
      labels: value.labels,
      issues: value.issues,
    };
    this.saving.set(true);
    try {
      const current = this.idea();
      const saved = current
        ? await this.ideas.updateIdea(current.number, {
            ...request,
            roadmapItem: value.roadmapItem,
          })
        : await this.ideas.createIdea({ ...request, roadmapItem: value.roadmapItem ?? undefined });
      await this.attachmentsEditor()?.applyChanges(saved.number);
      this.errors.success(current ? 'Idea saved' : `Created idea #${saved.number}`);
      if (current) {
        this.mode.set('view');
        await this.load(saved.number);
      } else {
        await this.router.navigate(['/ideas', saved.number], { replaceUrl: true });
      }
    } catch (err) {
      await this.errors.report(err, 'save the idea');
    } finally {
      this.saving.set(false);
    }
  }

  // ---------- loading ----------

  private async open(number: string | undefined): Promise<void> {
    if (number === undefined) {
      this.idea.set(undefined);
      this.drafts.set([]);
      this.attachments.set([]);
      this.linkedIssues.set([]);
      this.form.reset({
        title: '',
        status: IdeaStatus.Draft,
        roadmapItem: null,
        issues: [],
        labels: [],
        body: NEW_IDEA_BODY,
      });
      this.mode.set('create');
      void this.loadOpenIssues();
      return;
    }
    this.mode.set('view');
    await this.load(Number(number));
  }

  private async load(number: number): Promise<void> {
    this.loading.set(true);
    try {
      const [idea, drafts, attachments] = await Promise.all([
        this.ideas.getIdea(number),
        this.ideas.listDrafts(number),
        this.ideas.listAttachments(number),
      ]);
      this.idea.set(idea);
      this.drafts.set(drafts);
      this.attachments.set(attachments);
      this.linkedIssues.set(await this.fetchIssues(idea.issues));
    } catch (err) {
      const failure = await this.errors.report(err, 'load the idea');
      if (failure.status === 404) {
        await this.router.navigate(['/ideas']);
      }
    } finally {
      this.loading.set(false);
    }
  }

  /** Each linked issue's title; one that cannot be read shows as its number only. */
  private async fetchIssues(numbers: number[]): Promise<IssueSummary[]> {
    const results = await Promise.allSettled(numbers.map((n) => this.issueService.getIssue(n)));
    return results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  }

  private async loadOpenIssues(): Promise<void> {
    if (this.openIssues() !== undefined) {
      return;
    }
    try {
      this.openIssues.set(await this.issueService.listIssues({ status: IssueStatusFilter.Open }));
    } catch (err) {
      await this.errors.report(err, 'load the issues to link');
    }
  }

  private async patchLinks(
    request: { roadmapItem?: number; issues?: number[] },
    action: string,
  ): Promise<void> {
    const idea = this.idea();
    if (!idea) {
      return;
    }
    this.linking.set(true);
    try {
      await this.ideas.updateIdea(idea.number, request);
      await this.load(idea.number);
      this.errors.success('Linked');
    } catch (err) {
      await this.errors.report(err, action);
    } finally {
      this.linking.set(false);
    }
  }

  private async createIssueFromIdea(): Promise<void> {
    const idea = this.idea();
    if (!idea) {
      return;
    }
    await this.router.navigate(['/issues/new'], {
      queryParams: { idea: idea.number, roadmapItem: idea.roadmapItem ?? null, title: idea.title },
    });
  }

  private async delete(number: number): Promise<void> {
    try {
      await this.ideas.deleteIdea(number);
      this.errors.success('Idea deleted');
      await this.router.navigate(['/ideas']);
    } catch (err) {
      await this.errors.report(err, 'delete the idea');
    }
  }
}
