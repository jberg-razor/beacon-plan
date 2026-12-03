// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import type { Request as ExRequest } from 'express';
import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Path,
  Post,
  Put,
  Query,
  Request,
  Route,
  Security,
  SuccessResponse,
  Tags,
} from 'tsoa';

import type { IssueSummary } from '../dto/Issue.js';
import type {
  CreateRoadmapItemRequest,
  RankRoadmapItemsRequest,
  RoadmapItem,
  RoadmapItemSummary,
  UpdateRoadmapItemRequest,
} from '../dto/RoadmapItem.js';
import { getUser } from '../lib/auth/User.js';
import type { RoadmapService } from '../services/RoadmapService.js';

@Route('api/roadmap-items')
@Tags('Roadmap')
@Security('gh')
export class RoadmapItemController extends Controller {
  public constructor(private readonly roadmapService: RoadmapService) {
    super();
  }

  /**
   * Roadmap items in rank order.
   * @param owner Only items owned by this login.
   */
  @Get('')
  public async listRoadmapItems(@Query() owner?: string): Promise<RoadmapItemSummary[]> {
    return await this.roadmapService.listRoadmapItems({ owner });
  }

  @Post('')
  @SuccessResponse(201, 'Created')
  public async createRoadmapItem(
    @Request() req: ExRequest,
    @Body() body: CreateRoadmapItemRequest,
  ): Promise<RoadmapItem> {
    this.setStatus(201);
    return await this.roadmapService.createRoadmapItem(body, getUser(req));
  }

  /** Reorders the roadmap. 409 when someone else reordered it first: reload and retry. */
  @Put('rank')
  public async rankRoadmapItems(
    @Request() req: ExRequest,
    @Body() body: RankRoadmapItemsRequest,
  ): Promise<RoadmapItemSummary[]> {
    return await this.roadmapService.rankRoadmapItems(body.order, getUser(req));
  }

  /**
   * @isInt number
   * @minimum number 1
   */
  @Get('{number}')
  public async getRoadmapItem(@Path() number: number): Promise<RoadmapItem> {
    return await this.roadmapService.getRoadmapItem(number);
  }

  /**
   * @isInt number
   * @minimum number 1
   */
  @Patch('{number}')
  public async updateRoadmapItem(
    @Request() req: ExRequest,
    @Path() number: number,
    @Body() body: UpdateRoadmapItemRequest,
  ): Promise<RoadmapItem> {
    return await this.roadmapService.updateRoadmapItem(number, body, getUser(req));
  }

  /**
   * @isInt number
   * @minimum number 1
   */
  @Delete('{number}')
  @SuccessResponse(204, 'Deleted')
  public async deleteRoadmapItem(@Request() req: ExRequest, @Path() number: number): Promise<void> {
    await this.roadmapService.deleteRoadmapItem(number, getUser(req));
    this.setStatus(204);
  }

  /**
   * The item's issues (its GitHub sub-issues).
   * @isInt number
   * @minimum number 1
   */
  @Get('{number}/issues')
  public async listRoadmapItemIssues(@Path() number: number): Promise<IssueSummary[]> {
    return await this.roadmapService.listRoadmapItemIssues(number);
  }
}
