// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import type { Kind } from '../domain/labels.js';
import { kindOf } from '../domain/labels.js';
import type { PlanMetadata } from '../domain/metadata.js';
import { parseBody, writeBody } from '../domain/metadata.js';
import { BadRequestError } from '../lib/errors/BadRequestError.js';
import { NotFoundError } from '../lib/errors/NotFoundError.js';
import type { GitHubRepository } from '../repositories/GitHubRepository.js';
import type { GhIssue, GhIssuePatch } from '../repositories/githubTypes.js';
import { isDeleted, labelNamesOf } from '../repositories/githubTypes.js';

const KIND_NAMES: Record<Kind, string> = {
  idea: 'Idea',
  roadmap: 'Roadmap item',
  issue: 'Issue',
};

function without(numbers: readonly number[] | undefined, number: number): number[] {
  return (numbers ?? []).filter((n) => n !== number);
}

function withNumber(numbers: readonly number[] | undefined, number: number): number[] {
  return [...new Set([...(numbers ?? []), number])];
}

/**
 * Loads single records fresh from GitHub and keeps the metadata-block links consistent:
 * an issue's `idea` and that idea's `issues` always agree.
 */
export class RecordService {
  public constructor(private readonly github: GitHubRepository) {}

  /** The live record; 404 for an unknown number, a deleted record or one of another kind. */
  public async load(number: number, kind?: Kind): Promise<GhIssue> {
    const issue = await this.github.findIssue(number);
    if (!issue || isDeleted(issue) || (kind && kindOf(labelNamesOf(issue)) !== kind)) {
      throw new NotFoundError(`${kind ? KIND_NAMES[kind] : 'Item'} #${number} not found`);
    }
    return issue;
  }

  /** Like `load`, but a bad reference in a request body is the caller's mistake: 400. */
  public async loadReference(number: number, kind: Kind): Promise<GhIssue> {
    try {
      return await this.load(number, kind);
    } catch (err) {
      if (err instanceof NotFoundError) {
        throw new BadRequestError(
          `#${number} is not an existing ${KIND_NAMES[kind].toLowerCase()}`,
        );
      }
      throw err;
    }
  }

  /** Writes new metadata (and any other fields) in one PATCH, keeping the visible body. */
  public async saveMetadata(
    issue: GhIssue,
    update: (metadata: PlanMetadata) => PlanMetadata,
    patch: GhIssuePatch = {},
  ): Promise<GhIssue> {
    const { body, metadata } = parseBody(issue.body);
    return await this.github.updateIssue(issue.number, {
      ...patch,
      body: writeBody(patch.body ?? body, update({ ...metadata })),
    });
  }

  /** Points an issue at an idea (or at none) and updates both ideas' `issues`. */
  public async setIssueIdea(issueNumber: number, ideaNumber: number | undefined): Promise<void> {
    const issue = await this.load(issueNumber, 'issue');
    if (ideaNumber !== undefined) {
      await this.loadReference(ideaNumber, 'idea');
    }
    const previous = parseBody(issue.body).metadata.idea;
    if (previous === ideaNumber) {
      return;
    }
    await this.saveMetadata(issue, (metadata) => ({ ...metadata, idea: ideaNumber }));
    if (previous !== undefined) {
      await this.removeFromIdea(previous, issueNumber);
    }
    if (ideaNumber !== undefined) {
      const idea = await this.load(ideaNumber, 'idea');
      await this.saveMetadata(idea, (metadata) => ({
        ...metadata,
        issues: withNumber(metadata.issues, issueNumber),
      }));
    }
  }

  /** Sets an idea's `issues` and points each added issue at it, and each removed one at none. */
  public async setIdeaIssues(ideaNumber: number, issueNumbers: readonly number[]): Promise<void> {
    const wanted = [...new Set(issueNumbers)];
    const issues = await Promise.all(wanted.map((n) => this.loadReference(n, 'issue')));
    const idea = await this.load(ideaNumber, 'idea');
    const current = parseBody(idea.body).metadata.issues ?? [];
    const added = issues.filter((issue) => !current.includes(issue.number));
    const removed = current.filter((n) => !wanted.includes(n));
    await this.saveMetadata(idea, (metadata) => ({ ...metadata, issues: wanted }));

    for (const issue of added) {
      const previous = parseBody(issue.body).metadata.idea;
      await this.saveMetadata(issue, (metadata) => ({ ...metadata, idea: ideaNumber }));
      if (previous !== undefined && previous !== ideaNumber) {
        await this.removeFromIdea(previous, issue.number);
      }
    }
    for (const number of removed) {
      const issue = await this.github.findIssue(number);
      if (issue && parseBody(issue.body).metadata.idea === ideaNumber) {
        await this.saveMetadata(issue, (metadata) => ({ ...metadata, idea: undefined }));
      }
    }
  }

  /** Best effort: an idea that is gone has nothing to keep consistent. */
  public async removeFromIdea(ideaNumber: number, issueNumber: number): Promise<void> {
    const idea = await this.github.findIssue(ideaNumber);
    if (!idea || kindOf(labelNamesOf(idea)) !== 'idea') {
      return;
    }
    const { metadata } = parseBody(idea.body);
    if (!metadata.issues?.includes(issueNumber)) {
      return;
    }
    await this.saveMetadata(idea, (m) => ({ ...m, issues: without(m.issues, issueNumber) }));
  }
}
