/**
 * Orion's «Insights»: every anomaly type side by side, with what it pays today and why. Figures already learned from
 * the scanner's offers and the player's claims (engines/orion-yield, data/orion-rarity): nothing is asked of the game.
 *
 * COMPLIANCE (AGENTS.md §1.2): display only, opened by the player's click.
 */
import { el } from '../../core/dom';
import { icon } from '../../core/icons';
import { WINDOW_SHEET } from '../../core/sheet';
import { followViewport } from '../../core/viewport';
import { GRADES, gradeSpot, STAR, gradeTier, pipsOf, type GradeModel, type RarityModel } from '../../data/orion-rarity';
import { MAX_WAVES, waveBonus } from '../../engines/orion';
import { BASE_YIELD, type Units, type YieldParts , type YieldChange } from '../../engines/orion-yield';

const ID = 'fut-orion-insights';
type Mode = 'pve' | 'pvp';
export interface InsightRow { name: string; m: number | null; pve: number | null; pvp: number | null; paid: { k: number; n: number } | null }
export interface InsightFacts {
  /** What moved the yield, oldest first. */
  changes: YieldChange[];
  doc: Document;
  t: (key: string, vars?: Record<string, string | number>) => string;
  locale: string;
  ratio: (n: number) => string;
  rows: InsightRow[];
  rarity: RarityModel;
  grades: GradeModel;
  parts: Record<Mode, YieldParts | null>;
  /** The resource amplifier in effect (0 none); null until the overview's buff bar was read. */
  item: number | null;
  general: boolean;
  story: Units;
}

const CSS = `
:host { --panel-w: 820px; }
.t-best, .t-top { --t: var(--accent); } .t-good { --t: var(--ok); } .t-fair { --t: color-mix(in srgb, var(--ok) 35%, var(--muted)); } .t-poor { --t: var(--muted); }
.how { display: grid; grid-template-columns: repeat(5, 1fr); gap: 2px; }
.how .kpi .value { font-size: 22px; line-height: 26px; }
.two { display: grid; gap: 10px; }
.scale { display: flex; gap: 2px; margin-bottom: 4px; }
.scale i { display: grid; place-items: center; height: 20px; background: var(--t); color: var(--bg); font: normal var(--fut-t-display-weight, 600) 14px/20px var(--display); }
.scale .t-top { background: none; color: var(--t); box-shadow: inset 0 0 0 1.5px var(--t); }
.scale .t-best { grid-auto-flow: column; justify-content: center; gap: 4px; } .scale .t-best::before { content: ""; width: 11px; height: 11px; background: currentColor; clip-path: ${STAR}; }
.v.t-top .g { background: none; color: var(--t); box-shadow: inset 0 0 0 1.5px var(--t); }
.cuts { position: relative; height: 16px; font-size: 12px; color: var(--text-2); }
.cuts span { position: absolute; transform: translateX(-50%); }
.plot { position: relative; margin: 14px 6px 6px; }
svg.trend { display: block; width: 100%; height: 72px; overflow: visible; }
/* Each jump of the yield, on the line: the colour says what kind of thing changed, the list below says what. */
.dot { position: absolute; display: grid; place-items: center; width: 26px; height: 26px; margin: -13px 0 0 -13px; padding: 0; border: 0; background: none; cursor: pointer; color: var(--k); }
.dot::before { content: ""; width: 10px; height: 10px; border-radius: 50%; background: var(--k); box-shadow: 0 0 0 3px var(--bg); transition: transform 140ms ease-out; }
.dot.many::before { width: 14px; height: 14px; }
.dot.on::before { transform: scale(1.35); }
.k-class { --k: var(--accent); } .k-item { --k: var(--ok); } .k-lab, .k-boost, .k-growth { --k: var(--link); } .k-scan, .k-none { --k: var(--muted); }
.why { display: grid; grid-template-columns: 1fr 1fr; gap: 2px 18px; margin: 8px 0 0; padding: 0; list-style: none; }
.why li { display: grid; grid-template-columns: 28px minmax(0, 1fr) auto; align-items: center; gap: 8px; min-height: 44px; padding: 3px 6px 3px 2px; border-top: 1px solid var(--line); border-radius: calc(4px * var(--fut-t-round, 1)); }
.why li.on { background: var(--raised); }
.why .ic { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; color: var(--k); background: color-mix(in srgb, var(--k) 16%, transparent); }
.why .tx { display: grid; min-width: 0; color: var(--text); } .why small { color: var(--muted); font-size: 12px; }
.why .up { text-align: right; } .why .up b { display: block; font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 16px/18px var(--display); color: var(--text); }
.why .up.plus b { color: var(--ok); } .why .up.minus b { color: var(--bad); }
.more { justify-self: start; min-height: 32px; padding: 0 10px; border: 0; border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--raised); color: var(--text-2); font: inherit; cursor: pointer; }
:is(.dot, .more):focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { .dot::before { transition: none; } }
.trend path { fill: none; stroke: var(--accent); stroke-width: 2; vector-effect: non-scaling-stroke; }
.ends { display: flex; justify-content: space-between; color: var(--muted); font-size: 12px; }
.what { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.what > span { margin-right: 4px; }
.what button, .cols button { font: inherit; cursor: pointer; border: 0; color: var(--text-2); background: none; }
.what button { height: 30px; padding: 0 8px; border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--raised); }
.what button[aria-pressed="true"] { background: var(--accent); color: var(--on-accent); }
.row { display: grid; grid-template-columns: minmax(0, 1.5fr) 44px 112px minmax(0, 1fr) minmax(0, 1fr) 96px; align-items: center; gap: 4px 12px; min-height: 40px; padding: 4px 2px; border-top: 1px solid var(--line); }
.row b { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 16px/18px var(--display); color: var(--t, var(--text)); }
.row small { font-size: 12px; color: var(--muted); }
.row .n { color: var(--text); overflow-wrap: anywhere; }
.cols { border: 0; min-height: 30px; color: var(--muted); font-size: 12px; }
.cols button { padding: 4px 0; text-align: left; color: var(--muted); }
.cols button[aria-pressed="true"] { color: var(--accent); }
.v { display: grid; gap: 3px; min-width: 0; }
.v .g { display: inline-grid; place-items: center; width: 17px; height: 17px; margin-right: 6px; border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--t); color: var(--bg); font: var(--fut-t-display-weight, 600) 13px/17px var(--display); }
.v .bar { position: relative; height: 4px; border-radius: calc(2px * var(--fut-t-round, 1)); background: var(--line); overflow: hidden; }
.v .bar i { position: absolute; inset: 0 auto 0 0; background: var(--t, var(--muted)); } .v .bar i + i { opacity: 0.45; }
.pips { display: inline-flex; gap: 3px; margin-right: 8px; color: var(--muted); } .pips i { width: 7px; height: 7px; transform: rotate(45deg); border: 1px solid currentColor; opacity: 0.5; } .pips i.on { background: currentColor; opacity: 1; }
.pips.uncommon { color: var(--link); } .pips.rare, .pips.veryRare { color: var(--accent); }
.lb { display: none; }
@media (hover: hover) and (pointer: fine) { .what button:hover, .cols button:hover { color: var(--text); } .what button[aria-pressed="true"]:hover { color: var(--on-accent); } }
:is(.what, .cols) button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
@container (max-width: 640px) {
  .how { grid-template-columns: 1fr 1fr; } .why { grid-template-columns: minmax(0, 1fr); }
  .what button { height: 40px; }
  .row { grid-template-columns: 1fr 1fr; padding: 10px 2px; }
  .row .n { grid-column: 1 / -1; font-weight: 700; }
  .row .v { align-content: start; }
  .cols { grid-template-columns: repeat(3, auto); justify-content: start; gap: 4px 18px; } .cols > span { display: none; } .cols button { min-height: 40px; }
  .lb { display: inline; margin-right: 5px; }
}
`;

let onKey: ((e: KeyboardEvent) => void) | null = null;
/** Closed with the page's graphics too, when the player switches them off. */
export function closeInsights(doc: Document): void {
  doc.getElementById(ID)?.remove();
  if (onKey) doc.removeEventListener('keydown', onKey);
  onKey = null;
}

export function openInsights(f: InsightFacts, back?: () => void): void {
  const { doc, t, locale, ratio } = f;
  closeInsights(doc);
  const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string) => el(doc, tag, cls, text);
  const pct = (x: number, digits = 0) => `+${x.toLocaleString(locale, { style: 'percent', maximumFractionDigits: digits })}`;
  const host = h('div');
  host.id = ID;
  host.lang = locale;
  const root = host.attachShadow({ mode: 'open' });
  const style = h('style');
  style.textContent = WINDOW_SHEET + CSS;
  const backdrop = h('div', 'backdrop');
  const panel = h('section', 'panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', t('orion.in.title'));
  backdrop.append(panel);
  root.append(style, backdrop);
  const close = () => {
    closeInsights(doc);
    back?.();
  };
  onKey = (e) => { if (e.key === 'Escape') close(); };
  doc.addEventListener('keydown', onKey);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  const head = h('header', 'head');
  const titles = h('div', 'titles');
  titles.append(h('h2', '', t('orion.in.title')), h('span', 'sub', t('orion.in.sub', { n: f.rows.length })));
  const x = h('button', 'close');
  x.type = 'button';
  x.setAttribute('aria-label', t('dash.close'));
  x.append(icon(doc, 'close', 16));
  x.addEventListener('click', close);
  head.append(titles, x);

  // ---------- how a × is made, with today's figures ----------
  const how = h('div', 'how');
  const tile = (label: string, value: string, note: string) => {
    const k = h('div', 'kpi');
    k.append(h('span', 'label', label), h('span', 'value', value), h('span', 'note', note));
    how.append(k);
  };
  const { pvp, pve } = f.parts;
  const p = pvp ?? pve;
  const ms = f.rows.flatMap((r) => (r.m ? [r.m] : []));
  tile(t('orion.in.base'), BASE_YIELD.toLocaleString(locale), t('orion.unitX'));
  tile(t('orion.in.colType'), ms.length ? `×${Math.min(...ms)}–${Math.max(...ms)}` : '—', t('orion.in.typeNote'));
  tile(f.general ? t('orion.hc.howGeneral', { mode: pvp ? 'PvP' : 'PvE' }) : pvp ? 'PvP' : 'PvE', p ? `×${ratio(p.modeX)}` : '—', pvp && pve ? `PvE ×${ratio(pve.modeX)}` : '');
  tile(t('orion.in.bonus'), p ? pct(p.bonus) : '—', p && (p.item || p.lab)
    ? [[p.item, 'orion.in.bonusItem'], [p.lab, 'orion.hc.howLab'], [p.bonus - p.item - p.lab, 'orion.in.bonusRest']].flatMap(([v, k]) => (Number(v) > 0.01 ? [`${pct(Number(v))} ${t(String(k))}`] : [])).join(', ')
    : t('orion.hc.howAll'));
  tile(t('orion.in.waves'), pct(waveBonus(MAX_WAVES) - 1, 1), t('orion.wavesK', { n: MAX_WAVES }));

  const share = (x: number) => x.toLocaleString(locale, { style: 'percent', maximumFractionDigits: 0 });
  /** What changed, in words. */
  const causeText = ({ cause, from, to }: YieldChange['causes'][number]): string => {
    if (cause === 'class') return t(to === 2 ? 'orion.ch.classOn' : from === 2 ? 'orion.ch.classOff' : 'orion.ch.class');
    if (cause === 'item') return t(!from ? 'orion.ch.itemOn' : !to ? 'orion.ch.itemOff' : 'orion.ch.item', { v: pct(to || from), from: pct(from), to: pct(to) });
    if (cause === 'scan') return t('orion.ch.scan', { from, to });
    return t(`orion.ch.${cause}`, { from: share(from), to: share(to) });
  };

  // ---------- the grades' thresholds and the account's yield over time ----------
  const two = h('div', 'two');
  const gradeCard = h('div', 'card');
  gradeCard.append(h('h3', '', t('orion.in.grades')));
  const cuts = f.grades.cuts;
  if (cuts) {
    const scale = h('div', 'scale');
    for (const { g, tier, w } of GRADES) {
      const i = h('i', `t-${tier}`, g);
      i.style.width = `${w}%`;
      scale.append(i);
    }
    const marks = h('div', 'cuts');
    for (const [v, beaten] of [[cuts.B, 0.3], [cuts.A, 0.7], [cuts.S, 0.9], [cuts['S+'], 0.95]] as const) {
      const s = h('span', '', `×${ratio(v)}`);
      s.style.left = `${gradeSpot(beaten)}%`;
      marks.append(s);
    }
    gradeCard.append(scale, marks);
  } else gradeCard.append(h('p', 'hint', t('orion.in.gradesLearning', { n: f.grades.n })));
  const trend = h('div', 'card');
  trend.append(h('h3', '', t('orion.in.trend')), h('p', 'hint', t('orion.in.trendSub')));
  const pts = f.story.pvp ?? f.story.pve ?? [];
  if (pts.length > 1) {
    const ys = pts.map((q) => q[1]);
    const [lo, hi, from, to] = [Math.min(...ys), Math.max(...ys), pts[0]![0], pts.at(-1)![0]];
    const px = (at: number) => (((at - from) / Math.max(1, to - from)) * 100).toFixed(2);
    const py = (u: number) => (44 - ((u - lo) / Math.max(1e-9, hi - lo)) * 40).toFixed(2);
    // A step: the yield stays what it is until a bonus changes it.
    const d = pts.map((q, i) => (i ? `H${px(q[0])}V${py(q[1])}` : `M0 ${py(q[1])}`)).join('');
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'trend');
    svg.setAttribute('viewBox', '0 0 100 48');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('role', 'img');
    const day = (at: number) => new Date(at).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
    svg.setAttribute('aria-label', `${day(from)} ×${ratio(ys[0]! * 13)}, ${day(to)} ×${ratio(ys.at(-1)! * 13)}`);
    const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    svg.append(path);
    const ends = h('div', 'ends');
    ends.append(h('span', '', `${day(from)} · ×${ratio(ys[0]! * 13)}`), h('span', '', `${day(to)} · ×${ratio(ys.at(-1)! * 13)}`));
    const plot = h('div', 'plot');
    plot.append(svg);
    trend.append(plot, ends);
    const list = h('ul', 'why');
    // The newest first, as the player looks for it.
    const all = [...f.changes].reverse();
    const kindOf = (c: YieldChange) => (c.causes.length ? c.causes[0]!.cause : 'none');
    const rows = all.map((c) => {
      const li = h('li', `k-${kindOf(c)}`);
      const ic = h('span', 'ic');
      ic.append(icon(doc, ({ class: 'user', item: 'up', lab: 'sliders', boost: 'alien', growth: 'chart', scan: 'target', none: 'help' } as const)[kindOf(c)], 15));
      const tx = h('span', 'tx');
      const when = new Date(c.at).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      tx.append(h('span', '', c.causes.length ? c.causes.map(causeText).join(', ') : t('orion.ch.unknown')), h('small', '', c.causes.length && !c.sure ? `${when} · ${t('orion.ch.guess')}` : when));
      const up = h('span', `up${c.from === null || c.to === null ? '' : c.to > c.from ? ' plus' : ' minus'}`);
      if (c.from !== null && c.to !== null) up.append(h('b', '', (c.to / c.from - 1).toLocaleString(locale, { style: 'percent', maximumFractionDigits: 0, signDisplay: 'always' })), h('small', '', `×${ratio(c.from * 13)} → ×${ratio(c.to * 13)}`));
      else up.append(h('small', '', t('orion.ch.same')));
      li.append(ic, tx, up);
      return li;
    });
    const FIRST = 8;
    list.append(...rows.slice(0, FIRST));
    const showAll = () => {
      list.append(...rows.slice(FIRST));
      more?.remove();
    };
    const more = rows.length > FIRST ? h('button', 'more', t('orion.ch.more', { n: rows.length - FIRST })) : null;
    if (more) {
      more.type = 'button';
      more.addEventListener('click', showAll);
    }
    // Jumps too close to be told apart share a dot.
    const dots: { x: number; y: number; of: number[] }[] = [];
    all.forEach((c, i) => {
      if (c.to === null) return;
      const [x, y] = [Number(px(c.at)), Number(py(c.to))];
      const near = dots.find((q) => Math.abs(q.x - x) < 3);
      if (near) near.of.push(i);
      else dots.push({ x, y, of: [i] });
    });
    for (const q of dots) {
      const kinds = new Set(q.of.map((i) => kindOf(all[i]!)));
      const b = h('button', `dot k-${kindOf(all[q.of[0]!]!)}${q.of.length > 1 ? ' many' : ''}${kinds.size > 1 ? ' mixed' : ''}`);
      b.type = 'button';
      b.style.left = `${q.x}%`;
      b.style.top = `${(q.y / 48) * 100}%`;
      b.setAttribute('aria-label', q.of.map((i) => rows[i]!.textContent).join('. '));
      const light = (on: boolean) => {
        b.classList.toggle('on', on);
        for (const i of q.of) rows[i]!.classList.toggle('on', on);
      };
      for (const [ev, on] of [['mouseenter', true], ['mouseleave', false], ['focus', true], ['blur', false]] as const) b.addEventListener(ev, () => light(on));
      b.addEventListener('click', () => {
        if (q.of.some((i) => i >= FIRST)) showAll();
        light(true);
        rows[q.of[0]!]!.scrollIntoView({ block: 'nearest' });
      });
      for (const i of q.of) for (const [ev, on] of [['mouseenter', true], ['mouseleave', false]] as const) rows[i]!.addEventListener(ev, () => b.classList.toggle('on', on));
      plot.append(b);
    }
    if (rows.length) trend.append(list);
    if (more) trend.append(more);
  } else trend.append(h('p', 'hint', t('orion.in.trendNone')));
  two.append(gradeCard, trend);

  // ---------- the types ----------
  const table = h('div', 'card');
  let amp = f.item ?? 0;
  let by: 'value' | 'rarity' | 'paid' = 'value';
  /** Today's k, with the amplifier picked in place of the active one: bonuses add up. */
  const kOf = (k: number, mode: Mode) => {
    const q = f.parts[mode];
    return f.item === null || !q ? k : (k * (1 + q.bonus - q.item + amp)) / (1 + q.bonus);
  };
  const draw = () => {
    table.replaceChildren();
    // Not known which is active: a choice would add to it instead of taking its place.
    if (p && f.item === null) table.append(h('p', 'hint', t('orion.in.unread')));
    else if (p) {
      const what = h('div', 'what');
      what.append(h('span', '', t('orion.in.what')));
      for (const a of [0, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4]) {
        const name = a ? pct(a) : t('orion.in.none');
        const b = h('button', '', a && a === f.item ? t('orion.in.active', { v: name }) : name);
        b.type = 'button';
        b.setAttribute('aria-pressed', String(a === amp));
        b.addEventListener('click', () => {
          amp = a;
          draw();
          table.querySelector<HTMLElement>('.what [aria-pressed="true"]')?.focus();
        });
        what.append(b);
      }
      table.append(what);
    }
    const cols = h('div', 'row cols');
    const sort = (id: typeof by, label: string) => {
      const b = h('button', '', `${label}${by === id ? ' ▾' : ''}`);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(by === id));
      b.addEventListener('click', () => {
        by = id;
        draw();
        table.querySelector<HTMLElement>('.cols [aria-pressed="true"]')?.focus();
      });
      return b;
    };
    cols.append(h('span', '', t('orion.in.colType')), sort('value', t('orion.in.colM')), sort('rarity', t('orion.in.colRarity')), h('span', '', t('orion.in.colWaves', { mode: 'PvE', n: MAX_WAVES })), h('span', '', t('orion.in.colWaves', { mode: 'PvP', n: MAX_WAVES })), sort('paid', t('orion.in.colPaid')));
    table.append(cols);
    const top = Math.max(1, ...f.rows.flatMap((r) => [r.pve ? kOf(r.pve, 'pve') : 0, r.pvp ? kOf(r.pvp, 'pvp') : 0])) * waveBonus(MAX_WAVES);
    const cell = (k: number | null, mode: Mode) => {
      const v = h('span', 'v');
      const line = h('span');
      line.append(h('small', 'lb', mode === 'pvp' ? 'PvP' : 'PvE'));
      v.append(line);
      if (!k) {
        line.append(h('small', '', t('orion.in.never')));
        return v;
      }
      const now = kOf(k, mode);
      const g = f.grades.of(now)?.grade;
      if (g) {
        v.classList.add(`t-${gradeTier(g)}`);
        line.append(h('span', 'g', g));
      }
      line.append(h('b', '', `×${ratio(now)}`), h('small', '', ` → ${ratio(now * waveBonus(MAX_WAVES))}`));
      const bar = h('span', 'bar');
      const [one, ten] = [h('i'), h('i')];
      one.style.width = `${(now / top) * 100}%`;
      ten.style.left = one.style.width;
      ten.style.width = `${((now * (waveBonus(MAX_WAVES) - 1)) / top) * 100}%`;
      bar.append(one, ten);
      v.append(bar);
      return v;
    };
    const rar = (r: InsightRow) => f.rarity.of(r.name);
    const worth = (r: InsightRow) => r.m ?? 0;
    const rows = [...f.rows].sort((a, b) => (by === 'rarity' ? (rar(b)?.oneIn ?? 0) - (rar(a)?.oneIn ?? 0) : by === 'paid' ? (b.paid?.n ?? 0) - (a.paid?.n ?? 0) : 0) || worth(b) - worth(a) || a.name.localeCompare(b.name, locale));
    for (const r of rows) {
      const row = h('div', 'row');
      const m = h('span');
      m.append(h('small', 'lb', t('orion.in.colM')), h('b', '', r.m ? String(r.m) : '—'));
      const rare = h('span');
      const q = rar(r);
      if (q) {
        const pips = h('span', `pips ${q.tier}`);
        for (let i = 1; i <= 4; i++) pips.append(h('i', i <= pipsOf(q.tier) ? 'on' : ''));
        rare.append(pips, h('b', '', `1/${q.oneIn}`));
        rare.title = `${t(`orion.rarity.${q.tier}`)}: ${t('orion.hc.oneIn', { n: q.oneIn })}`;
      }
      const paid = h('span');
      paid.append(h('small', 'lb', t('orion.in.colPaid')));
      if (r.paid) paid.append(h('b', '', `×${ratio(r.paid.k)}`), h('small', '', ` · ${r.paid.n}`));
      else paid.append(h('small', '', '—'));
      row.append(h('span', 'n', r.name), m, rare, cell(r.pve, 'pve'), cell(r.pvp, 'pvp'), paid);
      table.append(row);
    }
    table.append(h('p', 'hint', t('orion.in.note')));
  };
  draw();
  panel.append(head, how, two, table);
  doc.body.append(host);
  followViewport(doc, backdrop, 'cover');
  x.focus();
}
