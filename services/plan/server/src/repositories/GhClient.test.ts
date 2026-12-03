// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { describe, expect, it, vi } from 'vitest';

import type { GhRunner } from './GhClient.js';
import { GhClient, GhError, testOnly } from './GhClient.js';

function runner(stdout: string): ReturnType<typeof vi.fn<GhRunner>> {
  return vi.fn<GhRunner>().mockResolvedValue({ stdout: Buffer.from(stdout) });
}

describe('GhClient', () => {
  it('GETs JSON', async () => {
    const run = runner('{"login":"me"}');
    await expect(new GhClient(run).request('user')).resolves.toEqual({ login: 'me' });
    expect(run).toHaveBeenCalledWith(
      [
        'api',
        '-X',
        'GET',
        '-H',
        'Accept: application/vnd.github+json',
        '-H',
        'X-GitHub-Api-Version: 2022-11-28',
        'user',
      ],
      undefined,
    );
  });

  it('sends a body on stdin with --input', async () => {
    const run = runner('');
    const result = await new GhClient(run).request('repos/a/b/issues/1/sub_issue', {
      method: 'DELETE',
      body: { sub_issue_id: 42 },
    });
    expect(result).toBeUndefined();
    const [args, input] = run.mock.calls[0]!;
    expect(args).toEqual(expect.arrayContaining(['-X', 'DELETE', '--input', '-']));
    expect(args.at(-1)).toBe('repos/a/b/issues/1/sub_issue');
    expect(input).toBe('{"sub_issue_id":42}');
  });

  it('paginates with --slurp and flattens the pages', async () => {
    const run = runner('[[{"number":1}],[{"number":2}]]');
    await expect(new GhClient(run).paginate('repos/a/b/issues?per_page=100')).resolves.toEqual([
      { number: 1 },
      { number: 2 },
    ]);
    expect(run.mock.calls[0]![0]).toEqual(expect.arrayContaining(['--paginate', '--slurp']));
  });

  it('asks for raw bytes', async () => {
    const run = runner('bytes');
    const content = await new GhClient(run).raw('repos/a/b/contents/x.png');
    expect(content.toString()).toBe('bytes');
    expect(run.mock.calls[0]![0]).toContain('Accept: application/vnd.github.raw+json');
  });

  it('passes a GhError through and wraps anything else', async () => {
    const failing = vi.fn<GhRunner>().mockRejectedValue(new GhError('nope', 404));
    await expect(new GhClient(failing).request('x')).rejects.toMatchObject({ upstreamStatus: 404 });
    const broken = vi.fn<GhRunner>().mockRejectedValue(new Error('boom'));
    await expect(new GhClient(broken).request('x')).rejects.toBeInstanceOf(GhError);
  });

  it.each([
    ['gh: Not Found (HTTP 404)', 404],
    ['gh: Conflict (HTTP 409)\n{"message":"x"}', 409],
    ['To get started with GitHub CLI, please run:  gh auth login', undefined],
  ])('reads the status from %j', (stderr, status) => {
    expect(testOnly.tryParseStatus(stderr)).toBe(status);
  });

  it('keeps the message short and drops the gh prefix', () => {
    expect(testOnly.shortMessage('\ngh: Bad credentials (HTTP 401)\nmore')).toBe(
      'GitHub request failed: Bad credentials (HTTP 401)',
    );
    expect(testOnly.shortMessage('x'.repeat(500))).toHaveLength(200);
  });
});
