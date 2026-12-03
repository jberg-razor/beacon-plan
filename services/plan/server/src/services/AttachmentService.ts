// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import mime from 'mime';

import type { Attachment } from '../dto/Attachment.js';
import type { AuditService } from '../lib/audit/AuditService.js';
import type { User } from '../lib/auth/User.js';
import { BadRequestError } from '../lib/errors/BadRequestError.js';
import type { AttachmentStore } from '../repositories/AttachmentStore.js';
import type { PlanCache } from './PlanCache.js';
import type { RecordService } from './RecordService.js';

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

const SAFE_NAME = /^[\w][\w .()+-]{0,127}$/;

/** A file name safe as one path segment of the repository, derived from the uploaded name. */
export function toSafeName(original: string): string {
  const base = original.split(/[\\/]/).pop() ?? '';
  const cleaned = base
    .replace(/[^\w .()+-]/g, '_')
    .replace(/^[^\w]+/, '')
    .slice(0, 128)
    .trim();
  if (!SAFE_NAME.test(cleaned)) {
    throw new BadRequestError('The file name is not usable');
  }
  return cleaned;
}

export function assertSafeName(name: string): void {
  if (!SAFE_NAME.test(name)) {
    throw new BadRequestError('Invalid attachment name');
  }
}

export function contentTypeOf(name: string): string {
  return mime.getType(name) ?? 'application/octet-stream';
}

function toAttachment(name: string, size: number): Attachment {
  const contentType = contentTypeOf(name);
  return { name, size, contentType, kind: contentType.startsWith('image/') ? 'image' : 'file' };
}

export interface AttachmentContent {
  name: string;
  contentType: string;
  content: Buffer;
}

export class AttachmentService {
  public constructor(
    private readonly store: AttachmentStore,
    private readonly cache: PlanCache,
    private readonly records: RecordService,
    private readonly audit: AuditService,
  ) {}

  public async listAttachments(idea: number): Promise<Attachment[]> {
    await this.records.load(idea, 'idea');
    const files = await this.store.list(idea);
    return files
      .map((file) => toAttachment(file.name, file.size))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  /** Throws ConflictError when the idea already has a file of that name. */
  public async addAttachment(
    idea: number,
    originalName: string,
    content: Buffer,
    user: User,
  ): Promise<Attachment> {
    if (content.length > MAX_ATTACHMENT_BYTES) {
      throw new BadRequestError('Attachments are limited to 10 MB');
    }
    const name = toSafeName(originalName);
    await this.records.load(idea, 'idea');
    await this.store.add(idea, name, content);
    this.cache.invalidate();
    await this.audit.create('attachment', `${idea}/${name}`, name, user);
    return toAttachment(name, content.length);
  }

  public async readAttachment(idea: number, name: string): Promise<AttachmentContent> {
    assertSafeName(name);
    await this.records.load(idea, 'idea');
    const content = await this.store.read(idea, name);
    return { name, contentType: contentTypeOf(name), content };
  }

  public async deleteAttachment(idea: number, name: string, user: User): Promise<void> {
    assertSafeName(name);
    await this.records.load(idea, 'idea');
    await this.store.remove(idea, name);
    this.cache.invalidate();
    await this.audit.delete('attachment', `${idea}/${name}`, name, user);
  }
}
