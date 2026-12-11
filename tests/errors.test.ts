import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryStore, Store } from '../src/core/storage';

// The log keeps its list in the module (one per page load): each test loads a fresh copy.
type ErrorsModule = typeof import('../src/core/errors');
let m: ErrorsModule;
beforeEach(async () => {
  vi.resetModules();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  m = await import('../src/core/errors');
});
afterEach(() => vi.restoreAllMocks());

const shared = () => new Store(new MemoryStore(), 'future');

describe('error log', () => {
  it('keeps an error with its part, page and version, and still writes it to the console', () => {
    const store = shared();
    m.attachErrors(store, { page: 'fleetdispatch', version: '1.22.0' }, 1000);
    m.recordError('fleet', new TypeError('x is null'), 2000);
    const [e] = m.loggedErrors();
    expect(e).toMatchObject({ at: 2000, where: 'fleet', message: 'TypeError: x is null', page: 'fleetdispatch', version: '1.22.0', count: 1 });
    expect(store.get(m.ERRORS_KEY, [])).toHaveLength(1);
    expect(console.warn).toHaveBeenCalledWith('[Future]', 'fleet', expect.any(TypeError));
  });

  it('counts the same error again instead of adding it, and writes it at most every 10 seconds', () => {
    const store = shared();
    const set = vi.spyOn(store, 'set');
    m.attachErrors(store, { page: 'overview', version: '1' }, 0);
    for (let i = 0; i < 50; i++) m.recordError('menu', new Error('boom'), 1000 + i);
    expect(m.loggedErrors()).toHaveLength(1);
    expect(m.loggedErrors()[0]!.count).toBe(50);
    expect(set).toHaveBeenCalledTimes(1);
    m.recordError('menu', new Error('boom'), 20_000);
    expect(set).toHaveBeenCalledTimes(2);
    expect(store.get<{ count: number }[]>(m.ERRORS_KEY, [])[0]!.count).toBe(51);
  });

  it('keeps the last 20', () => {
    m.attachErrors(shared(), { page: '', version: '' });
    for (let i = 0; i < 25; i++) m.recordError('p', `e${i}`, i);
    expect(m.loggedErrors()).toHaveLength(m.ERRORS_MAX);
    expect(m.loggedErrors()[0]!.message).toBe('e5');
  });

  it('errors before the storage opens are kept, tagged with the page, and joined after the saved ones', () => {
    const store = shared();
    store.set(m.ERRORS_KEY, Array.from({ length: 20 }, (_, i) => ({ at: i, where: 'old', message: `o${i}`, stack: '', page: 'x', version: '0', count: 1 })));
    m.recordError('boot', new Error('early'), 100);
    m.attachErrors(store, { page: 'galaxy', version: '1.22.0' }, 200);
    const saved = store.get<{ message: string; page: string }[]>(m.ERRORS_KEY, []);
    expect(saved).toHaveLength(20);
    expect(saved.at(-1)).toMatchObject({ message: 'Error: early', page: 'galaxy' });
  });

  it('never throws, even when the storage does: safely would stop every part after the broken one', () => {
    const store = shared();
    vi.spyOn(store, 'set').mockImplementation(() => {
      throw new Error('quota');
    });
    m.attachErrors(store, { page: '', version: '' });
    expect(() => m.recordError('menu', new Error('boom'))).not.toThrow();
    const odd = { toString: () => { throw new Error('no text'); } };
    expect(() => m.recordError('menu', odd)).not.toThrow();
  });

  it('cuts every address to its file name: a report may end up public', () => {
    expect(m.cutAddresses('GuardError: refused https://s1-it.ogame.gameforge.com/game/index.php?page=ingame&component=fleetdispatch&cp=33624011 (page load)'))
      .toBe('GuardError: refused index.php (page load)');
    expect(m.cutAddresses('at f (chrome-extension://abcdef/future.js:12:3)')).toBe('at f (future.js:12:3)');
    expect(m.cutAddresses('at chrome-extension://x/userscript.html?name=Future.user.js&id=9f2:812:17')).toBe('at userscript.html:812:17');
    expect(m.cutAddresses('f@moz-extension://y/future.js:4:2')).toBe('f@future.js:4:2');
    m.attachErrors(shared(), { page: '', version: '' });
    const e = new Error('bad answer from https://x.example/api?key=secret');
    e.stack = 'Error: bad\n    at go (https://x.example/a/b.js?token=t:1:2)';
    m.recordError('sync', e);
    expect(m.loggedErrors()[0]).toMatchObject({ message: 'Error: bad answer from api', stack: 'Error: bad\nat go (b.js:1:2)' });
  });

  it('drops the stack\'s first line when it only repeats the message (Chrome)', () => {
    m.attachErrors(shared(), { page: '', version: '' });
    const e = new TypeError('x is null');
    e.stack = 'TypeError: x is null\n    at f (future.user.js:1:2)';
    m.recordError('fleet', e);
    expect(m.loggedErrors()[0]!.stack).toBe('at f (future.user.js:1:2)');
  });

  it('the report: version and browser first, then the errors newest first, with how many times', () => {
    m.attachErrors(shared(), { page: 'messages', version: '1.22.0' });
    m.recordError('a', 'first', Date.UTC(2026, 11, 11, 10));
    m.recordError('b', 'second', Date.UTC(2026, 11, 11, 11));
    m.recordError('b', 'second', Date.UTC(2026, 11, 11, 12));
    const lines = m.errorsReport('UA/1', 'en-GB').split('\n');
    expect(lines[0]).toBe('Future 1.22.0 · UA/1');
    expect(lines[2]).toMatch(/ · b · messages · 1\.22\.0 · ×2$/);
    expect(lines[3]).toBe('second');
    expect(lines[5]).toMatch(/ · a · messages · 1\.22\.0$/);
    m.clearErrors();
    expect(m.errorsReport('UA/1', 'en-GB')).toBe('Future 1.22.0 · UA/1');
  });

  it('reads Future\'s own file from a stack, never an eval\'s «<anonymous>»', () => {
    expect(m.scriptFile('Error\n    at x (chrome-extension://abc/future.js:10:5)\n    at y (chrome-extension://abc/future.js:20:1)')).toBe('chrome-extension://abc/future.js');
    expect(m.scriptFile('x@moz-extension://def/future.js:3:9\n')).toBe('moz-extension://def/future.js');
    expect(m.scriptFile('Error\n    at bootstrap (future.user.js:812:17)')).toBe('future.user.js');
    expect(m.scriptFile('Error\n    at eval (<anonymous>:1:5)')).toBeNull();
    expect(m.scriptFile(undefined)).toBeNull();
  });

  it('takes the page\'s errors only when their stack runs through Future\'s file', () => {
    m.attachErrors(shared(), { page: '', version: '' });
    m.listenForErrors(window, 'chrome-extension://abc/future.js');
    const ours = new Error('in a click handler');
    ours.stack = 'Error: in a click handler\n    at h (chrome-extension://abc/future.js:5:1)';
    const game = new Error('game script');
    game.stack = 'Error: game script\n    at g (https://s1-it.ogame.gameforge.com/cdn/js/game.js:1:1)';
    window.dispatchEvent(new ErrorEvent('error', { error: game, filename: 'https://s1-it.ogame.gameforge.com/cdn/js/game.js' }));
    window.dispatchEvent(new ErrorEvent('error', { error: ours, filename: 'chrome-extension://abc/future.js' }));
    expect(m.loggedErrors().map((e) => [e.where, e.message])).toEqual([['page', 'Error: in a click handler']]);
  });

  it('listens to nothing when Future\'s file is unknown or is the page itself', () => {
    const add = vi.spyOn(window, 'addEventListener');
    m.listenForErrors(window, null);
    m.listenForErrors(window, `${window.location.origin}/game/index.php`);
    expect(add).not.toHaveBeenCalled();
  });
});
