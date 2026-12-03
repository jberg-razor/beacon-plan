// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ButtonModule } from 'primeng/button';

import { fileFormat, formatSize } from '../../domain/format';

/** BeaconAI's file attachment card: an optional thumbnail, the name, then format and size. */
@Component({
  selector: 'app-file-attachment-card',
  imports: [ButtonModule],
  templateUrl: './file-card.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FileAttachmentCard {
  public readonly name = input.required<string>();
  public readonly size = input.required<number>();
  public readonly image = input<boolean>(false);
  /** Where the card links to; a pending upload has none. */
  public readonly href = input<string | undefined>(undefined);
  /** Shown as the thumbnail of an image: the download URL or a local object URL. */
  public readonly thumbUrl = input<string | undefined>(undefined);
  public readonly removable = input<boolean>(false);
  public readonly pending = input<boolean>(false);

  public readonly remove = output();

  protected readonly meta = computed(
    () => `${fileFormat(this.name())} · ${formatSize(this.size())}`,
  );
  protected readonly icon = computed(() =>
    this.image() ? 'bi-file-earmark-image' : 'bi-file-earmark',
  );
}
