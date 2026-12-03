// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { isSystemLabel } from '../domain/labels.js';
import type { Meta } from '../dto/Meta.js';
import type { Person } from '../dto/Person.js';
import type { GitHubRepository } from '../repositories/GitHubRepository.js';
import { toPerson } from './mappers.js';

export class MetaService {
  private viewer: Promise<Person> | undefined;

  public constructor(private readonly github: GitHubRepository) {}

  /** The GitHub account of the server's token; looked up once per process. */
  public async getViewer(): Promise<Person> {
    if (!this.viewer) {
      const viewer = this.github.getViewer().then(toPerson);
      this.viewer = viewer;
      // A failure (no token yet) is retried on the next request.
      void viewer.catch(() => {
        if (this.viewer === viewer) {
          this.viewer = undefined;
        }
      });
    }
    return await this.viewer;
  }

  public async getMeta(): Promise<Meta> {
    const [people, labels] = await Promise.all([
      this.github.listAssignees(),
      this.github.listLabels(),
    ]);
    return {
      repo: this.github.repo,
      people: people.map(toPerson).sort((a, b) => a.login.localeCompare(b.login)),
      labels: labels
        .filter((label) => !isSystemLabel(label.name))
        .map((label) => ({ name: label.name, color: `#${label.color.replace(/^#/, '')}` }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    };
  }
}
