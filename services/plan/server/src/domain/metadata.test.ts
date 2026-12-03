// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { describe, expect, it } from 'vitest';

import type { PlanMetadata } from './metadata.js';
import { parseBody, stripMetadata, tryParseMetadata, writeBody } from './metadata.js';

describe('parseBody', () => {
  it.each<[string, string | null, string, PlanMetadata]>([
    ['empty body', null, '', {}],
    ['body without a block', 'Hello\n\nWorld', 'Hello\n\nWorld', {}],
    [
      'block at the end',
      'Text\n\n<!-- beacon-plan {"roadmap":12,"issues":[162]} -->',
      'Text',
      { roadmap: 12, issues: [162] },
    ],
    ['block only', '<!-- beacon-plan {"idea":300} -->', '', { idea: 300 }],
    ['target', 'T\n<!-- beacon-plan {"target":"2027-Q1"} -->\n', 'T', { target: '2027-Q1' }],
    ['invalid JSON is ignored but stripped', 'T\n<!-- beacon-plan {oops} -->', 'T', {}],
    ['wrong types are ignored', 'T\n<!-- beacon-plan {"idea":"x"} -->', 'T', {}],
    [
      'the last valid block wins',
      'A <!-- beacon-plan {"idea":1} -->\n\nB\n<!-- beacon-plan {"idea":2} -->',
      'A \n\nB',
      { idea: 2 },
    ],
    ['ordinary comments stay', 'A <!-- note --> B', 'A <!-- note --> B', {}],
  ])('%s', (_name, raw, body, metadata) => {
    expect(parseBody(raw)).toEqual({ body, metadata });
  });
});

describe('writeBody', () => {
  it.each<[string, string, PlanMetadata, string]>([
    ['no metadata leaves the body alone', 'Text', {}, 'Text'],
    ['empty values are dropped', 'Text', { issues: [], target: '' }, 'Text'],
    ['appends the block', 'Text\n', { roadmap: 12 }, 'Text\n\n<!-- beacon-plan {"roadmap":12} -->'],
    ['block alone for an empty body', '', { idea: 3 }, '<!-- beacon-plan {"idea":3} -->'],
    [
      'dedupes issue numbers',
      'T',
      { issues: [4, 4, 5] },
      'T\n\n<!-- beacon-plan {"issues":[4,5]} -->',
    ],
    [
      'replaces a block a person pasted',
      'T\n<!-- beacon-plan {"idea":9} -->',
      { idea: 1 },
      'T\n\n<!-- beacon-plan {"idea":1} -->',
    ],
    [
      'escapes text that would close the comment',
      'T',
      { target: 'Q1 --> <b>' },
      'T\n\n<!-- beacon-plan {"target":"Q1 --\\u003e \\u003cb\\u003e"} -->',
    ],
  ])('%s', (_name, body, metadata, expected) => {
    expect(writeBody(body, metadata)).toBe(expected);
  });

  it.each<PlanMetadata>([
    { roadmap: 12, issues: [162, 7] },
    { idea: 300 },
    { target: 'Q1 --> 2027 & <later>' },
  ])('round-trips %j', (metadata) => {
    const raw = writeBody('Some **markdown**\n\nMore', metadata);
    expect(parseBody(raw)).toEqual({ body: 'Some **markdown**\n\nMore', metadata });
  });

  it('keeps keys it does not know', () => {
    const { metadata } = parseBody('<!-- beacon-plan {"idea":1,"future":true} -->');
    expect(writeBody('', { ...metadata, idea: 2 })).toBe(
      '<!-- beacon-plan {"idea":2,"future":true} -->',
    );
  });
});

describe('stripMetadata and tryParseMetadata', () => {
  it('strips every block', () => {
    expect(stripMetadata('a<!-- beacon-plan {} -->b<!-- beacon-plan {"idea":1} -->')).toBe('ab');
  });

  it.each([
    ['{"idea":1}', { idea: 1 }],
    ['{"idea":0}', undefined],
    ['[]', undefined],
    ['nope', undefined],
  ])('tryParseMetadata(%s)', (json, expected) => {
    expect(tryParseMetadata(json)).toEqual(expected);
  });
});
