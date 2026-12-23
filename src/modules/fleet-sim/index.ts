/**
 * Fleets seen in the game's event list and in the sensor phalanx:
 * - a «Simula» button inside the tooltip of an enemy fleet (Nicola, 2026-12-05: never on the player's own;
 *   in the event list only on the hostile ones), which opens the picked simulator prefilled: coming at one of
 *   the player's bodies, the player defends there with that body's ships and defences; elsewhere the player
 *   attacks it where it lands;
 * - in the phalanx window's title, the seconds since the last scan (a new scan starts again from 0).
 * Precedent: OGLight's fleet tooltip «Simulate» and `ogl_phalanxLastRefresh` (MIT, © 2019 Oz).
 *
 * COMPLIANCE (AGENTS.md §1.3, §1.9): reads only what the game drew (rows, tooltips, the phalanx window); no
 * request. The tooltip is made interactive through the game's own tippy handle (`_tippy`, as the galaxy
 * module and OGLight do) so the button can be reached. The simulator opens in a new tab on the player's
 * click, with the fleet's ships and the player's own research: nothing leaves the browser otherwise. The
 * phalanx clock has no timer of its own: it follows the game's clock ticking on the page; it never calls the server.
 */
import { icon } from '../../core/icons';
import type { T } from '../../core/i18n';
import { themed, WINDOW_TOKENS } from '../../core/sheet';
import { parseFleetTooltip } from '../../data/flights';
import { fleetSimPrefill, prefillLink, type Attacker, type HomeUnits, type SeenFleet, type SimTool } from '../../engines/sim-links';

export interface FleetSimOptions {
  doc: Document;
  t: T;
  sim: { server: string; lang: string; tool: () => SimTool; player: () => Attacker | null };
  /** One of the player's bodies at these coordinates (moon or planet): what it has to fight with, else null. */
  home: (coords: string, moon: boolean) => HomeUnits | null;
  /** Ship and defence names as the game writes them, folded (see `foldName`) → id. */
  names: () => Map<string, number>;
  now?: () => number;
}

/** A name compared without case, spaces or punctuation: «Nave da battaglia:» = «Nave da Battaglia». */
export const foldName = (s: string): string => s.toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

const coordsIn = (el: Element | null | undefined) => /(\d+:\d+:\d+)/.exec(el?.textContent ?? '')?.[1] ?? '';

/** A row of the event list (tr) or the phalanx (div): where its fleet flies, whose it is, the ships by id. */
export function readFleetRow(row: Element, names: Map<string, number>): (SeenFleet & { side: 'own' | 'hostile' | 'neutral'; destMoon: boolean }) | null {
  const origin = coordsIn(row.querySelector('.coordsOrigin'));
  const destination = coordsIn(row.querySelector('.destCoords'));
  const html = row.querySelector('.icon_movement [data-tooltip-title], .detailsFleet [data-tooltip-title]')?.getAttribute('data-tooltip-title');
  if (!origin || !destination || !html) return null;
  const doc = row.ownerDocument;
  const ships: Record<string, number> = {};
  const box = doc.createElement('template');
  box.innerHTML = html;
  for (const tr of box.content.querySelectorAll('tr')) {
    const id = names.get(foldName(tr.querySelector('td')?.textContent ?? ''));
    const n = Number((tr.querySelector('td.value')?.textContent ?? '').replace(/\D/g, '')) || 0;
    if (id && n) ships[String(id)] = (ships[String(id)] ?? 0) + n;
  }
  const mark = row.querySelector('.countDown span')?.className ?? '';
  const side = /friendly/.test(mark) ? 'own' : /hostile/.test(mark) ? 'hostile' : 'neutral';
  return { origin, destination, ships, cargo: parseFleetTooltip(html, doc).cargo, side, destMoon: !!row.querySelector('.destFleet figure.moon') };
}

/**
 * The simulator link for a row, or null: the player's own fleet, a peaceful one in the event list (only hostile
 * ones there; in the phalanx every fleet but the player's), or ships not known (too little espionage).
 */
export function rowSimLink(o: FleetSimOptions, row: Element): string | null {
  const fleet = readFleetRow(row, o.names());
  if (!fleet || fleet.side === 'own' || (fleet.side !== 'hostile' && row.closest('#eventContent'))) return null;
  if (!Object.keys(fleet.ships).length) return null;
  const home = o.home(fleet.destination, fleet.destMoon);
  return prefillLink(o.sim.tool(), o.sim.lang, fleetSimPrefill(o.sim.server, fleet, o.sim.player(), home ? 'defend' : 'hit', home));
}

type Tippy = { setProps?: (p: { interactive: boolean }) => void; props?: { interactive?: boolean } };

/** Adds the button to a fleet tooltip the game has just drawn (a tippy root on <body>). */
export function decorateTooltip(o: FleetSimOptions, root: Element, retry = true): void {
  const box = root.querySelector('.htmlTooltip');
  if (!box || !box.querySelector('.fleetinfo') || box.querySelector('.fut-fsim')) return;
  const ref = root.id ? o.doc.querySelector(`[aria-describedby="${root.id}"]`) : null;
  // The game links the icon to its tooltip (aria-describedby) just after drawing the tooltip.
  if (!ref) {
    if (retry) setTimeout(() => decorateTooltip(o, root, false), 30);
    return;
  }
  const row = ref.closest('#eventContent .eventFleet, #phalanxEventContent .eventFleet');
  if (!row || !rowSimLink(o, row)) return;
  // The game's fleet tooltips close as soon as the mouse leaves the icon: this one stays while it is inside.
  const tippy = (ref as Element & { _tippy?: Tippy })._tippy;
  if (tippy && !tippy.props?.interactive) tippy.setProps?.({ interactive: true });
  const b = o.doc.createElement('button');
  b.type = 'button';
  b.className = 'fut-fsim';
  b.append(icon(o.doc, 'play', 12), o.doc.createTextNode(o.t('fleetSim.simulate')));
  b.title = o.t('fleetSim.hint');
  b.addEventListener('click', () => {
    const url = rowSimLink(o, row);
    if (url) o.doc.defaultView?.open(url, '_blank', 'noopener');
  });
  box.append(b);
}

/** «12s» since the scan, «2m 05s» past a minute and a half. */
export function scanAge(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return s < 90 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
}

/**
 * The phalanx window: its title counts the time since its rows were drawn; a new scan starts again. No timer of
 * its own: it is redrawn whenever the page changes, and the game's clock and countdowns change it every second.
 */
export function phalanxClock(o: FleetSimOptions): () => void {
  const now = o.now ?? Date.now;
  let rows: Element | null = null;
  let since = 0;
  return () => {
    const content = o.doc.getElementById('phalanxEventContent');
    const title = content?.closest('.ui-dialog')?.querySelector('.ui-dialog-title');
    if (!content || !title) {
      rows = null;
      return;
    }
    if (content !== rows) {
      rows = content;
      since = now();
    }
    let age = title.querySelector<HTMLElement>('.fut-phx-age');
    if (!age) {
      age = o.doc.createElement('span');
      age.className = 'fut-phx-age';
      age.title = o.t('fleetSim.scanAge');
      title.append(age);
    }
    const text = scanAge(now() - since);
    if (age.textContent !== text) age.textContent = text;
  };
}

const CSS = `
.fut-fsim { ${WINDOW_TOKENS} }
.fut-fsim { display: flex; align-items: center; justify-content: center; gap: 5px; width: 100%; margin-top: 6px; padding: 4px 8px;
  border: 1px solid var(--line); border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--bg); color: var(--text);
  font: 600 11px/1.2 inherit; cursor: pointer; }
.fut-fsim:hover, .fut-fsim:focus-visible { border-color: var(--accent); color: var(--accent); }
.fut-fsim svg { flex: none; }
.fut-phx-age { margin-left: 8px; color: ${themed('warn')}; font-weight: 700; font-variant-numeric: tabular-nums; }`;

export function watchFleetSim(o: FleetSimOptions): void {
  const { doc } = o;
  if (!doc.getElementById('fut-fsim-style')) {
    const style = doc.createElement('style');
    style.id = 'fut-fsim-style';
    style.textContent = CSS;
    doc.head.append(style);
  }
  const clock = phalanxClock(o);
  clock();
  let queued = false;
  new MutationObserver((records) => {
    let other = false;
    // Climbing from every change to its tooltip is only worth it while one is open (the last children of <body>).
    let open = false;
    for (let n = doc.body.lastElementChild; n && !open; n = n.previousElementSibling) open = n.hasAttribute('data-tippy-root');
    if (!open && queued) return;
    for (const r of records) {
      if (!open && other) break;
      const target = r.target instanceof Element ? r.target : r.target.parentElement;
      // Tooltips are drawn straight on <body> (tippy roots); the game may fill one after adding it.
      if (r.target === doc.body) for (const n of r.addedNodes) if (n instanceof Element && n.hasAttribute('data-tippy-root')) decorateTooltip(o, n);
      const tip = open ? target?.closest('[data-tippy-root]') : null;
      if (tip) {
        decorateTooltip(o, tip);
        continue;
      }
      // The clock's own text does not count as a change of the page.
      if (!target?.closest('.fut-phx-age')) other = true;
    }
    if (!other || queued) return;
    queued = true;
    setTimeout(() => {
      queued = false;
      clock();
    }, 50);
  }).observe(doc.body, { childList: true, subtree: true });
}
