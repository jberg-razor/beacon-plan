// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { Comment } from '@api-client';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';

import { ErrorService } from '../../core/errors';
import { CommentService } from '../../domain/comment.service';
import { AgePipe } from '../atoms/age.pipe';
import { Avatar } from '../atoms/avatar';
import { MarkdownView } from '../markdown/markdown-view';

/** The comments on any record, oldest first, with a box to add one. */
@Component({
  selector: 'app-discussion',
  imports: [FormsModule, ButtonModule, TextareaModule, Avatar, MarkdownView, AgePipe],
  templateUrl: './discussion.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Discussion {
  private readonly comments = inject(CommentService);
  private readonly errors = inject(ErrorService);

  public readonly number = input.required<number>();

  protected readonly list = signal<Comment[]>([]);
  protected readonly loading = signal(true);
  protected readonly draft = signal('');
  protected readonly posting = signal(false);

  public constructor() {
    effect(() => {
      void this.load(this.number());
    });
  }

  protected async post(): Promise<void> {
    const body = this.draft().trim();
    if (!body || this.posting()) {
      return;
    }
    this.posting.set(true);
    try {
      const comment = await this.comments.addComment(this.number(), body);
      this.list.update((list) => [...list, comment]);
      this.draft.set('');
    } catch (err) {
      await this.errors.report(err, 'add the comment');
    } finally {
      this.posting.set(false);
    }
  }

  /** Ctrl+Enter (or Cmd+Enter) posts, as on GitHub. */
  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      void this.post();
    }
  }

  private async load(number: number): Promise<void> {
    this.loading.set(true);
    try {
      this.list.set(await this.comments.listComments(number));
    } catch (err) {
      await this.errors.report(err, 'load the discussion');
    } finally {
      this.loading.set(false);
    }
  }
}
