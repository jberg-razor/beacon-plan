// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import type { Request as ExRequest } from 'express';
import {
  Body,
  Controller,
  Get,
  Path,
  Post,
  Request,
  Route,
  Security,
  SuccessResponse,
  Tags,
} from 'tsoa';

import type { Comment, CreateCommentRequest } from '../dto/Comment.js';
import { getUser } from '../lib/auth/User.js';
import type { CommentService } from '../services/CommentService.js';

/** The discussion on an idea, roadmap item or issue. */
@Route('api/items')
@Tags('Comments')
@Security('gh')
export class CommentController extends Controller {
  public constructor(private readonly commentService: CommentService) {
    super();
  }

  /**
   * @isInt number
   * @minimum number 1
   */
  @Get('{number}/comments')
  public async listItemComments(@Path() number: number): Promise<Comment[]> {
    return await this.commentService.listComments(number);
  }

  /**
   * @isInt number
   * @minimum number 1
   */
  @Post('{number}/comments')
  @SuccessResponse(201, 'Created')
  public async createItemComment(
    @Request() req: ExRequest,
    @Path() number: number,
    @Body() body: CreateCommentRequest,
  ): Promise<Comment> {
    this.setStatus(201);
    return await this.commentService.createComment(number, body.body, getUser(req));
  }
}
