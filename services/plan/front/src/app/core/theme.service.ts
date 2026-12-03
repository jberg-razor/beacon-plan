// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { DOCUMENT, inject, Injectable, signal } from '@angular/core';

const STORAGE_KEY = 'bp-theme';

/** Light by default; dark mode is the `.app-dark` class on <html>, which PrimeNG also keys on. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  public readonly dark = signal(false);

  public constructor() {
    this.apply(this.document.defaultView?.localStorage.getItem(STORAGE_KEY) === 'dark');
  }

  public toggle(): void {
    this.apply(!this.dark());
    this.document.defaultView?.localStorage.setItem(STORAGE_KEY, this.dark() ? 'dark' : 'light');
  }

  private apply(dark: boolean): void {
    this.dark.set(dark);
    this.document.documentElement.classList.toggle('app-dark', dark);
  }
}
