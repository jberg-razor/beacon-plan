// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { BadgeModule } from 'primeng/badge';
import { ButtonModule } from 'primeng/button';
import { PopoverModule } from 'primeng/popover';

/** The Filter button of a list toolbar; the page projects its filter fields into the popover. */
@Component({
  selector: 'app-toolbar-filter',
  imports: [ButtonModule, PopoverModule, BadgeModule],
  templateUrl: './toolbar-filter.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToolbarFilter {
  public readonly title = input<string>('Filter');
  /** How many filters differ from the defaults. */
  public readonly active = input<number>(0);
}
