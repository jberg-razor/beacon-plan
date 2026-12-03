// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { createApp } from './app.js';
import { config } from './ioc.js';
import { getLogger } from './lib/logger.js';

const logger = getLogger(import.meta.url);

function run(): void {
  const server = createApp().listen(config.port, () => {
    logger.info({ port: config.port, repo: config.repo }, 'plan server listening');
  });

  const shutdown = (): void => {
    logger.info('plan server shutting down');
    // Backstop: force exit if connections don't drain within 5 s.
    setTimeout(() => process.exit(0), 5000).unref();
    server.close(() => process.exit(0));
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

try {
  run();
} catch (err) {
  logger.error({ err }, 'plan server failed to start');
  process.exit(1);
}
