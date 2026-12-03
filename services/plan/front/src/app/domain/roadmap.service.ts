// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { computed, inject, Injectable } from '@angular/core';
import type {
  CreateRoadmapItemRequest,
  IssueSummary,
  RoadmapItem,
  RoadmapItemSummary,
  UpdateRoadmapItemRequest,
} from '@api-client';
import { Horizon, RoadmapApi } from '@api-client';

import { filterArraySignal } from '../core/array-signals';
import { StateService } from '../core/state.service';

@Injectable({ providedIn: 'root' })
export class RoadmapService {
  private readonly api = inject(RoadmapApi);
  private readonly state = inject(StateService);

  /** The whole roadmap in rank order. */
  public readonly items = this.state.roadmapItems.asReadonly();
  public readonly currentPriorities = computed(() =>
    this.items().filter((item) => item.horizon === Horizon.Now),
  );

  public async loadItems(): Promise<RoadmapItemSummary[]> {
    const items = await this.api.listRoadmapItems();
    this.state.roadmapItems.set(items);
    return items;
  }

  public title(number: number | undefined): string | undefined {
    return number == null ? undefined : this.items().find((i) => i.number === number)?.title;
  }

  public async getItem(number: number): Promise<RoadmapItem> {
    return await this.api.getRoadmapItem({ number });
  }

  public async listItemIssues(number: number): Promise<IssueSummary[]> {
    return await this.api.listRoadmapItemIssues({ number });
  }

  public async createItem(request: CreateRoadmapItemRequest): Promise<RoadmapItem> {
    const item = await this.api.createRoadmapItem({ createRoadmapItemRequest: request });
    await this.loadItems();
    return item;
  }

  public async updateItem(number: number, request: UpdateRoadmapItemRequest): Promise<RoadmapItem> {
    const item = await this.api.updateRoadmapItem({
      number,
      updateRoadmapItemRequest: request,
    });
    await this.loadItems();
    return item;
  }

  public async deleteItem(number: number): Promise<void> {
    await this.api.deleteRoadmapItem({ number });
    filterArraySignal(this.state.roadmapItems, (item) => item.number !== number);
  }

  /**
   * Shows the new order at once, then saves the horizon (when it changed) and the full order.
   * A 409 means someone else reranked first; the caller reports it and reloads.
   */
  public async move(
    reordered: RoadmapItemSummary[],
    moved: number,
    horizonChanged: boolean,
  ): Promise<void> {
    this.state.roadmapItems.set(reordered);
    const item = reordered.find((i) => i.number === moved);
    if (horizonChanged && item) {
      await this.api.updateRoadmapItem({
        number: moved,
        updateRoadmapItemRequest: { horizon: item.horizon },
      });
    }
    const order = reordered.map((i) => i.number);
    const items = await this.api.rankRoadmapItems({ rankRoadmapItemsRequest: { order } });
    this.state.roadmapItems.set(items);
  }
}
