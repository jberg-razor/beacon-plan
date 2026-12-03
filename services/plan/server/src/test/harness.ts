// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { AuditService } from '../lib/audit/AuditService.js';
import type { User } from '../lib/auth/User.js';
import { AttachmentStore } from '../repositories/AttachmentStore.js';
import { ContentsRepository } from '../repositories/ContentsRepository.js';
import { GitHubRepository } from '../repositories/GitHubRepository.js';
import { RankStore } from '../repositories/RankStore.js';
import { AttachmentService } from '../services/AttachmentService.js';
import { CommentService } from '../services/CommentService.js';
import { IdeaService } from '../services/IdeaService.js';
import { IssueService } from '../services/IssueService.js';
import { MetaService } from '../services/MetaService.js';
import { PlanCache } from '../services/PlanCache.js';
import { RecordService } from '../services/RecordService.js';
import { RoadmapService } from '../services/RoadmapService.js';
import { FakeGitHub, REPO, VIEWER } from './FakeGitHub.js';

export const USER: User = { login: VIEWER };

export interface Harness {
  fake: FakeGitHub;
  audit: AuditService;
  cache: PlanCache;
  rankStore: RankStore;
  records: RecordService;
  meta: MetaService;
  ideas: IdeaService;
  issues: IssueService;
  roadmap: RoadmapService;
  comments: CommentService;
  attachments: AttachmentService;
}

/** The service graph `ioc.ts` builds, over an in-memory GitHub. */
export function createHarness(fake = new FakeGitHub()): Harness {
  const github = new GitHubRepository(fake, REPO);
  const contents = new ContentsRepository(fake, REPO);
  const rankStore = new RankStore(contents);
  const attachmentStore = new AttachmentStore(contents);
  const audit = new AuditService();
  const cache = new PlanCache(github, attachmentStore, rankStore, 30_000, 600_000);
  const records = new RecordService(github);
  return {
    fake,
    audit,
    cache,
    rankStore,
    records,
    meta: new MetaService(github),
    ideas: new IdeaService(github, cache, records, audit),
    issues: new IssueService(github, cache, records, audit),
    roadmap: new RoadmapService(github, cache, records, rankStore, audit),
    comments: new CommentService(github, cache, records, audit),
    attachments: new AttachmentService(attachmentStore, cache, records, audit),
  };
}
