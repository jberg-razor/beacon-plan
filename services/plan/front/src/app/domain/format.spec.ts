// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { fileFormat, formatAge, formatDate, formatSize } from './format';

const NOW = new Date('2026-12-03T12:00:00Z');

describe('formatAge', () => {
  it.each([
    ['2026-12-03T11:59:30Z', 'now'],
    ['2026-12-03T11:55:00Z', '5m'],
    ['2026-12-03T09:00:00Z', '3h'],
    ['2026-12-01T12:00:00Z', '2d'],
    ['not a date', ''],
  ])('%s → %s', (iso, expected) => {
    expect(formatAge(iso, NOW)).toBe(expected);
  });

  it('falls back to a date after a week', () => {
    expect(formatAge('2026-11-20T12:00:00Z', NOW)).toBe(formatDate('2026-11-20T12:00:00Z', NOW));
  });
});

describe('formatDate', () => {
  it('leaves out the current year and shows any other', () => {
    expect(formatDate('2026-11-24T12:00:00Z', NOW)).toBe('Nov 24');
    expect(formatDate('2025-11-24T12:00:00Z', NOW)).toBe('Nov 24, 2025');
  });
});

describe('formatSize', () => {
  it.each([
    [512, '512 B'],
    [2048, '2 KB'],
    [3.5 * 1024 * 1024, '3.5 MB'],
  ])('%d bytes → %s', (bytes, expected) => {
    expect(formatSize(bytes)).toBe(expected);
  });
});

describe('fileFormat', () => {
  it.each([
    ['flow.png', 'PNG'],
    ['spec.v2.pdf', 'PDF'],
    ['README', 'FILE'],
    ['.env', 'FILE'],
  ])('%s → %s', (name, expected) => {
    expect(fileFormat(name)).toBe(expected);
  });
});
