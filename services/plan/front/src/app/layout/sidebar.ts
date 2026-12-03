// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import type { MenuItem } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { MenuModule } from 'primeng/menu';
import { TooltipModule } from 'primeng/tooltip';

import { ThemeService } from '../core/theme.service';
import { IssueService } from '../domain/issue.service';
import { PlanService } from '../domain/plan.service';
import { RoadmapService } from '../domain/roadmap.service';

interface NavItem {
  path: string;
  icon: string;
  label: string;
}

/** BeaconAI's sidebar: logo, main nav, current priorities, my work, then the user menu. */
@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, ButtonModule, MenuModule, TooltipModule],
  templateUrl: './sidebar.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sidebar {
  private readonly theme = inject(ThemeService);
  private readonly plan = inject(PlanService);
  private readonly roadmap = inject(RoadmapService);
  private readonly issues = inject(IssueService);

  public readonly collapse = output();

  protected readonly nav: NavItem[] = [
    { path: '/ideas', icon: 'bi-lightbulb', label: 'Ideas' },
    { path: '/roadmap', icon: 'bi-signpost-2', label: 'Roadmap' },
    { path: '/issues', icon: 'bi-list-task', label: 'Issues' },
    { path: '/board', icon: 'bi-kanban', label: 'Board' },
  ];
  protected readonly dark = this.theme.dark;
  protected readonly me = this.plan.me;
  protected readonly currentPriorities = this.roadmap.currentPriorities;
  protected readonly myOpenIssueCount = this.issues.myOpenIssueCount;

  protected readonly userMenu = computed<MenuItem[]>(() => {
    const repo = this.plan.meta()?.repo;
    const items: MenuItem[] = [
      {
        label: this.dark() ? 'Light mode' : 'Dark mode',
        icon: 'bi bi-circle-half',
        command: () => this.theme.toggle(),
      },
    ];
    if (repo) {
      items.push({
        label: `GitHub: ${repo}`,
        icon: 'bi bi-github',
        url: `https://github.com/${repo}`,
        target: '_blank',
      });
    }
    return items;
  });
}
