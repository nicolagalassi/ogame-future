// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { byRank, missionsTotal, noRewards, profit, rankMetric, sortOf, SORT_KEY, BOARD_KEY, FOLD_KEY, IGNORED_KEY, LEDGER_KEY, type Rewards } from '../src/engines/orion';
import { parseSpan, readMissionCard, readRewards, rewardWords } from '../src/data/orion';
import { watchOrion } from '../src/modules/orion';
import { MemoryStore, Store } from '../src/core/storage';
import { translator } from '../src/core/i18n';

const rw = (r: Partial<Rewards>): Rewards => ({ ...noRewards(), ...r });

/** Reward lines as s808 draws them (2026-12-04): resource icons, the random ships' technology icon, a range with no-break spaces and an en dash. */
const line = (inner: string, name: string, amount: string) => `<span class="rewardLine">${inner}<span class="rewardName">${name}</span><span class="rewardAmount">${amount}</span></span>`;
const SHIPS = line('<technology-icon class="randomShips tooltip" data-tooltip-title="Navi casuali"></technology-icon>', 'Navi casuali', '2.320&nbsp;–&nbsp;5.796');
const METAL = (n: string) => line('<resource-icon class="metal tooltip"></resource-icon>', 'Metallo', `≈${n}`);
const CRYSTAL = (n: string) => line('<resource-icon class="crystal tooltip"></resource-icon>', 'Cristallo', `≈${n}`);

describe('orion reward kinds', () => {
  it('reads ranges, and tells ships, artifacts and lifeform experience apart by the game icon and words', () => {
    expect(parseSpan('2.320 – 5.796')).toEqual({ min: 2_320, max: 5_796 });
    expect(parseSpan('10 - 20')).toEqual({ min: 10, max: 20 });
    expect(parseSpan('≈1.000')).toEqual({ min: 1_000, max: 1_000 });
    document.body.innerHTML = `<div>${METAL('181.687.524')}${SHIPS}${line('', 'Reliquie', '3')}${line('', 'Manufatti', '1.200')}${line('', 'Esperienza delle Forme di vita', '40 – 60')}</div>`;
    const words = rewardWords({ scannerLoca: { LOCA_ALL_LIFEFORM_ARTIFACTS: 'Manufatti', LOCA_ORION_REWARD_TYPE_SPECIES_EXPERIENCE: 'Esperienza delle Forme di vita' } });
    const r = readRewards(document.body, '.rewardLine', words);
    expect(r).toMatchObject({ metal: 181_687_524, ships: { min: 2_320, max: 5_796 }, artifacts: { min: 1_200, max: 1_200 }, experience: { min: 40, max: 60 }, rest: ['Reliquie 3'] });
    // Every non-resource line stays in `other` (the archive and the learned multipliers read it).
    expect(r.other).toHaveLength(4);
    // Without any known kind the record is as before.
    document.body.innerHTML = `<div>${METAL('5')}${line('', 'Caccia leggero', '10 - 20')}</div>`;
    expect(readRewards(document.body, '.rewardLine')).toEqual({ ...noRewards(), metal: 5, other: ['Caccia leggero 10 - 20'] });
  });
});

describe('orion sort orders', () => {
  const H = 100_000;
  it('ranks a reward per hour of lithium production; the cards without it go after, by the main index', () => {
    const a = rw({ metal: 9_000_000, crystal: 1_000_000 });
    const b = rw({ metal: 1_000_000, crystal: 3_000_000 });
    const c = rw({ metal: 50_000_000 });
    const pa = profit(1_000_000, a, H), pb = profit(1_000_000, b, H), pc = profit(1_000_000, c, H);
    // Per unit of lithium the redemption costs, whatever the production (Nicola, 2026-12-21).
    expect(rankMetric('crystal', pa, a, 0)).toBe(1);
    expect(rankMetric('crystal', pb, b, 0)).toBe(3);
    expect(rankMetric('crystal', pc, c, 0)).toBeNull();
    const cards = [{ id: 'a', metric: rankMetric('crystal', pa, a, 0), index: pa.index }, { id: 'b', metric: rankMetric('crystal', pb, b, 0), index: pb.index }, { id: 'c', metric: null, index: pc.index }];
    expect(cards.sort(byRank).map((x) => x.id)).toEqual(['b', 'a', 'c']);
    // Ships: the middle of the range. A free redemption comes first.
    const ships = rw({ ships: { min: 100, max: 300 } });
    expect(rankMetric('ships', profit(1_000_000, ships, H), ships, 0)).toBe(0.0002);
    const free = rw({ crystal: 1, lithium: 2_000_000 });
    expect(rankMetric('crystal', profit(1_000_000, free, H), free, 0)).toBeGreaterThan(1e17);
    // Rarity: the rarer (one offer in more), the higher; a type of unknown rarity has none.
    expect(rankMetric('rarity', pa, a, 63)).toBe(63);
    expect(rankMetric('rarity', pa, a, null)).toBeNull();
    // The production does not change the figures: the main index is MSU per lithium.
    expect(rankMetric('crystal', profit(1_000_000, b, 0), b, 0)).toBe(3);
    expect(rankMetric('lithium', pa, a, 0)).toBe(pa.index);
    expect(pa.index).toBe(9 + 1.5);
    // MSU per hour of the mission: back as an order of its own; a card without its length has none.
    expect(rankMetric('hour', pa, a, 0, 4)).toBe(pa.msu / 4);
    expect(rankMetric('hour', pa, a, 0, 0)).toBeNull();
    expect(sortOf('nonsense')).toBe('lithium');
    expect(sortOf('artifacts')).toBe('artifacts');
    // MSU per hour of mission is gone (2026-12-11): a saved pick falls back to the main order.
    expect(sortOf('mission')).toBe('lithium');
    expect(sortOf('rarity')).toBe('rarity');
  });

  it('adds the missions under way up; the ships of an unknown type are counted as not valued', () => {
    const t = missionsTotal([
      { rewards: rw({ metal: 100, crystal: 50, ships: { min: 10, max: 30 }, other: ['Navi casuali 10 – 30'] }), cost: 40, extra: 25 },
      { rewards: rw({ deuterium: 20, ships: { min: 1, max: 2 }, artifacts: { min: 5, max: 5 }, other: ['Navi casuali 1 – 2', 'Manufatti 5'] }), cost: 10, extra: null },
      { rewards: rw({ metal: 10 }), cost: 5, extra: 0 },
    ]);
    expect(t).toMatchObject({ count: 3, metal: 110, crystal: 50, deuterium: 20, cost: 55, extraMsu: 25, unvalued: 1, ships: { min: 11, max: 32 }, artifacts: { min: 5, max: 5 }, experience: { min: 0, max: 0 } });
    expect(t.msu).toBe(110 + 50 * 1.5 + 20 * 3);
  });
});

describe('orion page: total and order', () => {
  const mission = (id: string, name: string, coords: string, rewards: string, cost: string) => `<div class="anomalyMission pvp" data-space-object-id="${id}">
    <div class="missionDetailsTitle"><span class="missionNameText">${name}</span><div class="missionDetailsSubtitle"><span class="missionLevel">Livello 500</span><span class="titleTypeIcon">PvP</span><span class="titleTypeIcon">Battaglia</span></div></div>
    <div class="missionRouteLabels"><div class="routeLabelCell"><span class="nodeCoords">${coords}</span></div></div><span class="nodeWave">Ondata: 1 / 6</span><span id="despawn_${id}" data-seconds="7200"></span>
    <div class="missionActionBar"></div>
    <div class="missionDetailsTable"><div class="missionDetailsRow"><span class="cell"><span class="cellLabel">Costi della ricompensa</span><span class="rewardCostsValue" data-tooltip-title="${cost}">x<lithium-icon></lithium-icon></span></span></div>
    <div class="missionDetailsRow"><span class="cell possibleRewardsCell"><span class="possibleRewardsList">${rewards}</span></span></div></div>
    <div class="missionDetailsTable"><div class="missionDetailsRow"><span class="cell rewardsCell"><span class="rewardLine rewardLineEmpty">Nessuna ricompensa</span></span></div></div></div>`;

  it('says the lithium left after paying the anomaly, not the lithium there to pay it (#419)', () => {
    document.body.innerHTML = `<span id="lithiumAmount">7.282.153</span><div id="scannerResultHolder"><div class="scannerResultCard"><div class="scannerResultName">Covo dei pirati</div>
      <div class="scannerResultTable"><div class="scannerResultRow header"></div><div class="scannerResultRow">
      <div class="cell">300</div><div class="cell"><a>[1:2:3]</a></div><div class="cell">2h</div><div class="cell">3</div><div class="cell">20.000</div><div class="cell">Battaglia</div>
      <div class="cell" data-tooltip-title="2.000.000"><lithium-icon></lithium-icon>2M</div></div></div>
      <div class="scannerResultRewardsList">${METAL('943.352')}</div></div></div>`;
    watchOrion({ doc: document, store: new Store(new MemoryStore(), 't-left'), t: translator('it'), locale: 'it', sim: { server: 's1-it', lang: 'it', tool: () => 'ogametools', player: () => null } } as never);
    // 7,28M there, 2,0M for the anomaly: 5,28M left at the end.
    const go = document.querySelector('.fut-or-go')!;
    expect(go.getAttribute('title')).toContain('alla fine restano 5,3M di litio libero');
  });

  it('writes the same words on every mission, also where the title is short of room (#446)', () => {
    document.body.innerHTML = `<span id="lithiumAmount">7.282.153</span><div class="orionTabContentWrapper anomalyMissions">
      ${mission('1', 'Covo dei pirati', '1:2:3', METAL('943.352'), '158.095')}${mission('2', 'Squadrone di caccia', '1:2:4', METAL('943.352'), '158.095')}</div>`;
    const titles = () => [...document.querySelectorAll('.missionDetailsTitle')];
    // The second title is a few pixels too wide.
    const wide = vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockImplementation(function (this: Element) { return titles()[1]?.contains(this) ? 230 : 0; });
    watchOrion({ doc: document, store: new Store(new MemoryStore(), 't-words'), t: translator('it'), locale: 'it', sim: { server: 's1-it', lang: 'it', tool: () => 'ogametools', player: () => null } } as never);
    wide.mockRestore();
    expect(titles().map((x) => x.className)).toEqual(['missionDetailsTitle fut-or-titled', 'missionDetailsTitle fut-or-titled']);
    for (const x of titles()) expect(x.querySelector('.fut-or-val small')!.textContent).toContain('stima');
  });

  it('has one shape and one place for the value, however many the rewards (#444)', () => {
    const card = (n: number, rewards: string, cost: string) => `<div class="scannerResultCard"><div class="scannerResultName">Covo dei pirati</div>
      <div class="scannerResultTable"><div class="scannerResultRow header"></div><div class="scannerResultRow">
      <div class="cell">300</div><div class="cell"><a>[1:2:${n}]</a></div><div class="cell">2h</div><div class="cell">5</div><div class="cell">20.000</div><div class="cell">Battaglia</div>
      <div class="cell" data-tooltip-title="${cost}"><lithium-icon></lithium-icon>${cost}</div></div></div>
      <div class="scannerResultRewards"><div class="scannerResultRewardsList">${rewards}</div></div>
      <div class="scannerResultBriefingRow"><div class="scannerResultBriefing"><div class="scannerResultBriefingText">Una chiamata.</div></div><div class="scannerResultButtonContainer"></div></div></div>`;
    document.body.innerHTML = `<span id="lithiumAmount">7.282.153</span><div id="scannerResultHolder">${card(1, METAL('943.352'), '2.000.000')}${card(2, METAL('943.352').repeat(6), '10.000.000')}</div>`;
    watchOrion({ doc: document, store: new Store(new MemoryStore(), 't-shape'), t: translator('it'), locale: 'it', sim: { server: 's1-it', lang: 'it', tool: () => 'ogametools', player: () => null } } as never);
    const values = [...document.querySelectorAll('.scannerResultCard .fut-or-worth')];
    expect(values).toHaveLength(2);
    for (const v of values) {
      // Beside the button that launches it, the same class whatever the card: no narrower shape.
      expect(v.nextElementSibling!.className).toBe('scannerResultButtonContainer');
      expect(v.className).toBe('fut-or-x fut-or-worth');
      expect([...v.children].map((x) => x.className.split(' ')[0])).toEqual(['fut-or-total', 'fut-or-go']);
      expect(v.querySelector('.fut-or-hour b')).not.toBeNull();
    }
    expect(document.querySelectorAll('.scannerResultRewardsList .fut-or-total')).toHaveLength(0);
    // What the lithium pays is written, not only in the tooltip.
    const go = [...document.querySelectorAll('.fut-or-go')].map((x) => x.textContent);
    expect(go).toContain('Puoi lanciarla');
    expect(go.find((x) => /ondate/.test(x!))).toMatch(/^\d\/5 ondate$/);
  });

  it('counts each scanner offer once for the rarity, however often the page is drawn', () => {
    const scan = (name: string, coords: string, level: number) => `<div class="scannerResultCard"><div class="scannerResultName">${name}</div>
      <div class="scannerResultTable"><div class="scannerResultRow header"></div><div class="scannerResultRow">
      <div class="cell">${level}</div><div class="cell"><a>[${coords}]</a></div><div class="cell">2h</div><div class="cell">3</div><div class="cell">20.000</div><div class="cell">Battaglia</div>
      <div class="cell" data-tooltip-title="158.095"><lithium-icon></lithium-icon>158K</div></div></div>
      <div class="scannerResultRewardsList">${METAL('943.352')}</div></div>`;
    document.body.innerHTML = `<span id="lithiumAmount">7.282.153</span><div id="scannerResultHolder">${scan('Covo dei pirati', '1:2:3', 300)}${scan('Missione nuova', '1:2:4', 310)}</div>`;
    const store = new Store(new MemoryStore(), 't-learn');
    watchOrion({ doc: document, store, t: translator('it'), locale: 'it', sim: { server: 's1-it', lang: 'it', tool: () => 'ogametools', player: () => null } } as never);
    const keys = () => Object.keys(store.get<Record<string, unknown>>('orion.offers', {})).sort();
    expect(keys()).toEqual(['1:2:3|Covo dei pirati|300|158095', '1:2:4|Missione nuova|310|158095']);
    // A name the source does not know has a rarity as soon as it is seen.
    const title = (n: number) => document.querySelectorAll('.scannerResultCard')[n]!.querySelector('.fut-or-rar')?.getAttribute('title') ?? '';
    expect(title(1)).toContain('Imparata dalle tue scansioni: 2 offerte su 650');
    // Drawn again (a new order): the same two offers, not four.
    const select = document.querySelector<HTMLSelectElement>('.fut-or-sort select')!;
    select.value = 'rarity';
    select.dispatchEvent(new Event('change'));
    expect(keys()).toHaveLength(2);
    // No note under the lithium box (Nicola, 2026-12-21).
    expect(document.querySelector('.fut-or-box')!.textContent).not.toContain('Nessuna anomalia in corso in memoria');
    // Each card: ×MSU per lithium big, the rest as badges. The grades still learning: no badge on the cards,
    // how many offers were seen said once, in the lithium box.
    const card = (n: number) => document.querySelectorAll('.scannerResultCard')[n]!;
    expect(card(0).querySelector('.fut-or-g')).toBeNull();
    expect(document.querySelector('.fut-or-box')!.textContent).toContain('2/100 offerte viste: poi le classi S–C');
    // No anomaly under way: nothing held, no «0 da tenere per 0».
    expect(document.querySelector('.fut-or-box')!.textContent).not.toContain('da tenere');
    // The tag in the title row: the value and, while the grades learn, a verdict from its share of the best type
    // learned from these cards (all resources), at 10 waves (Nicola, 2026-12-22: the verdict at a glance).
    const tag = (n: number) => card(n).querySelector('.scannerResultName')!.parentElement!.querySelector('.fut-or-tag')!;
    expect(card(0).querySelector('.fut-or-val')!.textContent).toBe('×6EccellenteMSU per litio');
    expect(tag(0).getAttribute('title')).toMatch(/«Covo dei pirati» con 10 ondate \(.*Questa rende il 88% del massimo/);
    expect(tag(0).classList.contains('fut-or-t-top')).toBe(true);
    expect(card(0).querySelector('.fut-or-total')!.textContent).toBe('≈943k MSU472k/h');
    expect(card(0).querySelector('.fut-or-total')!.getAttribute('title')).toContain('≈943k MSU in tutto');
    // MSU per hour of the mission beside the total, always (Nicola, 2026-12-22): not framed until it is the order.
    expect(card(0).querySelector('.fut-or-total .fut-or-hour')!.getAttribute('title')).toBe('≈472k MSU/h di missione');
    expect(card(0).querySelector('.fut-or-hour')!.classList.contains('fut-or-rank')).toBe(false);
    // And in the tag's tooltip.
    expect(tag(0).getAttribute('title')).toContain('≈472k MSU/h di missione');
    // Enough offers seen, all worth less: the best grade, the share in its tooltip.
    store.set('orion.offers', Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`k${i}`, ['A', i, 1]])));
    select.value = 'hour';
    select.dispatchEvent(new Event('change'));
    expect(card(0).querySelector('.fut-or-g')!.className).toBe('fut-or-g fut-or-g-Sp');
    expect(card(0).querySelector('.fut-or-g')!.getAttribute('title')).toContain('Classe S+: rende per litio almeno quanto 100%');
    // Ordered by MSU per hour of the mission: that badge, framed.
    expect(card(0).querySelector('.fut-or-hour')!.classList.contains('fut-or-rank')).toBe(true);
    expect(card(0).querySelector('.fut-or-hour b')!.textContent).toBe('472k');
    // Learned: the grade colours the tag, and the box no longer counts.
    expect(tag(0).classList.contains('fut-or-t-best')).toBe(true);
    expect(tag(0).getAttribute('title')).toContain('Classe S+');
    expect(document.querySelector('.fut-or-box')!.textContent).not.toContain('offerte viste');
  });

  it('values a card with ships only from what its type paid in your collected waves; «×?» and no grade before any', () => {
    // A hunting squadron: light fighters only, in a random number (Nicola, 2026-12-21).
    const scan = `<div class="scannerResultCard"><div class="scannerResultName">Squadrone di caccia</div>
      <div class="scannerResultTable"><div class="scannerResultRow header"></div><div class="scannerResultRow">
      <div class="cell">700</div><div class="cell"><a>[1:2:5]</a></div><div class="cell">5h</div><div class="cell">3</div><div class="cell">3.000</div><div class="cell">Battaglia</div>
      <div class="cell" data-tooltip-title="158.095"><lithium-icon></lithium-icon>158K</div></div></div>
      <div class="scannerResultRewardsList">${SHIPS}</div></div>`;
    document.body.innerHTML = `<span id="lithiumAmount">7.282.153</span><div id="scannerResultHolder">${scan}</div>`;
    const store = new Store(new MemoryStore(), 't-paid');
    const opts = { doc: document, store, t: translator('it'), locale: 'it', sim: { server: 's1-it', lang: 'it', tool: () => 'ogametools', player: () => null } } as never;
    watchOrion(opts);
    const val = () => document.querySelector('.fut-or-val')!;
    const tip = () => document.querySelector('.fut-or-tag')!.getAttribute('title');
    expect(val().textContent).toBe('×?MSU per litio');
    expect(tip()).toContain('non ancora stimato');
    expect(document.querySelector('.fut-or-tag')!.classList.contains('fut-or-t-none')).toBe(true);
    expect(document.querySelector('.fut-or-g')).toBeNull();
    // Noted for the rarity, without a value for the grades.
    expect(Object.values(store.get<Record<string, unknown[]>>('orion.offers', {}))[0]).toHaveLength(2);
    // Two waves of the same type collected: 1.000 light fighters each (4.500 MSU apiece at build cost) for 1M of lithium.
    const wave = { at: 1, wave: 1, waves: 3, cost: 1_000_000, lithium: 0, metal: 0, crystal: 0, deuterium: 0, other: [], ships: { 204: 1_000 } };
    const entry = { id: 'h1', name: 'Squadrone di caccia', coords: '1:2:9', level: 700, stars: 5, mode: '', kind: 'Battaglia', spawnedAt: 0, wave: 2, waves: 3, firstSeen: 0, lastSeen: 0, status: 'running', endedAt: 0, collections: [wave, { ...wave, wave: 2 }] };
    store.set('orion.archive', { entries: { h1: entry } });
    document.body.innerHTML = `<span id="lithiumAmount">7.282.153</span><div id="scannerResultHolder">${scan}</div>`;
    watchOrion(opts);
    expect(val().textContent).toMatch(/^≈×4,5/);
    expect(tip()).toMatch(/^Valore dai tuoi 2 riscatti veri di questo tipo \(il riscatto tipico\)/);
    // Valued now, it counts for the grades (still learning: said in the box, no badge on the card).
    expect(document.querySelector('.fut-or-box')!.textContent).toMatch(/\d+\/100 offerte viste: poi le classi/);
  });

  it('values a type from its real claims once there are 3, before what its offers promise; the best follows (Nicola, 2026-12-22)', () => {
    // Its offers taught 1 MSU per lithium; three claims of the type paid 5M per 1M (×5 before waves).
    const scan = (rewards: string) => `<div class="scannerResultCard"><div class="scannerResultName">Missione Caos</div>
      <div class="scannerResultTable"><div class="scannerResultRow header"></div><div class="scannerResultRow">
      <div class="cell">600</div><div class="cell"><a>[1:2:5]</a></div><div class="cell">2h</div><div class="cell">1</div><div class="cell">3.000</div><div class="cell">Battaglia</div>
      <div class="cell" data-tooltip-title="2.000.000"><lithium-icon></lithium-icon>2M</div></div></div>
      <div class="scannerResultRewardsList">${rewards}</div></div>`;
    const draw = (claims: number, rewards = `${METAL('943.352')}${SHIPS}`) => {
      const store = new Store(new MemoryStore(), `t-real-${claims}`);
      store.set('orion.mult', { 'Missione Caos|': 1 });
      const c = { at: 1, wave: 1, waves: 1, cost: 1_000_000, lithium: 0, metal: 5_000_000, crystal: 0, deuterium: 0, other: [], ships: {} };
      store.set('orion.archive', { entries: { e: { id: 'e', name: 'Missione Caos', coords: '1:2:9', level: 600, stars: 4, mode: '', kind: 'Battaglia', spawnedAt: 0, wave: 1, waves: 1, firstSeen: 0, lastSeen: 0, status: 'collected', endedAt: 0, collections: Array.from({ length: claims }, () => c) } } });
      document.body.innerHTML = `<span id="lithiumAmount">7.282.153</span><div id="scannerResultHolder">${scan(rewards)}</div>`;
      watchOrion({ doc: document, store, t: translator('it'), locale: 'it', sim: { server: 's1-it', lang: 'it', tool: () => 'ogametools', player: () => null } } as never);
      return document.querySelector('.fut-or-tag')!;
    };
    // Two claims: still the offers' estimate (943k of metal and the ships' share of a 2M budget, ≈ ×0,9).
    expect(draw(2).querySelector('.fut-or-val b')!.textContent).toBe('×0,9');
    // Three: what the type really paid, ×5 at its one wave; it is now the best type, said where it comes from.
    const tag = draw(3);
    expect(tag.querySelector('.fut-or-val b')!.textContent).toBe('×5');
    expect(tag.getAttribute('title')).toContain('Valore dai tuoi 3 riscatti veri di questo tipo');
    expect(tag.getAttribute('title')).toContain('dai tuoi 3 riscatti veri di questo tipo; livello e stelle non contano');
    // Resources only are exact on the card: the claims do not change them.
    expect(draw(3, METAL('943.352')).querySelector('.fut-or-val b')!.textContent).toBe('×0,5');
  });

  it('leaves the missions switched off in the lithium list out of the total and of the lithium spent (#371)', () => {
    document.body.innerHTML = `<span id="lithiumAmount">7.282.153</span><div class="orionTabContentWrapper anomalyMissions">
      ${mission('1', 'Missione Caos', '3:256:10', `${METAL('182.000.000')}${CRYSTAL('10.000.000')}`, '14.700.000')}
      ${mission('2', 'Incontro alieno', '3:259:7', `${METAL('15.000.000')}${CRYSTAL('18.000.000')}`, '6.300.000')}</div>`;
    const store = new Store(new MemoryStore(), 't-ign');
    store.set(IGNORED_KEY, { '3:256:10': true });
    watchOrion({ doc: document, store, t: translator('it'), locale: 'it', sim: { server: 's1-it', lang: 'it', tool: () => 'ogametools', player: () => null } } as never);
    const sum = document.querySelector('.fut-or-sum')!;
    expect(sum.querySelector('.fut-or-cap')!.textContent).toBe('Missioni in corso (1)');
    expect([...sum.querySelectorAll('.fut-or-chips > .fut-or-chip')].map((x) => x.textContent)).toEqual(['15,0M', '18,0M', '−6,3M']);
    // It says how many are left out, so the count matches the cards below.
    expect(sum.querySelector('.fut-or-off')!.textContent).toBe('1 esclusa');
  });

  it('sums the missions on the missions tab and orders the cards by the pick', () => {
    document.body.innerHTML = `<span id="lithiumAmount">7.282.153</span><div class="orionTabContentWrapper anomalyMissions">
      ${mission('1', 'Missione Caos', '3:256:10', `${METAL('182.000.000')}${CRYSTAL('10.000.000')}${SHIPS}`, '14.700.000')}
      ${mission('2', 'Incontro alieno', '3:259:7', `${METAL('15.000.000')}${CRYSTAL('18.000.000')}`, '6.300.000')}</div>`;
    const store = new Store(new MemoryStore(), 't');
    watchOrion({ doc: document, store, t: translator('it'), locale: 'it', sim: { server: 's1-it', lang: 'it', tool: () => 'ogametools', player: () => null } } as never);
    // The free lithium first and big, in the head line; the other figures as pills under it, each figure before its words.
    const free = document.querySelector('.fut-or-box .fut-or-head .fut-or-free')!;
    expect(free.querySelector('b')!.textContent).toBe('-13,7M');
    // Short of lithium for the missions: the free figure in red.
    expect(free.classList.contains('neg')).toBe(true);
    const kline = document.querySelector('.fut-or-box .fut-or-kline')!;
    expect([...kline.querySelectorAll('.fut-or-k')].filter((x) => x.querySelector('b')).map((x) => [x.querySelector('b')!.textContent, x.textContent])).toEqual([
      ['21,0M', '21,0M da tenere per 2 anomalie'],
      ['7,3M', '7,3M in cassa'],
    ]);
    expect(document.querySelector('.fut-or-kpis, .fut-or-kpi')).toBeNull();
    const sum = document.querySelector('.fut-or-sum')!;
    expect(sum.querySelector('.fut-or-cap')!.textContent).toBe('Missioni in corso (2)');
    // As the mission cards (#342): title and total on one line, the rewards and the cost as chips under them.
    expect(sum.querySelector('.fut-or-top .fut-or-val')!.textContent).toBe('≈239MMSU in tutto');
    expect([...sum.querySelectorAll('.fut-or-chips > .fut-or-chip')].map((x) => x.textContent)).toEqual(['197M', '28,0M', '2,3k–5,8kNavi casuali', '−21,0M']);
    expect(sum.querySelector('.fut-or-t, .fut-or-tiles')).toBeNull();
    // The ships of a type Future has not learned yet stay out of the MSU, and it says so.
    expect(sum.querySelector('.fut-or-risk')!.textContent).toBe('1 con navi non stimate');
    const names = () => [...document.querySelectorAll('.anomalyMission .missionNameText')].map((x) => x.textContent);
    expect(names()).toEqual(['Missione Caos', 'Incontro alieno']);
    const select = document.querySelector<HTMLSelectElement>('.fut-or-sort select')!;
    // No MSU per hour of mission here: the missions tab does not give a mission's length.
    expect([...select.options].map((x) => x.value)).not.toContain('hour');
    // Ships come by the piece: per 1M lithium, not «×0».
    select.value = 'ships';
    select.dispatchEvent(new Event('change'));
    expect(document.querySelector('.anomalyMission .fut-or-rank')!.textContent).toBe('Navi casuali: 276 per 1M di litio');
    const sel = () => document.querySelector<HTMLSelectElement>('.fut-or-sort select')!;
    sel().value = 'crystal';
    sel().dispatchEvent(new Event('change'));
    expect(store.get(SORT_KEY, '')).toBe('crystal');
    expect(names()).toEqual(['Incontro alieno', 'Missione Caos']);
    expect(document.querySelector('.anomalyMission .fut-or-rank')!.textContent).toBe('Cristallo: ×2,9 per litio');
    // The mission's whole MSU next to the rate.
    expect(document.querySelector('.anomalyMission .fut-or-total')!.textContent).toBe('≈42,0M MSU la missione intera (stima)');
    expect(document.querySelector('.anomalyMission')!.classList.contains('fut-or-card')).toBe(true);
    // The pick survives a redraw: the select shows it.
    expect(document.querySelector<HTMLSelectElement>('.fut-or-sort select')!.value).toBe('crystal');
    expect(readMissionCard(document.querySelector('.anomalyMission')!).possible.ships).toBeUndefined();
    // The missions tab lists the missions itself: no lithium rows with switches there, and none on the cards.
    expect(document.querySelector('.fut-or-row, .fut-or-sw')).toBeNull();
    // The eye: the box down to its head, the free lithium in it, no missions total; kept across redraws.
    document.querySelector<HTMLButtonElement>('.fut-or-fold')!.click();
    expect(store.get(FOLD_KEY, false)).toBe(true);
    expect(document.querySelector('.fut-or-box')!.classList.contains('folded')).toBe(true);
    expect(document.querySelector('.fut-or-kline, .fut-or-sum')).toBeNull();
    expect(document.querySelector('.fut-or-free')!.textContent).toContain('Litio libero');
    // Pressed means the figures are shown (the button is named after them): hidden, not pressed.
    expect(document.querySelector('.fut-or-fold')!.getAttribute('aria-pressed')).toBe('false');
    // The figures on the cards go too (hidden by the page's attribute, still drawn for when they come back).
    expect(document.documentElement.hasAttribute('data-fut-or-hidden')).toBe(true);
    expect(document.querySelector('.anomalyMission .fut-or-tag')).not.toBeNull();
    document.querySelector<HTMLButtonElement>('.fut-or-fold')!.click();
    expect(document.querySelector('.fut-or-sum')).not.toBeNull();
    expect(document.documentElement.hasAttribute('data-fut-or-hidden')).toBe(false);
    // The game lists the possible rewards itself: the card gets the tag and the figures, not the rewards again.
    expect(document.querySelector('.anomalyMission')!.querySelectorAll('.fut-or-chip')).toHaveLength(0);
  });

  it('lists the held anomalies under the lithium\'s figures, before the board; the whole tile switches one off', async () => {
    const card = `<div class="scannerResultCard"><div class="scannerResultName">Missione Caos</div>
      <div class="scannerResultTable"><div class="scannerResultRow header"></div><div class="scannerResultRow">
      <div class="cell">600</div><div class="cell"><a>[1:2:5]</a></div><div class="cell">2h</div><div class="cell">1</div><div class="cell">3.000</div><div class="cell">Battaglia</div>
      <div class="cell" data-tooltip-title="2.000.000"><lithium-icon></lithium-icon>2M</div></div></div>
      <div class="scannerResultRewardsList">${METAL('9.000.000')}</div></div>`;
    document.body.innerHTML = `<span id="lithiumAmount">60.000.000</span><div id="scannerResultHolder">${card}</div>`;
    const store = new Store(new MemoryStore(), 't-held');
    const now = Date.now();
    const rec = (coords: string, name: string, cost: number, endAt: number) => ({ coords, name, cost, lithium: 0, endAt, source: 'mission', at: now });
    store.set(LEDGER_KEY, { '3:1:1': rec('3:1:1', 'Incontro alieno', 6_000_000, now + 3_600_000), '3:1:2': rec('3:1:2', 'Covo dei pirati', 2_000_000, now - 1_000) });
    store.set(BOARD_KEY, true);
    // jsdom lays nothing out: the board lists only the cards on show.
    const shown = vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as never);
    watchOrion({ doc: document, store, t: translator('it'), locale: 'it', sim: { server: 's1-it', lang: 'it', tool: () => 'ogametools', player: () => null } } as never);
    const order = () => [...document.querySelector('.fut-or-box')!.children].map((x) => x.classList[0]);
    expect(order()).toEqual(['fut-or-head', 'fut-or-kline', 'fut-or-rows', 'fut-or-board']);
    // Their sum heads them, last of the figures' line.
    expect(document.querySelector('.fut-or-kline')!.lastElementChild!.textContent).toBe('8,0M da tenere per 2 anomalie');
    const tiles = () => [...document.querySelectorAll<HTMLButtonElement>('.fut-or-rows > button[role="switch"]')];
    expect(tiles().map((x) => x.querySelector('.n')!.textContent)).toEqual(['Covo dei pirati[3:1:2] · finita, da pagare ora', 'Incontro alieno[3:1:1] · finisce tra 1h 00m']);
    expect(tiles()[1]!.getAttribute('aria-label')).toBe('Conta nel piano del litio: Incontro alieno [3:1:1]');
    // Anywhere on the tile, not only on the knob.
    tiles()[1]!.querySelector<HTMLElement>('.v')!.click();
    expect(store.get(IGNORED_KEY, {})).toEqual({ '3:1:1': true });
    await vi.waitFor(() => expect(tiles()[1]!.classList.contains('off')).toBe(true));
    expect(tiles()[1]!.getAttribute('aria-checked')).toBe('false');
    expect(tiles()[1]!.textContent).toContain('[3:1:1] · esclusa');
    expect(document.querySelector('.fut-or-kline')!.lastElementChild!.textContent).toBe('2,0M da tenere per 1 anomalia');
    shown.mockRestore();
  });

  it('draws on the ranking board the figure the cards are ordered by, not always MSU per lithium (#434)', () => {
    const shown = vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as never);
    const card = (name: string, coords: string, hours: string, rewards: string) => `<div class="scannerResultCard"><div class="scannerResultName">${name}</div>
      <div class="scannerResultTable"><div class="scannerResultRow header"></div><div class="scannerResultRow">
      <div class="cell">600</div><div class="cell"><a>[${coords}]</a></div><div class="cell">${hours}</div><div class="cell">1</div><div class="cell">3.000</div><div class="cell">Battaglia</div>
      <div class="cell" data-tooltip-title="2.000.000"><lithium-icon></lithium-icon>2M</div></div></div>
      <div class="scannerResultRewardsList">${rewards}</div></div>`;
    // The first gives more per lithium (×6), the second more per hour of mission (8M in 1h).
    document.body.innerHTML = `<span id="lithiumAmount">60.000.000</span><div id="scannerResultHolder">${card('Missione Caos', '1:2:5', '4h', METAL('12.000.000'))}${card('Incontro alieno', '1:2:6', '1h', METAL('8.000.000'))}</div>`;
    const store = new Store(new MemoryStore(), 't-metric');
    store.set(BOARD_KEY, true);
    watchOrion({ doc: document, store, t: translator('it'), locale: 'it', sim: { server: 's1-it', lang: 'it', tool: () => 'ogametools', player: () => null } } as never);
    const bars = () => [...document.querySelectorAll<HTMLElement>('.fut-or-brow')].map((x) => [x.querySelector('.n')!.firstChild!.textContent, x.querySelector('.bar b')!.textContent, x.querySelector('.bar small')?.textContent ?? '', x.querySelector<HTMLElement>('.bar i')!.style.width]);
    const sort = (by: string) => {
      const el = document.querySelector<HTMLSelectElement>('.fut-or-sort select')!;
      el.value = by;
      el.dispatchEvent(new Event('change'));
    };
    expect(bars()).toEqual([['Missione Caos', '×6', '', '100%'], ['Incontro alieno', '×4', '', '66.6667%']]);
    sort('hour');
    expect(bars()).toEqual([['Incontro alieno', '8,0M/h', '×4', '100%'], ['Missione Caos', '3,0M/h', '×6', '37.5%']]);
    expect(document.querySelector('.fut-or-brow')!.getAttribute('title')).toContain('MSU/h di missione: 8,0M/h\nMSU per litio: ×4');
    sort('metal');
    expect(bars().map((x) => x.slice(0, 3))).toEqual([['Missione Caos', '×6', ''], ['Incontro alieno', '×4', '']]);
    // Nobody gives crystal: no figure, no bar.
    sort('crystal');
    expect(bars().map((x) => [x[1], x[3]])).toEqual([['–', '0%'], ['–', '0%']]);
    shown.mockRestore();
  });

  it('shows each reward of the board whole, the one worth most first, and counts the others', () => {
    const shown = vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as never);
    const card = (name: string, coords: string, rewards: string) => `<div class="scannerResultCard"><div class="scannerResultTitle"><span class="scannerResultName">${name}</span></div>
      <div class="scannerResultTable"><div class="scannerResultRow header"></div><div class="scannerResultRow">
      <span class="cell">10</span><span class="cell">[${coords}]</span><span class="cell">1h</span><span class="cell">1</span><span class="cell">1</span><span class="cell">Battaglia</span><span class="cell">2.000.000</span></div></div>
      <div class="scannerResultRewards"><span class="scannerResultRewardsList">${rewards}</span></div></div>`;
    const deut = (n: string) => line('<resource-icon class="deuterium tooltip"></resource-icon>', 'Deuterio', `≈${n}`);
    const many = METAL('108.000.000') + CRYSTAL('97.600.000') + deut('62.300.000') + SHIPS + line('', 'Reliquie', '3') + line('', 'Sfere', '12');
    document.body.innerHTML = `<span id="lithiumAmount">60.000.000</span><div id="scannerResultHolder">${card('Difendere', '1:2:5', many)}${card('Missione Caos', '1:2:6', METAL('9.000.000'))}</div>`;
    const store = new Store(new MemoryStore(), 't-board');
    store.set(BOARD_KEY, true);
    watchOrion({ doc: document, store, t: translator('it'), locale: 'it', sim: { server: 's1-it', lang: 'it', tool: () => 'ogametools', player: () => null } } as never);
    const rows = [...document.querySelectorAll('.fut-or-brow .rw')];
    const chips = [...rows[0]!.querySelectorAll('.fut-or-chip')].map((x) => x.textContent);
    // In MSU this deuterium is worth more than the metal and the crystal.
    expect(chips[0]).toBe('62,3M');
    const more = Number(rows[0]!.querySelector('.n:not(.slim)')!.textContent);
    expect(chips.length + more).toBe(6);
    // On a phone the first alone, with all the others counted.
    expect(rows[0]!.querySelector('.n.slim')!.textContent).toBe('+5');
    expect([...rows[1]!.children].map((x) => x.textContent)).toEqual(['9,0M']);
    // The whole list stays in the row's explanation.
    for (const x of ['Metallo: 108M', 'Cristallo: 97,6M', 'Deuterio: 62,3M', 'Navi casuali: 2,3k–5,8k', 'Reliquie: 3', 'Sfere: 12']) expect(document.querySelector('.fut-or-brow')!.getAttribute('title')).toContain(x);
    shown.mockRestore();
  });

  it('says «1 anomalia», not «1 anomalie», with one mission under way', () => {
    document.body.innerHTML = `<span id="lithiumAmount">7.282.153</span><div class="orionTabContentWrapper anomalyMissions">
      ${mission('1', 'Missione Caos', '3:256:10', `${METAL('182.000.000')}${CRYSTAL('10.000.000')}`, '14.700.000')}</div>`;
    const store = new Store(new MemoryStore(), 't');
    watchOrion({ doc: document, store, t: translator('it'), locale: 'it', sim: { server: 's1-it', lang: 'it', tool: () => 'ogametools', player: () => null } } as never);
    const held = [...document.querySelectorAll('.fut-or-kline .fut-or-k')].find((x) => x.textContent!.includes('da tenere'))!;
    expect(held.textContent).toBe('14,7M da tenere per 1 anomalia');
    expect(held.getAttribute('title')).toBe('Da tenere: per 1 anomalia in corso');
  });

  it('shows each type\'s rarity on its card and orders the cards rarest first; a renamed mission has none', () => {
    document.body.innerHTML = `<span id="lithiumAmount">7.282.153</span><div class="orionTabContentWrapper anomalyMissions">
      ${mission('1', 'Incontro alieno', '3:259:7', METAL('15.000.000'), '6.300.000')}
      ${mission('2', 'La mia missione', '3:259:8', METAL('99.000.000'), '1.000.000')}
      ${mission('3', 'Covo dei pirati', '3:256:10', METAL('1.000.000'), '6.300.000')}</div>`;
    const store = new Store(new MemoryStore(), 't');
    store.set(SORT_KEY, 'mission');
    watchOrion({ doc: document, store, t: translator('it'), locale: 'it', sim: { server: 's1-it', lang: 'it', tool: () => 'ogametools', player: () => null } } as never);
    const names = () => [...document.querySelectorAll('.anomalyMission .missionNameText')].map((x) => x.textContent);
    const rar = (n: number) => document.querySelectorAll('.anomalyMission')[n]!.querySelector('.fut-or-rar');
    // The old pick is gone from the menu: the main order, and the rarity at the end of each card's line.
    const select = document.querySelector<HTMLSelectElement>('.fut-or-sort select')!;
    expect(select.value).toBe('lithium');
    expect([...select.options].map((o) => o.value)).not.toContain('mission');
    expect(names()).toEqual(['La mia missione', 'Incontro alieno', 'Covo dei pirati']);
    expect(rar(0)).toBeNull();
    // Every type has its badge, the common one too: the gems over the level's word.
    expect(rar(1)!.querySelector('small')!.textContent).toBe('comune');
    // Four pips, as many filled as the type is rare; no odds on the card, they are in the tooltip.
    const pips = (n: number) => [...rar(n)!.querySelectorAll('i')].map((i) => (i.classList.contains('on') ? '◆' : '◇')).join('');
    expect(pips(2)).toBe('◆◆◆◇');
    expect(rar(2)!.classList.contains('fut-or-rar-rare')).toBe(true);
    // Nothing learned yet on this device: the source's shares, credited in the tooltip (issue: rarity learned, 2026-12-21).
    expect(rar(2)!.getAttribute('title')).toBe('Rarità: rara (3 su 4)\nCirca 1 offerta dello scanner su 63 è di questo tipo.\nImparata dalle tue scansioni: 0 offerte su 650; fino ad allora completano i dati della community.\nVisto poche volte: la stima è incerta.\nRarità dei tipi di missione: dati della «Simulazione scansioni» di OGame Utilities (https://www.ogameutilities.it/Ogame-Orion/)');
    // No note under the lithium box any more: the credit is in the tooltip only.
    expect(document.querySelector('.fut-or-box .fut-or-credit')).toBeNull();
    // Rarest first; the renamed mission last, saying why.
    select.value = 'rarity';
    select.dispatchEvent(new Event('change'));
    expect(names()).toEqual(['Covo dei pirati', 'Incontro alieno', 'La mia missione']);
    expect(rar(0)!.classList.contains('fut-or-rank')).toBe(true);
    // The common type: one gem, its word, the odds in the tooltip.
    expect(pips(1)).toBe('◆◇◇◇');
    expect(rar(1)!.textContent).toBe('comune');
    expect(rar(1)!.classList.contains('fut-or-rar-common')).toBe(true);
    expect(rar(1)!.getAttribute('aria-label')).toBe('Rarità: comune (1 su 4)');
    expect(rar(1)!.getAttribute('title')).not.toContain('Pochi casi');
    expect(document.querySelectorAll('.anomalyMission')[2]!.querySelector('.fut-or-rank')!.textContent).toBe('rarità sconosciuta');
    // No more "if it comes out low" line on a combat card.
    expect(document.body.textContent).not.toContain('se esce basso');
  });

  it('does not redraw under the open sort menu: it waits for the menu to close', async () => {
    document.body.innerHTML = `<span id="lithiumAmount">7.282.153</span><div class="orionTabContentWrapper anomalyMissions">
      ${mission('1', 'Missione Caos', '3:256:10', METAL('182.000.000'), '14.700.000')}</div>`;
    const store = new Store(new MemoryStore(), 't');
    watchOrion({ doc: document, store, t: translator('it'), locale: 'it', sim: { server: 's1-it', lang: 'it', tool: () => 'ogametools', player: () => null } } as never);
    const select = document.querySelector<HTMLSelectElement>('.fut-or-sort select')!;
    select.focus();
    // The game changes a card (its rewards): out of date, but the menu is open.
    document.querySelector('.anomalyMission .possibleRewardsList')!.closest('.anomalyMission')!.querySelector('.rewardsCell')!.innerHTML = METAL('1.000');
    await new Promise((r) => setTimeout(r, 40));
    expect(select.isConnected).toBe(true);
    select.blur();
    expect(select.isConnected).toBe(false);
    expect(document.querySelector('.fut-or-sort select')).not.toBeNull();
  });

  it('values a mission with ships of an unknown type from what its done waves left: ships at build cost, carried to the whole mission', () => {
    // As on Nicola's card (2026-12-09): wave 4 of 9, random ships possible, light fighters and small cargos ready.
    const ready = `${line('<technology-icon class="fighterLight tooltip"></technology-icon>', 'Caccia Leggero', '39.797')}${line('<technology-icon class="transporterSmall tooltip"></technology-icon>', 'Cargo Leggero', '3.716')}${line('', 'Manufatti', '156')}${line('', 'Reliquie', '3')}`;
    document.body.innerHTML = `<div id="orioncomponent"><script>var lithiumProduction = 1000000;</script></div><span id="lithiumAmount">1.000.000</span><div class="orionTabContentWrapper anomalyMissions">${mission('9', 'Squadrone di caccia', '7:337:15', SHIPS, '47.800.000')
      .replace('<div class="missionActionBar"></div>', '<div class="missionActionBar"><div class="collectRewards"><span class="btnSub">Costi in Litio: 15.900.000</span></div></div>')
      .replace('<span class="rewardLine rewardLineEmpty">Nessuna ricompensa</span>', ready)}</div>`;
    const store = new Store(new MemoryStore(), 't');
    watchOrion({ doc: document, store, t: translator('it'), locale: 'it', sim: { server: 's1-it', lang: 'it', tool: () => 'ogametools', player: () => null } } as never);
    // 39.797 × 4.500 + 3.716 × 5.000 = 197.666.500 MSU for 15,9M lithium; × 47,8 / 15,9 for the whole mission.
    // Its waves beside the tag: wave 1 of 6 on its way, none fought yet.
    const waves = document.querySelector('.anomalyMission .fut-or-tagbox .fut-or-waves')!;
    expect(waves.getAttribute('aria-label')).toBe('Ondata 1 di 6');
    expect([...waves.querySelectorAll('i')].map((i) => i.className)).toEqual(['now', '', '', '', '', '']);
    const total = document.querySelector('.anomalyMission .fut-or-total')!;
    expect(total.textContent).toBe('≈594M MSU la missione intera (stima)');
    expect(total.getAttribute('title')).toContain('198M MSU per 15,9M di litio');
    expect(document.querySelector('.anomalyMission .fut-or-val b')!.textContent).not.toBe('0');
    // Ready now: its MSU next to its lithium, in the cell where the game lists those rewards (it lists the ships, the
    // artifacts, the relics itself: not repeated). The rolls are done: no low-roll figure.
    const card = document.querySelector('.anomalyMission')!;
    const now = card.querySelector('.rewardsCell .fut-or-now')!;
    expect(now.querySelector('b')!.textContent).toBe('198M MSU');
    expect(now.textContent).toContain('per 15,9M di litio');
    // What Future cannot count is named in its tooltip (#340: never with the game's class «note»).
    expect(now.querySelector('.fut-or-pill')!.getAttribute('title')).toContain('Reliquie');
    expect(document.querySelectorAll('.note')).toHaveLength(0);
    // The whole mission's cost in hours of production: on the tag, beside the value.
    expect(card.querySelector('.fut-or-tag .fut-or-pay')!.textContent).toBe('1d 23h');
    expect(document.querySelector('.anomalyMission .fut-or-risk')).toBeNull();
    // The missions' total values it too: no mission left unvalued.
    expect(document.querySelector('.fut-or-sum .fut-or-risk')).toBeNull();
    expect(document.querySelector('.fut-or-sum .fut-or-val b')!.textContent).toBe('≈594M');
    // Its lithium cost with the production hours it takes, as on the card.
    expect(document.querySelector('.fut-or-sum .fut-or-chips .fut-or-li.neg')!.textContent).toBe('−47,8M1d 23h di produzione');
  });

  it('reads a completed mission: its rewards and the cost written under them, valued at the ships\' build cost', () => {
    // Nicola's card (s284-it, 2026-12-09), as the game draws it.
    const line = (attr: string, name: string, n: string) => `<span class="rewardLine"><technology-icon regular="" ${attr}="" class="tooltip" data-tooltip-title="${name}"></technology-icon><span class="rewardName">${name}</span><span class="rewardAmount">${n}</span></span>`;
    document.body.innerHTML = `<span id="lithiumAmount">1.000.000</span><div class="orionTabContentWrapper anomalyMissions"><div class="orionTabContent">
      <div class="anomalyMission pve" data-space-object-id="33640113"><div class="missionCompleted"><div class="missionCompletedHeader">Missione anomalia completata!</div>
        <p class="missionCompletedHint">Hai delle ricompense non riscossi. Scompaiono tra: <span class="missionCountdown missionCompletedTimer" id="rewardTimer_33640113" data-seconds="2872">47m 34s</span></p>
        <div class="rewardsCell missionCompletedRewards">${line('fighterlight', 'Caccia Leggero', '77.039')}${line('transportersmall', 'Cargo leggero', '11.232')}${line('fighterheavy', 'Caccia Pesante', '2.570')}${line('deathstar', 'Morte Nera', '1')}${line('cruiser', 'Incrociatore', '402')}</div>
        <p class="missionCompletedCost">Costi in Litio: 37.166.059</p></div>
        <div class="missionActionBar"><div class="actionCenter"><gradient-button><button class="custom_btn green collectRewards overlay"><span class="btnLabel">Raccogli le ricompense</span></button></gradient-button></div></div></div></div></div>`;
    const card = document.querySelector('.anomalyMission')!;
    expect(readMissionCard(card)).toMatchObject({ id: '33640113', cost: 37_166_059, totalCost: 0 });
    const store = new Store(new MemoryStore(), 't');
    watchOrion({ doc: document, store, t: translator('it'), locale: 'it', sim: { server: 's1-it', lang: 'it', tool: () => 'ogametools', player: () => null } } as never);
    // 77.039 × 4.500 + 11.232 × 5.000 + 2.570 × 12.000 + 1 × 14.000.000 + 402 × 36.500 = 462.348.500 MSU.
    // Said once, under its rewards: the second copy ran into the prizes in the button's row.
    expect(card.querySelector('.fut-or-total')).toBeNull();
    expect(card.querySelector('.fut-or-val b')!.textContent).not.toBe('—');
    expect(card.querySelector('.fut-or-now')!.textContent).toContain('per 37,2M di litio');
    expect(card.querySelector('.fut-or-now')!.textContent).toContain('462M MSU');
    // The tag sits in the completed card's header: the card has no title row of its own.
    expect(card.querySelector('.missionCompletedHeader .fut-or-tag')).not.toBeNull();
    // Nothing expected is left on a completed card: no empty «Previste:» row, no «in attesa».
    expect(card.querySelector('.fut-or-chips')).toBeNull();
    expect(card.querySelector('.fut-or-wait')).toBeNull();
  });
});

