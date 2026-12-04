// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readMessage } from '../src/data/messages';
import { processMessages } from '../src/modules/messages';
import { MemoryStore, Store } from '../src/core/storage';
import { translator } from '../src/core/i18n';

const t = translator('it');
const OWN = 113924;
const KEY = 'cr-en-808-426ae9eb64ebae7c6668ace14ed469d59e3f7417';
/** The game's API button: its tooltip holds the key in an input (s808, 2026-12-04). */
const API_BTN = `<gradient-button sq28=""><button class="custom_btn icon_apikey tooltip msgApiKeyBtn" data-tooltip-title="Simulatore:&lt;br/&gt;&lt;input value='${KEY}' readonly&gt;"></button></gradient-button>`;

/** A combat report as s808 draws it in the card view: Nicola's moon, defended against 200 probes. */
function defended(id: string): HTMLElement {
  const el = document.createElement('div');
  el.className = 'msg';
  el.setAttribute('data-msg-id', id);
  const fleets = [
    { side: 'defender', fleetId: -1, player: { id: OWN, name: 'Dalinar', alliance: null } },
    { side: 'attacker', fleetId: 3180055, player: { id: 113184, name: 'Black Angel', alliance: { tag: 'SPM' } } },
  ];
  const rounds = [{ fleets: [{ fleetId: -1, technologies: [] }, { fleetId: 3180055, technologies: [{ technologyId: 210, destroyedTotal: 200 }] }] }];
  const result = { winner: 'defender', debris: { resources: [{ resource: 'crystal', total: 75000, remaining: 75000 }] } };
  const raw = document.createElement('div');
  raw.className = 'rawMessageData';
  const attrs = { messagetype: '25', timestamp: '1796336011', hashcode: KEY, coords: '1:347:10', fleets: JSON.stringify(fleets), combatrounds: JSON.stringify(rounds), result: JSON.stringify(result), defenderspaceobject: JSON.stringify({ id: 33892355, type: 'moon', owner: { id: OWN } }) };
  for (const [k, v] of Object.entries(attrs)) raw.setAttribute(`data-raw-${k}`, v);
  el.append(raw);
  el.insertAdjacentHTML('beforeend', `<div class="msgHead"><div class="msgHeadItem"><div class="msgTitle">Rapporto di Combattimento</div><div class="underTitle">Da: Comando della Flotta</div></div></div><div class="msgContent">Attaccante: (Black Angel): 200.000</div><message-footer class="msg_actions"><message-footer-actions>${API_BTN}</message-footer-actions><message-footer-details><a>Più dettagli</a></message-footer-details></message-footer>`);
  return el;
}

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('combat report as a card', () => {
  it('reads the other side: its name with the alliance tag, and what it lost', () => {
    expect(readMessage(defended('1'), OWN)).toMatchObject({ kind: 'combat', attacker: false, winner: 'won', foe: 'Black Angel [SPM]', foeLost: { 210: 200 }, lost: {}, debris: { crystal: 75000 } });
  });

  it('draws the card: outcome and side, labelled tiles, API and converter in the game footer row', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const el = defended('2');
    document.body.append(el);
    processMessages({ doc: document, store: new Store(new MemoryStore(), 't'), playerId: OWN, locale: 'it', t });
    expect(el.classList.contains('fut-carded')).toBe(true);
    expect(el.classList.contains('fut-msg-folded')).toBe(true);
    expect(el.querySelector('.fut-pill')!.textContent).toBe('Vintain difesa contro Black Angel [SPM]');
    // Tiles say what they are under the amount (the label is drawn by CSS from data-l).
    expect([...el.querySelectorAll<HTMLElement>('.fut-msg-body [data-l]')].map((x) => x.dataset.l)).toEqual(['Perdite nemiche', 'Detriti']);
    // One row of buttons: the game's (favourite, share…), then Future's.
    const acts = el.querySelector('message-footer > .fut-msg-acts')!;
    expect(acts.previousElementSibling!.tagName).toBe('MESSAGE-FOOTER-ACTIONS');
    expect(acts.querySelector<HTMLAnchorElement>('a.fut-msg-link')!.href).toContain(`CR_KEY=${KEY}`);
    // API: one click copies the key and says so, then the button is back.
    const api = acts.querySelector<HTMLButtonElement>('.fut-api')!;
    api.click();
    await Promise.resolve();
    await Promise.resolve();
    expect(writeText).toHaveBeenCalledWith(KEY);
    // It says so without changing width: the label stays, the symbol and the spoken words change.
    expect(api.textContent).toBe('API');
    expect(api.getAttribute('aria-label')).toBe('API copiata');
    expect(api.classList.contains('fut-api-ok')).toBe(true);
    vi.advanceTimersByTime(2_000);
    expect(api.classList.contains('fut-api-ok')).toBe(false);
    expect(api.hasAttribute('aria-label')).toBe(false);
  });

  it('puts the same buttons on a report opened in detail', () => {
    document.body.innerHTML = `<div class="detail_msg" data-msg-id="9" data-message-type="25"><div class="detail_msg_head"><span class="msg_title">Rapporto</span><div class="footerHolder"><message-footer><message-footer-actions>${API_BTN}</message-footer-actions></message-footer></div></div></div>`;
    processMessages({ doc: document, store: new Store(new MemoryStore(), 't'), playerId: OWN, locale: 'it', t });
    const acts = document.querySelector('.fut-detail-acts')!;
    expect(acts.previousElementSibling!.tagName).toBe('MESSAGE-FOOTER-ACTIONS');
    expect(acts.querySelector<HTMLAnchorElement>('a')!.href).toContain(`CR_KEY=${KEY}`);
    expect(acts.querySelector('.fut-api')).not.toBeNull();
    // Read again: once is enough.
    processMessages({ doc: document, store: new Store(new MemoryStore(), 't'), playerId: OWN, locale: 'it', t });
    expect(document.querySelectorAll('.fut-detail-acts')).toHaveLength(1);
  });
});
