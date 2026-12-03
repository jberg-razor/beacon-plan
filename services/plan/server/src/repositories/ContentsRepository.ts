// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { ConflictError } from '../lib/errors/ConflictError.js';
import { NotFoundError } from '../lib/errors/NotFoundError.js';
import type { GhApi } from './GhClient.js';
import { GhError } from './GhClient.js';
import type { GhContent } from './githubTypes.js';

function encodePath(path: string): string {
  return path.split('/').map(encodeURIComponent).join('/');
}

function isMissing(err: unknown): boolean {
  return err instanceof GhError && err.upstreamStatus === 404;
}

/** Files in the plan repository's default branch, through the contents API. */
export class ContentsRepository {
  private readonly base: string;

  public constructor(
    private readonly gh: GhApi,
    repo: string,
  ) {
    this.base = `repos/${repo}/contents`;
  }

  /** The file with its base64 `content`, or `undefined` when there is none. */
  public async findFile(path: string): Promise<GhContent | undefined> {
    try {
      const content = await this.gh.request<GhContent | GhContent[]>(
        `${this.base}/${encodePath(path)}`,
      );
      return Array.isArray(content) || content.type !== 'file' ? undefined : content;
    } catch (err) {
      if (isMissing(err)) {
        return undefined;
      }
      throw err;
    }
  }

  /** The entries of a directory; empty when it does not exist. */
  public async listDir(path: string): Promise<GhContent[]> {
    try {
      const content = await this.gh.request<GhContent | GhContent[]>(
        `${this.base}/${encodePath(path)}`,
      );
      return Array.isArray(content) ? content : [];
    } catch (err) {
      if (isMissing(err)) {
        return [];
      }
      throw err;
    }
  }

  /** Raw bytes; works past the 1 MB limit of the JSON form. */
  public async readRaw(path: string): Promise<Buffer> {
    try {
      return await this.gh.raw(`${this.base}/${encodePath(path)}`);
    } catch (err) {
      if (isMissing(err)) {
        throw new NotFoundError('File not found');
      }
      throw err;
    }
  }

  /**
   * Creates the file, or replaces it when `sha` names the version being replaced.
   * A stale `sha`, or a file created meanwhile, is a ConflictError.
   */
  public async writeFile(
    path: string,
    content: Buffer,
    message: string,
    sha?: string,
  ): Promise<void> {
    try {
      await this.gh.request(`${this.base}/${encodePath(path)}`, {
        method: 'PUT',
        body: { message, content: content.toString('base64'), ...(sha ? { sha } : {}) },
      });
    } catch (err) {
      // 409 for a stale sha; 422 when the file exists and no sha was sent.
      if (err instanceof GhError && (err.upstreamStatus === 409 || err.upstreamStatus === 422)) {
        throw new ConflictError('The file was changed by someone else');
      }
      throw err;
    }
  }

  public async deleteFile(path: string, sha: string, message: string): Promise<void> {
    try {
      await this.gh.request(`${this.base}/${encodePath(path)}`, {
        method: 'DELETE',
        body: { message, sha },
      });
    } catch (err) {
      if (err instanceof GhError && err.upstreamStatus === 409) {
        throw new ConflictError('The file was changed by someone else');
      }
      throw err;
    }
  }
}
