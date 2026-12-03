// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import type { Request as ExRequest } from 'express';

import { UnauthorizedError } from '../errors/UnauthorizedError.js';

/** The GitHub identity of the server's token; the prototype has no sign-in of its own. */
export interface User {
  login: string;
}

export function getUser(req: ExRequest): User {
  const user = (req as ExRequest & { user?: User }).user;
  if (!user) {
    throw new UnauthorizedError();
  }
  return user;
}
