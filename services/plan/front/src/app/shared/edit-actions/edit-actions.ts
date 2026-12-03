// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';

export type RecordMode = 'view' | 'edit' | 'create';

/** Record page actions. View: [delete] [extras] [Edit]. Edit: [Cancel] [Save or Create]. */
@Component({
  selector: 'app-edit-actions',
  imports: [ButtonModule, TooltipModule],
  templateUrl: './edit-actions.html',
  host: { class: 'edit-actions' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EditActions {
  public readonly mode = input.required<RecordMode>();
  /** Disables Save while a save runs; an invalid form never disables it. */
  public readonly saving = input<boolean>(false);
  public readonly deleteLabel = input<string>('Delete');

  public readonly startEdit = output();
  public readonly cancelEdit = output();
  public readonly save = output();
  public readonly remove = output();
}
