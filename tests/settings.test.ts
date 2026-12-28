// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { MemoryStore, Store } from '../src/core/storage';
import { translator } from '../src/core/i18n';
import { closeSettings, matches, openSettings, SETTINGS_ID } from '../src/modules/settings';
import type { Part } from '../src/engines/sync-plan';
import { SIM_KEY } from '../src/engines/sim-links';
import { SPY_SHARED_KEY } from '../src/modules/messages/spy-table';
import { SPY_HIGHLIGHT_KEY } from '../src/modules/messages/spy-highlight';

const t = translator('it');
// As on the game page: the player's language in its own meta. Numbers and dates follow it, not <html lang>
// (the server's: «en» on an English server read in Italian).
const uiMeta = document.createElement('meta');
uiMeta.name = 'ogame-ui-language';
uiMeta.content = 'it';
document.head.append(uiMeta);
document.documentElement.lang = 'en';
const open = (store: Store, over: Partial<Parameters<typeof openSettings>[0]> = {}) => {
  const onChange = vi.fn();
  const onMailChange = vi.fn();
  openSettings({ doc: document, store, t, menu: { settings: { showTotals: true }, onChange }, onMailChange, notes: ['15/15 pianeti'], ...over });
  const root = document.getElementById(SETTINGS_ID)!.shadowRoot!;
  const tab = (name: string) => Array.from(root.querySelectorAll<HTMLButtonElement>('.item')).find((b) => b.textContent === name)!;
  const seg = (label: string, row: string) => {
    const r = Array.from(root.querySelectorAll('.row')).find((x) => x.querySelector('.name')!.textContent === row)!;
    return Array.from(r.querySelectorAll<HTMLButtonElement>('.seg')).find((b) => b.textContent === label)!;
  };
  return { root, tab, seg, onChange, onMailChange };
};

describe('settings window', () => {
  it('«?» on a phone page goes back to the list its guide walks', () => {
    const onHelp = vi.fn();
    const w = open(new Store(new MemoryStore(), 'x'), { section: 'fleet', onHelp });
    const atPage = () => w.root.querySelector('.shell')!.classList.contains('at-page');
    const help = () => w.root.querySelector<HTMLButtonElement>('.close.help')!.click();
    expect(atPage()).toBe(true);
    help();
    expect(atPage()).toBe(false);
    expect(onHelp).toHaveBeenLastCalledWith('fleet');
    closeSettings(document);
  });

  it('changes the planet menu through the callback', () => {
    const w = open(new Store(new MemoryStore(), 'x'));
    w.seg('1:1:1', 'Totale nel riepilogo').click();
    expect(w.onChange).toHaveBeenCalledWith({ showTotals: true, totalView: 'sum' });
    // The window redraws with the new choice pressed.
    expect(w.seg('1:1:1', 'Totale nel riepilogo').getAttribute('aria-pressed')).toBe('true');
    closeSettings(document);
    expect(document.getElementById(SETTINGS_ID)).toBeNull();
  });

  it('groups the planet menu: the card on hover, every extra on the rows with its switch, the totals', () => {
    const w = open(new Store(new MemoryStore(), 'x'));
    const groups = Array.from(w.root.querySelectorAll('.group'), (g) => g.textContent);
    expect(groups.slice(0, 4)).toEqual(['Leggibilità', 'Scheda del pianeta', 'Sulle righe dei pianeti', 'Riepilogo dell’account']);
    w.seg('Molto grande', 'Grandezza del menu').click();
    expect(w.onChange).toHaveBeenLastCalledWith(expect.objectContaining({ size: 'huge' }));
    w.seg('Nastro', 'Forma del riepilogo').click();
    expect(w.onChange).toHaveBeenLastCalledWith(expect.objectContaining({ summary: 'ribbon' }));
    for (const name of ['Riempimento depositi', 'Età dei dati', 'Costruzioni in corso', 'Flotte in volo', 'Trasferimenti', 'Ricarica del portale', 'Valore della flotta', 'Colonna del piano', 'Riepilogo sopra i pianeti', 'Alto contrasto']) {
      expect(w.root.querySelector(`.switch[aria-label="${name}"]`)).not.toBeNull();
    }
    w.root.querySelector<HTMLButtonElement>('.switch[aria-label="Età dei dati"]')!.click();
    expect(w.onChange).toHaveBeenLastCalledWith(expect.objectContaining({ showAge: false }));
    // The card's parts answer only while Future draws the card.
    w.seg('Miniere', 'Cosa mostra').click();
    expect(w.onChange).toHaveBeenLastCalledWith(expect.objectContaining({ cardParts: ['activity', 'facilities', 'lifeform', 'links'] }));
    w.seg('Gioco', 'Scheda al passaggio').click();
    expect(w.onChange).toHaveBeenLastCalledWith(expect.objectContaining({ card: 'game' }));
    expect(w.seg('Strutture', 'Cosa mostra').disabled).toBe(true);
    closeSettings(document);
  });

  it('saves the simulator and the shared reports choice, then redraws the inbox', () => {
    const store = new Store(new MemoryStore(), 'x');
    const w = open(store);
    w.tab('Posta e spiate').click();
    expect(w.seg('Osims', 'Simulatore').getAttribute('aria-pressed')).toBe('true');
    w.seg('OGame Simulator', 'Simulatore').click();
    expect(store.get(SIM_KEY, '')).toBe('ogametools');
    w.root.querySelector<HTMLButtonElement>('.switch[aria-label="Spiate condivise dall’alleanza"]')!.click();
    expect(store.get(SPY_SHARED_KEY, true)).toBe(false);
    expect(w.onMailChange).toHaveBeenCalledTimes(2);
    // The section is remembered for next time.
    closeSettings(document);
    const again = open(store);
    expect(again.root.querySelector('.item[aria-current="page"]')?.textContent).toBe('Posta e spiate');
    closeSettings(document);
  });

  it('edits the spy table highlights: thresholds with their colour, added, changed and removed', () => {
    const store = new Store(new MemoryStore(), 'x');
    const w = open(store);
    w.tab('Posta e spiate').click();
    expect(Array.from(w.root.querySelectorAll('.group'), (g) => g.textContent)).toContain('Evidenza nella tabella spiate');
    const rowOf = (name: string) => Array.from(w.root.querySelectorAll('.row')).find((x) => x.querySelector('.name')!.textContent === name)!;
    // The default: yellow from 1G, red from 5G.
    const inputs = () => Array.from(rowOf('Bottino').querySelectorAll<HTMLInputElement>('.tier input'));
    expect(inputs().map((i) => i.value)).toEqual(['1,0G', '5,0G']);
    expect(rowOf('Bottino').querySelector('.tier .swatch[aria-pressed="true"]')?.getAttribute('aria-label')).toBe('Giallo');
    // A threshold typed as other tools print it.
    inputs()[0]!.value = '500M';
    inputs()[0]!.dispatchEvent(new Event('change'));
    expect(store.get(SPY_HIGHLIGHT_KEY, null)).toMatchObject({ loot: [{ min: 5e8, color: 'yellow' }, { min: 5e9, color: 'red' }] });
    // A wrong one is refused with a message, nothing saved.
    inputs()[1]!.value = 'tanto';
    inputs()[1]!.dispatchEvent(new Event('change'));
    expect(w.root.querySelector('.status')?.textContent).toContain('Soglia non valida');
    expect(store.get<{ loot: { min: number }[] }>(SPY_HIGHLIGHT_KEY, { loot: [] }).loot[1]!.min).toBe(5e9);
    // Colour, then a third threshold (a colour not used yet, five times the top one), then no more than three.
    rowOf('Flotta').querySelectorAll<HTMLButtonElement>('.tier')[0]!.querySelector<HTMLButtonElement>('.swatch[aria-label="Blu"]')!.click();
    const add = () => Array.from(rowOf('Bottino').querySelectorAll<HTMLButtonElement>('.seg')).find((b) => b.textContent === 'Aggiungi soglia')!;
    add().click();
    expect(store.get(SPY_HIGHLIGHT_KEY, null)).toMatchObject({ loot: [{ min: 5e8 }, { min: 5e9 }, { min: 25e9, color: 'orange' }], fleet: [{ color: 'blue' }, { color: 'red' }] });
    expect(add().disabled).toBe(true);
    // Removing every threshold turns the column off (an empty list, not the default back).
    for (let i = 0; i < 3; i++) rowOf('Bottino').querySelector<HTMLButtonElement>('.tier .mini')!.click();
    expect(store.get<{ loot: unknown[] }>(SPY_HIGHLIGHT_KEY, { loot: [1] }).loot).toEqual([]);
    expect(rowOf('Bottino').textContent).toContain('Nessuna soglia');
    expect(w.onMailChange).toHaveBeenCalledTimes(6);
    closeSettings(document);
  });

  it('connects OStats with the pasted code, then offers where the spy table\'s send button goes', async () => {
    const store = new Store(new MemoryStore(), 'x');
    let connected = false;
    const connect = vi.fn(async (code: string) => {
      connected = code === 'good_code';
      return connected ? { ok: true, message: '' } : { ok: false, message: 'authorize_code invalid or expired' };
    });
    const disconnect = vi.fn(async () => { connected = false; });
    const w = open(store, { ostats: { available: true, connected: () => connected, connectUrl: 'https://sync.ostats.eu/connect?x', connect, disconnect } });
    // One «Team» tab for PTRE and OStats; OStats' status line is its own (the last one).
    w.tab('Team').click();
    const ostatus = () => [...w.root.querySelectorAll('.status')].pop()?.textContent ?? '';
    // Not connected: what goes is open (AGENTS.md §1.9), not folded.
    expect([...w.root.querySelectorAll('.fut-ptre-intro')].pop()?.textContent).toContain('tabella spiate');
    const input = w.root.querySelector<HTMLInputElement>('input[aria-label="Codice di collegamento"]')!;
    input.value = 'not a code';
    w.seg('Usa il codice', 'Codice di collegamento').click();
    expect(ostatus()).toContain('Codice non valido');
    expect(connect).not.toHaveBeenCalled();
    w.root.querySelector<HTMLInputElement>('input[aria-label="Codice di collegamento"]')!.value = 'wrong_code';
    w.seg('Usa il codice', 'Codice di collegamento').click();
    await vi.waitFor(() => expect(ostatus()).toContain('authorize_code invalid'));
    w.root.querySelector<HTMLInputElement>('input[aria-label="Codice di collegamento"]')!.value = 'good_code';
    w.seg('Usa il codice', 'Codice di collegamento').click();
    await vi.waitFor(() => expect(ostatus()).toContain('Collegato'));
    // Connected: the consent folds under «Cosa invia Future a OStats», the answers under their own fold.
    const folds = () => [...w.root.querySelectorAll<HTMLDetailsElement>('details.fut-fold')];
    expect(folds().map((d) => d.querySelector('summary')!.textContent)).toEqual(['Cosa invia Future a OStats', 'Ultime risposte di OStats']);
    expect(folds().every((d) => !d.open)).toBe(true);
    expect(folds()[0]!.textContent).toContain('tabella spiate');
    // Connected: the last answer about planets (none yet), so an unread format shows.
    expect(w.root.textContent).toContain('Ancora nessuna: apri la scheda di un giocatore.');
    store.set('ostatsSync.last', { at: Date.UTC(2026, 11, 5, 9, 30), status: 200, rows: 3, planets: 0, playerId: 8, fields: ['coords', 'seen'] });
    w.seg('OStats', 'Pulsante di invio nella tabella spiate').click();
    expect(w.root.textContent).toContain('giocatore 8: HTTP 200, 3 righe, 0 pianeti letti.');
    expect(w.root.textContent).toContain('Campi: coords, seen');
    w.seg('PTRE', 'Pulsante di invio nella tabella spiate').click();
    // Connected before the galaxy went to OStats: one click accepts it, then the row is gone and the last upload shows.
    expect(w.root.textContent).not.toContain('Ultimo invio della galassia');
    w.seg('Conferma', 'Galassia ai tuoi team').click();
    expect(store.get('ostatsSync.galaxyOk', false)).toBe(true);
    expect(w.root.textContent).not.toContain('Galassia ai tuoi team');
    expect(w.root.textContent).toContain('Ancora nessuno: apri un sistema in galassia.');
    // Connected: PTRE or OStats for the send button (PTRE by default), and Disconnect.
    expect(w.seg('PTRE', 'Pulsante di invio nella tabella spiate').getAttribute('aria-pressed')).toBe('true');
    w.seg('OStats', 'Pulsante di invio nella tabella spiate').click();
    expect(store.get('spy.sendTo', '')).toBe('ostats');
    expect(w.onMailChange).toHaveBeenCalled();
    w.seg('Scollega', 'Account OStats').click();
    await vi.waitFor(() => expect(disconnect).toHaveBeenCalled());
    await vi.waitFor(() => expect(ostatus()).toContain('Scollegato'));
    closeSettings(document);
    // Where it cannot work (the extension), the Team tab says so; without the option, no OStats part at all.
    const ext = open(store, { ostats: { available: false, connected: () => false, connectUrl: '', connect, disconnect } });
    ext.tab('Team').click();
    expect(ext.root.textContent).toContain('Non disponibile');
    closeSettings(document);
    const none = open(store);
    none.tab('Team').click();
    expect(none.root.textContent).not.toContain('OStats');
    closeSettings(document);
  });

  it('closes with Escape, with no menu view choice left', () => {
    const w = open(new Store(new MemoryStore(), 'x'));
    const names = Array.from(w.root.querySelectorAll('.row .name')).map((n) => n.textContent);
    expect(names).not.toContain('Vista del menu');
    // The rest of the menu section is still there.
    expect(names).toContain('Totali risorse');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.getElementById(SETTINGS_ID)).toBeNull();
  });
});

describe('fleet and keys sections', () => {
  it('saves a fleet choice and changes a key by pressing it', () => {
    const store = new Store(new MemoryStore(), 'fk');
    const onFleetChange = vi.fn();
    const w = open(store, { onFleetChange, bodies: [{ id: 5, name: 'Casa', coords: '1:2:3', moon: false }, { id: 6, name: 'Casa', coords: '1:2:3', moon: true }], section: 'fleet' });
    // The destination is the planet / moon list used everywhere in Future: planet left, its moon beside it.
    const fav = Array.from(w.root.querySelectorAll('.row')).find((r) => r.querySelector('.name')!.textContent === '1 · Trasporto verso')!;
    fav.querySelector<HTMLButtonElement>('.bpick-btn')!.click();
    fav.querySelector<HTMLButtonElement>('.bmenu button.moon')!.click();
    expect(store.get<{ favTransport: number }>('fleet.settings', { favTransport: 0 }).favTransport).toBe(6);
    expect(fav.querySelector('.bpick-btn')!.getAttribute('aria-label')).toContain('Casa');
    expect(onFleetChange).toHaveBeenCalled();
    w.tab('Tasti').click();
    const cap = () => w.root.querySelector<HTMLButtonElement>('.keycap[data-id="fleet.transport"]')!;
    expect(cap().textContent).toBe('T');
    cap().click();
    expect(cap().textContent).toBe('Premi un tasto…');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'x' }));
    // X belonged to Expedition: it moves to Transport and Expedition is left without a key.
    expect(cap().textContent).toBe('X');
    expect(w.root.querySelector('.keycap[data-id="fleet.expedition"]')!.textContent).toBe('nessuno');
    expect(w.root.querySelector('.status')!.textContent).toContain('Spedizione');
    // Galaxy arrows belong to the game.
    expect(w.root.querySelector<HTMLButtonElement>('.keycap[data-id="galaxy.up"]')!.disabled).toBe(true);
    closeSettings(document);
  });
});

describe('expedition share calculator', () => {
  it('one line per cargo ship under the row, not in the switch column', () => {
    const store = new Store(new MemoryStore(), 'split');
    store.set('fleet.expeditionMax', { max: 1, at: 0, cargo: { 202: 4643, 203: 4445, 219: 0 }, free: 6 });
    const w = open(store, { section: 'expedition' });
    const row = [...w.root.querySelectorAll<HTMLElement>('.row')].find((r) => r.querySelector('.name')?.textContent === 'Dividi i cargo tra gli slot')!;
    const lines = [...row.querySelectorAll(':scope > .calc.wide > div')].map((d) => d.textContent);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('4643 ÷ 6 slot = 773');
    expect(row.querySelector('.control .calc')).toBeNull();
  });

  it('Spedizioni has its own tab; the cargo ship is large, small or pathfinder, never automatic', () => {
    const store = new Store(new MemoryStore(), 'exp');
    const w = open(store, { section: 'fleet' });
    const names = () => Array.from(w.root.querySelectorAll('.row .name')).map((n) => n.textContent);
    expect(names()).not.toContain('Dividi i cargo tra gli slot');
    expect(names()).toContain("Dopo l'invio passa al pianeta o luna successivo, già pronto");
    w.tab('Spedizioni').click();
    expect(names()).toContain('Dividi i cargo tra gli slot');
    expect(names()).not.toContain("Dopo l'invio passa al pianeta o luna successivo, già pronto");
    expect(names()).toContain('Spedizioni dallo stesso pianeta');
    expect(w.seg('Cargo Pesante', 'Nave da carico').getAttribute('aria-pressed')).toBe('true');
    expect(w.root.textContent).not.toContain('La migliore disponibile');
    w.seg('Pathfinder', 'Nave da carico').click();
    expect(store.get<{ expeditionShip: number }>('fleet.settings', { expeditionShip: 0 }).expeditionShip).toBe(219);
    expect(w.seg('Pathfinder', 'Nave da carico').getAttribute('aria-pressed')).toBe('true');
  });

  it('Dati: statistics join, full backup, OGLight; no «Da un altro universo» any more', () => {
    const w = open(new Store(new MemoryStore(), 'x'), { backup: { onExport: () => 0, onImport: () => 0, onImportStats: () => 0 } });
    w.tab('Dati').click();
    const names = Array.from(w.root.querySelectorAll('.row .name')).map((n) => n.textContent);
    expect(names).toContain('Unisci statistiche');
    expect(names).toContain('Backup dati');
    expect(names).not.toContain('Da un altro universo');
    expect(w.root.textContent).not.toContain('Porta qui');
  });

  it('statistics between devices: another device backup joined in, apart from the full restore', () => {
    const onImportStats = vi.fn(() => 3);
    const w = open(new Store(new MemoryStore(), 'x'), { backup: { onExport: () => 0, onImport: () => 0, onImportStats } });
    w.tab('Dati').click();
    expect(w.seg('Importa', 'Unisci statistiche')).toBeTruthy();
    expect(w.seg('Importa', 'Backup dati')).toBeTruthy();
    expect(w.root.querySelectorAll('input[type="file"]')).toHaveLength(1);
  });

  it('PTRE: the key is checked, kept masked, removed on request', () => {
    const store = new Store(new MemoryStore(), 'x');
    const w = open(store);
    w.tab('Team').click();
    const input = () => w.root.querySelector<HTMLInputElement>('input[aria-label="Team key"]')!;
    input().value = 'not a key';
    w.seg('Salva', 'Team key').click();
    expect(w.root.querySelector('.status')!.textContent).toMatch(/^Non è una team key/);
    expect(store.get('ptre.teamKey', null)).toBeNull();
    input().value = 'tm-aaaa-bbbb-cccc-dddd';
    w.seg('Salva', 'Team key').click();
    expect(store.get('ptre.teamKey', null)).toBe('TM-AAAA-BBBB-CCCC-DDDD');
    // Only the last group is shown, never the whole key.
    expect(w.root.querySelector('.fut-ptre-key')!.textContent).toBe('TM-••••-••••-••••-DDDD');
    expect(w.root.textContent).not.toContain('AAAA');
    w.seg('Rimuovi', 'Team key').click();
    expect(store.get('ptre.teamKey', null)).toBeNull();
  });

  it('Team: no password field, so a password manager never fills the search with an email (issue 361)', () => {
    const store = new Store(new MemoryStore(), 'x');
    const w = open(store, { ostats: { available: true, connected: () => false, connectUrl: 'https://sync.ostats.eu/connect?x', connect: vi.fn(async () => ({ ok: false, message: '' })), disconnect: vi.fn(async () => {}) } });
    w.tab('Team').click();
    // Managers take a password field for a login and fill the text field before it (the search) as the user name;
    // autocomplete="off" on a password field is ignored. The keys are text fields, masked by CSS.
    expect(w.root.querySelectorAll('input[type="password"]')).toHaveLength(0);
    for (const label of ['Team key', 'Codice di collegamento']) {
      const field = w.root.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
      expect(field.type).toBe('text');
      expect(field.classList.contains('secret')).toBe(true);
      expect([field.autocomplete, field.getAttribute('autocapitalize'), field.getAttribute('autocorrect'), field.spellcheck]).toEqual(['off', 'off', 'off', false]);
    }
    expect(w.root.querySelector<HTMLInputElement>('input.search')!.autocomplete).toBe('off');
    expect(w.root.querySelector('style')!.textContent).toContain('.secret { -webkit-text-security: disc; }');
  });

  it('PTRE and OStats share the «Team» tab: an old saved tab opens it, a leftover OStats key is never shown', () => {
    const store = new Store(new MemoryStore(), 'x');
    store.set('settings.tab', 'ostats');
    store.set('ostats.key', 'osk_test00000000000000Wxyz');
    const w = open(store);
    const names = Array.from(w.root.querySelectorAll('.item')).map((b) => b.textContent);
    expect(names).not.toContain('OStats');
    expect(names).not.toContain('PTRE');
    expect(w.root.querySelector('.item[aria-current="page"]')!.textContent).toBe('Team');
    expect(w.root.textContent).not.toContain('osk_');
    expect(w.root.textContent).not.toContain('Wxyz');
    // Without OStats Sync (the extension) the tab holds PTRE only.
    expect(w.root.textContent).not.toContain('OStats');
  });

  it('PTRE: once a key is saved what goes folds; «Send while playing» keeps its list open while off; errors fold', () => {
    const store = new Store(new MemoryStore(), 'x');
    store.set('ptre.teamKey', 'TM-AAAA-BBBB-CCCC-DDDD');
    store.set('ptre.errors', [{ at: Date.UTC(2026, 11, 5, 9), code: '14', message: 'Player not found.' }, { at: Date.UTC(2026, 11, 5, 10), code: '14', message: 'Player not found.' }]);
    const w = open(store);
    w.tab('Team').click();
    const fold = (name: string) => [...w.root.querySelectorAll<HTMLDetailsElement>('details.fut-fold')].find((d) => d.querySelector('summary')!.textContent === name)!;
    expect(fold('Cosa invia Future a PTRE').open).toBe(false);
    expect(fold('Cosa parte mentre giochi').open).toBe(true);
    expect(fold('Ultimi errori di PTRE (2)').open).toBe(false);
    expect(fold('Ultimi errori di PTRE (2)').querySelectorAll('p')).toHaveLength(2);
    w.root.querySelector<HTMLButtonElement>('button[aria-label="Invii mentre giochi"]')!.click();
    expect(store.get('ptre.auto', false)).toBe(true);
    expect(fold('Cosa parte mentre giochi').open).toBe(false);
    // No other tool is named in the tab's text (Nicola, 2026-12-05: references only in the presentation).
    expect(w.root.textContent).not.toMatch(/OGLight/);
  });

  it('resets only on the second press, and «Annulla» leaves everything as it was', () => {
    const reset = vi.fn((kind: string) => `fatto ${kind}`);
    const w = open(new Store(new MemoryStore(), 'x'), { backup: { onExport: () => 0, onImport: () => 0 }, reset });
    w.tab('Dati').click();
    w.seg('Azzera', 'Azzera le impostazioni').click();
    expect(reset).not.toHaveBeenCalled();
    w.seg('Annulla', 'Azzera le impostazioni').click();
    w.seg('Azzera', 'Azzera le statistiche').click();
    w.seg('Sì, azzera', 'Azzera le statistiche').click();
    expect(reset).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledWith('stats');
    expect(w.root.querySelector('.status')!.textContent).toBe('fatto stats');
  });

  it('sets what the journal card says by its pictures, keeping at least one source', () => {
    const store = new Store(new MemoryStore(), 'dock');
    // A choice made before the card changed.
    store.set('dock.journal', { view: 'today', sources: ['expedition'], res: 'chips' });
    const onDockChange = vi.fn();
    const drawn: string[] = [];
    const dockPreviews = () => (show: string) => {
      drawn.push(show);
      return document.createElement('div');
    };
    const w = open(store, { onDockChange, dockPreviews, section: 'journal' });
    const shot = (name: string) => [...w.root.querySelectorAll<HTMLButtonElement>('.shot')].find((b) => b.querySelector('.shot-name')!.textContent === name)!;
    const sources = () => store.get<{ sources: string[] }>('dock.journal', { sources: [] }).sources;
    expect(drawn).toEqual(['sources', 'resources', 'yesterday']);
    expect(shot('Quali risorse').getAttribute('aria-pressed')).toBe('true');
    // One source has nothing to split: that picture says why it cannot be picked.
    expect(shot('Da dove arriva').disabled).toBe(true);
    expect(shot('Da dove arriva').textContent).toContain('Con almeno due fonti');
    // The only source left cannot be switched off: pressed as usual, a click keeps it.
    w.seg('Spedizioni', 'Fonti').click();
    expect(sources()).toEqual(['expedition']);
    expect(w.seg('Spedizioni', 'Fonti').getAttribute('aria-pressed')).toBe('true');
    w.seg('Orion', 'Fonti').click();
    w.seg('Raid', 'Fonti').click();
    expect(sources()).toEqual(['expedition', 'raid', 'orion']);
    shot('Da dove arriva').click();
    expect(store.get('dock.journal', null)).toEqual({ show: 'sources', sources: ['expedition', 'raid', 'orion'] });
    expect(shot('Da dove arriva').getAttribute('aria-pressed')).toBe('true');
    w.seg('Spedizioni', 'Fonti').click();
    expect(sources()).toEqual(['raid', 'orion']);
    expect(w.seg('Raid', 'Fonti').getAttribute('aria-pressed')).toBe('true');
    shot('Rispetto a ieri').click();
    expect(store.get('dock.journal', null)).toEqual({ show: 'yesterday', sources: ['raid', 'orion'] });
    expect(onDockChange).toHaveBeenCalledTimes(5);
    // Where the targets go, and the journal on or off: with it off its own choices rest.
    w.root.querySelector<HTMLButtonElement>('.switch[aria-label="Diario"]')!.click();
    expect(store.get('dock.journalOn', true)).toBe(false);
    expect(shot('Quali risorse').disabled).toBe(true);
    expect(onDockChange).toHaveBeenCalledTimes(6);
    // The targets have their place beside the galaxy's own choice.
    w.tab('Galassia e bersagli').click();
    w.seg('Sotto il menu', 'Bersagli').click();
    expect(store.get('dock.targets', '')).toBe('menu');
    expect(onDockChange).toHaveBeenCalledTimes(7);
    closeSettings(document);
  });

  it('matches the words typed in any order, accents and case aside', () => {
    expect(matches('Velocità di Trasporto', 'velocita')).toBe(true);
    expect(matches('Velocità di Trasporto', 'trasp VEL')).toBe(true);
    expect(matches('Velocità di Trasporto', 'velocita luna')).toBe(false);
    expect(matches('Qualcosa', '   ')).toBe(true);
  });

  it('groups the sections under five areas; the search finds rows in every section, Escape clears it, then closes', () => {
    const store = new Store(new MemoryStore(), 'x');
    const w = open(store, { section: 'galaxy' });
    expect(Array.from(w.root.querySelectorAll('.area'), (a) => a.textContent)).toEqual(['Schermo', 'Flotta', 'Posta e galassia', 'Comandi', 'Account']);
    expect(w.root.querySelector('.item[aria-current="page"]')!.textContent).toBe('Galassia e bersagli');
    // The open section lists its groups under its name.
    w.tab('Posta e spiate').click();
    expect(Array.from(w.root.querySelectorAll('.subitem'), (a) => a.textContent)).toEqual(['Messaggi', 'Tabella spiate', 'Evidenza nella tabella spiate']);
    const search = w.root.querySelector<HTMLInputElement>('.search')!;
    search.focus();
    search.value = 'condivise';
    search.dispatchEvent(new Event('input'));
    // The rows found work as in their section, and the field keeps the focus.
    expect(Array.from(w.root.querySelectorAll('.page .row .name'), (n) => n.textContent)).toEqual(['Spiate condivise dall’alleanza']);
    expect(w.root.activeElement).toBe(search);
    expect(w.root.querySelector('.item[aria-current]')).toBeNull();
    w.root.querySelector<HTMLButtonElement>('.page .switch')!.click();
    expect(store.get(SPY_SHARED_KEY, true)).toBe(false);
    // A group's title brings all its rows.
    search.value = 'sotto il menu del gioco';
    search.dispatchEvent(new Event('input'));
    expect(Array.from(w.root.querySelectorAll('.page .row .name'), (n) => n.textContent)).toEqual(['Diario', 'Cosa mostra', 'Fonti']);
    search.value = 'zzz nothing';
    search.dispatchEvent(new Event('input'));
    expect(w.root.querySelector('.empty')!.textContent).toBe('Nessuna impostazione con queste parole.');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(search.value).toBe('');
    expect(w.root.querySelector('.item[aria-current="page"]')!.textContent).toBe('Posta e spiate');
    // A section's name opens it from the results.
    search.value = 'tasti';
    search.dispatchEvent(new Event('input'));
    w.root.querySelector<HTMLButtonElement>('.hit')!.click();
    expect(w.root.querySelector('.item[aria-current="page"]')!.textContent).toBe('Tasti');
    expect(search.value).toBe('');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.getElementById(SETTINGS_ID)).toBeNull();
  });

  it('walks the sidebar with the arrows; «Back» returns to the list of sections', () => {
    const w = open(new Store(new MemoryStore(), 'x'), { section: 'menu' });
    const items = Array.from(w.root.querySelectorAll<HTMLButtonElement>('.item'));
    items[0]!.focus();
    items[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(w.root.activeElement).toBe(items[1]);
    items[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(w.root.activeElement).toBe(items[0]);
    expect(w.root.querySelector('.shell')!.classList.contains('at-page')).toBe(true);
    w.root.querySelector<HTMLButtonElement>('.back')!.click();
    expect(w.root.querySelector('.shell')!.classList.contains('at-page')).toBe(false);
    closeSettings(document);
  });
  it('Sync: a switch for each part, on this device; one turned on syncs at once, one turned off asks nothing', async () => {
    const off = new Set<Part>(['fleet']);
    const ok = async () => ({ ok: true, sent: 0, got: 0 });
    const now = vi.fn(ok);
    let state: { code: string } | null = null;
    const w = open(new Store(new MemoryStore(), 'sync-parts'), { sync: { state: () => state, start: ok, accounts: () => [], choose: () => {}, off: () => off, choosePart: (p, on) => void (on ? off.delete(p) : off.add(p)), forget: () => 0, join: ok, now, leave: async () => true } });
    const flip = (name: string) => Array.from(w.root.querySelectorAll('.row')).find((x) => x.querySelector('.name')!.textContent === name)!.querySelector<HTMLButtonElement>('.switch')!;
    w.tab('Sincronizza').click();
    // Before the code: folded, how many are on, chosen without any call.
    expect(w.root.querySelector('.fut-sync-parts summary')!.textContent).toBe('Cosa sincronizzare qui: 9 voci su 10');
    flip('Diario').click();
    expect([...off].sort()).toEqual(['fleet', 'journal']);
    expect(now).not.toHaveBeenCalled();
    state = { code: 'X' };
    w.tab('Sincronizza').click();
    expect(w.root.querySelector('.fut-sync-parts')).toBeNull();
    flip('Orion').click();
    expect(now).not.toHaveBeenCalled();
    flip('Flotta').click();
    expect([...off].sort()).toEqual(['journal', 'orion']);
    await vi.waitFor(() => expect(now).toHaveBeenCalledTimes(1));
    closeSettings(document);
  });
  it('says where the last sync\'s time went on this device, and the page load\'s joining', () => {
    const store = new Store(new MemoryStore(), 'sync-phases');
    const state = { code: 'X', ok: Date.UTC(2026, 11, 22, 8, 0), sent: 2, got: 3, took: 1500, net: 400, bytes: 30_000, phases: { read: 300, write: 120, hash: 200, crypto: 1_200, merge: 80, longest: 95, worst: 'crypto' as const }, boot: { ms: 60, longest: 41, n: 2 } };
    const ok = async () => ({ ok: true, sent: 0, got: 0 });
    const w = open(store, { sync: { state: () => state, start: ok, accounts: () => [], choose: () => {}, forget: () => 0, join: ok, now: ok, leave: async () => true } });
    w.tab('Sincronizza').click();
    const row = Array.from(w.root.querySelectorAll('.row')).find((x) => x.querySelector('.name')!.textContent === 'Ultima sincronizzazione')!;
    expect(row.textContent).toContain('Sul dispositivo: lettura 300 ms, scrittura 120 ms, impronte 200 ms, cifratura 1,2 s, unione 80 ms; passo più lungo 95 ms (cifratura)');
    expect(row.textContent).toContain("All'apertura: 2 dati ricevuti uniti in 60 ms, passo più lungo 41 ms");
    closeSettings(document);
  });
});
