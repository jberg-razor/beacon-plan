// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { inject, Injectable } from '@angular/core';
import { ResponseError } from '@api-client';
import { MessageService } from 'primeng/api';

export interface ApiFailure {
  /** HTTP status, or undefined when the request never got an answer. */
  status?: number;
  message: string;
}

/** Best-effort read of the server's `{ message }` body; falls back to the status text. */
export async function tryReadFailure(err: unknown): Promise<ApiFailure> {
  if (err instanceof ResponseError) {
    const status = err.response.status;
    try {
      const body = (await err.response.clone().json()) as { message?: unknown };
      if (typeof body.message === 'string' && body.message) {
        return { status, message: body.message };
      }
    } catch {
      // Not JSON: use the status line below.
    }
    return { status, message: err.response.statusText || `HTTP ${status}` };
  }
  if (err instanceof Error) {
    return { message: err.message };
  }
  return { message: 'Unknown error' };
}

/** Error toasts for failed API calls, as BeaconAI's FormErrorService does for forms. */
@Injectable({ providedIn: 'root' })
export class ErrorService {
  private readonly messages = inject(MessageService);

  /** Shows `Could not <action>` with the server's reason, and returns the failure. */
  public async report(err: unknown, action: string): Promise<ApiFailure> {
    const failure = await tryReadFailure(err);
    this.messages.add({
      severity: 'error',
      summary: `Could not ${action}`,
      detail: failure.message,
      life: 6000,
    });
    return failure;
  }

  public success(summary: string, detail?: string): void {
    this.messages.add({ severity: 'success', summary, detail, life: 3000 });
  }

  public info(summary: string, detail?: string): void {
    this.messages.add({ severity: 'info', summary, detail, life: 4000 });
  }
}
