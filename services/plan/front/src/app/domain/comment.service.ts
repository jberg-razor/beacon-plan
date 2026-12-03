// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { inject, Injectable } from '@angular/core';
import type { Comment } from '@api-client';
import { CommentsApi } from '@api-client';

/** The discussion on any record: ideas, roadmap items and issues are all GitHub issues. */
@Injectable({ providedIn: 'root' })
export class CommentService {
  private readonly api = inject(CommentsApi);

  public async listComments(number: number): Promise<Comment[]> {
    return await this.api.listItemComments({ number });
  }

  public async addComment(number: number, body: string): Promise<Comment> {
    return await this.api.createItemComment({ number, createCommentRequest: { body } });
  }
}
