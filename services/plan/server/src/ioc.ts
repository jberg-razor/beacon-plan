// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import type { IocContainer, ServiceIdentifier } from 'tsoa';

import { createConfig } from './config.js';
import { CommentController } from './controllers/CommentController.js';
import { IdeaController } from './controllers/IdeaController.js';
import { IssueController } from './controllers/IssueController.js';
import { MetaController } from './controllers/MetaController.js';
import { RoadmapItemController } from './controllers/RoadmapItemController.js';
import { AuditService } from './lib/audit/AuditService.js';
import { AttachmentStore } from './repositories/AttachmentStore.js';
import { ContentsRepository } from './repositories/ContentsRepository.js';
import { GhClient } from './repositories/GhClient.js';
import { GitHubRepository } from './repositories/GitHubRepository.js';
import { RankStore } from './repositories/RankStore.js';
import { AttachmentService } from './services/AttachmentService.js';
import { CommentService } from './services/CommentService.js';
import { IdeaService } from './services/IdeaService.js';
import { IssueService } from './services/IssueService.js';
import { MetaService } from './services/MetaService.js';
import { PlanCache } from './services/PlanCache.js';
import { RecordService } from './services/RecordService.js';
import { RoadmapService } from './services/RoadmapService.js';

export const config = createConfig();

const gh = new GhClient();
const github = new GitHubRepository(gh, config.repo);
const contents = new ContentsRepository(gh, config.repo);
const rankStore = new RankStore(contents);
const attachmentStore = new AttachmentStore(contents);
const auditService = new AuditService();

const cache = new PlanCache(
  github,
  attachmentStore,
  rankStore,
  config.cacheTtlMs,
  config.fullSyncMs,
);
const records = new RecordService(github);

export const metaService = new MetaService(github);
const ideaService = new IdeaService(github, cache, records, auditService);
const issueService = new IssueService(github, cache, records, auditService);
const roadmapService = new RoadmapService(github, cache, records, rankStore, auditService);
const commentService = new CommentService(github, cache, records, auditService);
const attachmentService = new AttachmentService(attachmentStore, cache, records, auditService);

const metaController = new MetaController(metaService);
const ideaController = new IdeaController(ideaService, attachmentService);
const issueController = new IssueController(issueService);
const roadmapItemController = new RoadmapItemController(roadmapService);
const commentController = new CommentController(commentService);

export function iocContainer(): IocContainer {
  return {
    get<T>(type: ServiceIdentifier<T>): T {
      switch (type) {
        case MetaController:
          return metaController as unknown as T;
        case IdeaController:
          return ideaController as unknown as T;
        case IssueController:
          return issueController as unknown as T;
        case RoadmapItemController:
          return roadmapItemController as unknown as T;
        case CommentController:
          return commentController as unknown as T;
        default:
          throw new Error(`Unknown type: ${String(type)}`);
      }
    },
  };
}
