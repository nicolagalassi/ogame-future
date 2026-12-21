import { describe, expect, it } from 'vitest';
import { LEARN_OFFERS, noteOffers, OFFERS_WINDOW, pipsOf, RARITY_TIERS, rarityModel, type Offers } from '../src/data/orion-rarity';

/** `n` offers of each type, all different. */
const offers = (list: [string, number][]): Offers =>
  Object.fromEntries(list.flatMap(([name, n]) => Array.from({ length: n }, (_, i) => [`${name}|${i}`, [name, i] as [string, number]])));

describe('orion rarity, learned from the scanner', () => {
  it('starts from the source\'s shares, by name in any language seen', () => {
    const m = rarityModel({});
    expect(m.own).toBe(0);
    expect(m.seeded).toBe(true);
    expect(m.of('Incontro alieno piccolo')).toEqual({ count: 0, oneIn: 8, tier: 'common' });
    expect(m.of('  small   alien encounter ')).toEqual(m.of('Incontro alieno piccolo'));
    expect(m.of('Nave madre aliena')).toEqual({ count: 0, oneIn: 582, tier: 'veryRare' });
    expect(m.of('Lifeform Rescue')).toBeNull();
    expect(m.of('')).toBeNull();
    // No fixed shares: from the most offered down, half the offers common, to 80% uncommon, to 95% rare.
    expect(m.of('Incontro pirata medio')!.tier).toBe('common');
    expect(m.of('Soccorso')!.tier).toBe('uncommon');
    expect(m.of('Consegna: Deuterio')!.tier).toBe('uncommon');
    expect(m.of('Difendere')!.tier).toBe('rare');
    expect(m.of('Covo dei pirati')!.tier).toBe('rare');
    expect(m.of('Relitto perduto')!.tier).toBe('veryRare');
    // One pip per level: 1 common … 4 very rare.
    expect(RARITY_TIERS.map(pipsOf)).toEqual([1, 2, 3, 4]);
  });

  it('lets the player\'s own offers take over, learning names the source does not know', () => {
    // A quarter of the way: the player's offers count, the source fills in the rest.
    const some = rarityModel(offers([['Missione nuova', 160]]));
    expect(some.seeded).toBe(true);
    expect(some.own).toBe(160);
    expect(some.of('Missione nuova')).toMatchObject({ count: 160, oneIn: 4, tier: 'common' });
    expect(some.of('Nave madre aliena')!.tier).toBe('veryRare');
    // Enough offers: only the player's count, the source's types not seen are not guessed.
    const all = rarityModel(offers([['Consegna: Metallo', LEARN_OFFERS - 10], ['Nave madre aliena', 10]]));
    expect(all.seeded).toBe(false);
    expect(all.of('Consegna: Metallo')).toEqual({ count: LEARN_OFFERS - 10, oneIn: 1, tier: 'common' });
    expect(all.of('Nave madre aliena')).toEqual({ count: 10, oneIn: 65, tier: 'veryRare' });
    expect(all.of('Incontro alieno piccolo')).toBeNull();
  });

  it('gives types offered alike the same level, even across a boundary', () => {
    // 500 + 75 + 75: the second starts at 77% (uncommon), the third at 88% but ties with it.
    const m = rarityModel(offers([['A', 500], ['B', 75], ['C', 75]]));
    expect(['A', 'B', 'C'].map((n) => m.of(n)!.tier)).toEqual(['common', 'uncommon', 'uncommon']);
  });

  it('writes each offer down once, the newest kept past the window', () => {
    const one = noteOffers({}, [{ key: '1:1:1|A|10|500', name: 'A' }, { key: '', name: 'B' }, { key: '1:1:2|B|10|500', name: '' }], 100)!;
    expect(one).toEqual({ '1:1:1|A|10|500': ['A', 100] });
    // The same cards read again on a redraw: nothing new.
    expect(noteOffers(one, [{ key: '1:1:1|A|10|500', name: 'A' }], 200)).toBeNull();
    const full = offers([['A', OFFERS_WINDOW]]);
    const next = noteOffers(full, [{ key: 'new', name: 'B' }], 1e9)!;
    expect(Object.keys(next).length).toBe(OFFERS_WINDOW);
    expect(next.new).toEqual(['B', 1e9]);
    // The oldest went.
    expect(next['A|0']).toBeUndefined();
  });
});
