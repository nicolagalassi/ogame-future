// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { readMessage } from '../src/data/messages';
import { ARCHIVE_KEY, emptyArchive, shownStatus, loadArchive, noteBattle, noteReward, orionEvents, orionTotals, PAIR_WINDOW, syncArchive, type Archive, type Entry, type RewardReport } from '../src/engines/orion';
import { mergeArchive } from '../src/engines/merge';
import { processMessages } from '../src/modules/messages';
import { MemoryStore, Store } from '../src/core/storage';
import { translator } from '../src/core/i18n';

const t = translator('it');
const OWN = 100;
const AT = 1_796_149_638_000;

/** The game's reward report (message 76), as on an Italian server; ids, names and coordinates made up. */
const REWARD_HTML = `
<div class="msg" data-msg-id="9001">
  <div class="rawMessageData" data-raw-messagetype="76" data-raw-timestamp="${AT / 1000}" data-raw-coords="1:200:8" data-raw-targetplanetcoordinates="1:200:8" data-raw-targetplanettype="3" data-raw-targetplanetname="Home" data-raw-targetplayerid="${OWN}" data-raw-targetplayername="Me"></div>
  <div class="msgHead"><div class="msgHeadItem"><div class="msgTitle">Ricompensa per l\`anomalia ricevuta</div></div></div>
  <div class="msgContent">
    La tua ricompensa per la missione anomalia "<a href="https://s1-it.ogame.gameforge.com/game/index.php?page=ingame&amp;component=galaxy&amp;galaxy=1&amp;system=194&amp;position=10" class="txt_link">[1:194:10]</a>" è arrivata qui:
    <a href="#" class="txt_link"><span>Home [1:200:8]</span></a>.
  </div>
  <div class="content-box">
    <group-title><group-title-label>Ricevuto</group-title-label></group-title>
    <div class="loot-row">
      <div class="loot-item"><resource-icon class="metal tooltip" aria-description="Metallo: 563314545"></resource-icon><div class="loot-details"><div class="loot-name">Metallo</div><div class="amount">563.314.545</div></div></div>
      <div class="loot-item"><resource-icon class="crystal tooltip" aria-description="Cristallo: 247858395"></resource-icon><div class="loot-details"><div class="loot-name">Cristallo</div><div class="amount">247.858.395</div></div></div>
      <div class="loot-item"><resource-icon class="deuterium tooltip" aria-description="Deuterio: 63842315"></resource-icon><div class="loot-details"><div class="loot-name">Deuterio</div><div class="amount">63.842.315</div></div></div>
    </div>
    <div class="loot-row">
      <div class="loot-item"><technology-icon class="tooltip" regular="" transportersmall="" aria-description="Cargo leggero: 98"></technology-icon><div class="loot-details"><div class="loot-name">Cargo leggero</div><div class="amount">98 </div></div></div>
      <div class="loot-item"><technology-icon class="tooltip" regular="" fighterlight="" aria-description="Caccia Leggero: 10382"></technology-icon><div class="loot-details"><div class="loot-name">Caccia Leggero</div><div class="amount">10.382 </div></div></div>
      <div class="loot-item"><technology-icon class="tooltip" regular="" destroyer="" aria-description="Corazzata: 165"></technology-icon><div class="loot-details"><div class="loot-name">Corazzata</div><div class="amount">165 </div></div></div>
      <div class="loot-item"><technology-icon class="tooltip" regular="" interceptor="" aria-description="Incrociatore da Battaglia: 888"></technology-icon><div class="loot-details"><div class="loot-name">Incrociatore da Battaglia</div><div class="amount">888 </div></div></div>
      <div class="loot-item"><technology-icon class="tooltip" regular="" reaper="" aria-description="Reaper: 572"></technology-icon><div class="loot-details"><div class="loot-name">Reaper</div><div class="amount">572 </div></div></div>
      <div class="loot-item"><technology-icon class="tooltip" somethingnew="" aria-description="Cosa nuova: 3"></technology-icon><div class="loot-details"><div class="loot-name">Cosa nuova</div><div class="amount">3</div></div></div>
    </div>
  </div>
  <message-footer class="msg_actions"></message-footer>
</div>`;

const rewardEl = (html = REWARD_HTML) => {
  const box = document.createElement('div');
  box.innerHTML = html.trim();
  return box.firstElementChild!;
};

const entry = (over: Partial<Entry> = {}): Entry => ({
  id: 'A', name: 'Incontro alieno medio', coords: '1:194:10', located: true, level: 300, stars: 2, mode: 'PvP', kind: 'Incontro alieno medio',
  spawnedAt: AT - 6 * 3_600_000, wave: 3, waves: 3, firstSeen: AT - 6 * 3_600_000, lastSeen: AT - 60_000, status: 'running', endedAt: 0, collections: [], ...over,
});

const report = (over: Partial<RewardReport> = {}): RewardReport => ({ at: AT, coords: '1:194:10', metal: 1_000, crystal: 500, deuterium: 0, lithium: 0, ships: {}, other: [], ...over });

describe('anomaly reward report (message 76)', () => {
  it('reads the anomaly from the first link, the amounts from the raw numbers, the ships by the game tag', () => {
    const m = readMessage(rewardEl(), OWN);
    expect(m).toEqual({
      kind: 'anomaly',
      id: '9001',
      at: AT,
      coords: '1:194:10',
      res: { metal: 563_314_545, crystal: 247_858_395, deuterium: 63_842_315, lithium: 0 },
      ships: { 202: 98, 204: 10_382, 213: 165, 215: 888, 218: 572 },
      // A tile it does not know is kept as read.
      other: ['Cosa nuova 3'],
      lfXp: 0,
    });
  });

  it("reads the lifeform experience the game writes under the loot: one species' gain, the same for all, not their sum (Nicola)", () => {
    // The game's lines, as on s808 (Nicola, 2026-12-10): one per species, the gain in an «undermark» span.
    const xp = (n: number, name: string, total: string) => `<div class="technology-row">
      <div class="lifeform-item-icon small lifeform${n} tooltip" data-tooltip-title="${name}\n"></div>
      <span>Esperienza: ${total}<span class="undermark">+13.074</span></span>
    </div>`;
    const html = REWARD_HTML.replace('</div>\n  <message-footer', `<div class="loot-row lf-box">${xp(1, 'Umani', '2.020.675')}${xp(2, 'Rock`tal', '1.832.468')}${xp(3, 'Mecha', '1.926.250')}${xp(4, 'Kaelesh', '1.710.602')}</div></div>\n  <message-footer`);
    expect(html).toContain('lf-box');
    expect((readMessage(rewardEl(html), OWN) as { lfXp: number }).lfXp).toBe(13_074);
    // In the game the page around the message carries Future's classes (Nicola, 2026-12-10: no XP shown).
    document.body.innerHTML = '<div class="fut-page"><div class="fut-list"></div></div>';
    document.querySelector('.fut-list')!.append(rewardEl(html));
    processMessages({ doc: document, store: new Store(new MemoryStore(), 'orion-xp'), playerId: OWN, locale: 'it', t });
    expect(document.querySelector('.fut-msg-anomaly')!.textContent).toContain('+13.074 XP');
    expect(document.querySelector('.fut-msg-anomaly')!.textContent).not.toContain('52.296');
  });

  it('the inbox keeps it in the Orion archive once, by message id', () => {
    const store = new Store(new MemoryStore(), 'orion-r');
    document.body.innerHTML = '';
    document.body.append(rewardEl());
    processMessages({ doc: document, store, playerId: OWN, locale: 'it', t });
    const a = loadArchive(store.get<Archive | null>(ARCHIVE_KEY, null));
    expect(a.rewards['9001']).toMatchObject({ coords: '1:194:10', metal: 563_314_545, ships: { 202: 98, 218: 572 } });
    expect(document.querySelector('.fut-msg-anomaly')).not.toBeNull();
    expect(noteReward(a, '9001', a.rewards['9001']!)).toBeNull();
  });
});

describe('Orion collections from the reports', () => {
  it('a claim with dark matter (no button note) still counts, its ships at build cost', () => {
    let a: Archive = { ...emptyArchive(), entries: { A: entry() } };
    a = noteReward(a, 'r1', report({ ships: { 204: 10 } }))!;
    const ev = orionEvents(a, new Set(), AT + 1);
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ kind: 'collect', entry: 'A', c: { metal: 1_000, cost: 0 } });
    const tot = orionTotals(ev, () => null);
    expect(tot.collections).toBe(1);
    expect(tot.got).toEqual({ 204: 10 });
    expect(tot.gotMsu).toBeGreaterThan(0);
  });

  it('a button note and its report are one collection: the report pays, the note gives lithium and waves', () => {
    const note = { at: AT - 20_000, wave: 3, waves: 3, cost: 9_000, lithium: 0, metal: 5, crystal: 5, deuterium: 5, other: [], note: true };
    let a: Archive = { ...emptyArchive(), entries: { A: entry({ collections: [note] }) } };
    // The note alone waits for its report.
    expect(orionEvents(a, new Set(), AT)).toHaveLength(0);
    a = noteReward(a, 'r1', report())!;
    const ev = orionEvents(a, new Set(), AT + 1);
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ c: { metal: 1_000, crystal: 500, cost: 9_000, waves: 3 } });
  });

  it('pairs each note once, nearest in time and within the window', () => {
    const note = (at: number, cost: number) => ({ at, wave: 1, waves: 1, cost, lithium: 0, metal: 0, crystal: 0, deuterium: 0, other: [], note: true });
    let a: Archive = { ...emptyArchive(), entries: { A: entry({ collections: [note(AT - 60_000, 1), note(AT + 2 * 3_600_000, 2)] }) } };
    a = noteReward(a, 'r1', report())!;
    a = noteReward(a, 'r2', report({ at: AT + 1_000 }))!;
    a = noteReward(a, 'r3', report({ at: AT + 2 * 3_600_000 + PAIR_WINDOW + 1 }))!;
    const costs = orionEvents(a, new Set(), AT + 5 * 3_600_000).map((e) => (e.kind === 'collect' ? e.c.cost : -1)).sort();
    // r1 takes the first note; r2 has none left near it; r3 is past the second note's window.
    expect(costs).toEqual([0, 0, 1]);
  });

  it('a report that comes half an hour after its claim still takes its lithium (issue 426)', () => {
    // Nicola's backup, 2026-12-22: the report lands when the rewards reach the planet, 28-32 min after the
    // claim on Celestia, 22-25 min on Veritate.
    const note = (at: number, cost: number) => ({ at, wave: 1, waves: 1, cost, lithium: 0, metal: 0, crystal: 0, deuterium: 0, other: [], note: true });
    let a: Archive = { ...emptyArchive(), entries: { A: entry({ collections: [note(AT - 31 * 60_000, 6_221_861), note(AT - 20 * 60_000, 7)] }) } };
    a = noteReward(a, 'r1', report())!;
    a = noteReward(a, 'r2', report({ at: AT + 11 * 60_000 }))!;
    const ev = orionEvents(a, new Set(), AT + 3_600_000);
    // In order: the first claim's report first, the second's after it (the same flight home).
    expect(ev.map((e) => (e.kind === 'collect' ? e.c.cost : -1))).toEqual([6_221_861, 7]);
    expect(orionTotals(ev, () => null).paid).toBe(6_221_868);
  });

  it('collections written before the reports were read count as written', () => {
    const old = { at: AT - 3_600_000, wave: 1, waves: 1, cost: 4, lithium: 0, metal: 7, crystal: 0, deuterium: 0, other: [] };
    const a: Archive = { ...emptyArchive(), entries: { A: entry({ collections: [old] }) } };
    expect(orionEvents(a, new Set(), AT)).toMatchObject([{ c: { metal: 7, cost: 4 } }]);
  });

  it('a report of an anomaly this device never saw counts under an anomaly known from the inbox', () => {
    const a = noteReward(emptyArchive(), 'r1', report({ coords: '9:9:9' }))!;
    expect(orionEvents(a, new Set(), AT)).toMatchObject([{ kind: 'collect', entry: expect.stringMatching(/^inbox:9:9:9:/), c: { metal: 1_000 } }]);
  });

  it('an anomaly that left the list with only a report is collected, not expired', () => {
    const a = noteReward({ ...emptyArchive(), entries: { A: entry() } }, 'r1', report())!;
    expect(syncArchive(a, [], AT + 1).entries.A!.status).toBe('collected');
    expect(syncArchive({ ...emptyArchive(), entries: { A: entry() } }, [], AT + 1).entries.A!.status).toBe('expired');
  });

  it('the table shows an expired anomaly with a report as collected, without waiting for the Orion page', () => {
    const e = entry({ status: 'expired', endedAt: AT - 1 });
    const a = noteReward({ ...emptyArchive(), entries: { A: e } }, 'r1', report())!;
    expect(shownStatus(e, orionEvents(a, new Set(), AT))).toBe('collected');
    expect(shownStatus(e, [])).toBe('expired');
    expect(shownStatus(entry(), orionEvents(a, new Set(), AT))).toBe('running');
  });

  it('ignores an empty or coordinate-less report', () => {
    expect(noteReward(emptyArchive(), 'x', report({ metal: 0, crystal: 0 }))).toBeNull();
    expect(noteReward(emptyArchive(), 'y', report({ coords: '' }))).toBeNull();
  });

  it('two devices keep both their reports', () => {
    const pc = noteReward(emptyArchive(), 'r1', report())!;
    const phone = noteReward(emptyArchive(), 'r2', report({ at: AT + 1 }))!;
    expect(Object.keys(mergeArchive(pc, phone).rewards).sort()).toEqual(['r1', 'r2']);
    // A backup from before the reports has none.
    const { rewards: _none, ...older } = pc;
    expect(Object.keys(mergeArchive(older as Archive, phone).rewards)).toEqual(['r2']);
  });
});

describe('Orion battles from the reports', () => {
  it('a battle the report places at an anomaly counts even where the anomaly was never seen', () => {
    const a = noteBattle(emptyArchive(), { id: 'cr1', at: AT, coords: '1:194:10', targetType: 'anomaly', targetId: 'Z', lost: { 204: 5 }, won: true, draw: false }, AT);
    expect(a?.battles.cr1).toMatchObject({ entry: 'Z', lost: { 204: 5 } });
    expect(noteBattle(emptyArchive(), { id: 'cr2', at: AT, coords: '1:194:10', lost: { 204: 5 }, won: true, draw: false }, AT)).toBeNull();
  });
});
