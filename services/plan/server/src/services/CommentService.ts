// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import type { Comment } from '../dto/Comment.js';
import type { AuditService } from '../lib/audit/AuditService.js';
import type { User } from '../lib/auth/User.js';
import type { GitHubRepository } from '../repositories/GitHubRepository.js';
import { toComment } from './mappers.js';
import type { PlanCache } from './PlanCache.js';
import type { RecordService } from './RecordService.js';

/** The discussion on any record: idea, roadmap item or issue. */
export class CommentService {
  public constructor(
    private readonly github: GitHubRepository,
    private readonly cache: PlanCache,
    private readonly records: RecordService,
    private readonly audit: AuditService,
  ) {}

  public async listComments(number: number): Promise<Comment[]> {
    await this.records.load(number);
    return (await this.github.listComments(number)).map(toComment);
  }

  public async createComment(number: number, body: string, user: User): Promise<Comment> {
    const item = await this.records.load(number);
    const comment = await this.github.createComment(number, body);
    // Comment counts live on the cached issues.
    this.cache.invalidate();
    await this.audit.create('comment', String(comment.id), `on #${item.number}`, user);
    return toComment(comment);
  }
}
