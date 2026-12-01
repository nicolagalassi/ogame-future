import { describe, expect, it, vi } from 'vitest';
import { safely } from '../src/core/safely';

describe('safely', () => {
  it('an error in one part is logged with its name and the parts after it still mount', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const mounted: string[] = [];
    safely('menu', () => mounted.push('menu'));
    safely('dock', () => {
      throw new Error('no #left');
    });
    safely('fleet', () => mounted.push('fleet'));
    expect(mounted).toEqual(['menu', 'fleet']);
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0]!.slice(0, 2)).toEqual(['[Future]', 'dock']);
    warn.mockRestore();
  });
});
