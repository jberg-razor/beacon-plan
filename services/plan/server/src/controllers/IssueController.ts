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
  Query,
  Request,
  Route,
  Security,
  SuccessResponse,
  Tags,
} from 'tsoa';

import type {
  CreateIssueRequest,
  DraftsFilter,
  Issue,
  IssueSort,
  IssueStatusFilter,
  IssueSummary,
  UpdateIssueRequest,
} from '../dto/Issue.js';
import { getUser } from '../lib/auth/User.js';
import type { IssueService } from '../services/IssueService.js';

@Route('api/issues')
@Tags('Issues')
@Security('gh')
export class IssueController extends Controller {
  public constructor(private readonly issueService: IssueService) {
    super();
  }

  /**
   * Work issues; ideas and roadmap items are left out.
   * @param q Case-insensitive text to find in the title or body.
   * @maxLength q 200
   * @param status `open` (default), `all`, or one status.
   * @param assignee A login, or `none` for unassigned issues.
   * @param roadmapItem A roadmap item number, or `none` for issues without one.
   * @pattern roadmapItem ^(\d+|none)$
   * @param drafts `hide` (default), `include`, or `only` draft issues.
   */
  @Get('')
  public async listIssues(
    @Query() q?: string,
    @Query() status?: IssueStatusFilter,
    @Query() assignee?: string,
    @Query() roadmapItem?: string,
    @Query() label?: string,
    @Query() drafts?: DraftsFilter,
    @Query() sort?: IssueSort,
  ): Promise<IssueSummary[]> {
    return await this.issueService.listIssues({
      q,
      status,
      assignee,
      roadmapItem,
      label,
      drafts,
      sort,
    });
  }

  @Post('')
  @SuccessResponse(201, 'Created')
  public async createIssue(
    @Request() req: ExRequest,
    @Body() body: CreateIssueRequest,
  ): Promise<Issue> {
    this.setStatus(201);
    return await this.issueService.createIssue(body, getUser(req));
  }

  /**
   * @isInt number
   * @minimum number 1
   */
  @Get('{number}')
  public async getIssue(@Path() number: number): Promise<Issue> {
    return await this.issueService.getIssue(number);
  }

  /**
   * @isInt number
   * @minimum number 1
   */
  @Patch('{number}')
  public async updateIssue(
    @Request() req: ExRequest,
    @Path() number: number,
    @Body() body: UpdateIssueRequest,
  ): Promise<Issue> {
    return await this.issueService.updateIssue(number, body, getUser(req));
  }

  /**
   * Closes the issue as not planned, which hides it everywhere.
   * @isInt number
   * @minimum number 1
   */
  @Delete('{number}')
  @SuccessResponse(204, 'Deleted')
  public async deleteIssue(@Request() req: ExRequest, @Path() number: number): Promise<void> {
    await this.issueService.deleteIssue(number, getUser(req));
    this.setStatus(204);
  }
}
