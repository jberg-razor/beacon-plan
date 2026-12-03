// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';

import type { Option } from '../../domain/labels';

/** A small dialog that picks one record from a searchable list, such as "Link to an issue". */
@Component({
  selector: 'app-pick-dialog',
  imports: [FormsModule, ButtonModule, DialogModule, SelectModule],
  templateUrl: './pick-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PickDialog {
  public readonly visible = model<boolean>(false);
  public readonly header = input.required<string>();
  public readonly placeholder = input<string>('Choose...');
  public readonly hint = input<string>('');
  public readonly actionLabel = input<string>('Link');
  public readonly options = input<Option<number>[]>([]);
  public readonly loading = input<boolean>(false);
  public readonly saving = input<boolean>(false);
  public readonly picked = output<number>();

  protected readonly choice = signal<number | null>(null);

  public constructor() {
    effect(() => {
      if (this.visible()) {
        this.choice.set(null);
      }
    });
  }

  protected confirm(): void {
    const choice = this.choice();
    if (choice !== null) {
      this.picked.emit(choice);
    }
  }
}
