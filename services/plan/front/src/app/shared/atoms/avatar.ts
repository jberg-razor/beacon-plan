// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import type { Person } from '@api-client';

/** A person's GitHub avatar, their initials if it fails to load, or a dashed "unassigned". */
@Component({
  selector: 'app-avatar',
  templateUrl: './avatar.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Avatar {
  public readonly person = input<Person | undefined>(undefined);
  public readonly emptyTitle = input<string>('Unassigned');

  protected readonly failed = signal(false);
  protected readonly initials = computed(() => {
    const p = this.person();
    const source = p?.name?.trim() || p?.login || '';
    const parts = source.split(/[\s._-]+/).filter(Boolean);
    return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
  });
}
