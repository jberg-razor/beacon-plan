// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { IssueStatus } from '@api-client';

import { ISSUE_STATUS_META } from '../../domain/labels';

/** The work status icon; a draft issue shows a pencil instead. */
@Component({
  selector: 'app-status-icon',
  template: `<i [class]="iconClass()" [title]="title()"></i>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusIcon {
  public readonly status = input.required<IssueStatus>();
  public readonly draft = input<boolean>(false);

  protected readonly iconClass = computed(() =>
    this.draft()
      ? 'bi bi-pencil-square status-icon draft'
      : `bi ${ISSUE_STATUS_META[this.status()].icon} status-icon ${this.status()}`,
  );
  protected readonly title = computed(() =>
    this.draft() ? 'Draft issue' : ISSUE_STATUS_META[this.status()].label,
  );
}
