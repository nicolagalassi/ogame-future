import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { translator } from '../src/core/i18n';
import { MemoryStore, Store } from '../src/core/storage';
import { readCollectDialog } from '../src/data/orion';
import { ARCHIVE_KEY, emptyArchive, MULT_KEY, syncArchive } from '../src/engines/orion';
import { watchOrion } from '../src/modules/orion';

/** The game's own collect window, as Nicola's page wrote it (s284-it, 2026-12-25). */
const DIALOG = `<div class="orionCollectRewards" data-space-object-id="33649913"><p class="collectRewardsHint">Le ricompense vengono raccolte in ordine (ondata dopo ondata).</p><div class="splitLine"></div><div class="collectWaveList"><div class="collectWaveRow affordable"><span class="cwWave">Ondata 1</span><span class="cwRewards"><span class="rewardLine"><technology-icon regular="" transportersmall="" class="tooltip" data-tooltip-title="Cargo leggero"></technology-icon><span class="rewardName">Cargo leggero</span><span class="rewardAmount">3.782</span></span><span class="rewardLine"><technology-icon regular="" transporterlarge="" class="tooltip" data-tooltip-title="Cargo Pesante"></technology-icon><span class="rewardName">Cargo Pesante</span><span class="rewardAmount">2.120</span></span><span class="rewardLine"><technology-icon regular="" espionageprobe="" class="tooltip" data-tooltip-title="Sonda spia"></technology-icon><span class="rewardName">Sonda spia</span><span class="rewardAmount">45.466</span></span></span><span class="cwCost">Costi in Litio: 5.742.187</span></div><div class="collectWaveRow affordable"><span class="cwWave">Ondata 2</span><span class="cwRewards"><span class="rewardLine"><technology-icon regular="" transportersmall="" class="tooltip" data-tooltip-title="Cargo leggero"></technology-icon><span class="rewardName">Cargo leggero</span><span class="rewardAmount">15.334</span></span><span class="rewardLine"><technology-icon regular="" transporterlarge="" class="tooltip" data-tooltip-title="Cargo Pesante"></technology-icon><span class="rewardName">Cargo Pesante</span><span class="rewardAmount">2.816</span></span></span><span class="cwCost">Costi in Litio: 5.742.187</span></div></div><div class="splitLine"></div><div class="collectSummary"><span class="collectSummaryLabel">Ricevi:</span><span class="collectSummaryRewards"><span class="rewardLine"><technology-icon regular="" transportersmall="" class="tooltip"></technology-icon><span class="rewardName">Cargo leggero</span><span class="rewardAmount">19.116</span></span><span class="rewardLine"><technology-icon regular="" transporterlarge="" class="tooltip"></technology-icon><span class="rewardName">Cargo Pesante</span><span class="rewardAmount">4.936</span></span><span class="rewardLine"><technology-icon regular="" espionageprobe="" class="tooltip"></technology-icon><span class="rewardName">Sonda spia</span><span class="rewardAmount">45.466</span></span></span></div><div class="splitLine"></div><div class="collectRewardsFooter"><span class="collectTotal">Costo totale: <span class="collectTotalValue">11.484.374</span></span><span class="collectRewardsIntro">Possiedi <span class="have">128.966.196</span> Litio.</span></div><div class="collectRewardsActions"><gradient-button><button class="custom_btn red orionCollectCancel"><span>annulla</span></button></gradient-button><gradient-button><button class="custom_btn green orionCollectConfirm"><span>Accetta</span></button></gradient-button></div></div>`;
const NAME = 'Misteriosa nebulosa stellare';
const ship = (attr: string, name: string, n: string) => `<span class="rewardLine"><technology-icon regular="" ${attr}=""></technology-icon><span class="rewardName">${name}</span><span class="rewardAmount">${n}</span></span>`;
const READY = ship('transportersmall', 'Cargo leggero', '19.116') + ship('transporterlarge', 'Cargo Pesante', '4.936') + ship('espionageprobe', 'Sonda spia', '45.466');
const RANDOM = '<span class="rewardLine"><technology-icon class="randomShips"></technology-icon><span class="rewardName">Navi casuali</span><span class="rewardAmount">900 - 9.000</span></span>';
const RES = (n: string) => `<span class="rewardLine"><resource-icon class="metal"></resource-icon><span class="rewardAmount">${n}</span></span>`;
const NONE = '<span class="rewardLine rewardLineEmpty">Nessuna ricompensa</span>';
const card = (o: { ready?: string; cost?: string; whole?: string; possible?: string; wave?: string; left?: string } = {}) => `<span id="lithiumAmount">128.966.196</span><div class="orionTabContentWrapper anomalyMissions"><div class="anomalyMission pvp" data-space-object-id="33649913">
  <div class="missionDetailsTitle"><span class="missionNameText">${NAME}</span><div class="missionDetailsSubtitle"><span class="missionLevel">Livello 826</span><span class="titleTypeIcon">PvP</span><span class="titleTypeIcon">Consegna</span></div></div>
  <div class="missionRouteLabels"><div class="routeLabelCell"><span class="nodeCoords">3:271:2</span></div></div><span class="nodeWave">Ondata: ${o.wave ?? '3 / 3'}</span>
  <div class="missionActionBar"><div class="actionLeft">${o.left ?? ''}</div>${o.cost === '' ? '' : `<button class="collectRewards"><span class="btnSub">Costi in Litio: ${o.cost ?? '11.484.374'}</span></button>`}</div>
  <div class="missionDetailsTable"><div class="missionDetailsRow"><span class="cell"><span class="rewardCostsValue" data-tooltip-title="${o.whole ?? '17.226.561'}">x<lithium-icon></lithium-icon></span></span></div>
  <div class="missionDetailsRow"><span class="cell possibleRewardsCell"><span class="possibleRewardsList">${o.possible ?? RANDOM}</span></span></div></div>
  <div class="missionDetailsTable"><div class="missionDetailsRow"><span class="cell rewardsCell">${o.ready ?? READY}</span></div></div></div></div>`;

let store: Store;
const start = () => watchOrion({ doc: document, store, t: translator('it'), locale: 'it', sim: { server: 's1-it', lang: 'it', tool: () => 'ogametools', player: () => null } } as never);
const tag = () => document.querySelector('.anomalyMission .fut-or-tag')!;
const x = () => tag().querySelector('.fut-or-val b')!.textContent;
const state = () => tag().querySelector('.fut-or-state')?.textContent;
const about = () => !!tag().querySelector('.fut-or-about');
const frame = () => new Promise((r) => setTimeout(r, 40));
beforeEach(() => {
  store = new Store(new MemoryStore(), 'real');
  // What the scanner's offers taught of the type: ×20,4 for the whole mission, the figure the card kept showing.
  store.set(MULT_KEY, { [`${NAME}|pvp`]: 26.18 });
});
afterEach(() => { document.body.innerHTML = ''; });

describe('Orion: the real value takes the estimate\'s place', () => {
  it('nothing ready: the estimate, and it says so', () => {
    document.body.innerHTML = card({ ready: NONE, cost: '' });
    start();
    expect([x(), state(), about()]).toEqual(['×20,4', 'stima', true]);
  });

  it('two waves of three ready: their real value, the third as the card promises it', () => {
    document.body.innerHTML = card();
    start();
    // 237.819.000 MSU for 11.484.374 lithium.
    expect([x(), state(), about()]).toEqual(['×20,6', '2/3 vere', true]);
    expect(tag().getAttribute('title')).toContain('2 ondate su 3');
    expect(document.querySelector('.fut-or-sum .fut-or-val b')!.textContent).toBe('≈355M');
  });

  it('every wave ready: the value is real, without «≈»', () => {
    document.body.innerHTML = card({ whole: '11.484.374', wave: '2 / 2' });
    start();
    expect([x(), state(), about()]).toEqual(['×20,7', 'vera', false]);
    expect(document.querySelector('.anomalyMission .fut-or-total')!.textContent).toBe('238M MSU la missione intera');
  });

  it('follows the card when a wave comes in', async () => {
    document.body.innerHTML = card({ ready: NONE, cost: '' });
    start();
    document.querySelector('.missionActionBar')!.innerHTML = '<button class="collectRewards"><span class="btnSub">Costi in Litio: 11.484.374</span></button>';
    document.querySelector('.rewardsCell')!.innerHTML = READY;
    await frame();
    expect([x(), state()]).toEqual(['×20,6', '2/3 vere']);
  });

  it('a ship it does not know: never a false figure, the estimate stays', () => {
    document.body.innerHTML = card({ ready: READY + ship('newship', 'Nave mai vista', '5.000') });
    start();
    expect([x(), state()]).toEqual(['×20,4', 'stima']);
  });

  it('the waves already claimed count as real too, from their reward report', () => {
    const now = Date.now();
    const a = syncArchive(emptyArchive(), [{ id: '33649913', name: NAME, coords: '3:271:2', level: 826, stars: 4, mode: 'PvP', kind: 'Consegna', spawnedAt: now - 7_200_000, wave: 3, waves: 3 }], now - 7_000_000);
    a.entries['33649913']!.collections = [{ at: now - 3_600_000, wave: 2, waves: 2, cost: 11_484_374, lithium: 0, metal: 0, crystal: 0, deuterium: 0, other: [], note: true }];
    a.rewards.r1 = { at: now - 1_800_000, coords: '3:271:2', metal: 0, crystal: 0, deuterium: 0, lithium: 0, ships: { 202: 19_116, 203: 4_936, 210: 45_466 }, other: [] };
    store.set(ARCHIVE_KEY, a);
    document.body.innerHTML = card({ ready: NONE, cost: '' });
    start();
    expect([x(), state()]).toEqual(['×20,6', '2/3 vere']);
  });

  it('resources and one wave of ten: the whole is what the card promises', () => {
    document.body.innerHTML = card({ ready: RES('30.000.000'), cost: '1.000.000', whole: '10.000.000', possible: RES('290.000.000'), wave: '2 / 10' });
    start();
    expect([x(), state()]).toEqual(['×29', '1/10 vere']);
  });
});

describe('Orion: the collect window, wave by wave', () => {
  const open = async (html = DIALOG) => {
    const box = document.createElement('div');
    box.className = 'ui-dialog';
    box.innerHTML = html;
    document.body.append(box);
    await frame();
    return box;
  };
  const shown = (box: Element) => [...box.querySelectorAll('.collectWaveRow .fut-or-cw b, .collectSummary .fut-or-cw b')].map((b) => b.textContent);

  it('each wave and the sum with their real yield; what Future reads at «Accept» does not change', async () => {
    document.body.innerHTML = card();
    start();
    const before = document.createElement('div');
    before.innerHTML = DIALOG;
    const box = await open();
    expect(shown(box)).toEqual(['×20,7', '×20,7', '×20,7']);
    expect(box.querySelector('.fut-or-cw small')!.textContent).toBe('119M MSU');
    expect(box.querySelectorAll('.fut-or-cw.low')).toHaveLength(0);
    expect(readCollectDialog(box.querySelector('.orionCollectRewards')!)).toEqual(readCollectDialog(before.querySelector('.orionCollectRewards')!));
    // The game's own parts are all still there, once each, and nothing is drawn twice.
    document.body.append(document.createElement('i'));
    await frame();
    expect(box.querySelectorAll('.fut-or-cw')).toHaveLength(3);
    expect(box.querySelectorAll('.orionCollectConfirm, .orionCollectCancel')).toHaveLength(2);
  });

  it('a poorer wave stands out; one that cannot be paid is valued but stays out of the sum', async () => {
    document.body.innerHTML = card();
    start();
    const box = await open(DIALOG.replace('15.334', '1.334').replace('</div></div><div class="splitLine"></div><div class="collectSummary">', `</div><div class="collectWaveRow unaffordable"><span class="cwWave">Ondata 3</span><span class="cwRewards">${RES('118.910.000')}</span><span class="cwCost">Costi in Litio: 5.742.187</span></div></div><div class="splitLine"></div><div class="collectSummary">`));
    expect(shown(box)).toEqual(['×20,7', '×8,5', '×20,7', '×14,6']);
    expect([...box.querySelectorAll('.collectWaveRow .fut-or-cw')].map((e) => e.classList.contains('low'))).toEqual([false, true, false]);
  });

  it('lithium among the rewards lowers the cost; an unknown ship gives «×?»', async () => {
    document.body.innerHTML = card();
    start();
    const row = (rewards: string) => `<div class="orionCollectRewards" data-space-object-id="1"><div class="collectWaveRow affordable"><span class="cwWave">Ondata 1</span><span class="cwRewards">${rewards}</span><span class="cwCost">Costi in Litio: 2.000.000</span></div></div>`;
    const box = await open(row(`${RES('20.000.000')}<span class="rewardLine"><lithium-icon></lithium-icon><span class="rewardAmount">1.000.000</span></span>`));
    expect(shown(box)).toEqual(['×20']);
    box.remove();
    expect(shown(await open(row(READY + ship('newship', 'Nave mai vista', '5'))))).toEqual(['×?']);
  });
});

describe('Orion: what a mission gives, on its folded card', () => {
  const box = () => document.querySelector('.actionLeft .fut-or-prize')!;
  const read = () => [box().querySelector('.top b')?.textContent, box().querySelector('.top small')!.textContent, [...box().querySelectorAll('.more b')].map((b) => b.textContent), box().querySelector('.n')?.textContent];

  it('ready: the ships really there, the one worth most first, not the most numerous', () => {
    document.body.innerHTML = card();
    start();
    // Small cargos 95,6M MSU, large ones 74,0M, probes 68,2M.
    expect(read()).toEqual(['19,1k', 'pronto', ['4,9k', '45,5k'], undefined]);
    expect(box().classList.contains('ready')).toBe(true);
    expect(box().getAttribute('title')).toBe('Pronto da ritirare:\nCargo Leggero 19,1k\nCargo Pesante 4,9k\nSonda spia 45,5k');
    // No name inside a picture: one that does not load would write it over the figures. The box says them all.
    expect([...box().querySelectorAll<HTMLImageElement>('.pic img')].map((i) => i.alt)).toEqual(['', '', '']);
    expect(box().getAttribute('aria-label')).toBe('Pronto da ritirare: Cargo Leggero 19,1k, Cargo Pesante 4,9k, Sonda spia 45,5k');
  });

  it('nothing ready: what it may give, said as such', () => {
    document.body.innerHTML = card({ ready: NONE, cost: '' });
    start();
    expect(read()).toEqual(['900–9,0k', 'possibile', [], undefined]);
  });

  it('more than fits: «+n», and every one of them in the list', () => {
    const many = RES('1.377.492.705') + ['crystal', 'deuterium'].map((k) => `<span class="rewardLine"><resource-icon class="${k}"></resource-icon><span class="rewardAmount">1.170.997.080</span></span>`).join('') + RANDOM + '<span class="rewardLine"><lithium-icon></lithium-icon><span class="rewardAmount">16.409.187</span></span><span class="rewardLine"><shopitem-icon></shopitem-icon><span class="rewardName">Oggetto misterioso</span><span class="rewardAmount">1</span></span>';
    document.body.innerHTML = card({ ready: NONE, cost: '', possible: many });
    start();
    const shown = 1 + box().querySelectorAll('.more b').length;
    expect(box().querySelector('.n')!.textContent).toBe(`+${6 - shown}`);
    expect(box().getAttribute('title')!.split('\n')).toHaveLength(7);
    expect(box().getAttribute('title')).toContain('Oggetto misterioso 1');
  });

  it('leaves the place to the game when it puts something there, and draws itself once', async () => {
    document.body.innerHTML = card({ left: '<button>gioco</button>' });
    start();
    expect(box()).toBeNull();
    document.body.innerHTML = card();
    await frame();
    document.querySelector('.rewardsCell')!.innerHTML = READY.replace('19.116', '20.000');
    await frame();
    expect(document.querySelectorAll('.fut-or-prize')).toHaveLength(1);
    expect(read()[0]).toBe('20,0k');
  });
});
