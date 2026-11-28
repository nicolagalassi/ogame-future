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
});
