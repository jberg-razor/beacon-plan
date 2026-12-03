// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { ChangeDetectionStrategy, Component, input, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { MarkdownView } from './markdown-view';

/** BeaconAI's Write / Preview Markdown editor. */
@Component({
  selector: 'app-markdown-editor',
  imports: [FormsModule, MarkdownView],
  templateUrl: './markdown-editor.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MarkdownEditor {
  public readonly value = model<string>('');
  public readonly placeholder = input<string>('');
  public readonly ariaLabel = input<string>('Markdown');

  protected readonly tab = signal<'write' | 'preview'>('write');
}
