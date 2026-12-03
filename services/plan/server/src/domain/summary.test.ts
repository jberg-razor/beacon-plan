// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { describe, expect, it } from 'vitest';

import { summarize } from './summary.js';

describe('summarize', () => {
  it.each([
    ['', ''],
    ['One paragraph.', 'One paragraph.'],
    ['First line\nsame paragraph\n\nSecond', 'First line same paragraph'],
    ['## Heading\n\nBody', 'Heading'],
    ['\n\n```js\ncode\n```\n\nAfter code', 'After code'],
    ['A [link](https://x.y) and **bold** `code`', 'A link and bold code'],
    ['![diagram](a.png) caption', 'diagram caption'],
    ['- item one\n- item two', 'item one item two'],
    ['<b>html</b> text', 'html text'],
  ])('summarize(%j) is %j', (body, expected) => {
    expect(summarize(body)).toBe(expected);
  });

  it('cuts long text to 200 characters with an ellipsis', () => {
    const summary = summarize('word '.repeat(100));
    expect(summary.length).toBeLessThanOrEqual(200);
    expect(summary.endsWith('…')).toBe(true);
  });
});
