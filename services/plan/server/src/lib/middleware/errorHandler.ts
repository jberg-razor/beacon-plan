// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import type { NextFunction, Request, Response } from 'express';
import createHttpError, { isHttpError } from 'http-errors';
import { MulterError } from 'multer';
import { ValidateError } from 'tsoa';

import { BadRequestError } from '../errors/BadRequestError.js';
import { ConflictError } from '../errors/ConflictError.js';
import { NotFoundError } from '../errors/NotFoundError.js';
import { UnauthorizedError } from '../errors/UnauthorizedError.js';
import { UpstreamError } from '../errors/UpstreamError.js';
import { getLogger } from '../logger.js';

const logger = getLogger(import.meta.url);

/** Structural fallback: another copy of `@tsoa/runtime` would defeat `instanceof`. */
function isValidateError(err: unknown): err is ValidateError {
  if (err instanceof ValidateError) {
    return true;
  }
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { name?: unknown }).name === 'ValidateError' &&
    'fields' in err
  );
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (isValidateError(err)) {
    logger.warn({ fields: Object.keys(err.fields ?? {}) }, 'Validate error');
    res.status(422).json({ message: 'Validation failed', fields: err.fields });
    return;
  }

  if (err instanceof BadRequestError) {
    logger.warn({ reason: err.message }, 'Bad request error');
    res.status(400).json({ message: err.message });
    return;
  }

  if (err instanceof NotFoundError) {
    logger.warn({ reason: err.message }, 'Not found error');
    res.status(404).json({ message: err.message });
    return;
  }

  if (err instanceof ConflictError) {
    logger.warn({ reason: err.message }, 'Conflict error');
    res.status(409).json({ message: err.message });
    return;
  }

  if (err instanceof UnauthorizedError) {
    logger.warn({ reason: err.message }, 'Unauthorized error');
    res.status(401).json({ message: createHttpError.Unauthorized().message });
    return;
  }

  // The store refused, the service is healthy: 502 rather than the generic 500 below.
  if (err instanceof UpstreamError) {
    logger.error({ reason: err.message, upstreamStatus: err.upstreamStatus }, 'GitHub call failed');
    res.status(502).json({ message: err.message });
    return;
  }

  if (err instanceof MulterError) {
    logger.warn({ code: err.code }, 'Upload rejected');
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    res.status(status).json({ message: err.message });
    return;
  }

  if (isHttpError(err)) {
    logger.warn({ reason: err.message }, 'Http error');
    res.status(err.status).json({ message: err.message });
    return;
  }

  logger.error({ err }, 'Unhandled error');
  res.status(500).json({ message: createHttpError.InternalServerError().message });
}
