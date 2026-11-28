// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { latestScores, recordRanks, RANKS_KEY, type SeenRanks } from '../src/engines/live-ranks';
import { readHighscore } from '../src/data/highscore';
import { decorateHighscore } from '../src/modules/highscore';
import { openSide, closeSide, resetSideCache, SIDE_ID } from '../src/modules/marks/side';
import { NetworkGuard } from '../src/core/guard';
import { MemoryStore, Store } from '../src/core/storage';
import { translator } from '../src/core/i18n';

const row = (id: number, rank: number, score: number) =>
  `<tr id="position${id}"><td class="position">${rank}</td><td class="name"><span class="playername">P${id}</span></td><td class="score">${score.toLocaleString('it')}</td></tr>`;
const page = (button: string) => {
  document.body.innerHTML = `<div id="categoryButtons"><a id="player" class="active"></a></div><div id="typeButtons"><a id="${button}" class="stat_filter active"></a></div>
    <div id="stat_list_content"><table id="ranks"><tbody>${row(8, 2, 4_400_000)}${row(9, 3, 4_100_000)}</tbody></table></div>`;
};

describe('points read on the highscore page', () => {
  it('keeps them per player and category, the newest players only', () => {
    let db: SeenRanks = recordRanks({}, 'economy', [{ playerId: 8, rank: 2, score: 4_400 }, { playerId: 0, rank: 1, score: 1 }], 1000);
    db = recordRanks(db, 'total', [{ playerId: 8, rank: 2, score: 13_000 }], 2000);
    expect(db).toEqual({ 8: { economy: { points: 4_400, rank: 2, at: 1000 }, total: { points: 13_000, rank: 2, at: 2000 } } });
    const many = Array.from({ length: 2001 }, (_, i) => ({ playerId: i + 1, rank: i + 1, score: 1 }));
    const big = recordRanks({ 99999: { total: { points: 1, rank: 1, at: 1 } } }, 'total', many, 5000);
    expect(Object.keys(big)).toHaveLength(2000);
    expect(big['99999']).toBeUndefined();
  });

  it('put in place of the API only when read after its file', () => {
    const api = { at: 9000, updated: 3000, scores: { total: { points: 12_000, rank: 3 }, economy: { points: 4_000, rank: 2 } } };
    const r = latestScores(api, { total: { points: 13_000, rank: 2, at: 5000 }, economy: { points: 3_000, rank: 9, at: 2000 } });
    expect(r.scores).toEqual({ total: { points: 13_000, rank: 2 }, economy: { points: 4_000, rank: 2 } });
    expect(r.fromPage).toEqual({ total: 5000 });
    expect(latestScores(api, undefined).scores).toEqual(api.scores);
  });

  it('reads which score the page shows: military only on its own points, not its sub-rankings', () => {
    page('economy');
    expect(readHighscore(document)!.type).toBe('economy');
    page('fleet');
    const win = window as Window & { currentType?: number };
    win.currentType = 5;
    expect(readHighscore(document)!.type).toBeNull();
    win.currentType = 3;
    expect(readHighscore(document)!.type).toBe('military');
    page('achievement');
    expect(readHighscore(document)!.type).toBeNull();
    delete win.currentType;
  });

  it('the player sheet shows what the highscore showed after the API', async () => {
    resetSideCache();
    const store = new Store(new MemoryStore(), 'live');
    const t = translator('it');
    page('economy');
    decorateHighscore({ doc: document, store, locale: 'it', t, now: () => Date.UTC(2030, 0, 1) });
    expect(store.get<SeenRanks>(RANKS_KEY, {})['8']?.economy).toEqual({ points: 4_400_000, rank: 2, at: Date.UTC(2030, 0, 1) });
    const xml = '<?xml version="1.0"?><playerData id="8" name="Pain" timestamp="1"><positions><position type="0" score="13000000000">2</position><position type="1" score="4000000000">3</position></positions><planets></planets></playerData>';
    const guard = new NetworkGuard(vi.fn(async () => new Response(xml)), 'http://localhost:3000');
    document.body.innerHTML = '';
    openSide({ doc: document, store, guard, t, locale: 'it' }, { player: 8 });
    const root = () => document.getElementById(SIDE_ID)!.shadowRoot!;
    await vi.waitFor(() => expect(root().querySelector('.scores')).not.toBeNull());
    const cells = [...root().querySelectorAll<HTMLElement>('.score')];
    expect(cells[0]!.querySelector('b')!.textContent).toBe('13,0G');
    expect(cells[0]!.title).toBe('');
    expect(cells[1]!.querySelector('b')!.textContent).toBe('4,4M');
    expect(cells[1]!.querySelector('i')!.textContent).toBe('#2');
    expect(cells[1]!.title).toContain('Dalla classifica del gioco');
    closeSide(document, store);
  });
});
