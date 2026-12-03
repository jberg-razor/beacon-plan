// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { renderMarkdown } from './markdown';

describe('renderMarkdown', () => {
  it('keeps a mermaid block as escaped source for Mermaid to draw', () => {
    const html = renderMarkdown('```mermaid\ngraph LR\n  A-->B<script>\n```');
    expect(html).toContain('<pre class="mermaid">graph LR\n  A--&gt;B&lt;script&gt;</pre>');
  });

  it('highlights a known language', () => {
    expect(renderMarkdown('```ts\nconst a = 1;\n```')).toContain('hljs-keyword');
  });

  it.each([
    ['a script tag', '<script>alert(1)</script>', '<script'],
    ['an event handler', '<img src="x.png" onerror="alert(1)">', 'onerror'],
    ['a javascript: link', '[click](javascript:alert(1))', 'javascript:'],
  ])('removes %s', (_why, markdown, forbidden) => {
    expect(renderMarkdown(markdown)).not.toContain(forbidden);
  });

  it('renders GitHub task lists', () => {
    expect(renderMarkdown('- [x] done\n- [ ] todo')).toContain('type="checkbox"');
  });
});
