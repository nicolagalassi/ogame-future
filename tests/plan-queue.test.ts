import { beforeEach, describe, expect, it } from 'vitest';
import { parseProductionQueue } from '../src/data/queues';
import { readQueueBoxes } from '../src/data/queue-box';
import { releaseQueued, type Queued, type QueuedItem } from '../src/engines/planner';
import { baseOf, settle } from '../src/engines/sync-plan';

const item = (id: number, level: number, name: string, queuedAt = 100): QueuedItem => ({
  id, level, name, kind: 'lfresearch', cost: { metal: level, crystal: 0, deuterium: 0, energy: 0 }, added: 1, queuedAt,
});
const EXTRACTION = 'Tecnologie di estrazione migliorate';
const levels = (q: Queued, body = '10') => (q[body] ?? []).map((x) => `${x.id}:${x.level}`);

/** The game's own box, as on s284-it (2026-12-27): running level 9, and `after` what follows its table. */
const box = (after = '') => `<div id="productionboxlfresearchcomponent"><div class="content-box-s"><div class="header"><h3>Ricerca</h3></div><div class="content">
  <table class="construction active"><tbody><tr><th colspan="2">${EXTRACTION}</th></tr><tr class="data"><td class="first"><div>
  <a onclick="cancellfresearch(11208, 171782, &quot;Annulla la costruzione al livello 9?&quot;); return false;"></a>
  <a class="abortNow" onclick="cancellfresearch(11208, 171782, &quot;Annulla la costruzione al livello 9?&quot;); return false;"></a></div></td>
  <td class="desc ausbau">Ricerca a <span class="level">Livello 9</span></td></tr></tbody></table>${after}</div></div></div>`;
const IDLE = '<div id="productionboxlfresearchcomponent"><div class="content"><table class="construction active"><tbody><tr><td class="idle"><a href="#">Nessuna</a></td></tr></tbody></table></div></div>';
const page = (at = 200) => ({ bodyId: 10, at, boxes: readQueueBoxes(document) });

beforeEach(() => (document.body.innerHTML = ''));

describe('levels waiting in the game queue', () => {
  it('a lifeform research runs one level above the one the game lists: it has started, so it is let go', () => {
    const html = `<div class="productionDetails"><div class="productionName">${EXTRACTION} <span class="productionLevel">8</span></div><time class="lifeformResearch10" data-end="5000"></time></div>`;
    const queues = parseProductionQueue(html, [10], 200);
    expect(queues.bodies['10']![0]!.level).toBe(9);
    const held = { '10': [item(11208, 9, EXTRACTION), item(11208, 10, EXTRACTION)] };
    expect(levels(releaseQueued(held, { queues }).queued)).toEqual(['11208:10']);
  });

  it('what the game no longer lists leaves the plan, though something else runs', () => {
    document.body.innerHTML = box();
    const held = { '10': [item(13206, 10, 'Linee'), item(11208, 9, EXTRACTION), item(11208, 10, EXTRACTION), item(11208, 11, EXTRACTION)], '20': [item(13206, 10, 'Linee')] };
    const r = releaseQueued(held, { page: page() });
    expect(r.changed).toBe(true);
    expect(levels(r.queued)).toEqual([]);
    // Another planet's queue is not on this page.
    expect(levels(r.queued, '20')).toEqual(['13206:10']);
  });

  it('a technology still listed keeps its levels, the others go', () => {
    document.body.innerHTML = box('<table class="queue"><tbody><tr><td><a onclick="cancellfresearch(11208, 171790, &quot;10?&quot;)">10</a><a class="abortNow" onclick="cancellfresearch(11208, 171790, &quot;10?&quot;)"></a></td></tr></tbody></table>');
    const held = { '10': [item(13206, 10, 'Linee'), item(11208, 9, EXTRACTION), item(11208, 10, EXTRACTION), item(11208, 11, EXTRACTION)] };
    expect(levels(releaseQueued(held, { page: page() }).queued)).toEqual(['11208:10', '11208:11']);
  });

  it('a queue it cannot read, or a level queued after the page loaded, changes nothing', () => {
    const held = { '10': [item(13206, 10, 'Linee')] };
    document.body.innerHTML = box('<div class="something">10</div>');
    expect(releaseQueued(held, { page: page() }).changed).toBe(false);
    document.body.innerHTML = box();
    expect(releaseQueued(held, { page: page(50) }).changed).toBe(false);
    document.body.innerHTML = '';
    expect(releaseQueued(held, { page: page() }).changed).toBe(false);
    document.body.innerHTML = IDLE;
    expect(levels(releaseQueued(held, { page: page() }).queued)).toEqual([]);
  });

  it('a level taken out on one device does not come back from another that queued something else', () => {
    const name = 'future:s1-it.ogame.gameforge.com:42:plan.queued';
    const both = { '10': [item(13206, 10, 'Linee'), item(11208, 10, EXTRACTION)] };
    const base = baseOf(name, both, 1);
    const removed = { '10': [item(11208, 10, EXTRACTION)] };
    const added = { '10': [...both['10'], item(11202, 12, 'Estrattori', 300)] };
    for (const [mine, theirs] of [[added, removed], [removed, added]] as const) {
      const s = settle(name, mine, theirs, 2, base, false, { mineAt: 300, theirsAt: 200 });
      expect(levels((s.write ?? mine) as Queued)).toEqual(['11208:10', '11202:12']);
    }
  });
});
