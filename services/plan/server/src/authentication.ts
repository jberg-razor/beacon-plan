// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import type { Request as ExRequest } from 'express';

import { metaService } from './ioc.js';
import type { User } from './lib/auth/User.js';

// TSOA's `authenticationModule` needs a local `expressAuthentication`. The prototype has no
// sign-in: every request acts as the account of the server's GH_TOKEN.
export async function expressAuthentication(
  _request: ExRequest,
  _securityName: string,
  _scopes?: string[],
): Promise<User> {
  const viewer = await metaService.getViewer();
  return { login: viewer.login };
}
