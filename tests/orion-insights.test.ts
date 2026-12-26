import { beforeEach, describe, expect, it } from 'vitest';
import { orionItemBoost, readActiveItems } from '../src/data/bonuses';
import { gradeModel, LEARN_GRADE, rarityModel } from '../src/data/orion-rarity';
import { yieldParts } from '../src/engines/orion-yield';
import { translator } from '../src/core/i18n';
import { closeInsights, openInsights, type InsightFacts } from '../src/modules/orion/insights';

describe('where a × comes from (figures of a real account, December 2026)', () => {
  const u = (k: number, m: number) => k / m;
  it('tells the class, the amplifier and the other bonuses apart', () => {
    // 23 December, General at +28.143% (read from the game): 45% of bonuses, in PvP and in PvE alike.
    expect(yieldParts(u(26.319, 13), 'PvP', true, 0.28143, 0)!.bonus).toBeCloseTo(0.45, 3);
    expect(yieldParts(u(9.4638, 13), 'PvE', true, 0.28143, 0)!.bonus).toBeCloseTo(0.45, 3);
    // 3 December, without the General: the mode alone, the same 45%.
    expect(yieldParts(u(11.537, 13), 'PvP', false, 0.28143, 0)).toMatchObject({ modeX: 2, bonus: expect.closeTo(0.45, 2) });
    // 24 December, the +35% amplifier: it adds up, 80% in all.
    const p = yieldParts(u(32.983, 13), 'PvP', true, 0.3031, 0.35)!;
    expect(p.bonus).toBeCloseTo(0.8, 3);
    expect(p.item).toBe(0.35);
  });
  it('says nothing when the figures do not add up, and does not credit an amplifier that is not in them', () => {
    expect(yieldParts(u(11.537, 13), 'PvP', true, 0.28, 0)).toBeNull();
    expect(yieldParts(undefined, 'PvP', true, 0, 0)).toBeNull();
    expect(yieldParts(u(26.319, 13), 'PvP', true, 0.28143, 0.6)!.item).toBe(0);
  });
  it('reads the Orion amplifiers from the buff bar, and only those it understands', () => {
    const item = (n: string, text: string, left = 3600) => `<div data-uuid="${n.repeat(40)}"><div class="js_duration">${left}</div><a class="active_item" title="${text}"><img alt="${text.split('|')[0]}"></a></div>`;
    document.body.innerHTML = `<div id="buffBar"><div class="active_items">${item('a', 'Potenziatore risorse Orion in Oro|Aumenta del 35% le risorse')}${item('b', 'Orion Ship Booster|+20% ships')}${item('c', 'Computer delle anomalie Orion|140%')}${item('d', 'Amplificatore risorse|+40%')}</div></div>`;
    const got = readActiveItems(document, 0);
    expect(got!.uuids).toHaveLength(4);
    expect(orionItemBoost(got, 'res', 1)).toBe(0.35);
    expect(orionItemBoost(got, 'ships', 1)).toBe(0.2);
    expect(orionItemBoost(got, 'res', 3_600_001)).toBe(0);
  });
});

describe('the Insights window', () => {
  beforeEach(() => { document.body.innerHTML = ''; });
  const parts = { modeX: 4.606, bonus: 0.8, item: 0.35, lab: 0.45 };
  const facts = (over: Partial<InsightFacts> = {}): InsightFacts => ({
    doc: document, t: translator('it'), locale: 'it', ratio: (n) => n.toLocaleString('it', { maximumFractionDigits: 1 }),
    rows: [{ name: 'Consegna: Metallo', m: 13, pve: 11.9, pvp: 33, paid: { k: 33, n: 10 } }, { name: 'Missione Caos', m: 25, pve: null, pvp: 63.4, paid: { k: 57, n: 9 } }],
    rarity: rarityModel({}), grades: gradeModel(Object.fromEntries(Array.from({ length: LEARN_GRADE }, (_, i) => [`o${i}`, ['A', 1, i + 1]]))),
    parts: { pve: parts, pvp: parts }, item: 0.35, general: true, changes: [], story: { pvp: [[1, 2], [86_400_000, 2.5]] }, ...over,
  });
  const root = () => document.getElementById('fut-orion-insights')!.shadowRoot!;
  const names = () => [...root().querySelectorAll('.row .n')].map((n) => n.textContent);

  it('lists the types, best first, and orders them by claims at a press', () => {
    openInsights(facts());
    expect(names()).toEqual(['Missione Caos', 'Consegna: Metallo']);
    expect(root().querySelector('.how')!.textContent).toContain('+80%');
    expect(root().querySelector('.cuts')!.textContent).toBe('×31×71×91×96');
    [...root().querySelectorAll<HTMLElement>('.cols button')].at(-1)!.click();
    expect(names()).toEqual(['Consegna: Metallo', 'Missione Caos']);
    expect(root().querySelector('.row .v')!.textContent).toContain('PvE');
  });
  it('shows what another amplifier would pay: bonuses add up', () => {
    openInsights(facts());
    const pick = (label: string) => [...root().querySelectorAll<HTMLElement>('.what button')].find((b) => b.textContent === label)!.click();
    pick('Nessuno');
    expect(root().querySelectorAll('.row .v b')[0]!.textContent).toBe(`×${((63.4 * 1.45) / 1.8).toLocaleString('it', { maximumFractionDigits: 1 })}`);
    pick('+40%');
    expect(root().querySelectorAll('.row .v b')[0]!.textContent).toBe(`×${((63.4 * 1.85) / 1.8).toLocaleString('it', { maximumFractionDigits: 1 })}`);
    // The active one says so, and is where the window starts.
    pick('+35% (attivo)');
    expect(root().querySelectorAll('.row .v b')[0]!.textContent).toBe('×63,4');
  });
  it('offers no choice until the active amplifier is known: it would add to it', () => {
    openInsights(facts({ item: null }));
    expect(root().querySelector('.what')).toBeNull();
    expect(root().textContent).toContain('Apri la Panoramica');
    expect(root().querySelectorAll('.row .v b')[0]!.textContent).toBe('×63,4');
  });
  it('opens with nothing learned yet, and Esc closes it and gives the focus back', () => {
    let back = 0;
    openInsights(facts({ rows: [], parts: { pve: null, pvp: null }, grades: gradeModel({}), story: {} }), () => { back++; });
    expect(root().textContent).toContain('ora sono 0');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.getElementById('fut-orion-insights')).toBeNull();
    expect(back).toBe(1);
    closeInsights(document);
  });
});
