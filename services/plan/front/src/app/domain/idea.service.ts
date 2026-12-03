// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { inject, Injectable } from '@angular/core';
import type {
  Attachment,
  CommitDraftsRequest,
  CreateDraftRequest,
  CreateIdeaRequest,
  Idea,
  IdeaSummary,
  IssueSummary,
  ListIdeasRequest,
  UpdateIdeaRequest,
} from '@api-client';
import { IdeasApi } from '@api-client';

import { RoadmapService } from './roadmap.service';

@Injectable({ providedIn: 'root' })
export class IdeaService {
  private readonly api = inject(IdeasApi);
  private readonly roadmap = inject(RoadmapService);

  public async listIdeas(filter: ListIdeasRequest): Promise<IdeaSummary[]> {
    return await this.api.listIdeas(filter);
  }

  public async getIdea(number: number): Promise<Idea> {
    return await this.api.getIdea({ number });
  }

  public async createIdea(request: CreateIdeaRequest): Promise<Idea> {
    const idea = await this.api.createIdea({ createIdeaRequest: request });
    await this.refreshRoadmapWhen(request.roadmapItem != null);
    return idea;
  }

  public async updateIdea(number: number, request: UpdateIdeaRequest): Promise<Idea> {
    const idea = await this.api.updateIdea({ number, updateIdeaRequest: request });
    await this.refreshRoadmapWhen(request.roadmapItem !== undefined);
    return idea;
  }

  public async deleteIdea(number: number): Promise<void> {
    await this.api.deleteIdea({ number });
  }

  /** Votes or takes the vote back, and returns the idea's new counts. */
  public async setVote(number: number, voted: boolean): Promise<IdeaSummary> {
    return voted ? await this.api.voteForIdea({ number }) : await this.api.unvoteIdea({ number });
  }

  public async listDrafts(number: number): Promise<IssueSummary[]> {
    return await this.api.listIdeaDrafts({ number });
  }

  public async createDraft(number: number, request: CreateDraftRequest): Promise<IssueSummary> {
    return await this.api.createIdeaDraft({ number, createDraftRequest: request });
  }

  public async commitDrafts(number: number, request: CommitDraftsRequest): Promise<IssueSummary[]> {
    const committed = await this.api.commitIdeaDrafts({ number, commitDraftsRequest: request });
    await this.refreshRoadmapWhen(request.roadmapItem != null);
    return committed;
  }

  public async listAttachments(number: number): Promise<Attachment[]> {
    return await this.api.listIdeaAttachments({ number });
  }

  public async uploadAttachment(number: number, file: Blob): Promise<Attachment> {
    return await this.api.uploadIdeaAttachment({ number, file });
  }

  public async deleteAttachment(number: number, name: string): Promise<void> {
    await this.api.deleteIdeaAttachment({ number, name });
  }

  /** Roadmap counts (ideas, progress) change when an idea or its drafts move. */
  private async refreshRoadmapWhen(changed: boolean): Promise<void> {
    if (changed) {
      await this.roadmap.loadItems();
    }
  }
}
