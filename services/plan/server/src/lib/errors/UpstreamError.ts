// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

/** A backing service (GitHub here) failed; answered as 502 with a short, safe message. */
export class UpstreamError extends Error {
  public constructor(
    message = 'Upstream service failed',
    public readonly upstreamStatus?: number,
  ) {
    super(message);
    this.name = 'UpstreamError';
  }
}
