// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import z from 'zod';

/** Links that are not parent/child, kept in a hidden comment at the end of the issue body. */
export interface PlanMetadata {
  /** Idea: the roadmap item it feeds. */
  roadmap?: number;
  /** Idea: the work issues it is an approach for. */
  issues?: number[];
  /** Work issue: the idea it came from. */
  idea?: number;
  /** Roadmap item: a free-text quarter such as `2027-Q1`. */
  target?: string;
}

const issueNumber = z.number().int().positive();

// Loose, so keys written by a newer version survive a save by this one.
const MetadataSchema = z.looseObject({
  roadmap: issueNumber.optional(),
  issues: z.array(issueNumber).optional(),
  idea: issueNumber.optional(),
  target: z.string().optional(),
});

const BLOCK = /<!--\s*beacon-plan\s+([\s\S]*?)\s*-->/g;

export function tryParseMetadata(json: string): PlanMetadata | undefined {
  try {
    const parsed = MetadataSchema.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

/** Removes every metadata block, including any a person pasted into the text. */
export function stripMetadata(body: string): string {
  return body.replace(BLOCK, '').trimEnd();
}

/** The visible body and the last valid metadata block of a raw issue body. */
export function parseBody(raw: string | null | undefined): {
  body: string;
  metadata: PlanMetadata;
} {
  const text = raw ?? '';
  let metadata: PlanMetadata = {};
  for (const match of text.matchAll(BLOCK)) {
    const parsed = tryParseMetadata(match[1] ?? '');
    if (parsed) {
      metadata = parsed;
    }
  }
  return { body: stripMetadata(text), metadata };
}

function compact(metadata: PlanMetadata): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (value === undefined || value === null || value === '') {
      continue;
    }
    if (Array.isArray(value) && value.length === 0) {
      continue;
    }
    out[key] = Array.isArray(value) ? [...new Set(value as unknown[])] : value;
  }
  return out;
}

/** The body as stored on GitHub: the visible text, then the block when it has anything in it. */
export function writeBody(body: string, metadata: PlanMetadata): string {
  const visible = stripMetadata(body);
  const data = compact(metadata);
  if (Object.keys(data).length === 0) {
    return visible;
  }
  // Escaped so a value can never close the HTML comment early.
  const json = JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
  const block = `<!-- beacon-plan ${json} -->`;
  return visible === '' ? block : `${visible}\n\n${block}`;
}
