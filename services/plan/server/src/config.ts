// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { getEnv } from './env.js';

export interface Config {
  /** `owner/name` of the plan repository. */
  repo: string;
  port: number;
  cacheTtlMs: number;
  fullSyncMs: number;
}

export function createConfig(): Config {
  const env = getEnv();
  return {
    repo: env.BAI_PLAN_GITHUB_REPO,
    port: env.BAI_PLAN_PORT,
    cacheTtlMs: env.BAI_PLAN_CACHE_TTL_MS,
    fullSyncMs: env.BAI_PLAN_FULL_SYNC_MS,
  };
}
