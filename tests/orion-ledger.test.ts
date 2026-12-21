// The ledger of anomalies under way against the missions overview. Its own file: every watchOrion of another test
// keeps observing the shared document, and one would mark a redrawn overview as synced before this one sees it
// (the redraw test goes first; the other checks right after its own synchronous first draw).
import { describe, expect, it, vi } from 'vitest';
import { LEDGER_KEY } from '../src/engines/orion';
import { watchOrion } from '../src/modules/orion';
import { MemoryStore, Store } from '../src/core/storage';
import { translator } from '../src/core/i18n';

describe('anomalies under way: the missions overview is the full list (issue 363)', () => {
  const opts = (store: Store) => ({ doc: document, store, t: translator('it'), locale: 'it', sim: { server: 's1-it', lang: 'it', tool: () => 'ogametools', player: () => null } }) as never;
  const held = (coords: string) => ({ coords, name: 'Missione Caos', cost: 26_700_000, lithium: 0, endAt: Date.now() - 3_600_000, source: 'mission' as const, at: Date.now() - 7_200_000 });
  const emptyTab = () => `<div class="orionTabContentWrapper anomalyMissions"><div class="orionTabContent"></div></div>`;

  it('a mission brought back later (a backup merged, another tab) goes at the next overview, even with the same list', async () => {
    const store = new Store(new MemoryStore(), 't');
    document.body.innerHTML = `<span id="lithiumAmount">61.049.153</span>${emptyTab()}`;
    watchOrion(opts(store));
    store.set(LEDGER_KEY, { '7:288:9': held('7:288:9') });
    // The game redraws the overview: a new wrapper, still empty.
    document.querySelector('.anomalyMissions')!.replaceWith(document.createRange().createContextualFragment(emptyTab()));
    await vi.waitFor(() => expect(store.get(LEDGER_KEY, {})).toEqual({}));
  });

  it('an empty overview on a fresh page drops the collected missions still held for lithium', () => {
    const store = new Store(new MemoryStore(), 't');
    store.set(LEDGER_KEY, { '7:288:9': held('7:288:9'), '7:313:13': held('7:313:13') });
    document.body.innerHTML = `<span id="lithiumAmount">61.049.153</span>${emptyTab()}`;
    watchOrion(opts(store));
    expect(store.get(LEDGER_KEY, {})).toEqual({});
  });
});
