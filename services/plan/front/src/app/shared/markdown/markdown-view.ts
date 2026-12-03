// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  inject,
  input,
} from '@angular/core';

import { ThemeService } from '../../core/theme.service';
import { renderMarkdown } from './markdown';

/** Renders Markdown with inline Mermaid diagrams, redrawn when the theme changes. */
@Component({
  selector: 'app-markdown-view',
  template: '',
  host: { class: 'markdown' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MarkdownView {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly theme = inject(ThemeService);
  /** Drops a draw that a newer render has replaced. */
  private runs = 0;

  public readonly markdown = input<string>('');
  public readonly emptyText = input<string>('');

  public constructor() {
    effect(() => {
      const source = this.markdown().trim();
      const dark = this.theme.dark();
      const element = this.host.nativeElement;
      // Sanitized by DOMPurify in renderMarkdown, so writing it directly is safe.
      element.innerHTML = source
        ? renderMarkdown(source)
        : `<span class="muted">${this.emptyText()}</span>`;
      void this.drawDiagrams(element, dark);
    });
  }

  private async drawDiagrams(element: HTMLElement, dark: boolean): Promise<void> {
    const nodes = Array.from(element.querySelectorAll<HTMLElement>('pre.mermaid'));
    if (nodes.length === 0) {
      return;
    }
    const run = ++this.runs;
    const { default: mermaid } = await import('mermaid');
    if (run !== this.runs || !nodes.every((node) => node.isConnected)) {
      return;
    }
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: dark ? 'dark' : 'neutral',
    });
    try {
      await mermaid.run({ nodes, suppressErrors: true });
    } catch (err) {
      console.warn('Mermaid could not draw a diagram', err);
    }
  }
}
