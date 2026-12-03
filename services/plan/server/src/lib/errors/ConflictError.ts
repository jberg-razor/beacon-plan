// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

export class ConflictError extends Error {
  public constructor(message = 'Conflict') {
    super(message);
    this.name = 'ConflictError';
  }
}
