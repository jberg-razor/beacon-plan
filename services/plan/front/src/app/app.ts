// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';

import { Sidebar } from './layout/sidebar';

const COLLAPSED_KEY = 'bp-sidebar-collapsed';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Sidebar, ButtonModule, TooltipModule, ToastModule, ConfirmDialogModule],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly collapsed = signal(localStorage.getItem(COLLAPSED_KEY) === '1');

  protected setCollapsed(collapsed: boolean): void {
    this.collapsed.set(collapsed);
    localStorage.setItem(COLLAPSED_KEY, collapsed ? '1' : '0');
  }
}
