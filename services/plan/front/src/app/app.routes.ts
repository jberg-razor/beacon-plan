// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import type { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'ideas' },
  {
    path: 'ideas',
    title: 'Ideas · Beacon Plan',
    loadComponent: () => import('./pages/ideas/ideas-page').then((m) => m.IdeasPage),
  },
  {
    path: 'ideas/new',
    title: 'New Idea · Beacon Plan',
    loadComponent: () => import('./pages/ideas/idea-page').then((m) => m.IdeaPage),
  },
  {
    path: 'ideas/:number',
    title: 'Idea · Beacon Plan',
    loadComponent: () => import('./pages/ideas/idea-page').then((m) => m.IdeaPage),
  },
  {
    path: 'roadmap',
    title: 'Roadmap · Beacon Plan',
    loadComponent: () => import('./pages/roadmap/roadmap-page').then((m) => m.RoadmapPage),
  },
  {
    path: 'roadmap/new',
    title: 'New Roadmap Item · Beacon Plan',
    loadComponent: () => import('./pages/roadmap/roadmap-item-page').then((m) => m.RoadmapItemPage),
  },
  {
    path: 'roadmap/:number',
    title: 'Roadmap Item · Beacon Plan',
    loadComponent: () => import('./pages/roadmap/roadmap-item-page').then((m) => m.RoadmapItemPage),
  },
  {
    path: 'issues',
    title: 'Issues · Beacon Plan',
    loadComponent: () => import('./pages/issues/issues-page').then((m) => m.IssuesPage),
  },
  {
    path: 'issues/new',
    title: 'New Issue · Beacon Plan',
    loadComponent: () => import('./pages/issues/issue-page').then((m) => m.IssuePage),
  },
  {
    path: 'issues/:number',
    title: 'Issue · Beacon Plan',
    loadComponent: () => import('./pages/issues/issue-page').then((m) => m.IssuePage),
  },
  {
    path: 'board',
    title: 'Board · Beacon Plan',
    loadComponent: () => import('./pages/board/board-page').then((m) => m.BoardPage),
  },
  { path: '**', redirectTo: 'ideas' },
];
