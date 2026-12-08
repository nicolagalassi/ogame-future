import { describe, expect, it } from 'vitest';
import { GAME_MISSION_TONES, MISSION_STYLE, recallTime, wallTime } from '../src/modules/movement';

const at = (s: string) => wallTime(`08.12.2026 ${s}`)!;

describe('recallTime', () => {
  it('reads the game title and, flying out, moves it on by twice the time passed', () => {
    expect(recallTime('Richiama:| 08.12.2026<br>18:20:05', at('16:00:00'), at('16:00:00'))).toBe('18:20:05');
    expect(recallTime('Richiama:| 08.12.2026<br>18:20:05', at('16:00:00'), at('16:00:30'))).toBe('18:21:05');
  });
  it('holding at the target, the way back stays one flight: the time moves once', () => {
    // Arrives at 16:00:20: 20 s out (×2), then 10 s holding (×1).
    expect(recallTime('Recall:| 08.12.2026<br>18:20:05', at('16:00:00'), at('16:00:30'), at('16:00:20'))).toBe('18:20:55');
  });
  it('crosses midnight and ignores a clock behind the page', () => {
    expect(recallTime('08.12.2026<br>23:59:50', at('10:00:00'), at('10:00:10'))).toBe('00:00:10');
    expect(recallTime('8.12.2026 7:05:00', at('10:00:00'), at('09:59:00'))).toBe('07:05:00');
  });
  it('gives nothing without a time', () => {
    expect(recallTime('', 0, 0)).toBeNull();
    expect(wallTime('Richiama')).toBeNull();
  });
});

describe('mission colours', () => {
  it('one variable per mission, no yellow', () => {
    for (const [m, c] of Object.entries(GAME_MISSION_TONES)) expect(MISSION_STYLE).toContain(`[data-mission-type="${m}"] { --fut-mt: ${c}; }`);
    expect(Object.values(GAME_MISSION_TONES).some((c) => /^#F2D04A|^#E9C74B/i.test(c))).toBe(false);
  });
});
