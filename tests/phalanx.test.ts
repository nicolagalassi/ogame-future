// Sensor Phalanx range, checked against the ProxyForGame moon calculator (2026-12-06).
import { describe, expect, it } from 'vitest';
import { discovererPhalanxBonus, phalanxRange, phalanxSpans } from '../src/engines/phalanx';

describe('phalanx range', () => {
  it('is level² − 1 systems, times the Discoverer bonus raised by its enhancement', () => {
    expect(phalanxRange(0)).toBe(0);
    expect(phalanxRange(1)).toBe(0);
    expect(phalanxRange(10)).toBe(99);
    expect(discovererPhalanxBonus(false, 0.5)).toBe(0);
    expect(phalanxRange(10, discovererPhalanxBonus(true))).toBe(118);
    expect(phalanxRange(10, discovererPhalanxBonus(true, 0.5))).toBe(128);
  });

  it('spans one side and the other, wrapping in a round galaxy, clipped in a flat one', () => {
    expect(phalanxSpans(250, 99, 499, true)).toEqual([{ from: 151, to: 349 }]);
    // ProxyForGame: moon in system 5, range 118, round galaxy of 499.
    expect(phalanxSpans(5, 118, 499, true)).toEqual([{ from: 386, to: 499 }, { from: 1, to: 123 }]);
    expect(phalanxSpans(490, 20, 499, true)).toEqual([{ from: 470, to: 499 }, { from: 1, to: 11 }]);
    expect(phalanxSpans(5, 128, 499, false)).toEqual([{ from: 1, to: 133 }]);
    expect(phalanxSpans(250, 300, 499, true)).toEqual([{ from: 1, to: 499 }]);
  });
});
