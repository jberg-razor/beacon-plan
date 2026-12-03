// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** A thin progress bar: closed sub-issues out of all of them. */
@Component({
  selector: 'app-progress',
  template: `<span class="progress-bar" [title]="title()"
    ><span [style.width.%]="percent()"></span
  ></span>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Progress {
  public readonly done = input.required<number>();
  public readonly total = input.required<number>();

  protected readonly percent = computed(() =>
    this.total() ? Math.round((this.done() / this.total()) * 100) : 0,
  );
  protected readonly title = computed(() => `${this.done()} of ${this.total()} issues closed`);
}
