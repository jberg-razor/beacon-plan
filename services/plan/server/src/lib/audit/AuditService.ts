// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import type { User } from '../auth/User.js';
import { getLogger } from '../logger.js';

const logger = getLogger(import.meta.url);

export type AuditAction = 'create' | 'update' | 'delete';

export type AuditType = 'idea' | 'roadmap-item' | 'issue' | 'comment' | 'attachment' | 'rank';

export interface AuditEvent {
  action: AuditAction;
  type: AuditType;
  id: string;
  title: string;
  user: User;
  timestamp: Date;
}

/** Same shape as BeaconAI's AuditService; the prototype only records events in the log. */
export class AuditService {
  public async create(type: AuditType, id: string, title: string, user: User): Promise<void> {
    await this.emit({ action: 'create', type, id, title, user, timestamp: new Date() });
  }

  public async update(type: AuditType, id: string, title: string, user: User): Promise<void> {
    await this.emit({ action: 'update', type, id, title, user, timestamp: new Date() });
  }

  public async delete(type: AuditType, id: string, title: string, user: User): Promise<void> {
    await this.emit({ action: 'delete', type, id, title, user, timestamp: new Date() });
  }

  // Never throws: the action already happened, so logging must not turn it into an error.
  private async emit(event: AuditEvent): Promise<void> {
    try {
      logger.info(
        {
          audit: true,
          action: event.action,
          type: event.type,
          id: event.id,
          title: event.title,
          userId: event.user.login,
          timestamp: event.timestamp.toISOString(),
        },
        'audit',
      );
    } catch {
      // Nothing more to do; see above.
    }
  }
}
