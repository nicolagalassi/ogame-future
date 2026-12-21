import { themed, WINDOW_TOKENS } from '../../core/sheet';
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
import { idFromLink } from '../../data/planet-list';
import { loadProfiles, loadSettings } from './common';
import { afterJump, GATE_KEY, type GateTimers } from '../../engines/jumpgate';

type T = (k: string, v?: Record<string, string | number>) => string;

const STYLE = `
/* Window tokens (core/sheet.ts) for every surface this sheet styles. */
.fut-jgkeep, .fut-jgbar { ${WINDOW_TOKENS} }
.fut-jgkeep { color: #FF9A6B; font: 11px ${themed('body')}; text-align: right; }
.fut-jgbar { display: flex; align-items: center; justify-content: flex-end; gap: 6px; margin: 4px 0; font: 11px ${themed('body')}; color: var(--label); }
.fut-jgbar > span { margin-right: auto; }
.fut-jgbar button { display: inline-flex; align-items: center; gap: 6px; height: 26px; padding: 0 8px; border: 1px solid var(--line); border-radius: calc(13px * var(--fut-t-round, 1)); background: var(--bg); color: var(--muted); font: 11px ${themed('body')}; cursor: pointer; transition: transform 140ms cubic-bezier(0.23, 1, 0.32, 1); }
@media (hover: hover) and (pointer: fine) { .fut-jgbar button:hover { color: var(--text); border-color: var(--accent); } }
.fut-jgbar button:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.fut-jgbar .track { position: relative; flex: none; width: 24px; height: 14px; border-radius: calc(7px * var(--fut-t-round, 1)); background: var(--faint); transition: background-color 120ms ease-out; }
.fut-jgbar .track::after { content: ""; position: absolute; top: 2px; left: 2px; width: 10px; height: 10px; border-radius: 50%; background: var(--text-2); transition: transform 120ms ease-out; }
.fut-jgbar button:active { transform: scale(0.97); }
@media (prefers-reduced-motion: reduce) { .fut-jgbar .track, .fut-jgbar .track::after { transition: none; } .fut-jgbar button:active { transform: none; } }
.fut-jgbar button[aria-checked="true"] { border-color: var(--accent-line); color: var(--text); }
.fut-jgbar button[aria-checked="true"] .track { background: var(--accent); }
.fut-jgbar button[aria-checked="true"] .track::after { transform: translateX(10px); background: var(--on-accent); }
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

/** What the recharge timers need: each moon's gate level, the universe's war fleet speed, a redraw. */
export interface GateClock {
  levelOf: (moonId: number) => number | null;
  warSpeed: () => number;
  /** Called after a jump is recorded (the game usually moves to the arrival moon right after). */
  onJump?: () => void;
}

type JumpReply = { success?: unknown; targetMoon?: unknown };

/** Records the recharge of both moons from the game's reply to a jump (a JSON string or an object). */
export function recordJump(store: Store, bodyId: number, reply: unknown, gate: GateClock, now = Date.now()): boolean {
  let data: JumpReply | null = null;
  try {
    data = (typeof reply === 'string' ? JSON.parse(reply) : reply) as JumpReply | null;
  } catch {
    return false;
  }
  if (!data || !data.success) return false;
  const target = Number(data.targetMoon);
  const moons = [{ id: bodyId, level: gate.levelOf(bodyId) }];
  if (Number.isFinite(target) && target > 0 && target !== bodyId) moons.push({ id: target, level: gate.levelOf(target) });
  store.set(GATE_KEY, afterJump(store.get<GateTimers>(GATE_KEY, {}), now, moons, gate.warSpeed()));
  return true;
}

/**
 * Wraps the game's jumpgateDone (its reply to the jump button), as OGLight reads it: the reply is
 * recorded first, because on success the game's own function moves to the arrival moon. The game's
 * function always runs, with its own arguments; nothing of ours sends anything.
 */
function hookJumpDone(store: Store, bodyId: number, gate: GateClock): void {
  const win = pageWindow() as unknown as { jumpgateDone?: (...args: unknown[]) => unknown };
  const original = win.jumpgateDone;
  if (typeof original !== 'function' || (original as { futHooked?: boolean }).futHooked) return;
  const wrapped = function (this: unknown, ...args: unknown[]) {
    try {
      if (recordJump(store, bodyId, args[0], gate)) gate.onJump?.();
    } catch {
      /* never break the game's jump */
    }
    return original.apply(this, args);
  };
  (wrapped as { futHooked?: boolean }).futHooked = true;
  win.jumpgateDone = wrapped;
}

/** Wraps the game's initJumpgate (called when the dialog content arrives), like OGLight. */
export function watchJumpgate(doc: Document, store: Store, bodyId: number, t: T, onOpenRules?: () => void, gate?: GateClock): void {
  if (gate) hookJumpDone(store, bodyId, gate);
  const win = pageWindow() as unknown as { initJumpgate?: (...args: unknown[]) => unknown };
  const original = win.initJumpgate;
  if (typeof original !== 'function' || (original as { futHooked?: boolean }).futHooked) return;
  const wrapped = function (this: unknown, ...args: unknown[]) {
    // The dialog may bring its own jumpgateDone (or another script may have replaced ours): wrap it again first.
    if (gate) hookJumpDone(store, bodyId, gate);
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

/** A moon's jump gate level from the game's planet list (`data-jumpgatelevel` on its link), or null. */
export function gateLevelInList(doc: Document, moonId: number): number | null {
  for (const a of doc.querySelectorAll<HTMLAnchorElement>('#planetList a.moonlink')) {
    if (idFromLink(a) !== moonId) continue;
    const level = Number(a.getAttribute('data-jumpgatelevel'));
    return Number.isFinite(level) && level > 0 ? level : null;
  }
  return null;
}
