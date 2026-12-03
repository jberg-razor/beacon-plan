// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { NotFoundError } from '../lib/errors/NotFoundError.js';
import type { ContentsRepository } from './ContentsRepository.js';

export const ATTACHMENTS_DIR = 'attachments';

export interface StoredAttachment {
  name: string;
  size: number;
}

/** Idea attachments, committed to the plan repository at `attachments/<idea#>/<file>`. */
export class AttachmentStore {
  public constructor(private readonly contents: ContentsRepository) {}

  public async list(idea: number): Promise<StoredAttachment[]> {
    const entries = await this.contents.listDir(`${ATTACHMENTS_DIR}/${idea}`);
    return entries
      .filter((entry) => entry.type === 'file')
      .map((entry) => ({ name: entry.name, size: entry.size }));
  }

  /** Attachment counts of every idea that has any. */
  public async countAll(): Promise<Map<number, number>> {
    const dirs = await this.contents.listDir(ATTACHMENTS_DIR);
    const numbered = dirs.filter((entry) => entry.type === 'dir' && /^\d+$/.test(entry.name));
    const counts = await Promise.all(
      numbered.map(async (dir) => [Number(dir.name), (await this.list(Number(dir.name))).length]),
    );
    return new Map(counts.filter(([, count]) => (count ?? 0) > 0) as [number, number][]);
  }

  public async read(idea: number, name: string): Promise<Buffer> {
    return await this.contents.readRaw(`${ATTACHMENTS_DIR}/${idea}/${name}`);
  }

  /** Throws ConflictError when the idea already has a file of that name. */
  public async add(idea: number, name: string, content: Buffer): Promise<void> {
    await this.contents.writeFile(
      `${ATTACHMENTS_DIR}/${idea}/${name}`,
      content,
      `Attach ${name} to #${idea}`,
    );
  }

  public async remove(idea: number, name: string): Promise<void> {
    const path = `${ATTACHMENTS_DIR}/${idea}/${name}`;
    const file = await this.contents.findFile(path);
    if (!file) {
      throw new NotFoundError('Attachment not found');
    }
    await this.contents.deleteFile(path, file.sha, `Remove ${name} from #${idea}`);
  }
}
