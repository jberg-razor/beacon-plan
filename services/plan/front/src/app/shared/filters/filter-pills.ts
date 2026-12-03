// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export interface FilterPill {
  key: string;
  label: string;
}

/** The non-default filters of a list, each with a button that clears it. */
@Component({
  selector: 'app-filter-pills',
  templateUrl: './filter-pills.html',
  host: { class: 'filter-pills' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilterPills {
  public readonly pills = input<FilterPill[]>([]);
  public readonly clear = output<string>();
}
