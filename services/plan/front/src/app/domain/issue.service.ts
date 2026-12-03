// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { inject, Injectable } from '@angular/core';
import type {
  CreateIssueRequest,
  Issue,
  IssueSummary,
  ListIssuesRequest,
  UpdateIssueRequest,
} from '@api-client';
import { IssuesApi, IssueStatusFilter } from '@api-client';

import { StateService } from '../core/state.service';

@Injectable({ providedIn: 'root' })
export class IssueService {
  private readonly api = inject(IssuesApi);
  private readonly state = inject(StateService);

  public readonly myOpenIssueCount = this.state.myOpenIssueCount.asReadonly();

  public async listIssues(filter: ListIssuesRequest): Promise<IssueSummary[]> {
    return await this.api.listIssues(filter);
  }

  public async getIssue(number: number): Promise<Issue> {
    return await this.api.getIssue({ number });
  }

  public async createIssue(request: CreateIssueRequest): Promise<Issue> {
    const issue = await this.api.createIssue({ createIssueRequest: request });
    void this.refreshMyCount();
    return issue;
  }

  public async updateIssue(number: number, request: UpdateIssueRequest): Promise<Issue> {
    const issue = await this.api.updateIssue({ number, updateIssueRequest: request });
    void this.refreshMyCount();
    return issue;
  }

  public async deleteIssue(number: number): Promise<void> {
    await this.api.deleteIssue({ number });
    void this.refreshMyCount();
  }

  /** Best effort: the badge just stays as it was when the call fails. */
  public async refreshMyCount(): Promise<void> {
    const login = this.state.me()?.login;
    if (!login) {
      return;
    }
    try {
      const mine = await this.api.listIssues({ assignee: login, status: IssueStatusFilter.Open });
      this.state.myOpenIssueCount.set(mine.length);
    } catch {
      // Leave the last count.
    }
  }
}
