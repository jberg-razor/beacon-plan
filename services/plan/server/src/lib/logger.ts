// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import type { LoggerOptions } from 'pino';
import pino from 'pino';

import { ensureDotEnvLoaded, zodTrueFalseBoolean } from './env.js';

ensureDotEnvLoaded();

// Read from the raw environment: the logger is built before any config is resolved.
const pretty = zodTrueFalseBoolean.safeParse(process.env.BAI_LOG_PRETTY).data ?? false;
const level = process.env.BAI_LOG_LEVEL?.trim() || 'info';

const config: LoggerOptions = { level, base: { service: 'plan-server' } };
if (pretty) {
  config.transport = {
    target: 'pino-pretty',
    options: { colorize: true, translateTime: 'SYS:standard', ignore: 'pid,hostname,service' },
  };
}

const baseLogger = pino(config);

function resolveLoggerName(name: string): string {
  if (!name.includes('://')) {
    return name;
  }
  try {
    const segments = new URL(name).pathname.split('/').filter(Boolean);
    const srcIndex = segments.lastIndexOf('src');
    if (srcIndex >= 2) {
      return segments.slice(srcIndex - 1).join('/');
    }
  } catch {
    // fall through
  }
  return name;
}

/** `const logger = getLogger(import.meta.url);` */
export function getLogger(name: string): pino.Logger {
  return baseLogger.child({ name: resolveLoggerName(name) });
}

export const testOnly = { resolveLoggerName };
