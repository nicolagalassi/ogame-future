// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { vi } from 'vitest';
import { readMessage } from '../src/data/messages';
import { addSources, byDay, dayTotals, sourceTotals, recordDebris, daySeries, entriesIn, hourSeries, JOURNAL_KEY, periodRange, periodStats, raidStats, record, recordCombat, trim, valueMix, type Journal } from '../src/engines/expeditions';
import { espionageSlice, processMessages, sharedByMe, watchMessages } from '../src/modules/messages';
import { openJournal, closeJournal } from '../src/modules/messages/journal-view';
import { MemoryStore, Store } from '../src/core/storage';
import { translator } from '../src/core/i18n';

const t = translator('it');
const OWN = 100262;

/** A message as the game renders it (attributes copied from real inbox pages). */
function msg(id: string, attrs: Record<string, string>, content = ''): HTMLElement {
  const el = document.createElement('div');
  el.className = 'msg';
  el.setAttribute('data-msg-id', id);
  const raw = document.createElement('div');
  raw.className = 'rawMessageData';
  for (const [k, v] of Object.entries(attrs)) raw.setAttribute(`data-raw-${k}`, v);
  const body = document.createElement('div');
  body.className = 'msgContent';
  body.textContent = content;
  const foot = document.createElement('message-footer');
  foot.className = 'msg_actions';
  el.append(raw, body, foot);
  return el;
}

const shipwrecks = {
  messagetype: '41',
  timestamp: '1793891482',
  coords: '6:109:16',
  depletion: '1',
  size: '2',
  expeditionresult: 'shipwrecks',
  technologiesgained: JSON.stringify({ 205: { name: 'Caccia Pesante', amount: 2720 }, 210: { name: 'Sonda spia', amount: 11 } }),
};
const deut = { messagetype: '41', timestamp: '1793891471', coords: '4:264:16', depletion: '1', size: '2', expeditionresult: 'ressources', resourcesgained: '{"deuterium":12832808}' };
const dm = { messagetype: '41', timestamp: '1793891479', coords: '5:185:16', size: '0', expeditionresult: 'darkmatter', resourcesgained: '{"darkMatter":310}' };
const nothing = { messagetype: '41', timestamp: '1793891479', coords: '5:356:16', size: '0', expeditionresult: 'nothing' };

describe('inbox reports', () => {
  it('reads expeditions', () => {
    const a = readMessage(msg('1', shipwrecks), OWN);
    expect(a).toMatchObject({ kind: 'expedition', result: 'ship', size: 2, depletion: 1, ships: { 205: 2720, 210: 11 }, coords: '6:109:16', at: 1793891482000 });
    expect(readMessage(msg('2', deut), OWN)).toMatchObject({ result: 'resource', res: { deuterium: 12832808, metal: 0 } });
    expect(readMessage(msg('3', dm), OWN)).toMatchObject({ result: 'darkmatter', size: 0, res: { darkMatter: 310 } });
    // No size for "nothing".
    expect(readMessage(msg('4', nothing), OWN)).toMatchObject({ result: 'nothing', size: -1 });
    expect(readMessage(msg('5', { messagetype: '41', expeditionresult: 'navigation', navigation: '{"returnTimeAbsoluteIncreaseHours":0,"returnTimeMultiplier":0.5}' }), OWN)).toMatchObject({ result: 'early' });
  });

  it('reads transports, fleet returns and recycling', () => {
    const transport = readMessage(
      msg('10', {
        messagetype: '33',
        sourceplanetcoordinates: '6:109:7',
        sourceplanettype: '3',
        sourceplanetname: 'BEL BUG',
        targetplanetcoordinates: '5:185:2',
        targetplanettype: '1',
        targetplanetname: 'Yolen',
        cargo: '{"metal":282132759,"crystal":83448857,"deuterium":29906023,"food":0}',
      }),
      OWN,
    );
    expect(transport).toMatchObject({ kind: 'transport', res: { metal: 282132759, crystal: 83448857, deuterium: 29906023 }, from: { name: 'BEL BUG', moon: true }, to: { name: 'Yolen', coords: '5:185:2', moon: false } });
    const back = readMessage(
      msg('11', { messagetype: '34', targetplanetcoordinates: '4:264:8', targetplanettype: '3', targetplanetname: 'G4 264', cargo: '{"metal":0,"crystal":0,"deuterium":12832808}' }, 'La tua flotta è ritornata dal pianeta [4:264:16] al pianeta G4 264 [4:264:8].'),
      OWN,
    );
    expect(back).toMatchObject({ kind: 'return', from: { coords: '4:264:16' }, res: { deuterium: 12832808 } });
    const deploy = readMessage(msg('12', { messagetype: '34', sourceplanetcoordinates: '3:235:8', targetplanetcoordinates: '6:109:7' }), OWN);
    expect(deploy?.kind).toBe('deploy');
    const rec = readMessage(msg('13', { messagetype: '32', coords: '6:109:7', debrisresources: '{"metal":0,"crystal":12000,"deuterium":0}', recycledresources: '{"metal":0,"crystal":3000,"deuterium":0}' }), OWN);
    expect(rec).toMatchObject({ kind: 'recycle', res: { crystal: 3000 }, left: { crystal: 9000 } });
  });

  it('cargo reports: each pill in its mission colour with its own symbol', () => {
    document.body.innerHTML = '<div class="messagesHolder"></div>';
    const holder = document.querySelector('.messagesHolder')!;
    holder.append(
      msg('20', { messagetype: '33', sourceplanetcoordinates: '6:109:7', targetplanetcoordinates: '5:185:2', cargo: '{"metal":1000,"crystal":0,"deuterium":0}' }),
      msg('21', { messagetype: '32', coords: '6:109:7', debrisresources: '{"metal":0,"crystal":12000,"deuterium":0}', recycledresources: '{"metal":0,"crystal":3000,"deuterium":0}' }),
    );
    processMessages({ doc: document, store: new Store(new MemoryStore(), 'cargo-ico'), playerId: OWN, locale: 'it', t, now: () => 1793891482000 });
    const pill = (id: string) => document.querySelector(`[data-msg-id="${id}"] .fut-pill`)!;
    expect(pill('20').classList.contains('fut-out-mission-3')).toBe(true);
    expect(pill('21').classList.contains('fut-out-mission-8')).toBe(true);
    for (const id of ['20', '21']) expect(pill(id).querySelector(':scope > svg.fut-out-ico:first-child')).not.toBeNull();
  });

  it('reads spy reports and counter-espionage', () => {
    const spy = readMessage(
      msg('20', { coordinates: '1:2:3', playername: 'Bob', targetplayerid: '5', resources: '3000000', loot: '50', metal: '1000000', crystal: '1000000', deuterium: '1000000', fleetvalue: '0', defensevalue: '200000', active: '1', activity: '30' }),
      OWN,
    );
    expect(spy).toMatchObject({ kind: 'spy', counter: false, loot: 0.5, fleetValue: 0, defValue: 200000, activity: 30 });
    const counter = readMessage(msg('21', { coordinates: '6:109:7', targetplayerid: String(OWN), resources: '-', loot: '-', sourceplayername: 'BOZZY', sourceplanetcoordinates: '6:109:8' }), OWN);
    expect(counter).toMatchObject({ kind: 'spy', counter: true, sourceName: 'BOZZY' });
    // The research list, when the report shows it: astrophysics (124) for the player sheet.
    const withAstro = (research: string) => readMessage(msg('23', { coordinates: '1:2:3', targetplayerid: '5', resources: '0', loot: '50', research }), OWN);
    expect(withAstro('{"124":24,"106":20}')).toMatchObject({ astro: 24 });
    // Ships and defences by tech id (sent with the report to OStats Sync); a hidden fleet has none.
    const units = readMessage(msg('24', { coordinates: '1:2:3', targetplayerid: '5', resources: '0', loot: '50', fleet: '{"202":"3","204":0}', defense: '{"401":10}' }), OWN);
    expect(units).toMatchObject({ fleet: { 202: 3 }, defense: { 401: 10 } });
    expect(readMessage(msg('25', { coordinates: '1:2:3', targetplayerid: '5', resources: '0', loot: '50', fleet: '{"202":3}', hiddenships: '1', defense: '[1]' }), OWN)).toMatchObject({ defense: {} });
    expect((readMessage(msg('25', { coordinates: '1:2:3', targetplayerid: '5', resources: '0', loot: '50', fleet: '{"202":3}', hiddenships: '1' }), OWN) as { fleet?: unknown }).fleet).toBeUndefined();
    expect(withAstro('{"124":{"level":13}}')).toMatchObject({ astro: 13 });
    expect(withAstro('-')).toMatchObject({ astro: null });
    // Deep space (position 16): nothing to show.
    expect(readMessage(msg('22', { coordinates: '5:185:16', targetplayerid: '99999', resources: '0', loot: '75' }), OWN)).toBeNull();
  });

  it('reads combats', () => {
    const fleets = [{ side: 'attacker', fleetId: 7, player: { id: OWN } }];
    const rounds = [{ fleets: [{ fleetId: 7, technologies: [{ technologyId: 204, destroyedTotal: 10 }] }] }];
    const result = { winner: 'attacker', loot: { resources: [{ resource: 'metal', amount: 500 }] }, debris: { resources: [{ resource: 'crystal', total: 12000, remaining: 9000 }] } };
    const c = readMessage(msg('30', { messagetype: '25', coords: '2:418:16', fleets: JSON.stringify(fleets), combatrounds: JSON.stringify(rounds), result: JSON.stringify(result), defenderspaceobject: '{}' }), OWN);
    expect(c).toMatchObject({ kind: 'combat', winner: 'won', attacker: true, loot: { metal: 500 }, lost: { 204: 10 }, debris: { crystal: 9000 } });
    // Probes shot down while spying (counter-espionage): not an attack, left to the game's own text.
    expect(readMessage(msg('31', { messagetype: '48', coords: '2:284:8', shipslost: '{"210":30}' }), OWN)).toBeNull();
    // An attacking fleet destroyed in the first round is still a lost combat.
    const shot = readMessage(msg('32', { messagetype: '48', coords: '2:284:8', shipslost: '{"204":40}' }), OWN);
    expect(shot).toMatchObject({ kind: 'combat', winner: 'lost', lost: { 204: 40 } });
  });
});

describe('astrophysics from spy reports', () => {
  it('keeps the newest level per player for the player sheet, never an older one', () => {
    const report = (id: string, ts: number, research: string) => msg(id, { coordinates: '1:2:3', targetplayerid: '5', resources: '0', loot: '50', timestamp: String(ts), research });
    const store = new Store(new MemoryStore(), 'astro');
    store.set('ptre.astro', { 5: { level: 20, at: 2_000_000 } });
    document.body.innerHTML = '';
    document.body.append(report('40', 1000, '{"124":18}'));
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t });
    expect(store.get('ptre.astro', {})).toEqual({ 5: { level: 20, at: 2_000_000 } });
    document.body.append(report('41', 3000, '{"124":24}'));
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t });
    expect(store.get('ptre.astro', {})).toEqual({ 5: { level: 24, at: 3_000_000, spy: true } });
  });
});

describe('expedition journal', () => {
  const day = (d: number, h = 12) => new Date(2026, 10, d, h).getTime();
  const entry = (id: string, at: number, extra: Record<string, unknown> = {}) => ({
    kind: 'expedition' as const,
    id,
    at,
    result: 'resource' as const,
    size: 2,
    depletion: 0,
    res: { metal: 1000, crystal: 0, deuterium: 0, darkMatter: 0, food: 0 },
    ships: {},
    lost: {},
    item: null,
    lfXp: 0,
    lifeform: 0,
    artefacts: 0,
    coords: '1:1:16',
    ...extra,
  });

  it('counts each report once and sums a period', () => {
    let j: Journal = {};
    j = record(j, [entry('a', day(5)), entry('b', day(5), { result: 'ship', res: { metal: 0, crystal: 0, deuterium: 0, darkMatter: 0, food: 0 }, ships: { 202: 10 } })]).journal;
    const again = record(j, [entry('a', day(5))]);
    expect(again.added).toBe(0);
    j = recordCombat(j, 'c', day(5), { 204: 4 }, '1:1:16').journal;
    const s = periodStats(Object.values(j));
    expect(s.count).toBe(2);
    expect(s.outcomes).toEqual({ resource: 1, ship: 1 });
    expect(s.shipsValue.metal).toBe(20000);
    expect(s.lostValue.metal).toBe(12000);
    // 1000 + ships (20000 + 1.5·20000) − lost (12000 + 1.5·4000)
    expect(s.netMsu).toBe(1000 + 50000 - 18000);
  });

  it('the day chart draws ships lost below the line: a day at a loss never looks like a gain', () => {
    let j: Journal = {};
    j = record(j, [entry('a', day(5)), entry('b', day(6))]).journal;
    // Day 6: pirates took far more than the metal found.
    j = recordCombat(j, 'c', day(6), { 204: 400 }, '1:1:16').journal;
    const store = new Store(new MemoryStore(), 'test');
    store.set(JOURNAL_KEY, j);
    document.body.innerHTML = '';
    openJournal({ doc: document, store, now: day(7), locale: 'it', t, kind: 'expedition' });
    const root = document.getElementById('fut-journal')!.shadowRoot!;
    const week = [...root.querySelectorAll<HTMLButtonElement>('.chart-tab, .period button')].find((b) => /7 giorni|Settimana/i.test(b.textContent ?? ''));
    week?.click();
    const cols = [...root.querySelectorAll('.chart .col')];
    const lossCols = cols.filter((c) => c.querySelector('.loss i'));
    expect(lossCols).toHaveLength(1);
    expect(lossCols[0]!.querySelector('.tot')!.classList.contains('neg')).toBe(true);
    expect(root.querySelector('.chart-legend')!.textContent).toContain('Navi perse');
    // How the inbox reads is chosen in the settings: the journal's foot has only its data.
    expect(root.querySelector('.foot input')).toBeNull();
    expect(root.querySelectorAll('.foot .act').length).toBeGreaterThan(1);
    // The key under the bars, not between the title and them.
    expect(root.querySelector('.chart')!.nextElementSibling!.classList.contains('chart-legend')).toBe(true);
    closeJournal(document);
  });

  it('a report counts once by its message id, two expeditions alike in every figure twice; debris at 16 adds resources, not expeditions', () => {
    let j: Journal = {};
    // Issue 351: two expeditions of one wave that brought nothing are alike in every figure, only their ids differ.
    j = record(j, [entry('a', day(5)), entry('b', day(5))]).journal;
    expect(Object.keys(j)).toEqual(['a', 'b']);
    // The same message read again (another pass, the page drawn twice): once.
    expect(record(j, [entry('a', day(5))]).added).toBe(0);
    j = { a: j.a! };
    j = recordDebris(j, 'd', day(5), { metal: 500, crystal: 2000, deuterium: 0 }, '1:1:16').journal;
    const s = periodStats(Object.values(j));
    expect(s.count).toBe(1);
    expect(s.res.crystal).toBe(2000);
    expect(s.debris).toBe(500 + 3000);
  });

  it('a ship find counts its ships only, even if its report also lists resources', () => {
    const shipFind = { ...shipwrecks, resourcesgained: '{"metal":500000,"crystal":300000,"deuterium":0}' };
    const m = readMessage(msg('77', shipFind), OWN)!;
    expect(m).toMatchObject({ result: 'ship', res: { metal: 0, crystal: 0, deuterium: 0 } });
    // Saved by an older version with resources: the stats leave them out.
    const old = { ...entry('o', day(5)), result: 'ship' as const, ships: { 202: 10 } };
    const s = periodStats([old]);
    expect(s.res.metal).toBe(0);
    expect(s.shipsValue.metal).toBe(20000);
  });

  it('picks periods and days', () => {
    const now = day(10, 18);
    let j: Journal = {};
    j = record(j, [entry('a', day(10, 9)), entry('b', day(9)), entry('c', day(2))]).journal;
    expect(entriesIn(j, periodRange('today', now)).length).toBe(1);
    expect(entriesIn(j, periodRange('yesterday', now)).length).toBe(1);
    expect(entriesIn(j, periodRange('week', now)).length).toBe(2);
    expect(entriesIn(j, periodRange('all', now)).length).toBe(3);
    expect(byDay(entriesIn(j, periodRange('all', now))).map((d) => d.stats.count)).toEqual([1, 1, 1]);
    expect(Object.keys(trim(j, day(2) + 600 * 86_400_000))).toEqual([]);
  });
});

describe('inbox page, list view', () => {
  it('puts the summary under the header row and opens the report like the row does', () => {
    // OGame 13 list view: header row always shown, body (.messageContentWrapper) hidden until opened.
    const el = msg('30', { coordinates: '1:476:7', playername: 'el_loco', targetplayerid: '5', resources: '211740737', loot: '75', metal: '122942381', crystal: '25224981', deuterium: '63573375', fleetvalue: '0', defensevalue: '329025000', activity: '-1' });
    el.querySelector('.msgContent')!.remove();
    el.querySelector('message-footer')!.remove();
    el.insertAdjacentHTML('beforeend', '<div class="msgFilteredHeaderRow"><div class="msgFilteredHeaderCell">el_loco</div></div><div class="messageContentWrapper"><message-footer class="msg_actions"></message-footer></div>');
    let opened = 0;
    el.querySelector<HTMLElement>('.msgFilteredHeaderCell')!.addEventListener('click', () => opened++);
    document.body.innerHTML = '';
    document.body.append(el);
    const store = new Store(new MemoryStore(), 'test');
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t });
    expect(Object.keys(store.get('spy.board', {}))).toEqual(['30']);
    expect(store.get('ptre.astro', {})).toEqual({});
    // The spy table above the list says it all: no summary on the spy report itself.
    expect(el.querySelector('.fut-msg')).toBeNull();
    // Another report in the list view: the summary goes under the header row and opens it.
    const exp = msg('31', deut);
    exp.querySelector('.msgContent')!.remove();
    exp.insertAdjacentHTML('beforeend', '<div class="msgFilteredHeaderRow"><div class="msgFilteredHeaderCell">exp</div></div><div class="messageContentWrapper"></div>');
    exp.querySelector<HTMLElement>('.msgFilteredHeaderCell')!.addEventListener('click', () => opened++);
    document.body.append(exp);
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t });
    const box = exp.querySelector<HTMLElement>('.fut-msg')!;
    expect(box.previousElementSibling?.className).toBe('msgFilteredHeaderRow');
    // The card's own button opens the game's report the way the row does; the card itself is not a button.
    box.click();
    expect(opened).toBe(0);
    exp.querySelector<HTMLButtonElement>('.fut-msg-more')!.click();
    expect(opened).toBe(1);
  });
});

describe('inbox page', () => {
  it('adds summaries, folds the text and fills the journal', () => {
    document.body.innerHTML = '';
    document.body.append(msg('1', shipwrecks, 'Ci siamo imbattuti nei resti...'), msg('2', deut));
    const store = new Store(new MemoryStore(), 'test');
    let added = 0;
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t, onJournal: (n) => (added = n) });
    expect(added).toBe(2);
    const first = document.querySelector('.msg[data-msg-id="1"]')!;
    expect(first.querySelector('.fut-msg')?.textContent).toMatch(/\+2\.?720/);
    expect(first.querySelector<HTMLImageElement>('.fut-msg img.fut-msg-icon')?.alt).toBe('Caccia Pesante');
    expect(first.classList.contains('fut-msg-folded')).toBe(true);
    // The report is one of Future's cards; its «game report» button shows the game's text again, and says so.
    expect(first.classList.contains('fut-carded')).toBe(true);
    const more = first.querySelector<HTMLButtonElement>('.fut-msg-more')!;
    expect(more.getAttribute('aria-expanded')).toBe('false');
    more.click();
    expect(first.classList.contains('fut-msg-folded')).toBe(false);
    expect(more.getAttribute('aria-expanded')).toBe('true');
    more.click();
    expect(first.classList.contains('fut-msg-folded')).toBe(true);
    more.click();
    expect(first.classList.contains('fut-msg-folded')).toBe(false);
    // The card holds other controls (API, converter): it is not a button itself.
    expect(first.querySelector('.fut-msg')!.getAttribute('role')).toBeNull();
    // Each resource carries its symbol (the shared one), not only the colour.
    expect(document.querySelectorAll('.fut-r svg.fut-res-ico').length).toBe(document.querySelectorAll('.fut-r').length);
    // Processing again does nothing new.
    expect(processMessages({ doc: document, store, playerId: OWN, locale: 'it', t })).toBe(0);
    expect(Object.keys(store.get(JOURNAL_KEY, {}))).toEqual(['1', '2']);

    openJournal({ doc: document, store, now: 1793891482000 + 3600_000, locale: 'it', t });
    const root = document.getElementById('fut-journal')!.shadowRoot!;
    // The last 7 days (the tabs: kinds, Totale, then the periods).
    [...root.querySelectorAll<HTMLElement>('.tab')].find((b) => b.textContent === '7 giorni')!.click();
    expect(root.textContent).toContain('Diario');
    expect(root.textContent).toContain('Navi trovate');
    closeJournal(document);
    expect(document.getElementById('fut-journal')).toBeNull();
  });
});

describe('raids in the journal', () => {
  it('records own attacks with their loot and losses, and the debris harvested, not probes shot down', () => {
    const fleets = [{ side: 'attacker', fleetId: 7, player: { id: OWN } }];
    const rounds = [{ fleets: [{ fleetId: 7, technologies: [{ technologyId: 204, destroyedTotal: 10 }] }] }];
    const result = { winner: 'attacker', loot: { resources: [{ resource: 'metal', amount: 500000 }, { resource: 'crystal', amount: 200000 }] } };
    const combat = (id: string, coords: string) =>
      msg(id, { messagetype: '25', timestamp: '1793891482', coords, fleets: JSON.stringify(fleets), combatrounds: JSON.stringify(rounds), result: JSON.stringify(result), defenderspaceobject: '{}' });
    const probes = (id: string) =>
      msg(id, { messagetype: '25', timestamp: '1793891482', coords: '2:284:8', fleets: JSON.stringify(fleets), combatrounds: JSON.stringify([{ fleets: [{ fleetId: 7, technologies: [{ technologyId: 210, destroyedTotal: 3 }] }] }]), result: JSON.stringify({ winner: 'defender' }), defenderspaceobject: '{}' });
    document.body.innerHTML = '';
    document.body.append(
      combat('40', '2:418:8'),
      // Pirates at an expedition: they count with the expeditions, not as a raid.
      combat('41', '2:418:16'),
      probes('42'),
      msg('43', { messagetype: '32', timestamp: '1793891500', coords: '2:418:8', recycledresources: '{"metal":30000,"crystal":60000,"deuterium":0}' }),
    );
    const store = new Store(new MemoryStore(), 'test');
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t });
    const journal = store.get<Journal>(JOURNAL_KEY, {});
    expect(journal['40']).toMatchObject({ kind: 'raid', res: { metal: 500000, crystal: 200000 }, lost: { 204: 10 } });
    expect(journal['43']).toMatchObject({ kind: 'raid', debris: true, res: { metal: 30000, crystal: 60000 } });
    expect(journal['41']?.kind).toBe('expedition');
    expect(journal['42']).toBeUndefined();
    const r = raidStats(Object.values(journal));
    expect(r.count).toBe(1);
    expect(r.res).toMatchObject({ metal: 530000, crystal: 260000 });
    expect(r.debris).toMatchObject({ metal: 30000, crystal: 60000 });
    // Read again: not counted twice.
    expect(processMessages({ doc: document, store, playerId: OWN, locale: 'it', t })).toBe(0);
    // The Raid tab, laid out as the expeditions': the net, the loot with its debris, targets and losses.
    openJournal({ doc: document, store, now: 1793891482000 + 3600_000, locale: 'it', t, kind: 'raid' });
    const root = document.getElementById('fut-journal')!.shadowRoot!;
    expect(root.querySelector('.hero .hero-sub')!.textContent).toContain('1 raid');
    const made = [...root.querySelectorAll('.lines .ln')].map((x) => [x.querySelector('.ln-k')!.textContent, x.querySelector('b')!.textContent]);
    expect(made).toEqual([['Bottino', '800k'], ['Detriti', '120k'], ['Unità perse', '−45,0k']]);
    expect(root.querySelector('.outs a.o-l')!.textContent).toBe('[2:418:8]');
    expect(root.querySelector('.ships.lost')).not.toBeNull();
    // One day of the week holds it all: a line says which, no chart with a single bar.
    expect(root.querySelector('.time')!.textContent).toMatch(/^Tutto [a-z]{3} \d\d\/\d\d$/);
    // «Tutto» goes further back than its thirty days: there the chart stays, the ships lost under the line.
    [...root.querySelectorAll<HTMLElement>('.periods .tab')].find((b) => b.textContent === 'Tutto')!.click();
    expect(root.querySelector('.chart')).not.toBeNull();
    expect(root.querySelector('.chart .loss i')).not.toBeNull();
    closeJournal(document);
  });

  it("records the raids on the player and counts only the player's share of a shared raid or harvest (Nicola)", () => {
    const at = '1793891482';
    const mine = [{ side: 'attacker', fleetId: 7, player: { id: OWN } }, { side: 'attacker', fleetId: 8, player: { id: 5, name: 'Ally' } }];
    const result = { winner: 'attacker', loot: { resources: [{ resource: 'metal', amount: 400000 }] } };
    const acs = msg('50', { messagetype: '25', timestamp: at, coords: '2:418:8', fleets: JSON.stringify(mine), combatrounds: JSON.stringify([{ fleets: [{ fleetId: 7, technologies: [{ technologyId: 204, destroyedTotal: 10 }] }] }]), result: JSON.stringify(result), defenderspaceobject: '{}' });
    // Raided at home: the metal taken, a light fighter and the launchers the repairs did not bring back.
    const them = [{ side: 'defender', fleetId: 9, player: { id: OWN } }, { side: 'attacker', fleetId: 3, player: { id: 6, name: 'Foe' } }];
    const raided = msg('51', { messagetype: '25', timestamp: at, coords: '2:100:4', fleets: JSON.stringify(them), combatrounds: JSON.stringify([{ fleets: [{ fleetId: 9, technologies: [{ technologyId: 401, destroyedTotal: 100 }, { technologyId: 204, destroyedTotal: 1 }] }] }]), result: JSON.stringify({ winner: 'attacker', loot: { resources: [{ resource: 'metal', amount: 300000 }] }, repairedTechnologies: [{ technologyId: 401, amount: 70 }] }), defenderspaceobject: JSON.stringify({ owner: { id: OWN } }) });
    // An enemy probe shot down over the player's planet: nothing lost, nothing taken, not a raid.
    const probe = msg('52', { messagetype: '25', timestamp: at, coords: '2:100:4', fleets: JSON.stringify(them), combatrounds: JSON.stringify([{ fleets: [{ fleetId: 3, technologies: [{ technologyId: 210, destroyedTotal: 1 }] }] }]), result: JSON.stringify({ winner: 'defender' }), defenderspaceobject: JSON.stringify({ owner: { id: OWN } }) });
    const harvest = msg('53', { messagetype: '32', timestamp: at, coords: '2:418:8', recycledresources: '{"metal":100000,"crystal":0,"deuterium":0}' });
    document.body.innerHTML = '';
    document.body.append(acs, raided, probe, harvest);
    const store = new Store(new MemoryStore(), 'raid-share');
    let clock = 1_000;
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t, now: () => clock });
    let journal = store.get<Journal>(JOURNAL_KEY, {});
    expect(journal['51']).toMatchObject({ kind: 'raid', suffered: true, res: { metal: -300000 }, lost: { 401: 30, 204: 1 } });
    expect(journal['52']).toBeUndefined();
    // The share: on the raid's card and the harvest's, not on the raid suffered.
    expect(raided.querySelector('.fut-share')).toBeNull();
    const share = (m: HTMLElement, v: string) => {
      const input = m.querySelector<HTMLInputElement>('.fut-share input')!;
      expect(input.value).toBe('100');
      input.value = v;
      input.dispatchEvent(new Event('change'));
      return input;
    };
    const half = share(acs, '50');
    expect(acs.querySelector('.fut-share')!.classList.contains('on')).toBe(true);
    expect(acs.querySelector('.fut-share-v')!.textContent).toBe('= 200k MSU');
    clock = 2_000;
    expect(share(harvest, '250').value).toBe('100'); // typed past 100: all of it
    const typed = harvest.querySelector<HTMLInputElement>('.fut-share input')!;
    typed.value = 'abc';
    typed.dispatchEvent(new Event('change'));
    expect(typed.value).toBe('100'); // nothing that counts: as it was
    expect(typed.type).toBe('text');
    expect(typed.inputMode).toBe('numeric');
    journal = store.get<Journal>(JOURNAL_KEY, {});
    expect(journal['50']!.share).toEqual({ pct: 50, at: 1_000 });
    expect(journal['53']!.share).toEqual({ pct: 100, at: 2_000 });
    expect(half.closest('.fut-share')!.getAttribute('title')).toContain('ACS');
    const r = raidStats(Object.values(journal));
    expect(r).toMatchObject({ count: 1, suffered: 1, res: { metal: 200000 + 100000 }, taken: { metal: 300000 } });
    // The Raid tab: what the raids suffered took, apart; the average of the player's own raids without it.
    openJournal({ doc: document, store, now: Number(at) * 1000 + 3600_000, locale: 'it', t, kind: 'raid' });
    const root = document.getElementById('fut-journal')!.shadowRoot!;
    expect(root.querySelector('.lines')!.textContent).toContain('Raid subiti');
    expect(root.querySelector('.lines')!.textContent).toContain('attacchi: 1');
    expect(root.querySelector('.hero .hero-sub')!.textContent).toMatch(/1 raid · [\d,.]+k? a raid/);
    expect(root.querySelector('.ships.lost')!.textContent).toContain('Lanciamissili');
    closeJournal(document);
    // The page drawn again: the card shows the share kept.
    document.body.innerHTML = '';
    const again = acs.cloneNode(true) as HTMLElement;
    again.removeAttribute('data-fut-done');
    again.querySelectorAll('.fut-msg').forEach((n) => n.remove());
    document.body.append(again);
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t });
    expect(again.querySelector<HTMLInputElement>('.fut-share input')!.value).toBe('50');
  });
});

describe('reports shared by the alliance', () => {
  it('the game\'s header "Condiviso da" marks them, on any tab', () => {
    document.body.innerHTML = '<div class="innerTabItem active" data-subtab-id="22"></div>';
    const store = new Store(new MemoryStore(), 'shared2');
    store.set(JOURNAL_KEY, { '600': { kind: 'expedition', at: 1, result: 'resource', size: 0, depletion: 0, res: { metal: 9e8, crystal: 0, deuterium: 0, darkMatter: 0, food: 0 }, ships: {}, lost: {}, item: null, lfXp: 0, lifeform: 0, artefacts: 0, coords: '1:1:16' } });
    const m = msg('600', deut);
    m.insertAdjacentHTML('afterbegin', '<div class="msgHead"><div class="msgHeadItem delActions">Condiviso da <span class="tooltipHTML player">AngryVito</span></div></div>');
    const own = msg('601', deut);
    own.insertAdjacentHTML('afterbegin', '<div class="msgHead"><div class="msgHeadItem delActions"><button class="msgDeleteBtn"></button></div></div>');
    document.body.append(m, own);
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t, now: () => 1793891482000 });
    expect(Object.keys(store.get<Journal>(JOURNAL_KEY, {}))).toEqual(['601']);
  });

  it('the shared expeditions tab (13) counts nothing', () => {
    document.body.innerHTML = '<div class="innerTabItem active" data-subtab-id="13"></div>';
    const store = new Store(new MemoryStore(), 'shared3');
    document.body.append(msg('700', deut));
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t, now: () => 1793891482000 });
    expect(store.get<Journal>(JOURNAL_KEY, {})).toEqual({});
  });

  it('are marked when read from Communication › shared espionage reports', async () => {
    const { SPY_BOARD_KEY } = await import('../src/engines/raids');
    const spyAttrs = { coordinates: '1:476:7', playername: 'el_loco', targetplayerid: '5', resources: '211740737', loot: '75', metal: '122942381', crystal: '25224981', deuterium: '63573375', fleetvalue: '0', defensevalue: '329025000', activity: '-1' };
    const store = new Store(new MemoryStore(), 'test');
    document.body.innerHTML = '<div data-subtab-id="11" class="active"></div>';
    document.body.append(msg('40', spyAttrs));
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t });
    expect(store.get<Record<string, { shared?: boolean }>>(SPY_BOARD_KEY, {})['40']?.shared).toBe(true);
    // A report already on the board (read before as your own) gets the mark when met in the shared tab.
    const board = store.get<Record<string, { shared?: boolean }>>(SPY_BOARD_KEY, {});
    delete board['40']!.shared;
    store.set(SPY_BOARD_KEY, board);
    document.querySelector('.msg')!.removeAttribute('data-fut-done');
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t });
    expect(store.get<Record<string, { shared?: boolean }>>(SPY_BOARD_KEY, {})['40']?.shared).toBe(true);
  });

  it('drop from the spy table the reports the game deleted, read from the Espionage tab sorted by age', async () => {
    const { SPY_BOARD_KEY } = await import('../src/engines/raids');
    const spyAt = (coords: string, ts: number) => ({ coordinates: coords, playername: 'x', targetplayerid: '5', resources: '1', loot: '75', metal: '1', crystal: '0', deuterium: '0', fleetvalue: '0', defensevalue: '0', activity: '-1', timestamp: String(ts) });
    const page = (cur: number, total: number, order = 'ascending', sortBy = 'reportAge') => {
      document.body.innerHTML = `<div class="innerTabItem active" data-subtab-id="20"></div><div id="messages"><div id="filteredHeadersRow"><div id="messagesFiltersSortOrder" class="${order}"></div><div id="filteredHeaderCell_${sortBy}" class="filteredHeaderCell sortBy"></div></div><div class="messagePaginator"><span class="current">${cur}</span>/<span class="total">${total}</span></div><div class="messagesHolder"></div></div>`;
      return document.querySelector('.messagesHolder')!;
    };
    const store = new Store(new MemoryStore(), 'deleted');
    // Page 1 of 2, newest first: three reports at 1000, 2000, 3000 s.
    const holder = page(1, 2);
    holder.append(msg('3', spyAt('1:1:3', 3000)), msg('2', spyAt('1:1:2', 2000)), msg('1', spyAt('1:1:1', 1000)));
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t, now: () => 4_000_000 });
    expect(Object.keys(store.get(SPY_BOARD_KEY, {})).sort()).toEqual(['1', '2', '3']);
    // An old page passed again (another browser tab left open): nothing drawn since, nothing dropped.
    const other = store.get<Record<string, unknown>>(SPY_BOARD_KEY, {});
    store.set(SPY_BOARD_KEY, { ...other, x: { ...(other['3'] as object), id: 'x', key: '9:9:9', at: 2_500_000, apiKey: 'sr-x' } });
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t, now: () => 4_000_000 });
    expect(Object.keys(store.get(SPY_BOARD_KEY, {})).sort()).toEqual(['1', '2', '3', 'x']);
    // Report 2 deleted in the game, which draws the page again: 3 and 1 around it, 2 and x are gone.
    holder.querySelector('[data-msg-id="2"]')!.remove();
    holder.querySelectorAll('.msg').forEach((m) => m.removeAttribute('data-fut-done'));
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t, now: () => 4_000_000 });
    expect(Object.keys(store.get(SPY_BOARD_KEY, {})).sort()).toEqual(['1', '3']);
    // Page 1 of 2 with two messages: the page after holds two at most.
    expect(espionageSlice(document)).toMatchObject({ min: 1_000_000, max: 3_000_000, newestEnd: true, oldestEnd: false, olderSlots: 2, shared: false });
    // Sorted by another column, or a page still loading: nothing can be told.
    page(1, 2, 'ascending', 'coordinates').append(msg('3', spyAt('1:1:3', 3000)));
    expect(espionageSlice(document)).toBeNull();
    page(1, 2);
    expect(espionageSlice(document)).toBeNull();
    // Oldest first: not seen in game, nothing told.
    page(1, 3, 'descending').append(msg('1', spyAt('1:1:1', 1000)));
    expect(espionageSlice(document)).toBeNull();
    // The last page of several holds the oldest.
    page(3, 3).append(msg('1', spyAt('1:1:1', 1000)));
    expect(espionageSlice(document)).toMatchObject({ oldestEnd: true, newestEnd: false });
    // The tab emptied ("delete all"): every own report goes.
    // The alliance's shared reports: a slice of their own.
    page(1, 1).append(msg('9', spyAt('1:1:9', 1000)));
    document.querySelector('[data-subtab-id="20"]')!.setAttribute('data-subtab-id', '11');
    expect(espionageSlice(document)).toMatchObject({ shared: true, oldestEnd: true, olderSlots: 0 });
    page(1, 1).innerHTML = '<div class="noEntry">Al momento questo tab non contiene messaggi</div>';
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t, now: () => 4_000_000 });
    expect(store.get(SPY_BOARD_KEY, {})).toEqual({});
  });

  it('records two expeditions of one wave with nothing found, same second and spot, as two (issue 351)', () => {
    // As on s808 (2026-12-11): reports 6183185 and 6183187, every raw attribute alike but the message id.
    const same = { messagetype: '41', timestamp: '1796887787', date: '1796887787', coords: '9:245:16', depletion: '0', size: '0', expeditionresult: 'nothing' };
    const store = new Store(new MemoryStore(), 'samesecond');
    // The journal already holds the one read before: it stays, and the other one joins it.
    store.set(JOURNAL_KEY, record({}, [readMessage(msg('6183187', same), OWN) as never]).journal);
    document.body.innerHTML = '<div class="innerTabItem active" data-subtab-id="22"></div>';
    document.body.append(msg('6183187', same), msg('6183185', same));
    watchMessages({ doc: document, store, playerId: OWN, locale: 'it', t });
    expect(Object.keys(store.get<Journal>(JOURNAL_KEY, {})).sort()).toEqual(['6183185', '6183187']);
    // The journal window does not take one of them out when it draws.
    openJournal({ doc: document, store, now: 1796887787000 + 3600_000, locale: 'it', t });
    expect(Object.keys(store.get<Journal>(JOURNAL_KEY, {})).sort()).toEqual(['6183185', '6183187']);
    closeJournal(document);
  });

  it('leave the spy table when deleted with the game delete button', async () => {
    const { SPY_BOARD_KEY } = await import('../src/engines/raids');
    const store = new Store(new MemoryStore(), 'gamedel');
    document.body.innerHTML = '<div class="innerTabItem active" data-subtab-id="11"></div>';
    const m = msg('77', { coordinates: '1:1:7', playername: 'x', targetplayerid: '5', resources: '1', loot: '75', metal: '1', crystal: '0', deuterium: '0', fleetvalue: '0', defensevalue: '0', activity: '-1' });
    m.insertAdjacentHTML('beforeend', '<button class="custom_btn msgDeleteBtn" data-message-id="77"><img></button>');
    document.body.append(m);
    watchMessages({ doc: document, store, playerId: OWN, locale: 'it', t });
    expect(Object.keys(store.get(SPY_BOARD_KEY, {}))).toEqual(['77']);
    m.querySelector<HTMLElement>('.msgDeleteBtn img')!.click();
    expect(store.get(SPY_BOARD_KEY, {})).toEqual({});
  });

  it('shared by the player themself stay out of the spy table (the own report is in the Espionage tab)', async () => {
    const { SPY_BOARD_KEY } = await import('../src/engines/raids');
    const head = (name: string, id: number) => `<div class="msgHead"><div class="msgHeadItem delActions"> Condiviso da <span class="tooltipHTML player" data-tooltip-title="Giocatore: ${name}|&lt;a href=&quot;index.php?page=ingame&amp;component=highscore&amp;searchRelId=${id}&amp;category=1&quot;&gt;17&lt;/a&gt;">${name}</span></div></div>`;
    const attrs = { coordinates: '1:184:12', playername: 'x', targetplayerid: '5', resources: '1', loot: '75', metal: '1', crystal: '0', deuterium: '0', fleetvalue: '0', defensevalue: '0', activity: '-1', hashcode: 'sr-it-284-a1' };
    const store = new Store(new MemoryStore(), 'sharedme');
    document.body.innerHTML = '<div class="innerTabItem active" data-subtab-id="11"></div><meta name="ogame-player-name" content="Dalinar">';
    const mine = msg('553311', attrs);
    mine.insertAdjacentHTML('afterbegin', head('Dalinar', OWN));
    const ally = msg('552310', { ...attrs, coordinates: '2:2:2', hashcode: 'sr-it-284-b2' });
    ally.insertAdjacentHTML('afterbegin', head('BOZZY', 7));
    document.body.append(mine, ally);
    expect([sharedByMe(mine, OWN), sharedByMe(ally, OWN)]).toEqual([true, false]);
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t });
    expect(Object.keys(store.get(SPY_BOARD_KEY, {}))).toEqual(['552310']);
    // No id in the tooltip: the name tells.
    mine.querySelector('.player')!.removeAttribute('data-tooltip-title');
    expect(sharedByMe(mine, OWN)).toBe(true);
  });

  it('leave the game Trash out of the spy table (deleted reports)', async () => {
    const { SPY_BOARD_KEY } = await import('../src/engines/raids');
    const spyAttrs = { coordinates: '1:476:7', playername: 'el_loco', targetplayerid: '5', resources: '1', loot: '75', metal: '1', crystal: '0', deuterium: '0', fleetvalue: '0', defensevalue: '0', activity: '-1' };
    const store = new Store(new MemoryStore(), 'trash');
    document.body.innerHTML = '<div data-subtab-id="20" class="active"></div><gradient-button id="messagesTrashcanBtns"><button disabled="disabled"></button></gradient-button>';
    document.body.append(msg('41', spyAttrs));
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t });
    expect(store.get(SPY_BOARD_KEY, {})).toEqual({});
    // Back from the Trash (button enabled): the same report counts again.
    document.querySelector('#messagesTrashcanBtns button')!.removeAttribute('disabled');
    document.querySelector('.msg')!.removeAttribute('data-fut-done');
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t });
    expect(Object.keys(store.get(SPY_BOARD_KEY, {}))).toEqual(['41']);
  });
});

describe('expedition rarity', () => {
  it('tints the whole message for big and huge finds, not for normal ones', () => {
    document.body.innerHTML = '';
    const normal = msg('41', { ...deut, size: '2' });
    const big = msg('42', { ...deut, size: '1', timestamp: '1793891472' });
    const huge = msg('43', { ...deut, size: '0', timestamp: '1793891473' });
    document.body.append(normal, big, huge);
    processMessages({ doc: document, store: new Store(new MemoryStore(), 'rar'), playerId: OWN, locale: 'it', t });
    expect(normal.classList.contains('fut-msgrar')).toBe(false);
    expect(big.classList.contains('fut-msgrar-1')).toBe(true);
    expect(huge.classList.contains('fut-msgrar-0')).toBe(true);
  });
});

/** The game's card header (OGame 13, copied from a real inbox). */
const HEAD = '<div class="msgHead"><div class="msgHeadItem"><div class="msgTitle">Risultato della Spedizione <a href="#" class="txt_link">[9:218:16]</a></div><div class="underTitle"><div class="msgSenderLabel">Da:</div><div class="msgSender">Comando della Flotta</div></div></div><div class="msgHeadItem"><div class="msgDate">11.11.2026 13:20:02</div></div><div class="msgHeadItem delActions"><gradient-button sq26=""><button class="custom_btn msgDeleteBtn"></button></gradient-button></div><br></div>';

describe('card view', () => {
  it('puts the loot tiles under the game header; an outcome that needs words says what happened', () => {
    document.body.innerHTML = '';
    const el = msg('51', { ...deut, expeditionresult: 'nothing', resourcesgained: '' });
    el.querySelector('.msgContent')!.insertAdjacentHTML('beforebegin', HEAD);
    document.body.append(el);
    processMessages({ doc: document, store: new Store(new MemoryStore(), 'card'), playerId: OWN, locale: 'it', t });
    const line = el.querySelector('.msgHead + .fut-msg.fut-msg-b')!;
    expect(line).not.toBeNull();
    expect(line.querySelector('.fut-pill')?.textContent).toBe('Nientenon è stato trovato niente');
    // The outcome carries a drawn symbol (not the dot), first in the pill.
    expect(line.querySelector('.fut-pill.fut-pill-ico > svg.fut-out-ico:first-child')).not.toBeNull();
    // The game's footer has no buttons of its own here: Future's stay in the card, beside the content.
    expect(line.querySelector(':scope > .fut-msg-acts .fut-msg-more')).not.toBeNull();
    expect(el.querySelector('message-footer > .fut-msg-acts')).toBeNull();
    expect(el.classList.contains('fut-msg-folded')).toBe(true);
    // A find that speaks for itself (resources): a tile, no outcome word, no size word.
    const res = msg('52', { ...deut, size: '0', timestamp: '1793891490' });
    res.querySelector('.msgContent')!.insertAdjacentHTML('beforebegin', HEAD);
    document.body.append(res);
    processMessages({ doc: document, store: new Store(new MemoryStore(), 'card2'), playerId: OWN, locale: 'it', t });
    expect(res.querySelector('.fut-pill')).toBeNull();
    expect(res.querySelector('.fut-msg-b .fut-r svg')).not.toBeNull();
    expect(res.querySelector('.fut-msg-val')?.textContent).toContain('MSU');
    expect(res.querySelector('.fut-msg')?.textContent).not.toMatch(/epica/i);
  });
});

describe('journal as a statement', () => {
  const at = (d: number, h: number) => new Date(2026, 10, d, h, 30).getTime();
  const entry = (when: number, res: Record<string, number>, result = 'resource') =>
    ({ kind: 'expedition', at: when, coords: '1:1:16', size: 2, result, res: { metal: 0, crystal: 0, deuterium: 0, darkMatter: 0, food: 0, ...res }, ships: {}, lost: {}, depletion: 0, lfXp: 0, artefacts: 0 }) as never;

  it('splits a day by hour and a period by day, empty ones included', () => {
    const list = [entry(at(11, 9), { metal: 100 }), entry(at(11, 9), { crystal: 10 }), entry(at(11, 21), { deuterium: 1 }), entry(at(9, 3), { metal: 5 })];
    const hours = hourSeries(list, new Date(2026, 10, 11).getTime());
    expect(hours).toHaveLength(24);
    expect(hours[9]!.stats.count).toBe(2);
    expect(hours[21]!.stats.res.deuterium).toBe(1);
    const days = daySeries(list, at(11, 12), 7);
    expect(days.map((d) => d.stats.count)).toEqual([0, 0, 0, 0, 1, 0, 3]);
    expect(valueMix(days[6]!.stats)).toEqual({ metal: 100, crystal: 15, deuterium: 3, ships: 0 });
  });

  it('a click on a column shows the outcomes of that column', () => {
    document.body.innerHTML = '';
    const store = new Store(new MemoryStore(), 'jr');
    const now = at(11, 22);
    store.set(JOURNAL_KEY, { a: entry(at(11, 9), { metal: 100 }), b: entry(at(10, 9), {}, 'nothing'), c: entry(at(10, 10), {}, 'late') });
    store.set('exp.period', 'week');
    openJournal({ doc: document, store, now, locale: 'it', t });
    const root = document.getElementById('fut-journal')!.shadowRoot!;
    expect(root.querySelector('.hero-v')!.textContent).toBe('+100MSU');
    const cols = root.querySelectorAll<HTMLButtonElement>('.col');
    expect(cols).toHaveLength(7);
    cols[5]!.click();
    const outs = () => [...root.querySelectorAll('.outs .o-l')].map((n) => n.textContent);
    expect(outs()).toEqual(['Ritardo', 'Niente']);
    expect(root.querySelector('.col.on')).not.toBeNull();
    root.querySelector<HTMLButtonElement>('.card-head .act')!.click();
    expect(outs()).toEqual(['Risorse', 'Ritardo', 'Niente']);
    closeJournal(document);
  });

  it('names the sizes as rarities, each with its share of the expeditions that have one', () => {
    document.body.innerHTML = '';
    const store = new Store(new MemoryStore(), 'jr-rar');
    const now = at(11, 22);
    const sized = (when: number, size: number, result = 'resource') => ({ ...(entry(when, { metal: 1 }, result) as object), size }) as never;
    // Three common, one rare; «Niente» has no size and stays out of the shares.
    store.set(JOURNAL_KEY, { a: sized(at(11, 9), 2), b: sized(at(11, 10), 2), c: sized(at(11, 11), 2), d: sized(at(11, 12), 1), e: sized(at(11, 13), -1, 'nothing') });
    store.set('exp.period', 'week');
    openJournal({ doc: document, store, now, locale: 'it', t });
    const root = document.getElementById('fut-journal')!.shadowRoot!;
    const sizes = [...root.querySelectorAll('.sizes .sz')].map((n) => n.textContent);
    expect(sizes).toEqual(['Comune 375,0%', 'Rara 125,0%', 'Epica 00,0%']);
    closeJournal(document);
  });

  it('opens the in-depth page: rarity by outcome, resources by kind, the average find, and back', () => {
    document.body.innerHTML = '';
    const store = new Store(new MemoryStore(), 'jr-deep');
    const now = at(11, 22);
    const sized = (when: number, size: number, r: Record<string, number>, result = 'resource') => ({ ...(entry(when, r, result) as object), size }) as never;
    store.set(JOURNAL_KEY, { a: sized(at(11, 9), 2, { metal: 100 }), b: sized(at(11, 10), 1, { metal: 900 }), c: sized(at(11, 11), 2, { crystal: 50 }), d: sized(at(11, 12), 2, {}, 'late'), e: sized(at(11, 13), 1, {}, 'alien'), f: sized(at(11, 14), -1, {}, 'trader'), g: sized(at(11, 15), -1, {}, 'blackhole'), h: sized(at(11, 16), -1, {}, 'nothing') });
    store.set('exp.period', 'week');
    openJournal({ doc: document, store, now, locale: 'it', t });
    const root = document.getElementById('fut-journal')!.shadowRoot!;
    const button = (label: string) => [...root.querySelectorAll<HTMLButtonElement>('.act')].find((b) => b.textContent === label)!;
    button('Approfondimenti').click();
    expect(root.querySelector('.hero')).toBeNull();
    // The keyboard goes on from the way back, then from the button again.
    expect(root.activeElement?.textContent).toBe('Torna al diario');
    const rows = [...root.querySelectorAll('.deep table')[0]!.querySelectorAll('tr')].map((tr) => [...tr.children].map((c) => c.textContent!.trim()));
    expect(rows).toEqual([
      ['Esito', 'Comune', 'Rara', 'Epica', 'Totale'],
      // The total of each row with its share of every expedition of the period (Nicola, 2026-12-21).
      ['Risorse', '266,7%', '133,3%', '—', '337,5%'],
      ['Metallo', '150,0%', '150,0%', '—', '225,0%'],
      ['Cristallo', '1100,0%', '—', '—', '112,5%'],
      // Early and late returns in one row, pirates and aliens in another, each kept below it.
      // The trader, a black hole and «Niente» have no rarity: only how many (issue 376).
      ['Mercante', '—', '—', '—', '112,5%'],
      ['Anticipi e ritardi', '1100,0%', '—', '—', '112,5%'],
      ['Ritardo', '1100,0%', '—', '—', '112,5%'],
      ['Pirati e alieni', '—', '1100,0%', '—', '112,5%'],
      ['Alieni', '—', '1100,0%', '—', '112,5%'],
      ['Buco nero', '—', '—', '—', '112,5%'],
      ['Niente', '—', '—', '—', '112,5%'],
      // The shares stay those of the expeditions with a rarity; the count is every expedition.
      ['Totale', '360,0%', '240,0%', '—', '8100,0%'],
    ]);
    // Each outcome is a block of its own, what it splits into marked as such, the total apart.
    const table = root.querySelector('.deep table')!;
    expect(table.querySelectorAll('tbody').length).toBe(7);
    expect([...table.querySelectorAll('tr.sub')].map((tr) => tr.firstElementChild!.textContent!.trim())).toEqual(['Metallo', 'Cristallo', 'Ritardo', 'Alieni']);
    expect(table.querySelector('tbody.sum tr.sum')?.firstElementChild?.textContent).toBe('Totale');
    // What a metal find brings: 100 when common, 900 when rare.
    const avg = [...root.querySelectorAll('.deep table')[1]!.querySelectorAll('tr')].map((tr) => [...tr.children].map((c) => c.textContent!.trim()));
    expect(avg[1]).toEqual(['Metallo', '100', '900', '—', '500']);
    button('Torna al diario').click();
    expect(root.querySelector('.hero')).not.toBeNull();
    expect(root.activeElement?.textContent).toBe('Approfondimenti');
    closeJournal(document);
  });
});

describe('journal: the day\'s total of every source', () => {
  const at = (d: number, h: number) => new Date(2026, 10, d, h, 30).getTime();
  const base = { coords: '1:1:16', size: 2, ships: {}, lost: {}, depletion: 0, lfXp: 0, artefacts: 0 };
  const res = (r: Record<string, number>) => ({ metal: 0, crystal: 0, deuterium: 0, darkMatter: 0, food: 0, ...r });
  const entries = [
    { ...base, kind: 'expedition', at: at(11, 9), result: 'resource', res: res({ metal: 1000 }) },
    { ...base, kind: 'raid', at: at(11, 10), result: 'resource', res: res({ crystal: 2000 }), lost: { 204: 1 } },
    { ...base, kind: 'discovery', at: at(11, 11), result: 'artefact', res: res({}), artefacts: 3 },
    { ...base, kind: 'expedition', at: at(10, 9), result: 'resource', res: res({ deuterium: 100 }) },
  ] as never[];

  it('sums expeditions, raids and Orion in MSU per day, artefacts apart, most recent day first', () => {
    const { days, sum } = dayTotals(entries, [{ at: at(11, 20), msu: 500, res: { metal: 500, crystal: 0, deuterium: 0 } }, { at: at(9, 8), msu: -200, res: { metal: -200, crystal: 0, deuterium: 0 } }], [new Date(2026, 10, 10).getTime(), Infinity]);
    // Light fighter lost: 3k metal + 1k crystal = 4.5k MSU; the raid brought 3k MSU.
    expect(days.map((d) => d.day)).toEqual([new Date(2026, 10, 11).getTime(), new Date(2026, 10, 10).getTime()]);
    expect(days[0]).toMatchObject({ expedition: 1000, raid: 3000 - 4500, orion: 500, artefacts: 3, total: 1000 - 1500 + 500 });
    expect(days[1]).toMatchObject({ expedition: 300, raid: 0, orion: 0, artefacts: 0, total: 300 });
    // Orion of the 9th is outside the period.
    expect(sum).toMatchObject({ expedition: 1300, raid: -1500, orion: 500, artefacts: 3, total: 300 });
    // By resource: the fighter lost comes off the metal and crystal; in MSU it adds up to the total.
    expect(days[0]!.res).toEqual({ metal: 1000 - 3000 + 500, crystal: 2000 - 1000, deuterium: 0 });
    expect(sum.res).toEqual({ metal: -1500, crystal: 1000, deuterium: 100 });
    expect(sum.res.metal + sum.res.crystal * 1.5 + sum.res.deuterium * 3).toBe(sum.total);
  });

  it('sums each source over a stretch of time and adds up the chosen ones (the dock)', () => {
    const orion = [{ at: at(11, 20), msu: 500, res: { metal: 500, crystal: 0, deuterium: 0 } }, { at: at(10, 8), msu: -200, res: { metal: -200, crystal: 0, deuterium: 0 } }];
    const day11 = sourceTotals(entries, orion, [new Date(2026, 10, 11).getTime(), new Date(2026, 10, 12).getTime()]);
    expect(day11).toMatchObject({ count: 1, artefacts: 3, expedition: { msu: 1000 }, raid: { msu: -1500 }, orion: { msu: 500 } });
    expect(day11.raid.res).toEqual({ metal: -3000, crystal: 1000, deuterium: 0 });
    expect(addSources(day11, ['expedition'])).toEqual({ msu: 1000, res: { metal: 1000, crystal: 0, deuterium: 0 } });
    expect(addSources(day11, ['expedition', 'orion'])).toEqual({ msu: 1500, res: { metal: 1500, crystal: 0, deuterium: 0 } });
    // The same day as the Totale tab counts it.
    const { days } = dayTotals(entries, orion, [new Date(2026, 10, 11).getTime(), Infinity]);
    expect(addSources(day11, ['expedition', 'raid', 'orion']).msu).toBe(days[0]!.total);
    // Nothing outside the stretch.
    expect(sourceTotals(entries, orion, [0, 1])).toMatchObject({ count: 0, artefacts: 0, expedition: { msu: 0 }, raid: { msu: 0 }, orion: { msu: 0 } });
  });

  it('opens on the Totale tab with the net and a line per day plus the sum', () => {
    document.body.innerHTML = '';
    const store = new Store(new MemoryStore(), 'tot');
    store.set(JOURNAL_KEY, Object.fromEntries(entries.map((e, i) => [String(i), e])));
    store.set('exp.period', 'week');
    openJournal({ doc: document, store, now: at(11, 22), locale: 'it', t, kind: 'total' });
    const root = document.getElementById('fut-journal')!.shadowRoot!;
    expect(root.querySelector('.tab[aria-pressed="true"]')!.textContent).toBe('Totale');
    // No Orion here: expeditions 1,3k plus raids −1,5k.
    expect(root.querySelector('.hero-v')!.textContent).toBe('−200MSU');
    const heads = [...root.querySelectorAll('table.totals th')].map((x) => x.textContent || x.firstElementChild!.getAttribute('aria-label'));
    expect(heads).toEqual(['Giorno', 'Spedizioni', 'Raid', 'Artefatti', 'Metallo', 'Cristallo', 'Deuterio', 'Totale MSU']);
    // The total by resource under the net, one tile each: metal in the red (the fighter lost), crystal and deuterium.
    expect([...root.querySelectorAll('.hero .res-tile b')].map((b) => b.textContent)).toEqual(['−2,0k', '1,0k', '100']);
    expect(root.querySelector('.hero .res-tile b')!.classList.contains('neg')).toBe(true);
    // The sources on one scale; artefacts without a bar (they have no MSU).
    expect([...root.querySelectorAll('.lines .ln-k')].map((x) => x.textContent)).toEqual(['Spedizioni', 'Raid', 'Artefatti']);
    expect([...root.querySelectorAll('.lines .ln b')].map((x) => x.textContent)).toEqual(['1,3k', '−1,5k', '3']);
    expect(root.querySelector('.lines .ln:last-child .track')).toBeNull();
    // Each source by resource, its name opening its tab.
    expect([...root.querySelectorAll('table.sources tr')].slice(1).map((r) => [...r.children].map((c) => c.textContent))).toEqual([['Spedizioni', '1,0k', '—', '100'], ['Raid', '−3,0k', '1,0k', '—']]);
    // Artefacts in the table: neutral ink, a dash on a day without any.
    const rowsArt = () => [...root.querySelectorAll('table.totals tr')].slice(1).map((r) => r.children[3]!.textContent);
    expect(rowsArt()).toEqual(['3', '—', '3']);
    const rows = [...root.querySelectorAll('table.totals tr')].slice(1);
    expect(rows).toHaveLength(3);
    expect(rows.every((r) => r.children[3]!.className === 'art')).toBe(true);
    expect(rows[2]!.classList.contains('sum')).toBe(true);
    expect(rows[2]!.lastElementChild!.textContent).toBe('−200');
    expect(rows[0]!.children[2]!.classList.contains('neg')).toBe(true);
    closeJournal(document);
  });

  it('lays every tab out alike: one title, the result first, the period kept, the source names opening their tab', () => {
    document.body.innerHTML = '';
    const store = new Store(new MemoryStore(), 'alike');
    store.set(JOURNAL_KEY, Object.fromEntries(entries.map((e, i) => [String(i), e])));
    store.set('exp.period', 'week');
    openJournal({ doc: document, store, now: at(11, 22), locale: 'it', t, kind: 'total' });
    const root = document.getElementById('fut-journal')!.shadowRoot!;
    for (const [tab, result, made] of [['Totale', '−200MSU', 3], ['Spedizioni', '+1,3kMSU', 2], ['Raid', '−1,5kMSU', 2], ['Artefatti', '+3artefatti', 1]] as const) {
      [...root.querySelectorAll<HTMLElement>('.kinds .tab')].find((b) => b.querySelector('.tab-k')!.textContent === tab)!.click();
      expect(root.querySelector('h2')!.textContent).toBe('Diario');
      expect([...root.querySelector('.sheet')!.children].map((x) => x.className)).toEqual(['pair']);
      expect([...root.querySelector('.pair')!.children].map((x) => x.className)).toEqual(['side', 'main']);
      expect([...root.querySelector('.side')!.children].slice(0, 2).map((x) => x.className)).toEqual(['sec hero', 'sec lines']);
      expect(root.querySelector('.hero-v')!.textContent).toBe(result);
      expect(root.querySelectorAll('.lines .ln')).toHaveLength(made);
      expect(root.querySelector('.periods [aria-pressed="true"]')!.textContent).toBe('7 giorni');
    }
    [...root.querySelectorAll<HTMLElement>('.kinds .tab')][0]!.click();
    root.querySelectorAll<HTMLElement>('table.sources .go')[1]!.click();
    expect(root.querySelector('.kinds [aria-pressed="true"]')!.getAttribute('aria-label')).toBe('Raid · 1');
    expect(store.get('exp.kind', '')).toBe('raid');
    closeJournal(document);
  });

  it('keeps the keyboard on the column clicked, and an empty period offers the whole of it', () => {
    document.body.innerHTML = '';
    const store = new Store(new MemoryStore(), 'keys');
    store.set(JOURNAL_KEY, Object.fromEntries(entries.map((e, i) => [String(i), e])));
    store.set('exp.period', 'week');
    openJournal({ doc: document, store, now: at(11, 22), locale: 'it', t, kind: 'expedition' });
    const root = document.getElementById('fut-journal')!.shadowRoot!;
    const col = root.querySelectorAll<HTMLButtonElement>('.col')[6]!;
    expect(col.title).toContain('Metallo 1,0k');
    col.focus();
    col.click();
    expect((root.activeElement as HTMLElement).dataset.key).toBe(col.dataset.key);
    expect(root.activeElement!.getAttribute('aria-pressed')).toBe('true');
    closeJournal(document);
    store.set('exp.period', 'today');
    openJournal({ doc: document, store, now: at(20, 22), locale: 'it', t, kind: 'raid' });
    const later = document.getElementById('fut-journal')!.shadowRoot!;
    expect(later.querySelector('.nothing p')!.textContent).toBe('Niente in questo periodo.');
    later.querySelector<HTMLButtonElement>('.nothing .act')!.click();
    expect(later.querySelector('.hero-v')!.textContent).toBe('−1,5kMSU');
    closeJournal(document);
  });

  it('the green ring on the API button lives in the inbox sheet', async () => {
    const { MESSAGES_CSS } = await import('../src/modules/messages/style');
    expect(MESSAGES_CSS).toContain('.fut-api-copied {');
  });
});

describe('"just read" panel', () => {
  it('discoveries read: the artefacts they brought, and the outcomes the finds do not show with their symbol', async () => {
    const { showFreshExpeditions } = await import('../src/modules/messages/exp-fresh');
    document.body.innerHTML = '<div data-subtab-id="22" class="active"></div><div id="messages"><div class="messagesHolder"></div></div>';
    const store = new Store(new MemoryStore(), 'fresh-art');
    const disc = (artefacts: number) => ({
      kind: 'discovery' as const, at: 1, result: 'artefact' as const, size: -1, depletion: 0,
      res: { metal: 0, crystal: 0, deuterium: 0, darkMatter: 0, food: 0 }, ships: {}, lost: {}, item: null, lfXp: 0, lifeform: 0, artefacts, coords: null,
    });
    const nothing = { ...disc(0), kind: 'expedition' as const, result: 'nothing' as const };
    showFreshExpeditions({ doc: document, store, locale: 'it', t }, [disc(5), disc(138), nothing, nothing]);
    const panel = document.getElementById('fut-expfresh')!;
    // Printed figures (no tiles): only what came in, the artefacts as a count with their symbol.
    expect(panel.querySelector('.fut-fresh-figs .fut-r-art')!.textContent).toBe('143');
    expect(panel.querySelector('.fut-fresh-figs .fut-r-art svg')).not.toBeNull();
    expect(panel.querySelector('.fut-fresh-figs .fut-r-m')).toBeNull();
    // Two expeditions that found nothing: the outcome's symbol and how many; artefacts say themselves.
    expect(panel.querySelector('.fut-fresh-outs .fut-out-nothing')!.textContent).toBe('2');
    expect(panel.querySelector('.fut-fresh-outs .fut-out-nothing svg.fut-out-ico')).not.toBeNull();
    expect(panel.querySelector('.fut-fresh-outs .fut-out-artefact')).toBeNull();
    // Nothing worth MSU: a dash in the value column.
    expect(panel.querySelector('.fut-fresh-val b')!.textContent).toBe('—');
  });

  it('shows what the reports just read brought, adds a later batch, and goes away at the end of the countdown', () => {
    const now = () => 1793891482000 + 3600_000;
    document.body.innerHTML = '<div data-subtab-id="22" class="active"></div><div id="messages"><div class="messagesHolder"></div></div>';
    const holder = document.querySelector('.messagesHolder')!;
    const store = new Store(new MemoryStore(), 'fresh');
    const o = { doc: document, store, playerId: OWN, locale: 'it', t, now };
    holder.append(msg('1', shipwrecks));
    processMessages(o);
    const panel = document.getElementById('fut-expfresh')!;
    expect(panel.nextElementSibling).toBe(holder);
    expect(panel.textContent).toContain('1 spedizioni');
    // The net first, then the ships found (the report's two), printed.
    expect(panel.querySelector('.fut-fresh-body > .fut-fresh-val:first-child b')!.textContent).toMatch(/^\+/);
    expect(panel.querySelectorAll('.fut-fresh-ship')).toHaveLength(2);
    // No "today" recap any more.
    expect(document.getElementById('fut-exprecap')).toBeNull();
    // Nothing new: the panel stays as it is.
    processMessages(o);
    expect(document.getElementById('fut-expfresh')).toBe(panel);
    // A second report read meanwhile adds up.
    holder.append(msg('2', deut));
    processMessages(o);
    const merged = document.getElementById('fut-expfresh')!;
    expect(merged.textContent).toContain('2 spedizioni');
    merged.querySelector('.fut-fresh-timer i')!.dispatchEvent(new Event('animationend'));
    expect(document.getElementById('fut-expfresh')).toBeNull();
  });
});

describe('another tool on the expedition reports', () => {
  it('a report new to the journal is told once (it goes to the other devices), another tool decorating or not', () => {
    for (const style of ['auto', 'never', 'always']) {
      document.body.innerHTML = '';
      const store = new Store(new MemoryStore(), `told-${style}`);
      store.set('msg.expStyle', style);
      store.set('msg.foreignAt', 1000);
      const onReport = vi.fn();
      const read = () => processMessages({ doc: document, store, playerId: OWN, locale: 'it', t, now: () => 1000, onReport });
      document.body.append(msg('903', shipwrecks));
      read();
      expect(onReport).toHaveBeenCalledTimes(1);
      // Drawn again by the game: already logged, nothing to tell.
      document.body.innerHTML = '';
      document.body.append(msg('903', shipwrecks));
      read();
      expect(onReport).toHaveBeenCalledTimes(1);
    }
  });

  it('steps aside and only records, as OGLight does', () => {
    document.body.innerHTML = '';
    const store = new Store(new MemoryStore(), 'quiet');
    const a = msg('901', shipwrecks);
    document.body.append(a);
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t, now: () => 1000 });
    expect(a.querySelector('.fut-msg')).not.toBeNull();
    // The other tool decorates the report afterwards (Vue scoped markup): ours goes, the journal keeps it.
    const other = document.createElement('div');
    other.setAttribute('data-v-1a2b3c', '');
    a.querySelector('.msgContent')!.after(other);
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t, now: () => 2000 });
    expect(a.querySelector('.fut-msg')).toBeNull();
    expect(a.classList.contains('fut-msg-folded')).toBe(false);
    expect(store.get<number>('msg.foreignAt', 0)).toBe(2000);
    expect(Object.keys(store.get<Journal>(JOURNAL_KEY, {}))).toContain('901');
    // Next reports start silent, and still enter the journal.
    const b = msg('902', deut);
    document.body.append(b);
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t, now: () => 3000 });
    expect(b.querySelector('.fut-msg')).toBeNull();
    expect(Object.keys(store.get<Journal>(JOURNAL_KEY, {}))).toContain('902');
    // "Always": our summary anyway.
    store.set('msg.expStyle', 'always');
    const c = msg('903', nothing);
    document.body.append(c);
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t, now: () => 4000 });
    expect(c.querySelector('.fut-msg')).not.toBeNull();
  });
});

describe('reports shared by the alliance', () => {
  it('never enter the journal, and leave it if an older version put them there', () => {
    document.body.innerHTML = '<ul><li data-subtab-id="11" class="active">Condivisi</li></ul>';
    const store = new Store(new MemoryStore(), 'shared');
    store.set(JOURNAL_KEY, { '555': { kind: 'expedition', at: 1, result: 'resource', size: 0, depletion: 0, res: { metal: 9e8, crystal: 0, deuterium: 0, darkMatter: 0, food: 0 }, ships: {}, lost: {}, item: null, lfXp: 0, lifeform: 0, artefacts: 0, coords: '1:1:16' } });
    document.body.append(msg('555', deut), msg('556', shipwrecks));
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t, now: () => 1793891482000 });
    expect(store.get<Journal>(JOURNAL_KEY, {})).toEqual({});
    // On the player's own tab they count as usual.
    document.body.innerHTML = '';
    document.body.append(msg('557', deut));
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t, now: () => 1793891482000 });
    expect(Object.keys(store.get<Journal>(JOURNAL_KEY, {}))).toEqual(['557']);
  });
});

describe('spy reports taken off the table', () => {
  it('stay off when the inbox is read again, the other reports of that target stay on', async () => {
    const { dismissSpy, rememberSpies } = await import('../src/engines/raids');
    const report = (at: number) => ({ kind: 'spy', id: String(at), at, coords: '1:2:3', moon: false, playerId: 5, playerName: 'Bob', statuses: [], activity: 60, res: { metal: 1, crystal: 0, deuterium: 0 }, loot: 0.5, fleetValue: 0, defValue: 0, counter: false, apiKey: `k${at}` }) as never;
    const now = 1_000_000;
    // One report removed: only that one stays off; an old removal past the board's age is forgotten.
    let dismissed = dismissSpy({ '9:9:9': now - 80 * 3_600_000 }, '900000', 900_000, now);
    expect(dismissed).toEqual({ '900000': 900_000 });
    const board = {};
    expect(rememberSpies(board, [report(900_000), report(800_000), report(950_000)], now, false, dismissed)).toBe(2);
    expect(Object.keys(board).sort()).toEqual(['800000', '950000']);
    // A removal saved before 2026-12-06 is by target: its reports up to then stay off, a newer one comes in.
    dismissed = { '1:2:3': 900_000 };
    const legacy = {};
    rememberSpies(legacy, [report(900_000), report(800_000), report(950_000)], now, false, dismissed);
    expect(Object.keys(legacy)).toEqual(['950000']);
    expect(dismissSpy(dismissed, '1:2:3', 100, now)['1:2:3']).toBe(900_000);
  });

  it('the game delete button of that one message is pressed; shared or not on the page: none', async () => {
    const { deleteReportInGame } = await import('../src/modules/messages/spy-table');
    document.body.innerHTML = ['41', '42'].map((id) => `<div class="msg" data-msg-id="${id}"><div class="msgHead"><div class="msgHeadItem delActions"><button class="msgDeleteBtn"></button></div></div></div>`).join('')
      + '<div class="msg" data-msg-id="43"><div class="msgHead"><div class="msgHeadItem delActions">Condiviso da <span class="player">X</span></div></div></div>';
    const clicked: string[] = [];
    document.querySelectorAll('.msgDeleteBtn').forEach((b) => b.addEventListener('click', () => clicked.push(b.closest('.msg')!.getAttribute('data-msg-id')!)));
    expect(deleteReportInGame(document, '42')).toBe(true);
    expect(clicked).toEqual(['42']);
    expect(deleteReportInGame(document, '43')).toBe(false);
    expect(deleteReportInGame(document, '99')).toBe(false);
    expect(deleteReportInGame(document, '')).toBe(false);
    expect(clicked).toEqual(['42']);
  });
});

describe('API of a spy report', () => {
  it('a click on the game API button (list or detail) copies the key, without the tooltip', async () => {
    const { apiKeyOf, copyApiOnClick } = await import('../src/modules/messages/index');
    // The button as the game draws it (Nicola, 2026-11-26).
    const html = `<gradient-button sq28=""><button class="custom_btn icon_apikey tooltip msgApiKeyBtn" data-tooltip-interactive="true" data-message-id="16473111" data-tooltip-title="Questi dati possono essere letti da un simulatore di battaglie compatibile:&lt;br/&gt;&lt;input value='sr-it-269-b22f5b7d39306c855f6ed4210a02fddd1901dacf' readonly onclick='ogame.messages.copyToClipboard(this)' style='width:360px'&gt;&lt;/input&gt;" aria-expanded="false"><img src="/cdn/img/icons/basic/apikey.png"></button></gradient-button>`;
    document.body.innerHTML = `<div id="messagedetails">${html}</div>`;
    const b = document.querySelector<HTMLElement>('.msgApiKeyBtn')!;
    expect(apiKeyOf(b)).toBe('sr-it-269-b22f5b7d39306c855f6ed4210a02fddd1901dacf');
    expect(apiKeyOf(document.createElement('button'))).toBeNull();
    const copied: string[] = [];
    Object.defineProperty(window.navigator, 'clipboard', { value: { writeText: async (s: string) => void copied.push(s) }, configurable: true });
    let tooltip = 0;
    document.body.addEventListener('click', () => tooltip++);
    copyApiOnClick(document, (k: string) => k);
    copyApiOnClick(document, (k: string) => k);
    b.querySelector('img')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 0));
    expect(copied).toEqual(['sr-it-269-b22f5b7d39306c855f6ed4210a02fddd1901dacf']);
    expect(tooltip).toBe(0);
    expect(b.classList.contains('fut-api-copied')).toBe(true);
  });
});

describe('counter-espionage to PTRE', () => {
  it('goes once per report, only with «Send while playing» on', async () => {
    const { vi } = await import('vitest');
    const { NetworkGuard } = await import('../src/core/guard');
    const store = new Store(new MemoryStore(), 'cs');
    store.set('ptre.teamKey', 'TM-AAAA-BBBB-CCCC-DDDD');
    const fetchImpl = vi.fn(async (_url: string, _init?: RequestInit) => new Response('{"code":1}'));
    const guard = new NetworkGuard(fetchImpl as never, 'https://s269-it.ogame.gameforge.com');
    guard.closePageLoadWindow();
    const ptre = { guard, store, host: 's269-it.ogame.gameforge.com', lang: 'it', version: '1' };
    // A fresh page each time: the inbox reads each message once per page.
    const page = () => {
      document.body.innerHTML = '<div id="messages"><div class="messagesHolder"></div></div>';
      document.querySelector('.messagesHolder')!.append(msg('21', { coordinates: '6:109:7', targetplayerid: String(OWN), sourceplayerid: '555', resources: '-', loot: '-', sourceplayername: 'BOZZY', sourceplanetcoordinates: '6:109:8', timestamp: '1790000000' }));
    };
    page();
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t, ptre });
    expect(fetchImpl).not.toHaveBeenCalled();
    store.set('ptre.auto', true);
    page();
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t, ptre });
    await vi.waitFor(() => expect(store.get<Record<string, number>>('ptre.counterSent', {})['21']).toBeGreaterThan(0));
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(String(url)).toContain('oglight_import_player_activity.php');
    expect(JSON.parse(String(init!.body))).toMatchObject({ 21: { player_id: 555, galaxy: 6, system: 109, position: 8, activity: '*' } });
    // Read again on another page: already sent.
    page();
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t, ptre });
    expect(fetchImpl).toHaveBeenCalledOnce();
  });
});
