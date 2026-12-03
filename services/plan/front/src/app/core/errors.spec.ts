// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { ResponseError } from '@api-client';

import { tryReadFailure } from './errors';

function responseError(status: number, body: string, statusText = ''): ResponseError {
  return new ResponseError(
    new Response(body, { status, statusText }),
    'Response returned an error code',
  );
}

describe('tryReadFailure', () => {
  it('uses the server message and status', async () => {
    const err = responseError(409, JSON.stringify({ message: 'The roadmap changed' }));
    expect(await tryReadFailure(err)).toEqual({ status: 409, message: 'The roadmap changed' });
  });

  it.each([
    ['a body that is not JSON', '<html>Bad gateway</html>'],
    ['JSON without a message', '{}'],
  ])('falls back to the status text for %s', async (_why, body) => {
    expect(await tryReadFailure(responseError(502, body, 'Bad Gateway'))).toEqual({
      status: 502,
      message: 'Bad Gateway',
    });
  });

  it('reports a network failure without a status', async () => {
    expect(await tryReadFailure(new TypeError('Failed to fetch'))).toEqual({
      message: 'Failed to fetch',
    });
  });
});
