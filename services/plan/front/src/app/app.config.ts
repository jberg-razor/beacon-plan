// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import type { ApplicationConfig } from '@angular/core';
import {
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';

import { routes } from './app.routes';
import { provideApiClients } from './core/api';
import { ThemeService } from './core/theme.service';
import { BeaconPreset } from './core/theme-preset';
import { IssueService } from './domain/issue.service';
import { PlanService } from './domain/plan.service';
import { RoadmapService } from './domain/roadmap.service';

/** Who we are and the roadmap (sidebar, pickers) load in the background; pages load the rest. */
function loadPlan(): void {
  inject(ThemeService);
  const plan = inject(PlanService);
  const roadmap = inject(RoadmapService);
  const issues = inject(IssueService);
  void roadmap.loadItems().catch(() => undefined);
  void plan.load().then(() => issues.refreshMyCount());
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes, withComponentInputBinding()),
    providePrimeNG({
      theme: {
        preset: BeaconPreset,
        options: { darkModeSelector: '.app-dark', cssLayer: false },
      },
      ripple: false,
    }),
    MessageService,
    ConfirmationService,
    provideApiClients(),
    provideAppInitializer(loadPlan),
  ],
};
