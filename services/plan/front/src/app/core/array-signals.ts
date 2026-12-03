// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import type { WritableSignal } from '@angular/core';

export function pushArraySignal<T>(target: WritableSignal<T[]>, ...items: T[]): void {
  target.update((list) => [...list, ...items]);
}

/** Replaces every element that `match` selects with `next(element)`. */
export function updateArraySignal<T>(
  target: WritableSignal<T[]>,
  match: (item: T) => boolean,
  next: (item: T) => T,
): void {
  target.update((list) => list.map((item) => (match(item) ? next(item) : item)));
}

export function filterArraySignal<T>(
  target: WritableSignal<T[]>,
  keep: (item: T) => boolean,
): void {
  target.update((list) => list.filter(keep));
}
