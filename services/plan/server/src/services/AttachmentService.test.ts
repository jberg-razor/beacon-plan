// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { beforeEach, describe, expect, it } from 'vitest';

import { BadRequestError } from '../lib/errors/BadRequestError.js';
import { ConflictError } from '../lib/errors/ConflictError.js';
import { NotFoundError } from '../lib/errors/NotFoundError.js';
import type { Harness } from '../test/harness.js';
import { createHarness, USER } from '../test/harness.js';
import { seedPlan } from '../test/seed.js';
import { assertSafeName, MAX_ATTACHMENT_BYTES, toSafeName } from './AttachmentService.js';

let h: Harness;

beforeEach(() => {
  h = createHarness(seedPlan());
});

describe('file names', () => {
  it.each([
    ['notes.pdf', 'notes.pdf'],
    ['C:\\Users\\me\\Diagram (v2).png', 'Diagram (v2).png'],
    ['../../etc/passwd', 'passwd'],
    ['räksmörgås.txt', 'r_ksm_rg_s.txt'],
    ['.hidden', 'hidden'],
  ])('toSafeName(%j) is %j', (original, expected) => {
    expect(toSafeName(original)).toBe(expected);
  });

  it.each(['', '...', '/'])('toSafeName(%j) is refused', (original) => {
    expect(() => toSafeName(original)).toThrow(BadRequestError);
  });

  it.each(['../x', 'a/b', '.env', ''])('assertSafeName(%j) refuses', (name) => {
    expect(() => assertSafeName(name)).toThrow(BadRequestError);
  });
});

describe('AttachmentService', () => {
  it('adds, lists, reads and deletes an attachment', async () => {
    const added = await h.attachments.addAttachment(300, 'sketch.png', Buffer.from('png!'), USER);
    expect(added).toEqual({ name: 'sketch.png', size: 4, contentType: 'image/png', kind: 'image' });
    await h.attachments.addAttachment(300, 'spec.pdf', Buffer.from('%PDF'), USER);
    const list = await h.attachments.listAttachments(300);
    expect(list.map((a) => [a.name, a.kind])).toEqual([
      ['sketch.png', 'image'],
      ['spec.pdf', 'file'],
    ]);
    expect(h.fake.files.has('attachments/300/sketch.png')).toBe(true);
    const read = await h.attachments.readAttachment(300, 'sketch.png');
    expect(read.content.toString()).toBe('png!');
    await h.attachments.deleteAttachment(300, 'sketch.png', USER);
    expect((await h.attachments.listAttachments(300)).map((a) => a.name)).toEqual(['spec.pdf']);
  });

  it('is a 409 for a name the idea already has', async () => {
    await h.attachments.addAttachment(300, 'a.txt', Buffer.from('1'), USER);
    await expect(
      h.attachments.addAttachment(300, 'a.txt', Buffer.from('2'), USER),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('refuses files over 10 MB', async () => {
    const big = Buffer.alloc(MAX_ATTACHMENT_BYTES + 1);
    await expect(h.attachments.addAttachment(300, 'big.bin', big, USER)).rejects.toBeInstanceOf(
      BadRequestError,
    );
  });

  it.each([
    ['a missing file', () => h.attachments.readAttachment(300, 'none.txt')],
    ['an idea that is an issue', () => h.attachments.listAttachments(142)],
    ['deleting a missing file', () => h.attachments.deleteAttachment(300, 'none.txt', USER)],
  ])('404s for %s', async (_name, call) => {
    await expect(call()).rejects.toBeInstanceOf(NotFoundError);
  });
});
