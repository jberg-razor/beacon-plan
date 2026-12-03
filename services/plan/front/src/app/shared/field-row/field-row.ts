// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** A labeled row of a record page: the label is 160px wide and muted. */
@Component({
  selector: 'app-field-row',
  templateUrl: './field-row.html',
  host: { class: 'field-row' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FieldRow {
  public readonly label = input.required<string>();
  public readonly required = input<boolean>(false);
  /** Ties the label to its input for screen readers. */
  public readonly for = input<string | undefined>(undefined);
}
