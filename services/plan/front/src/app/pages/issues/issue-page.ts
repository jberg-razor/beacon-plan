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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { IdeaSummary, Issue, IssueSummary } from '@api-client';
import { IssueStatus, IssueStatusFilter, Priority } from '@api-client';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';

import { ErrorService } from '../../core/errors';
import { required } from '../../core/validators';
import { IdeaService } from '../../domain/idea.service';
import { IssueService } from '../../domain/issue.service';
import type { Option } from '../../domain/labels';
import { ISSUE_STATUS_META, PRIORITY_META, toOptions } from '../../domain/labels';
import { PlanService } from '../../domain/plan.service';
import { tryNumberParam } from '../../domain/query-params';
import { RoadmapService } from '../../domain/roadmap.service';
import { Avatar } from '../../shared/atoms/avatar';
import { LabelTags } from '../../shared/atoms/label-tags';
import { StatusIcon } from '../../shared/atoms/status-icon';
import { Discussion } from '../../shared/discussion/discussion';
import type { RecordMode } from '../../shared/edit-actions/edit-actions';
import { EditActions } from '../../shared/edit-actions/edit-actions';
import { FieldRow } from '../../shared/field-row/field-row';
import { MarkdownEditor } from '../../shared/markdown/markdown-editor';
import { MarkdownView } from '../../shared/markdown/markdown-view';

@Component({
  selector: 'app-issue-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    ButtonModule,
    InputTextModule,
    MultiSelectModule,
    SelectModule,
    TagModule,
    Avatar,
    Discussion,
    EditActions,
    FieldRow,
    LabelTags,
    MarkdownEditor,
    MarkdownView,
    StatusIcon,
  ],
  templateUrl: './issue-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IssuePage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly confirm = inject(ConfirmationService);
  private readonly errors = inject(ErrorService);
  private readonly issues = inject(IssueService);
  private readonly ideaService = inject(IdeaService);
  private readonly roadmap = inject(RoadmapService);
  private readonly plan = inject(PlanService);

  /** The route's :number; absent on /issues/new. */
  public readonly number = input<string | undefined>(undefined);

  protected readonly STATUS = ISSUE_STATUS_META;
  protected readonly PRIORITY = PRIORITY_META;

  protected readonly mode = signal<RecordMode>('view');
  protected readonly issue = signal<Issue | undefined>(undefined);
  protected readonly idea = signal<IdeaSummary | undefined>(undefined);
  protected readonly blockers = signal<IssueSummary[]>([]);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  /** Pickers for the edit form, loaded on demand. */
  protected readonly ideaChoices = signal<IdeaSummary[]>([]);
  protected readonly issueChoices = signal<IssueSummary[]>([]);

  protected readonly form = this.fb.group({
    title: ['', [required, Validators.maxLength(256)]],
    status: [IssueStatus.Triage as IssueStatus],
    priority: [Priority.None as Priority],
    assignee: [null as string | null],
    labels: [[] as string[]],
    roadmapItem: [null as number | null],
    idea: [null as number | null],
    blockedBy: [[] as number[]],
    body: ['', Validators.maxLength(65536)],
  });

  protected readonly isNew = computed(() => this.number() === undefined);
  protected readonly doneSubIssues = computed(
    () => this.issue()?.subIssues.filter((s) => s.status === IssueStatus.Done).length ?? 0,
  );
  protected readonly blocked = computed(() =>
    this.blockers().some((b) => b.status !== IssueStatus.Done),
  );
  protected readonly statusOptions = toOptions(ISSUE_STATUS_META);
  protected readonly priorityOptions = toOptions(PRIORITY_META);
  protected readonly assigneeOptions = computed<Option<string | null>[]>(() => [
    { value: null, label: 'Unassigned' },
    ...this.plan.people().map((p) => ({ value: p.login, label: `@${p.login}` })),
  ]);
  protected readonly labelOptions = computed(() => {
    const names = new Set([
      ...this.plan.labels().map((l) => l.name),
      ...(this.issue()?.labels ?? []),
    ]);
    return [...names].sort();
  });
  protected readonly roadmapOptions = computed<Option<number | null>[]>(() => [
    { value: null, label: 'None' },
    ...this.roadmap.items().map((i) => ({ value: i.number, label: i.title })),
  ]);
  protected readonly ideaOptions = computed<Option<number | null>[]>(() => {
    const ideas = new Map(this.ideaChoices().map((i) => [i.number, i.title]));
    const current = this.idea();
    if (current) {
      ideas.set(current.number, current.title);
    }
    return [
      { value: null, label: 'None' },
      ...[...ideas].map(([value, title]) => ({ value, label: `#${value} ${title}` })),
    ];
  });
  protected readonly blockerOptions = computed<Option<number>[]>(() => {
    const own = this.issue()?.number;
    const byNumber = new Map<number, string>();
    [...this.issueChoices(), ...this.blockers()].forEach((i) => byNumber.set(i.number, i.title));
    return [...byNumber]
      .filter(([n]) => n !== own)
      .sort(([a], [b]) => b - a)
      .map(([value, title]) => ({ value, label: `#${value} ${title}` }));
  });

  public constructor() {
    effect(() => {
      const number = this.number();
      untracked(() => void this.open(number));
    });
  }

  protected roadmapTitle(number: number | undefined): string | undefined {
    return this.roadmap.title(number);
  }

  protected blockerTitle(number: number): string {
    return this.blockers().find((b) => b.number === number)?.title ?? '';
  }

  protected startEdit(): void {
    const issue = this.issue();
    if (!issue) {
      return;
    }
    this.form.reset({
      title: issue.title,
      status: issue.status,
      priority: issue.priority,
      assignee: issue.assignee?.login ?? null,
      labels: [...issue.labels],
      roadmapItem: issue.roadmapItem ?? null,
      idea: issue.idea ?? null,
      blockedBy: [...issue.blockedBy],
      body: issue.body,
    });
    void this.loadChoices();
    this.mode.set('edit');
  }

  protected cancelEdit(): void {
    if (this.isNew()) {
      void this.router.navigate(['/issues']);
      return;
    }
    this.mode.set('view');
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.errors.info('Check the form', 'The issue needs a title of at most 256 characters.');
      return;
    }
    const v = this.form.getRawValue();
    const fields = {
      title: v.title.trim(),
      body: v.body,
      status: v.status,
      priority: v.priority,
      labels: v.labels,
      blockedBy: v.blockedBy,
    };
    this.saving.set(true);
    try {
      const current = this.issue();
      const saved = current
        ? await this.issues.updateIssue(current.number, {
            ...fields,
            assignee: v.assignee,
            roadmapItem: v.roadmapItem,
            idea: v.idea,
          })
        : await this.issues.createIssue({
            ...fields,
            assignee: v.assignee ?? undefined,
            roadmapItem: v.roadmapItem ?? undefined,
            idea: v.idea ?? undefined,
          });
      if (current?.roadmapItem !== v.roadmapItem) {
        void this.roadmap.loadItems().catch(() => undefined);
      }
      this.errors.success(current ? 'Issue saved' : `Created issue #${saved.number}`);
      if (current) {
        this.mode.set('view');
        await this.load(saved.number);
      } else {
        await this.router.navigate(['/issues', saved.number], { replaceUrl: true });
      }
    } catch (err) {
      await this.errors.report(err, 'save the issue');
    } finally {
      this.saving.set(false);
    }
  }

  protected askDelete(): void {
    const issue = this.issue();
    if (!issue) {
      return;
    }
    this.confirm.confirm({
      header: 'Delete issue',
      message: `Delete #${issue.number} "${issue.title}"? It is closed as not planned on GitHub.`,
      icon: 'bi bi-exclamation-triangle',
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { text: true, severity: 'secondary' },
      accept: () => void this.delete(issue.number),
    });
  }

  private async open(number: string | undefined): Promise<void> {
    if (number === undefined) {
      // "Add Issue" on a roadmap item and "Create an issue" on an idea prefill these.
      const params = this.route.snapshot.queryParamMap;
      this.issue.set(undefined);
      this.idea.set(undefined);
      this.blockers.set([]);
      this.form.reset({
        title: params.get('title') ?? '',
        status: IssueStatus.Triage,
        priority: Priority.None,
        assignee: null,
        labels: [],
        roadmapItem: tryNumberParam(params, 'roadmapItem') ?? null,
        idea: tryNumberParam(params, 'idea') ?? null,
        blockedBy: [],
        body: '',
      });
      this.mode.set('create');
      void this.loadChoices();
      return;
    }
    this.mode.set('view');
    await this.load(Number(number));
  }

  private async load(number: number): Promise<void> {
    this.loading.set(true);
    try {
      const issue = await this.issues.getIssue(number);
      this.issue.set(issue);
      const [idea, blockers] = await Promise.all([
        issue.idea === undefined
          ? Promise.resolve(undefined)
          : this.ideaService.getIdea(issue.idea).catch(() => undefined),
        Promise.allSettled(issue.blockedBy.map((n) => this.issues.getIssue(n))),
      ]);
      this.idea.set(idea);
      this.blockers.set(blockers.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : [])));
    } catch (err) {
      const failure = await this.errors.report(err, 'load the issue');
      if (failure.status === 404) {
        await this.router.navigate(['/issues']);
      }
    } finally {
      this.loading.set(false);
    }
  }

  private async loadChoices(): Promise<void> {
    if (this.ideaChoices().length && this.issueChoices().length) {
      return;
    }
    try {
      const [ideas, issues] = await Promise.all([
        this.ideaService.listIdeas({}),
        this.issues.listIssues({ status: IssueStatusFilter.Open }),
      ]);
      this.ideaChoices.set(ideas);
      this.issueChoices.set(issues);
    } catch (err) {
      await this.errors.report(err, 'load the ideas and issues to pick from');
    }
  }

  private async delete(number: number): Promise<void> {
    try {
      await this.issues.deleteIssue(number);
      this.errors.success('Issue deleted');
      await this.router.navigate(['/issues']);
    } catch (err) {
      await this.errors.report(err, 'delete the issue');
    }
  }
}
