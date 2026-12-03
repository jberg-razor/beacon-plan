// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

export const SUMMARY_MAX_LENGTH = 200;

function toPlainText(markdown: string): string {
  return markdown
    .replace(/<[^>]+>/g, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}(#{1,6}\s+|>\s?|[-*+]\s+|\d+\.\s+)/gm, '')
    .replace(/[*_~`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The first paragraph of a markdown body as plain text, cut to 200 characters. */
export function summarize(body: string): string {
  const paragraphs = body.split(/\n\s*\n/);
  for (const paragraph of paragraphs) {
    if (paragraph.trimStart().startsWith('```')) {
      continue;
    }
    const text = toPlainText(paragraph);
    if (text !== '') {
      return text.length <= SUMMARY_MAX_LENGTH
        ? text
        : `${text.slice(0, SUMMARY_MAX_LENGTH - 1).trimEnd()}…`;
    }
  }
  return '';
}
