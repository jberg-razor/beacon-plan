// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import z from 'zod';

import { getLogger } from '../lib/logger.js';
import type { ContentsRepository } from './ContentsRepository.js';

const logger = getLogger(import.meta.url);

export const RANK_PATH = '.beacon-plan/roadmap.json';

const RankFileSchema = z.object({ order: z.array(z.number().int().positive()) });

export interface RankFile {
  order: number[];
  /** The version read; `undefined` when the file does not exist yet. */
  sha?: string;
}

/** Puts `known` in rank order: ranked items first, unknown ones after in their given order. */
export function applyRank(known: readonly number[], order: readonly number[]): number[] {
  const present = new Set(known);
  const ranked = [...new Set(order)].filter((number) => present.has(number));
  const placed = new Set(ranked);
  return [...ranked, ...known.filter((number) => !placed.has(number))];
}

/** The roadmap rank, kept in a JSON file in the plan repository. */
export class RankStore {
  public constructor(private readonly contents: ContentsRepository) {}

  public async read(): Promise<RankFile> {
    const file = await this.contents.findFile(RANK_PATH);
    if (!file) {
      return { order: [] };
    }
    const text = Buffer.from(file.content ?? '', 'base64').toString('utf8');
    try {
      const parsed = RankFileSchema.safeParse(JSON.parse(text));
      if (parsed.success) {
        return { order: parsed.data.order, sha: file.sha };
      }
    } catch {
      // Reported below.
    }
    logger.warn({ path: RANK_PATH }, 'rank file is not valid; treating every item as unranked');
    return { order: [], sha: file.sha };
  }

  /** Throws ConflictError when the file changed since `sha` was read. */
  public async write(order: readonly number[], sha: string | undefined): Promise<void> {
    const content = Buffer.from(`${JSON.stringify({ order }, null, 2)}\n`, 'utf8');
    await this.contents.writeFile(RANK_PATH, content, 'Update roadmap rank', sha);
  }
}
