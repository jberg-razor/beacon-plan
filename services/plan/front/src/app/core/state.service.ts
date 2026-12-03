// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { Injectable, signal } from '@angular/core';
import type { Meta, Person, RoadmapItemSummary } from '@api-client';

/** App-wide state. Only the domain services write to it; pages read what they expose. */
@Injectable({ providedIn: 'root' })
export class StateService {
  public readonly me = signal<Person | undefined>(undefined);
  public readonly meta = signal<Meta | undefined>(undefined);
  /** The whole roadmap in rank order: the sidebar, pickers and titles all read it. */
  public readonly roadmapItems = signal<RoadmapItemSummary[]>([]);
  /** Open issues assigned to the current user, for the sidebar badge. */
  public readonly myOpenIssueCount = signal<number | undefined>(undefined);
}
