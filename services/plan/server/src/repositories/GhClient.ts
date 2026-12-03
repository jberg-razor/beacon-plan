// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { execFile } from 'node:child_process';

import { UpstreamError } from '../lib/errors/UpstreamError.js';
import { getLogger } from '../lib/logger.js';

const logger = getLogger(import.meta.url);

export type GhMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export interface GhRequestOptions {
  method?: GhMethod;
  /** Sent as JSON on stdin through `--input -`. */
  body?: unknown;
}

/** What the repositories need from GitHub; tests substitute an in-memory fake. */
export interface GhApi {
  request<T>(path: string, options?: GhRequestOptions): Promise<T>;
  /** Every page of a list endpoint, flattened. */
  paginate<T>(path: string): Promise<T[]>;
  /** The raw bytes of a contents API file. */
  raw(path: string): Promise<Buffer>;
}

/** A failed `gh api` call. `upstreamStatus` is GitHub's HTTP status when gh reported one. */
export class GhError extends UpstreamError {
  public constructor(message: string, upstreamStatus?: number) {
    super(message, upstreamStatus);
    this.name = 'GhError';
  }
}

export interface GhRunResult {
  stdout: Buffer;
}

export type GhRunner = (args: string[], input: string | undefined) => Promise<GhRunResult>;

const MAX_BUFFER = 256 * 1024 * 1024;

function tryParseStatus(stderr: string): number | undefined {
  const match = /\(HTTP (\d{3})\)/.exec(stderr);
  return match?.[1] === undefined ? undefined : Number(match[1]);
}

/** A short message for the client: gh's first stderr line, without any `gh:` prefix. */
function shortMessage(stderr: string): string {
  const first = stderr.split('\n').find((line) => line.trim() !== '') ?? 'gh failed';
  return `GitHub request failed: ${first.replace(/^gh:\s*/, '').trim()}`.slice(0, 200);
}

const execGh: GhRunner = (args, input) =>
  new Promise((resolve, reject) => {
    const child = execFile(
      'gh',
      args,
      { encoding: 'buffer', maxBuffer: MAX_BUFFER, env: process.env },
      (err, stdout, stderr) => {
        if (!err) {
          resolve({ stdout });
          return;
        }
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
          reject(new GhError('The gh CLI is not installed on the server'));
          return;
        }
        const text = stderr.toString('utf8');
        reject(new GhError(shortMessage(text), tryParseStatus(text)));
      },
    );
    child.stdin?.end(input ?? '');
  });

export class GhClient implements GhApi {
  public constructor(private readonly run: GhRunner = execGh) {}

  public async request<T>(path: string, options: GhRequestOptions = {}): Promise<T> {
    const method = options.method ?? 'GET';
    const args = this.baseArgs(method, 'application/vnd.github+json');
    const input = options.body === undefined ? undefined : JSON.stringify(options.body);
    if (input !== undefined) {
      args.push('--input', '-');
    }
    args.push(path);
    const { stdout } = await this.call(args, input, method, path);
    const text = stdout.toString('utf8').trim();
    return (text === '' ? undefined : JSON.parse(text)) as T;
  }

  public async paginate<T>(path: string): Promise<T[]> {
    const args = this.baseArgs('GET', 'application/vnd.github+json');
    // --slurp wraps the pages in one array; without it gh prints them back to back.
    args.push('--paginate', '--slurp', path);
    const { stdout } = await this.call(args, undefined, 'GET', path);
    const pages = JSON.parse(stdout.toString('utf8')) as T[][];
    return pages.flat();
  }

  public async raw(path: string): Promise<Buffer> {
    const args = this.baseArgs('GET', 'application/vnd.github.raw+json');
    args.push(path);
    const { stdout } = await this.call(args, undefined, 'GET', path);
    return stdout;
  }

  private baseArgs(method: GhMethod, accept: string): string[] {
    return [
      'api',
      '-X',
      method,
      '-H',
      `Accept: ${accept}`,
      '-H',
      'X-GitHub-Api-Version: 2022-11-28',
    ];
  }

  private async call(
    args: string[],
    input: string | undefined,
    method: GhMethod,
    path: string,
  ): Promise<GhRunResult> {
    const started = Date.now();
    try {
      const result = await this.run(args, input);
      logger.debug({ method, path, ms: Date.now() - started }, 'gh api');
      return result;
    } catch (err) {
      const status = err instanceof GhError ? err.upstreamStatus : undefined;
      logger.debug({ method, path, status, ms: Date.now() - started }, 'gh api failed');
      throw err instanceof GhError ? err : new GhError('GitHub request failed');
    }
  }
}

export const testOnly = { tryParseStatus, shortMessage };
