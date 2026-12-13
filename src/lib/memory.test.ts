import { expect, test } from '@jest/globals';
import { reviewIds } from './memory';
import { validateNote } from './backup';

const now = new Date('2026-12-11T16:00:00Z');
const zone = 'Asia/Hong_Kong';

test('local anniversaries are uncapped and independent of the five daily picks', () => {
  const rows = Array.from({ length: 20 }, (_, i) => ({
    id: String(i), createdAt: i < 7 ? '2025-12-11T16:00:00Z' : '2025-12-10T16:00:00Z',
  }));
  rows.push({ id: 'today', createdAt: now.toISOString() });
  const result = reviewIds(rows, zone, now);
  expect(result.anniversaries).toHaveLength(7);
  expect(result.random).toHaveLength(5);
  expect(result.random).not.toContain('today');
  expect(new Set([...result.random, ...result.anniversaries]).size).toBe(12);
  expect(reviewIds(rows, zone, new Date('2026-12-12T15:59:59Z'))).toEqual(result);
});

test('no earlier records gives an empty review', () => {
  expect(reviewIds([], zone, now)).toEqual({ anniversaries: [], random: [] });
});

test('backup accepts image-only notes and rejects empty records or invalid dates', () => {
  const note = { id: 'memo', content: '', images: ['images/0-0.png'], tags: ['生活'], createdAt: now.toISOString(), updatedAt: now.toISOString() };
  expect(() => validateNote(note)).not.toThrow();
  expect(() => validateNote({ ...note, images: [] })).toThrow();
  expect(() => validateNote({ ...note, updatedAt: 'invalid' })).toThrow();
});
