// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import type { PipeTransform } from '@angular/core';
import { Pipe } from '@angular/core';

import { formatAge, formatDate } from '../../domain/format';

/** `5m`, `3h`, `2d`, then `Nov 24`. */
@Pipe({ name: 'age' })
export class AgePipe implements PipeTransform {
  public transform(iso: string | undefined): string {
    return iso ? formatAge(iso) : '';
  }
}

/** `Nov 24`, with the year when it is not this one. */
@Pipe({ name: 'shortDate' })
export class ShortDatePipe implements PipeTransform {
  public transform(iso: string | undefined): string {
    return iso ? formatDate(iso) : '';
  }
}
