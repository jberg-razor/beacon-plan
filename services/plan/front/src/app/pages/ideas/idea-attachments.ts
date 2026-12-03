// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import type { OnDestroy } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  HostListener,
  inject,
  input,
  signal,
} from '@angular/core';
import type { Attachment } from '@api-client';

import { attachmentUrl } from '../../core/api';
import { ErrorService } from '../../core/errors';
import { IdeaService } from '../../domain/idea.service';
import { FileAttachmentCard } from '../../shared/file-card/file-card';

const MAX_BYTES = 10 * 1024 * 1024;

interface PendingFile {
  file: File;
  /** A local object URL for an image thumbnail. */
  preview?: string;
}

/** An idea's attachments. In edit mode, adds and removals wait for Save, so Cancel drops them. */
@Component({
  selector: 'app-idea-attachments',
  imports: [FileAttachmentCard],
  templateUrl: './idea-attachments.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IdeaAttachments implements OnDestroy {
  private readonly ideas = inject(IdeaService);
  private readonly errors = inject(ErrorService);

  public readonly idea = input<number | undefined>(undefined);
  public readonly attachments = input<Attachment[]>([]);
  public readonly editing = input<boolean>(false);

  protected readonly pending = signal<PendingFile[]>([]);
  protected readonly removed = signal<ReadonlySet<string>>(new Set());
  protected readonly over = signal(false);
  protected readonly kept = computed(() =>
    this.attachments().filter((a) => !this.removed().has(a.name)),
  );

  public ngOnDestroy(): void {
    this.reset();
  }

  /** Paste a screenshot anywhere on the page while editing. */
  @HostListener('document:paste', ['$event'])
  protected onPaste(event: ClipboardEvent): void {
    const files = event.clipboardData?.files;
    if (this.editing() && files?.length) {
      event.preventDefault();
      this.add(Array.from(files), true);
    }
  }

  public hasChanges(): boolean {
    return this.pending().length > 0 || this.removed().size > 0;
  }

  public reset(): void {
    this.pending().forEach((p) => p.preview && URL.revokeObjectURL(p.preview));
    this.pending.set([]);
    this.removed.set(new Set());
  }

  /** Uploads and deletes what the edit queued; reports each failure and keeps going. */
  public async applyChanges(idea: number): Promise<void> {
    for (const name of this.removed()) {
      try {
        await this.ideas.deleteAttachment(idea, name);
      } catch (err) {
        await this.errors.report(err, `remove ${name}`);
      }
    }
    for (const { file } of this.pending()) {
      try {
        await this.ideas.uploadAttachment(idea, file);
      } catch (err) {
        await this.errors.report(err, `attach ${file.name}`);
      }
    }
    this.reset();
  }

  protected url(name: string): string | undefined {
    const idea = this.idea();
    return idea === undefined ? undefined : attachmentUrl(idea, name);
  }

  protected onPick(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.add(Array.from(input.files ?? []), false);
    input.value = '';
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.over.set(true);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.over.set(false);
    this.add(Array.from(event.dataTransfer?.files ?? []), false);
  }

  protected removeSaved(name: string): void {
    this.removed.set(new Set([...this.removed(), name]));
  }

  protected removePending(item: PendingFile): void {
    if (item.preview) {
      URL.revokeObjectURL(item.preview);
    }
    this.pending.update((list) => list.filter((p) => p !== item));
  }

  private add(files: File[], pasted: boolean): void {
    const taken = new Set([
      ...this.kept().map((a) => a.name),
      ...this.pending().map((p) => p.file.name),
    ]);
    const added: PendingFile[] = [];
    for (const original of files) {
      if (original.size > MAX_BYTES) {
        this.errors.info(`${original.name} is over 10 MB`, 'Attachments are limited to 10 MB.');
        continue;
      }
      // Pasted screenshots all arrive as image.png: give each its own name.
      const file = pasted
        ? renamed(original, `screenshot-${Date.now()}-${added.length}`)
        : original;
      if (taken.has(file.name)) {
        this.errors.info(`${file.name} is already attached`);
        continue;
      }
      taken.add(file.name);
      const preview = file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined;
      added.push({ file, preview });
    }
    this.pending.update((list) => [...list, ...added]);
  }
}

function renamed(file: File, base: string): File {
  const dot = file.name.lastIndexOf('.');
  const extension = dot > 0 ? file.name.slice(dot) : '.png';
  return new File([file], `${base}${extension}`, { type: file.type });
}
