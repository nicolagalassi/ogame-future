import { describe, expect, it } from 'vitest';
import { OFFERS, pipsOf, RARITY_TIERS, rarityOf, tierOf } from '../src/data/orion-rarity';

describe('orion rarity', () => {
  it('finds a type by its exact name, in Italian or in the English seen in game', () => {
    expect(rarityOf('Incontro alieno piccolo')).toEqual({ count: 279, oneIn: 8, tier: 'common' });
    expect(rarityOf('  small   alien encounter ')).toEqual(rarityOf('Incontro alieno piccolo'));
    expect(rarityOf('Mysterious Cloud Nebula')).toEqual({ count: 23, oneIn: 101, tier: 'rare' });
    // A prefix or a part is another type, or none: "Incontro alieno" is not the small one.
    expect(rarityOf('Incontro alieno')!.count).toBe(189);
    expect(rarityOf('Rescue')!.count).toBe(143);
    expect(rarityOf('Lifeform Rescue')).toBeNull();
    expect(rarityOf('')).toBeNull();
    expect(rarityOf('La mia missione')).toBeNull();
  });

  it('splits the 24 types into 7 common, 11 uncommon, 4 rare and 2 very rare by share of the offers', () => {
    expect(tierOf(OFFERS * 0.05)).toBe('common');
    expect(tierOf(OFFERS * 0.05 - 1)).toBe('uncommon');
    expect(tierOf(OFFERS * 0.02)).toBe('uncommon');
    expect(tierOf(OFFERS * 0.02 - 1)).toBe('rare');
    expect(tierOf(OFFERS * 0.005)).toBe('rare');
    expect(tierOf(OFFERS * 0.005 - 1)).toBe('veryRare');
    expect(rarityOf('Salvataggio Forme di vita')!.tier).toBe('uncommon');
    expect(rarityOf('Missione Caos')!.tier).toBe('uncommon');
    expect(rarityOf('Covo dei pirati')!.tier).toBe('rare');
    expect(rarityOf('Nave ammiraglia aliena')!.tier).toBe('rare');
    expect(rarityOf('Mercante specializzato')!.tier).toBe('veryRare');
    expect(rarityOf('Nave madre aliena')).toEqual({ count: 4, oneIn: 582, tier: 'veryRare' });
    // One pip per level: 1 common … 4 very rare.
    expect(RARITY_TIERS.map(pipsOf)).toEqual([1, 2, 3, 4]);
  });
});
