// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import type { OnDestroy } from '@angular/core';
import { ChangeDetectionStrategy, Component, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';

const DEBOUNCE_MS = 300;

/** The list toolbar's search: emits after a pause in typing, or at once on Enter. */
@Component({
  selector: 'app-search-box',
  imports: [FormsModule, ButtonModule, InputGroupModule, InputGroupAddonModule, InputTextModule],
  templateUrl: './search-box.html',
  host: { class: 'search-box' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchBox implements OnDestroy {
  public readonly value = input<string>('');
  public readonly placeholder = input<string>('Search...');
  public readonly queryChange = output<string>();

  protected readonly text = signal('');
  private timer: ReturnType<typeof setTimeout> | undefined;

  public constructor() {
    // Follows the URL (back button, cleared pill) without fighting the user's typing.
    effect(() => {
      this.text.set(this.value());
    });
  }

  public ngOnDestroy(): void {
    clearTimeout(this.timer);
  }

  protected onInput(text: string): void {
    this.text.set(text);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.emit(), DEBOUNCE_MS);
  }

  protected emit(): void {
    clearTimeout(this.timer);
    const text = this.text().trim();
    if (text !== this.value()) {
      this.queryChange.emit(text);
    }
  }
}
