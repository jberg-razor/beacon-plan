// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TagModule } from 'primeng/tag';

/** A person's labels on a record, as secondary tags. */
@Component({
  selector: 'app-label-tags',
  imports: [TagModule],
  template: `@for (label of labels(); track label) {
    <p-tag severity="secondary" [value]="label" />
  }`,
  host: { class: 'label-tags' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LabelTags {
  public readonly labels = input<string[]>([]);
}
