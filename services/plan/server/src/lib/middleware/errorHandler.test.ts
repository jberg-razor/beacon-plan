// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import type { NextFunction, Request, Response } from 'express';
import createHttpError from 'http-errors';
import { MulterError } from 'multer';
import { ValidateError } from 'tsoa';
import { describe, expect, it, vi } from 'vitest';

import { GhError } from '../../repositories/GhClient.js';
import { BadRequestError } from '../errors/BadRequestError.js';
import { ConflictError } from '../errors/ConflictError.js';
import { NotFoundError } from '../errors/NotFoundError.js';
import { UnauthorizedError } from '../errors/UnauthorizedError.js';
import { errorHandler } from './errorHandler.js';

function respond(err: unknown): { status: number; body: unknown } {
  const res = { status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);
  errorHandler(err, {} as Request, res as unknown as Response, vi.fn() as NextFunction);
  return {
    status: res.status.mock.calls[0]?.[0] as number,
    body: res.json.mock.calls[0]?.[0] as unknown,
  };
}

describe('errorHandler', () => {
  it.each<[string, unknown, number]>([
    ['validation', new ValidateError({ title: { message: 'required' } }, 'bad'), 422],
    ['bad request', new BadRequestError('#3 is not an idea'), 400],
    ['not found', new NotFoundError('Idea #3 not found'), 404],
    ['conflict', new ConflictError('changed'), 409],
    ['unauthorized', new UnauthorizedError(), 401],
    ['gh failure', new GhError('GitHub request failed: Bad credentials', 401), 502],
    ['gh missing', new GhError('The gh CLI is not installed on the server'), 502],
    ['file too large', new MulterError('LIMIT_FILE_SIZE'), 413],
    ['other upload error', new MulterError('LIMIT_UNEXPECTED_FILE'), 400],
    ['http error', createHttpError.NotFound(), 404],
    ['anything else', new Error('secret detail'), 500],
  ])('%s is %i', (_name, err, status) => {
    expect(respond(err).status).toBe(status);
  });

  it('sends the short gh message and hides unexpected ones', () => {
    expect(respond(new GhError('GitHub request failed: Not Found', 404)).body).toEqual({
      message: 'GitHub request failed: Not Found',
    });
    expect(respond(new Error('secret detail')).body).toEqual({
      message: 'Internal Server Error',
    });
  });
});
