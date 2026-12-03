// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { Readable } from 'node:stream';

import contentDisposition from 'content-disposition';
import type { Request as ExRequest } from 'express';
import type { File } from 'tsoa';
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
  UploadedFile,
} from 'tsoa';

import type { IdeaStatus } from '../domain/labels.js';
import type { Attachment } from '../dto/Attachment.js';
import type {
  CommitDraftsRequest,
  CreateDraftRequest,
  CreateIdeaRequest,
  Idea,
  IdeaLinkFilter,
  IdeaSort,
  IdeaSummary,
  UpdateIdeaRequest,
} from '../dto/Idea.js';
import type { IssueSummary } from '../dto/Issue.js';
import { getUser } from '../lib/auth/User.js';
import type { AttachmentService } from '../services/AttachmentService.js';
import type { IdeaService } from '../services/IdeaService.js';

/** Raster images a browser may show inline; anything else (SVG included) downloads. */
const INLINE_TYPES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);

@Route('api/ideas')
@Tags('Ideas')
@Security('gh')
export class IdeaController extends Controller {
  public constructor(
    private readonly ideaService: IdeaService,
    private readonly attachmentService: AttachmentService,
  ) {
    super();
  }

  /**
   * Ideas, most voted first unless sorted by newest.
   * @param q Case-insensitive text to find in the title or body.
   * @maxLength q 200
   * @param linked `roadmap`: has a roadmap item. `issue`: only linked issues. `none`: neither.
   */
  @Get('')
  public async listIdeas(
    @Request() req: ExRequest,
    @Query() q?: string,
    @Query() status?: IdeaStatus,
    @Query() linked?: IdeaLinkFilter,
    @Query() sort?: IdeaSort,
  ): Promise<IdeaSummary[]> {
    return await this.ideaService.listIdeas({ q, status, linked, sort }, getUser(req));
  }

  @Post('')
  @SuccessResponse(201, 'Created')
  public async createIdea(
    @Request() req: ExRequest,
    @Body() body: CreateIdeaRequest,
  ): Promise<Idea> {
    this.setStatus(201);
    return await this.ideaService.createIdea(body, getUser(req));
  }

  /**
   * @isInt number
   * @minimum number 1
   */
  @Get('{number}')
  public async getIdea(@Request() req: ExRequest, @Path() number: number): Promise<Idea> {
    return await this.ideaService.getIdea(number, getUser(req));
  }

  /**
   * @isInt number
   * @minimum number 1
   */
  @Patch('{number}')
  public async updateIdea(
    @Request() req: ExRequest,
    @Path() number: number,
    @Body() body: UpdateIdeaRequest,
  ): Promise<Idea> {
    return await this.ideaService.updateIdea(number, body, getUser(req));
  }

  /**
   * Closes the idea as not planned, with its open drafts.
   * @isInt number
   * @minimum number 1
   */
  @Delete('{number}')
  @SuccessResponse(204, 'Deleted')
  public async deleteIdea(@Request() req: ExRequest, @Path() number: number): Promise<void> {
    await this.ideaService.deleteIdea(number, getUser(req));
    this.setStatus(204);
  }

  /**
   * Upvotes the idea as the current user.
   * @isInt number
   * @minimum number 1
   */
  @Post('{number}/vote')
  public async voteForIdea(
    @Request() req: ExRequest,
    @Path() number: number,
  ): Promise<IdeaSummary> {
    return await this.ideaService.voteForIdea(number, getUser(req));
  }

  /**
   * Takes back the current user's upvote.
   * @isInt number
   * @minimum number 1
   */
  @Delete('{number}/vote')
  public async unvoteIdea(@Request() req: ExRequest, @Path() number: number): Promise<IdeaSummary> {
    return await this.ideaService.unvoteIdea(number, getUser(req));
  }

  /**
   * @isInt number
   * @minimum number 1
   */
  @Get('{number}/drafts')
  public async listIdeaDrafts(@Path() number: number): Promise<IssueSummary[]> {
    return await this.ideaService.listDrafts(number);
  }

  /**
   * Adds a draft issue: a `draft`-labeled sub-issue of the idea.
   * @isInt number
   * @minimum number 1
   */
  @Post('{number}/drafts')
  @SuccessResponse(201, 'Created')
  public async createIdeaDraft(
    @Request() req: ExRequest,
    @Path() number: number,
    @Body() body: CreateDraftRequest,
  ): Promise<IssueSummary> {
    this.setStatus(201);
    return await this.ideaService.createDraft(number, body, getUser(req));
  }

  /**
   * Commits drafts to work and returns them as committed.
   * @isInt number
   * @minimum number 1
   */
  @Post('{number}/commit')
  public async commitIdeaDrafts(
    @Request() req: ExRequest,
    @Path() number: number,
    @Body() body: CommitDraftsRequest,
  ): Promise<IssueSummary[]> {
    return await this.ideaService.commitDrafts(number, body, getUser(req));
  }

  /**
   * @isInt number
   * @minimum number 1
   */
  @Get('{number}/attachments')
  public async listIdeaAttachments(@Path() number: number): Promise<Attachment[]> {
    return await this.attachmentService.listAttachments(number);
  }

  /**
   * Attaches a file of at most 10 MB. A name the idea already has is a 409.
   * @isInt number
   * @minimum number 1
   */
  @Post('{number}/attachments')
  @SuccessResponse(201, 'Created')
  public async uploadIdeaAttachment(
    @Request() req: ExRequest,
    @Path() number: number,
    @UploadedFile('file') file: File,
  ): Promise<Attachment> {
    this.setStatus(201);
    return await this.attachmentService.addAttachment(
      number,
      file.originalname,
      file.buffer,
      getUser(req),
    );
  }

  /**
   * The attachment's content.
   * @isInt number
   * @minimum number 1
   */
  @Get('{number}/attachments/{name}')
  public async downloadIdeaAttachment(
    @Request() req: ExRequest,
    @Path() number: number,
    @Path() name: string,
  ): Promise<Readable> {
    const res = req.res;
    if (!res) {
      throw new Error('missing res in request');
    }
    const file = await this.attachmentService.readAttachment(number, name);
    const type = INLINE_TYPES.has(file.contentType) ? 'inline' : 'attachment';
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Content-Length', file.content.length);
    res.setHeader('Content-Disposition', contentDisposition(file.name, { type }));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return Readable.from([file.content]);
  }

  /**
   * @isInt number
   * @minimum number 1
   */
  @Delete('{number}/attachments/{name}')
  @SuccessResponse(204, 'Deleted')
  public async deleteIdeaAttachment(
    @Request() req: ExRequest,
    @Path() number: number,
    @Path() name: string,
  ): Promise<void> {
    await this.attachmentService.deleteAttachment(number, name, getUser(req));
    this.setStatus(204);
  }
}
