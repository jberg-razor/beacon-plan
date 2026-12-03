// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { Controller, Get, Route, Security, Tags } from 'tsoa';

import type { Meta } from '../dto/Meta.js';
import type { Person } from '../dto/Person.js';
import type { MetaService } from '../services/MetaService.js';

@Route('api')
@Tags('Meta')
@Security('gh')
export class MetaController extends Controller {
  public constructor(private readonly metaService: MetaService) {
    super();
  }

  /** The GitHub account the server acts as. */
  @Get('me')
  public async getCurrentUser(): Promise<Person> {
    return await this.metaService.getViewer();
  }

  /** The plan repository, the people issues can be assigned to, and its labels. */
  @Get('meta')
  public async getPlanMeta(): Promise<Meta> {
    return await this.metaService.getMeta();
  }
}
