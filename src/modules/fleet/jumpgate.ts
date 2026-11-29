import { WINDOW_TOKENS } from '../../core/sheet';
/**
 * Jump gate ("portale"): the game's own dialog keeps the moon's gate rule at home, as
 * OGLight's limiter does. We lower each ship's maximum (the game's `rel` attribute) and
 * the game's "all ships" button by the rule; the jump is still the player's click on
 * the game's own button. No request of ours. A small switch in the dialog turns the rule
 * on or off (a setting of ours, not a game action); the rule itself is set in the moon's Regole, the
 * one place for every reserve (Nicola, 2026-11-29: the fields in the dialog were removed).
 */
import type { Store } from '../../core/storage';
import { profileFor, SETTINGS_KEY } from '../../engines/fleet';
import { iconSvg } from './icons';
import { pageWindow } from '../../data/fleet-dispatcher';
import { loadProfiles, loadSettings } from './index';

type T = (k: string, v?: Record<string, string | number>) => string;

const STYLE = `
/* Window tokens (core/sheet.ts) for every surface this sheet styles. */
.fut-jgkeep, .fut-jgbar { ${WINDOW_TOKENS} }
.fut-jgkeep { color: #FF9A6B; font: 11px Arial, sans-serif; text-align: right; }
.fut-jgbar { display: flex; align-items: center; justify-content: flex-end; gap: 6px; margin: 4px 0; font: 11px Arial, sans-serif; color: var(--label); }
.fut-jgbar > span { margin-right: auto; }
.fut-jgbar button { display: inline-flex; align-items: center; gap: 6px; height: 26px; padding: 0 8px; border: 1px solid var(--line); border-radius: 13px; background: var(--bg); color: var(--muted); font: 11px Arial, sans-serif; cursor: pointer; }
.fut-jgbar button:hover { color: var(--text); border-color: var(--accent); }
.fut-jgbar button:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.fut-jgbar .track { position: relative; width: 20px; height: 12px; border-radius: 6px; background: var(--faint); }
.fut-jgbar .track::after { content: ""; position: absolute; top: 2px; left: 2px; width: 8px; height: 8px; border-radius: 50%; background: var(--text-2); }
.fut-jgbar button[aria-checked="true"] { border-color: #1F5A68; color: var(--text); }
.fut-jgbar button[aria-checked="true"] .track { background: var(--accent); }
.fut-jgbar button[aria-checked="true"] .track::after { transform: translateX(8px); background: #06222A; }
`;

export function applyJumpgateReserve(doc: Document, store: Store, bodyId: number, t: T, onOpenRules?: () => void): number {
  const gate = doc.getElementById('jumpgate');
  if (!gate || doc.getElementById('jumpgateNotReady')) return 0;
  if (!doc.getElementById('fut-jg-style')) {
    const style = doc.createElement('style');
    style.id = 'fut-jg-style';
    style.textContent = STYLE;
    doc.head.append(style);
  }
  const on = loadSettings(store).gateOn;
  const stored = profileFor(loadProfiles(store), bodyId).gate;
  const reserve = on ? stored : {};
  const all: Record<string, number> = {};
  let kept = 0;
  gate.querySelectorAll<HTMLElement>('.ship_input_row').forEach((row) => {
    const head = row.previousElementSibling as HTMLElement | null;
    if (head?.classList.contains('tdInactive')) return;
    const input = row.querySelector<HTMLInputElement>('input[id^="ship_"]');
    if (!input) return;
    const id = input.id.replace('ship_', '');
    // Remember the game's own maximum once, so re-applying never subtracts twice.
    if (!input.dataset.futMax) input.dataset.futMax = input.getAttribute('rel') ?? '0';
    const max = Number(input.dataset.futMax) || 0;
    const keep = Math.min(max, reserve[id] ?? 0);
    const amount = max - keep;
    kept += keep;
    input.setAttribute('rel', String(amount));
    if (Number(input.value) > amount) input.value = String(amount);
    // Same handlers OGLight rewrites: the game's own "max" for this ship.
    head?.querySelector('.quantity')?.setAttribute('onclick', `toggleMaxShips('#jumpgateForm', ${id}, ${amount})`);
    head?.querySelector('a')?.setAttribute('onclick', `toggleMaxShips('#jumpgateForm', ${id}, ${amount})`);
    let note = row.querySelector<HTMLElement>('.fut-jgkeep');
    if (!note) {
      note = doc.createElement('div');
      note.className = 'fut-jgkeep';
      row.append(note);
    }
    note.title = t('fleet.jumpgateKeep');
    note.textContent = keep ? `−${keep.toLocaleString()}` : '';
    all[id] = amount;
  });
  gate.querySelector('#sendall')?.setAttribute('onclick', `setMaxIntInput("#jumpgateForm", ${JSON.stringify(all)})`);
  switchBar(doc, gate, store, bodyId, t, on, kept, onOpenRules);
  return kept;
}

/** "Restano qui N navi", the rule's switch and the button that opens this moon's Regole (where the rule is set). */
function switchBar(doc: Document, gate: HTMLElement, store: Store, bodyId: number, t: T, on: boolean, kept: number, onOpenRules?: () => void): void {
  let bar = gate.querySelector<HTMLElement>('.fut-jgbar');
  if (!bar) {
    bar = doc.createElement('div');
    bar.className = 'fut-jgbar';
    gate.prepend(bar);
  }
  const label = doc.createElement('span');
  label.textContent = on ? t('fleet.jumpgateKept', { count: kept.toLocaleString() }) : t('fleet.jumpgateOff');
  const toggle = doc.createElement('button');
  toggle.type = 'button';
  toggle.setAttribute('role', 'switch');
  toggle.setAttribute('aria-checked', String(on));
  toggle.setAttribute('aria-label', t('fleet.rule.gate'));
  toggle.title = `${t('fleet.rule.gate')}: ${on ? t('fleet.on') : t('fleet.off')}`;
  toggle.innerHTML = `${iconSvg('gate', 15)}<i class="track"></i>`;
  toggle.addEventListener('click', (e) => {
    e.preventDefault();
    store.set(SETTINGS_KEY, { ...loadSettings(store), gateOn: !loadSettings(store).gateOn });
    applyJumpgateReserve(doc, store, bodyId, t, onOpenRules);
  });
  bar.replaceChildren(label, toggle);
  if (onOpenRules) {
    const rules = doc.createElement('button');
    rules.type = 'button';
    rules.title = t('fleet.jumpgateEdit');
    rules.setAttribute('aria-label', rules.title);
    rules.innerHTML = iconSvg('rules', 15);
    rules.addEventListener('click', (e) => {
      e.preventDefault();
      onOpenRules();
    });
    bar.append(rules);
  }
}

/** Wraps the game's initJumpgate (called when the dialog content arrives), like OGLight. */
export function watchJumpgate(doc: Document, store: Store, bodyId: number, t: T, onOpenRules?: () => void): void {
  const win = pageWindow() as unknown as { initJumpgate?: (...args: unknown[]) => unknown };
  const original = win.initJumpgate;
  if (typeof original !== 'function' || (original as { futHooked?: boolean }).futHooked) return;
  const wrapped = function (this: unknown, ...args: unknown[]) {
    const result = original.apply(this, args);
    try {
      applyJumpgateReserve(doc, store, bodyId, t, onOpenRules);
    } catch {
      /* never break the game's dialog */
    }
    return result;
  };
  (wrapped as { futHooked?: boolean }).futHooked = true;
  win.initJumpgate = wrapped;
}
