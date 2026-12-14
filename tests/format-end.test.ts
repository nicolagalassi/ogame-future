import { describe, expect, it } from 'vitest';
import { formatEnd } from '../src/core/format';

describe('formatEnd', () => {
  const now = new Date(2026, 10, 28, 12, 0).getTime();
  it('prints the hour alone today', () => {
    expect(formatEnd(new Date(2026, 10, 28, 14, 5).getTime(), now, 'it')).toBe('14:05');
  });
  it('adds the weekday within the week', () => {
    const at = new Date(2026, 10, 30, 9, 30);
    expect(formatEnd(at.getTime(), now, 'it')).toBe(`${at.toLocaleDateString('it', { weekday: 'short' })} 09:30`);
  });
  it('prints the date later on, with the year only when it changes', () => {
    const dec = new Date(2026, 11, 12, 8, 0);
    expect(formatEnd(dec.getTime(), now, 'it')).toBe(`${dec.toLocaleDateString('it', { day: 'numeric', month: 'short' })} 08:00`);
    expect(formatEnd(new Date(2027, 5, 9, 17, 0).getTime(), now, 'it')).toContain('2027');
  });
  it('drops the hour more than a month ahead: the day is enough (Nicola, 2026-12-14)', () => {
    expect(formatEnd(new Date(2027, 4, 1, 17, 37).getTime(), now, 'it')).toBe('1 mag 2027');
    expect(formatEnd(new Date(2162, 3, 18, 12, 40).getTime(), now, 'it')).toBe('18 apr 2162');
    // Within the month the hour stays.
    expect(formatEnd(new Date(2026, 11, 20, 8, 0).getTime(), now, 'it')).toMatch(/ 08:00$/);
  });
});
