/**
 * What Orion's small windows draw (core/hover-card opens them): each answers one question with the figures of the
 * part it opens on, never recomputed here. Bars only where two figures share a scale; what has no MSU value says so.
 *
 * COMPLIANCE (AGENTS.md §1.2): display only, from figures already on the page or stored.
 */
import { GRADES, gradeSpot, STAR } from '../../data/orion-rarity';
import { el as h } from '../../core/dom';
import { icon } from '../../core/icons';
import { PAGE_TOKENS, tint, WINDOW_TOKENS_NO_LINES } from '../../core/sheet';
import { waveBonus, type LaunchPlan, type LedgerRecord, type Lithium, type Prize } from '../../engines/orion';
import { BASE_YIELD } from '../../engines/orion-yield';

export const HOVER_CSS = `
.fut-hc { ${WINDOW_TOKENS_NO_LINES} ${PAGE_TOKENS} --tile: ${tint('tile', 10)}; --line: ${tint('tile', 14)};
  position: fixed; left: 0; top: 0; z-index: 2147483646; box-sizing: border-box; display: grid; gap: 9px; width: 300px; padding: 12px; border-radius: calc(8px * var(--fut-t-round, 1)); background: var(--raised);
  box-shadow: 0 0 0 1px var(--line), 0 12px 32px ${tint('shade', 60)}; color: var(--txt); font: 12px/16px Verdana, Arial, Helvetica, sans-serif; font-variant-numeric: tabular-nums; text-align: left; pointer-events: none; transform-origin: 0 0; }
.fut-hc * { box-sizing: border-box; }
.fut-hc b { font: var(--fut-t-display-weight, 600) 15px/18px var(--display); font-stretch: var(--fut-t-display-stretch, condensed); color: var(--hi); white-space: nowrap; }
.fut-hc small { font-size: 11px; line-height: 14px; color: var(--mute); }
.fut-hc svg, .fut-hc lithium-icon { flex: none; }
.fut-hc .hd { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.fut-hc .hd > span:first-child { min-width: 0; color: var(--hi); font-weight: 700; overflow-wrap: anywhere; }
.fut-hc .hd > small { flex: none; max-width: 72%; text-align: right; }
.fut-hc .hd b { flex: none; font-size: 26px; line-height: 26px; color: var(--t, var(--hi)); }
.fut-hc .bar { display: flex; gap: 2px; height: 8px; border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--bg); overflow: hidden; }
.fut-hc .bar i { flex: none; min-width: 2px; height: 100%; background: var(--k, var(--mute)); }
.fut-hc .ok { --k: var(--ok); } .fut-hc .li { --k: var(--link); } .fut-hc .bad { --k: var(--warn); } .fut-hc .tier { --k: var(--t); } .fut-hc .dim { --k: var(--mute); }
.fut-hc .rows { display: grid; grid-template-columns: 18px max-content minmax(40px, 1fr) max-content; align-items: center; gap: 5px 8px; }
.fut-hc .rows.two { grid-template-columns: max-content max-content minmax(40px, 1fr); }
.fut-hc .rows > small:last-child, .fut-hc .rows > .pc { text-align: right; }
.fut-hc :is(.rows, .foot) .on { color: var(--hi); font-weight: 700; }
.fut-hc .nm { display: grid; gap: 2px; min-width: 0; } .fut-hc .nm small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .fut-hc .nm .bar { height: 5px; }
.fut-hc .foot { display: grid; gap: 6px; padding-top: 9px; border-top: 1px solid var(--line); }
.fut-hc .ln { display: flex; align-items: center; gap: 7px; }
.fut-hc .ln > .r { margin-left: auto; text-align: right; }
.fut-hc .dot { flex: none; display: grid; place-items: center; width: 16px; height: 16px; border-radius: 50%; background: var(--k); color: var(--bg); }
.fut-hc .grades { position: relative; display: flex; gap: 2px; padding-top: 10px; }
.fut-hc .grades i { display: grid; place-items: center; height: 16px; background: var(--t); color: var(--bg); font: normal var(--fut-t-display-weight, 600) 13px/16px var(--display); }
.fut-hc .grades i:first-child { border-radius: calc(4px * var(--fut-t-round, 1)) 0 0 calc(4px * var(--fut-t-round, 1)); } .fut-hc .grades i:nth-child(5) { border-radius: 0 calc(4px * var(--fut-t-round, 1)) calc(4px * var(--fut-t-round, 1)) 0; }
.fut-hc .grades .fut-or-t-top { background: none; color: var(--t); box-shadow: inset 0 0 0 1.5px var(--t); }
.fut-hc .grades .fut-or-t-best { grid-auto-flow: column; justify-content: center; gap: 3px; } .fut-hc .grades .fut-or-t-best::before { content: ""; width: 9px; height: 9px; background: currentColor; clip-path: ${STAR}; }
.fut-hc .grades u { position: absolute; top: 0; margin-left: -6px; border: 6px solid transparent; border-top: 8px solid var(--hi); border-bottom: 0; }
.fut-hc .dots { display: grid; grid-template-columns: repeat(20, 1fr); gap: 3px; }
.fut-hc .dots i { aspect-ratio: 1; border-radius: 50%; background: var(--tile); } .fut-hc .dots i:first-child { background: currentColor; }
`;

type T = (key: string, vars?: Record<string, string | number>) => string;

/** Lithium's plan as the box above the list has it. */
export interface TankFacts { l: Lithium; free: number; toPay: number; held: string; scans: { count: number; cost: number } | null }
/** What one offer or mission gives and asks. */
export interface OfferFacts {
  name: string;
  sub: string;
  prizes: Prize[];
  msu: number;
  /** Part of the value is an estimate. */
  about: boolean;
  cost: number;
  /** Lithium the rewards give back. */
  back: number;
  /** Hours of production of the net cost; null without production. */
  hours: number | null;
  plan?: LaunchPlan | null;
  /** The figure of the order picked, when it is not MSU per lithium. */
  own?: { label: string; value: string } | null;
  /** What its waves already left, ready or claimed. */
  known?: { msu: number; cost: number } | null;
  /** A click goes to its card. */
  link?: boolean;
}
export interface ValueFacts {
  tier: string;
  x: number;
  free: boolean;
  /** Where the value comes from, in a word. */
  source: string;
  msu: number;
  about: boolean;
  /** Of which estimated for the rewards that are not resources. */
  extra: number;
  cost: number;
  back: number;
  hours: number | null;
  perHour: number | null;
  grade: { grade: string; better: number; n: number } | null;
  max: { x: number; name: string; waves: number; share: number; from: string } | null;
  /** How the × is made: the type's multiplier, the mode with the class, the bonuses, the waves. */
  how?: { m: number; mode: string; general: boolean; modeX: number; bonus: number; item: number; lab: number; waves: number } | null;
}

export interface HoverKit {
  doc: Document;
  t: T;
  locale: string;
  fmt: (n: number) => string;
  ratio: (n: number) => string;
  pct: (n: number) => string;
  int: (n: number) => string;
  hoursText: (h: number) => string;
  lithiumIcon: () => HTMLElement;
  prizeName: (p: Prize) => string;
  prizeAmount: (p: Prize) => string;
  prizePic: (p: Prize) => HTMLElement;
  endsIn: (r: LedgerRecord) => string;
}

export function hoverCards(o: HoverKit) {
  const { doc, t, fmt, ratio, pct, int, hoursText } = o;
  const frame = (tier = '') => h(doc, 'div', `fut-hc${tier ? ` fut-or-t-${tier}` : ''}`);
  /** The game's words come in small letters where they follow a figure: here they start a line. */
  const cap1 = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const share = (v: number) => (v > 0 && v < 0.005 ? `<${pct(0.01)}` : pct(v));
  const about = (n: number, est: boolean) => `${est ? '≈' : ''}${fmt(n)}`;
  const bar = (cls: string, ...shares: (number | [string, number])[]) => {
    const x = h(doc, 'span', `bar ${cls}`);
    for (const s of shares) {
      const [k, v] = Array.isArray(s) ? s : ['', s];
      if (!(v > 0)) continue;
      const i = h(doc, 'i', k);
      i.style.width = `${Math.min(100, v * 100)}%`;
      x.append(i);
    }
    return x;
  };
  const head = (title: string, side: string, big = '') => {
    const x = h(doc, 'div', 'hd');
    x.append(big ? h(doc, 'b', '', big) : h(doc, 'span', '', title), h(doc, 'small', '', side));
    return x;
  };
  /** A line: its words, then the figure and what goes with it on the right. */
  const line = (label: string, value: string, note = '', mark: Element | null = null) => {
    const x = h(doc, 'div', 'ln');
    if (mark) x.append(mark);
    x.append(h(doc, 'span', '', cap1(label)));
    const r = h(doc, 'span', 'r');
    if (value) r.append(h(doc, 'b', '', value));
    if (note) r.append(h(doc, 'small', '', `${value ? ' ' : ''}${note}`));
    x.append(r);
    return x;
  };
  const dot = (good: boolean) => {
    const x = h(doc, 'span', `dot ${good ? 'ok' : 'bad'}`);
    x.append(icon(doc, good ? 'check' : 'warn', 11));
    return x;
  };
  const foot = (...lines: (Element | null)[]) => {
    const x = h(doc, 'div', 'foot');
    x.append(...lines.filter((n) => n !== null));
    return x;
  };
  const prodNote = (hours: number | null) => (hours === null ? '' : `· ${t('orion.prodHours', { h: hoursText(hours) })}`);
  /** Every reward with its share of the value; what has no MSU value has its name instead of a bar. */
  const prizeRows = (prizes: Prize[]) => {
    const x = h(doc, 'div', 'rows');
    const all = prizes.reduce((s, p) => s + p.msu, 0);
    const top = Math.max(...prizes.map((p) => p.msu));
    for (const p of prizes) {
      const mid = h(doc, 'span', 'nm');
      if (p.kind !== 'metal' && p.kind !== 'crystal' && p.kind !== 'deuterium') mid.append(h(doc, 'small', '', cap1(o.prizeName(p))));
      if (p.msu > 0) mid.append(bar(`k-${p.kind}`, p.msu / top));
      x.append(o.prizePic(p), h(doc, 'b', '', o.prizeAmount(p)), mid, h(doc, 'small', 'pc', p.msu > 0 ? share(p.msu / all) : ''));
    }
    return x;
  };
  /** Two amounts on one scale. */
  const against = (get: string, spend: string, msu: number, cost: number) => {
    const x = h(doc, 'div', 'rows two');
    const top = Math.max(msu, cost, 1);
    x.append(h(doc, 'small', '', t('orion.hc.receive')), h(doc, 'b', '', get), bar('tier', msu / top), h(doc, 'small', '', t('orion.hc.spend')), h(doc, 'b', '', spend), bar('li', cost / top));
    return x;
  };
  const waitLine = (plan: LaunchPlan, idle: boolean) => line(t('orion.hc.wait'), plan.wait === null ? '' : hoursText(plan.wait), plan.wait === null ? t(idle ? 'orion.hc.idle' : 'orion.hc.never') : '');
  const goLines = (plan: LaunchPlan, cost: number, idle: boolean) => {
    const all = plan.covered >= plan.waves;
    return all ? [line(t('orion.goYes'), fmt(plan.free - cost), t('orion.hc.left'), dot(true))]
      : [line(t('orion.hc.waves'), `${plan.covered}/${plan.waves}`, '', dot(false)), waitLine(plan, idle)];
  };

  return {
    /** What it gives, what it costs, whether it can be launched. */
    offer(f: OfferFacts): HTMLElement {
      const x = frame();
      x.append(head(f.name, f.sub));
      if (f.prizes.length) x.append(prizeRows(f.prizes));
      x.append(foot(
        f.msu ? line(t('orion.hc.total'), about(f.msu, f.about), 'MSU') : null,
        f.own ? line(f.own.label, f.own.value) : null,
        f.known ? line(t('orion.hc.now'), fmt(f.known.msu), t('orion.nowCost', { v: fmt(f.known.cost) })) : null,
        f.cost ? line(t('orion.hc.cost'), fmt(f.cost), prodNote(f.hours), o.lithiumIcon()) : null,
        ...(f.plan ? goLines(f.plan, f.cost, f.hours === null) : []),
        f.prizes.some((p) => !p.msu && p.kind !== 'lithium' && p.kind !== 'ships' && p.kind !== 'ship') ? h(doc, 'small', '', t('orion.hc.apart')) : null,
        f.prizes.some((p) => !p.msu && p.kind === 'ships') ? h(doc, 'small', '', t('orion.blindHint')) : null,
        f.link ? h(doc, 'small', '', t('orion.hc.click')) : null,
      ));
      return x;
    },
    /** The ×: what comes back for what is spent, and how good that is. */
    value(f: ValueFacts): HTMLElement {
      const x = frame(f.tier);
      const net = f.cost - f.back;
      x.append(head('', f.source, f.free ? t('orion.freeWord') : `${f.about ? '≈' : ''}×${ratio(f.x)}`), against(about(f.msu, f.about), fmt(Math.max(0, net)), f.msu, Math.max(0, net)));
      const more = foot(
        f.extra ? line(t('orion.hc.extra'), `≈${fmt(f.extra)}`) : null,
        f.back ? line(t('orion.lithiumBack'), fmt(f.back), t('orion.hc.of', { v: fmt(f.cost) })) : null,
        f.hours !== null && !f.free ? line(t('orion.hc.pays'), hoursText(f.hours), '', o.lithiumIcon()) : null,
        f.perHour ? line(t('orion.sort.hour'), about(f.perHour, true)) : null,
      );
      if (f.how) {
        const w = f.how;
        const plus = (n: number) => `+${n.toLocaleString(o.locale, { style: 'percent', maximumFractionDigits: 1 })}`;
        x.append(foot(
          h(doc, 'span', 'on', t('orion.hc.how')),
          line(t('orion.hc.howType'), `×${ratio(BASE_YIELD * w.m)}`, `${w.m} × ${BASE_YIELD.toLocaleString(o.locale)}`),
          line(w.general ? t('orion.hc.howGeneral', { mode: w.mode }) : w.mode, `×${ratio(w.modeX)}`),
          w.item ? line(t('orion.hc.howItem'), plus(w.item)) : null,
          w.lab ? line(t('orion.hc.howLab'), plus(w.lab)) : null,
          w.bonus - w.item - w.lab > 0.01 ? line(t(w.item || w.lab ? 'orion.hc.howRest' : 'orion.hc.howAll'), plus(w.bonus - w.item - w.lab)) : null,
          w.waves > 1 ? line(t('orion.wavesK', { n: w.waves }), plus(waveBonus(w.waves) - 1)) : null,
        ));
      }
      if (f.grade) {
        const g = h(doc, 'div', 'grades');
        for (const { g: k, tier, w } of GRADES) {
          const i = h(doc, 'i', `fut-or-t-${tier}`, k);
          i.style.width = `${w}%`;
          g.append(i);
        }
        const u = h(doc, 'u');
        u.style.left = `${Math.min(98, Math.max(2, gradeSpot(1 - f.grade.better)))}%`;
        g.append(u);
        more.append(line(t('orion.hc.grade', { g: f.grade.grade }), pct(1 - f.grade.better), t('orion.hc.beaten', { n: int(f.grade.n) })), g);
      }
      if (f.max) more.append(line(t('orion.hc.max'), `×${ratio(f.max.x)}`, t('orion.hc.here', { p: pct(f.max.share) })), bar('tier', f.max.share), h(doc, 'small', '', `«${f.max.name}», ${t('orion.wavesK', { n: f.max.waves })}: ${f.max.from}`));
      if (more.childElementCount) x.append(more);
      return x;
    },
    /** The lithium at the mission's end: what is held, what this one takes, what is left. */
    launch(plan: LaunchPlan, cost: number, hours: number, back: number, idle: boolean): HTMLElement {
      const all = plan.covered >= plan.waves;
      const x = frame();
      const end = plan.free + plan.reserved;
      const top = Math.max(end, cost, 1);
      x.append(head(t(all ? 'orion.goYes' : 'orion.goNo'), t('orion.hc.atEnd', { h: hoursText(hours) })));
      const waves = h(doc, 'span', 'bar ok');
      for (let i = 0; i < Math.min(plan.waves, 12); i++) {
        const seg = h(doc, 'i', i < plan.covered ? '' : 'dim');
        seg.style.flex = '1';
        if (i >= plan.covered) seg.style.opacity = '0.3';
        waves.append(seg);
      }
      x.append(line(t('orion.hc.waves'), `${plan.covered}/${plan.waves}`, '', dot(all)), waves);
      const rows = h(doc, 'div', 'rows two');
      const row = (label: string, v: number, cls: string) => rows.append(h(doc, 'small', '', label), h(doc, 'b', '', fmt(v)), bar(cls, Math.max(0, v) / top));
      row(t('orion.hc.there'), end, 'li');
      if (plan.reserved > 0) row(t('orion.kHeld'), plan.reserved, 'dim');
      row(t('orion.hc.cost'), cost, all ? 'ok' : 'bad');
      const f = foot(all ? line(t('orion.hc.left'), fmt(plan.free - cost)) : waitLine(plan, idle), back ? h(doc, 'small', '', t('orion.planOwnBack', { v: fmt(back) })) : null);
      for (const r of plan.due.slice(0, 4)) f.append(line(r.name, fmt(r.cost), o.endsIn(r)));
      if (plan.due.length > 4) f.append(h(doc, 'small', '', `+${plan.due.length - 4}`));
      x.append(rows, f);
      return x;
    },
    /** One offer in how many: as many dots, one lit. */
    rarity(f: { tier: string; oneIn: number; own: number; of: number | null; few: boolean; credit: string }): HTMLElement {
      const x = frame();
      const top = head('', t('orion.hc.offers'), t('orion.hc.oneIn', { n: int(f.oneIn) }));
      x.append(line(cap1(t(`orion.rarity.${f.tier}`)), ''), top);
      x.firstElementChild!.firstElementChild!.className = `on fut-or-rar-${f.tier}`;
      if (f.oneIn >= 2 && f.oneIn <= 200) {
        const dots = h(doc, 'div', `dots fut-or-rar-${f.tier}`);
        for (let i = 0; i < Math.round(f.oneIn); i++) dots.append(h(doc, 'i'));
        x.append(dots);
      }
      x.append(foot(
        line(t('orion.hc.seen'), int(f.own), f.of ? t('orion.hc.of', { v: int(f.of) }) : ''),
        f.of ? bar('ok', f.own / f.of) : null,
        f.few ? h(doc, 'small', '', t('orion.rarityFew')) : null,
        f.credit ? h(doc, 'small', '', f.credit) : null,
      ));
      return x;
    },
    /** The lithium: what there is, what is promised, what is free, and how it grows. */
    tank(f: TankFacts): HTMLElement {
      const x = frame();
      const cap = Number.isFinite(f.l.cap) && f.l.cap > 0 ? f.l.cap : 0;
      x.append(head('', `${t('orion.kFree')} ${t('orion.kFreeSub')}`, fmt(f.free)));
      if (cap) x.append(bar('', ['dim', Math.min(f.toPay, f.l.now) / cap], [f.free < 0 ? 'bad' : 'ok', Math.min(Math.abs(f.free), cap) / cap]));
      const full = cap && f.l.perHour > 0 && f.l.now < cap ? hoursText((cap - f.l.now) / f.l.perHour) : '';
      x.append(foot(
        line(t('orion.kBar'), fmt(f.l.now), cap ? `/ ${fmt(cap)}` : ''),
        f.held ? line(t('orion.kHeld'), fmt(f.toPay), `· ${f.held}`) : null,
        f.l.perHour > 0 ? line(t('orion.kProd'), `+${fmt(f.l.perHour)}`) : h(doc, 'small', '', t(cap && f.l.now >= cap ? 'orion.prodFull' : 'orion.prodStopped')),
        full ? line(t('orion.hc.full'), full) : null,
        f.l.perHour > 0 && Number.isFinite(f.l.stopsIn) ? line(t('orion.hc.stops'), hoursText(f.l.stopsIn)) : null,
        f.scans ? line(t('orion.kScans'), String(f.scans.count), t('orion.hc.each', { v: fmt(f.scans.cost) })) : null,
      ));
      return x;
    },
    /** The waves of the collect window side by side: which pays best. `at`: the one it opens on, -1 their sum. */
    waves(list: { n: number; x: number; free: boolean }[], at: number, sum: { msu: number; cost: number; x: number; free: boolean }): HTMLElement {
      const x = frame('good');
      const word = (c: { x: number; free: boolean }) => (c.free ? t('orion.freeWord') : `×${ratio(c.x)}`);
      x.append(head('', at < 0 ? t('orion.hc.all') : t('orion.waveN', { n: list[at]!.n }), word(sum)), against(fmt(sum.msu), fmt(sum.cost), sum.msu, sum.cost));
      if (list.length > 1) {
        const rows = h(doc, 'div', 'rows two');
        const top = Math.max(...list.filter((c) => !c.free).map((c) => c.x), 0);
        list.forEach((c, i) => rows.append(h(doc, 'small', i === at ? 'on' : '', t('orion.waveN', { n: c.n })), h(doc, 'b', '', word(c)), bar(c.free || c.x >= top * 0.95 ? 'ok' : 'dim', c.free || !top ? 1 : c.x / top)));
        x.append(foot(rows));
      }
      x.append(h(doc, 'small', '', t('orion.hc.apart')));
      return x;
    },
    /** The fleets a delivery must match, wave by wave, and the ships it takes. */
    cargo(list: { n: number; cap: number }[], ships: { name: string; n: string }[]): HTMLElement {
      const x = frame();
      const top = Math.max(...list.map((w) => w.cap));
      x.append(head(t('orion.hc.hold'), t('orion.hc.cargoOnly')));
      const rows = h(doc, 'div', 'rows two');
      for (const w of list) rows.append(h(doc, 'small', w.cap === top ? 'on' : '', t('orion.waveN', { n: w.n })), h(doc, 'b', '', fmt(w.cap)), bar(w.cap === top ? 'bad' : 'dim', w.cap / top));
      x.append(rows, foot(...ships.map((s) => line(s.name, s.n))));
      return x;
    },
  };
}
