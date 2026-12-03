// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { computed, inject, Injectable } from '@angular/core';
import { MetaApi } from '@api-client';

import { ErrorService } from '../core/errors';
import { StateService } from '../core/state.service';

/** Who the server acts as, the plan repo, its people and its labels. */
@Injectable({ providedIn: 'root' })
export class PlanService {
  private readonly api = inject(MetaApi);
  private readonly state = inject(StateService);
  private readonly errors = inject(ErrorService);

  public readonly me = this.state.me.asReadonly();
  public readonly meta = this.state.meta.asReadonly();
  public readonly people = computed(() => this.state.meta()?.people ?? []);
  public readonly labels = computed(() => this.state.meta()?.labels ?? []);

  /** Loads both at startup; a failure is toasted and the app still opens. */
  public async load(): Promise<void> {
    try {
      const [me, meta] = await Promise.all([this.api.getCurrentUser(), this.api.getPlanMeta()]);
      this.state.me.set(me);
      this.state.meta.set(meta);
    } catch (err) {
      await this.errors.report(err, 'reach the plan server');
    }
  }

  public labelColor(name: string): string | undefined {
    return this.labels().find((label) => label.name === name)?.color;
  }
}
