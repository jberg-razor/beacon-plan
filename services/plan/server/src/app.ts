// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import type { Express } from 'express';
import express, { json } from 'express';
import multer, { memoryStorage } from 'multer';

import { RegisterRoutes } from '../dist/routes.js';
import { errorHandler } from './lib/middleware/errorHandler.js';
import { MAX_ATTACHMENT_BYTES } from './services/AttachmentService.js';

export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  // An issue body may be 65536 characters, several bytes each.
  app.use(json({ limit: '1mb' }));
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  RegisterRoutes(app, {
    multer: multer({
      storage: memoryStorage(),
      limits: { fileSize: MAX_ATTACHMENT_BYTES, files: 1 },
    }),
  });
  app.use('/api', (_req, res) => {
    res.status(404).json({ message: 'Not Found' });
  });
  app.use(errorHandler);
  return app;
}
