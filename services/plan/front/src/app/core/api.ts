// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import type { Provider } from '@angular/core';
import { CommentsApi, Configuration, IdeasApi, IssuesApi, MetaApi, RoadmapApi } from '@api-client';

/** The generated paths already start with /api, so the base is the page's own origin. */
const configuration = new Configuration({ basePath: '' });

/** The generated API classes, injectable by their class. Tests replace them with fakes. */
export function provideApiClients(): Provider[] {
  return [
    { provide: IdeasApi, useFactory: () => new IdeasApi(configuration) },
    { provide: IssuesApi, useFactory: () => new IssuesApi(configuration) },
    { provide: RoadmapApi, useFactory: () => new RoadmapApi(configuration) },
    { provide: CommentsApi, useFactory: () => new CommentsApi(configuration) },
    { provide: MetaApi, useFactory: () => new MetaApi(configuration) },
  ];
}

/** Attachment downloads are plain links, so the browser streams them. */
export function attachmentUrl(idea: number, name: string): string {
  return `/api/ideas/${idea}/attachments/${encodeURIComponent(name)}`;
}
