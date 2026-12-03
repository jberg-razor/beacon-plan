// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import z from 'zod';

import { ensureDotEnvLoaded, prose, zodTrueFalseBoolean } from './lib/env.js';

// Every variable carries a `.describe()`, the source of any generated env reference.
// Document a variable there, not in a code comment above it.

export const EnvSchema = z.object({
  BAI_PLAN_GITHUB_REPO: z.string().regex(/^[\w.-]+\/[\w.-]+$/, 'must be owner/name').describe(prose`
      The GitHub repository, as owner/name, that holds the ideas, roadmap items and issues.
      The gh CLI reaches it with the token in GH_TOKEN, which needs the repo scope.
    `),
  BAI_PLAN_PORT: z.coerce
    .number()
    .int()
    .min(1)
    .max(65535)
    .default(3100)
    .describe('Port the plan API listens on. The front proxies /api to it.'),
  BAI_PLAN_CACHE_TTL_MS: z.coerce.number().int().min(0).default(30000).describe(prose`
      How long the in-memory copy of the repository's issues is reused before GitHub is asked for
      the issues changed since. Every change made through this service refreshes it at once; a
      change made directly on GitHub shows up after at most this long. Set 0 to ask GitHub on
      every request.
    `),
  BAI_PLAN_FULL_SYNC_MS: z.coerce.number().int().min(0).default(600000).describe(prose`
      How often every issue is downloaded again, in the background. Between full downloads only
      changed issues are fetched; a full one catches what that misses: issues deleted or
      transferred on GitHub, and votes or dependencies changed there. The first request after
      startup always waits for a full download.
    `),
  BAI_LOG_LEVEL: z
    .enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal', 'silent'])
    .default('info')
    .describe('Lowest level of log line written.'),
  BAI_LOG_PRETTY: zodTrueFalseBoolean
    .optional()
    .describe('Write human-readable log lines instead of JSON, for local development.'),
});

export type Env = z.infer<typeof EnvSchema>;

export function getEnv(): Env {
  ensureDotEnvLoaded();
  return EnvSchema.parse(process.env);
}
