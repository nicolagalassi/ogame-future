/**
 * Rules of the planets and moons (reserves, jump gate, fleetsave): the editor of one body and the overview of all,
 * shown in Future's settings window (Settings › Reserves and Fleetsave). Moved from index.ts unchanged.
 */
import { icon } from '../../core/icons';
import { groupInt, groupWhileTyping, formatUnits } from '../../core/format';
import type { Store } from '../../core/storage';
import { copySections, RESERVE_USES, ignoreKey, sameSection, sectionEmpty, parseAmount, parseCoords, PROFILES_KEY, profileFor, SETTINGS_KEY, type FleetProfile, type Reserve, type ReserveSection, type ReserveUse, SKIP_USES, type FleetSettings, type FleetsaveProfile, nearestSpeed, speedSteps, DEPLOY_MISSION, fleetsaveMissions, fleetsaveType, HOLD_HOURS, HOLD_MISSION, liveFleetsave, parseSystem, systemText, TRAVEL_MISSION } from '../../engines/fleet';
import { bodyPicker, type PickBody } from '../../core/body-picker';
import { FLEET_PAGE_SHIPS, originCoords, readShipSlots } from '../../data/fleet-page';
import { techName, TECH_NAMES_KEY, type TechNames } from '../../data/tech-names';
import { getDispatcher, halfSpeedSteps, SHIPS_INFO_KEY, travelOffered } from '../../data/fleet-dispatcher';
import { iconSvg, type IconName } from './icons';
import { button, el, isMoon, isolate, loadProfiles, loadSettings, saveTarget, shortLabel, type FleetBody, type FleetOptions } from './common';

/** A number field; with a locale, amounts show their thousands grouped (5.000, 700.000.000). */
function numberField(doc: Document, label: string, value: number | string | null, placeholder = '', locale?: string): [HTMLLabelElement, HTMLInputElement] {
  const wrap = el(doc, 'label', 'fut-ffield');
  wrap.append(el(doc, 'span', '', label));
  const input = el(doc, 'input');
  input.type = 'text';
  input.inputMode = 'numeric';
  input.placeholder = placeholder;
  input.value = value ? (locale && typeof value === 'number' ? groupInt(value, locale) : String(value)) : '';
  isolate(input);
  if (locale) groupWhileTyping(input, locale);
  wrap.append(input);
  return [wrap, input];
}

function selectField(doc: Document, label: string, options: [string, string][], value: string): [HTMLLabelElement, HTMLSelectElement] {
  const wrap = el(doc, 'label', 'fut-ffield');
  wrap.append(el(doc, 'span', '', label));
  const sel = el(doc, 'select');
  for (const [v, text] of options) {
    const opt = el(doc, 'option', '', text);
    opt.value = v;
    opt.selected = v === value;
    sel.append(opt);
  }
  isolate(sel);
  wrap.append(sel);
  return [wrap, sel];
}

function bodyLabel(o: FleetOptions, id: number): string {
  const b = o.bodies.find((x) => x.planetId === id || x.moonId === id);
  if (!b) return String(id);
  return `${b.name} [${b.coords}]${b.moonId === id ? ` · ${o.t('fleet.typeMoon')}` : ''}`;
}

/* ------------------------------------------------------------------ */
/* Panels                                                              */
/* ------------------------------------------------------------------ */

/** One number per ship type, for a ships rule. */
function shipFields(o: FleetOptions, ships: Record<string, number>): { el: HTMLElement; read: () => Record<string, number> } {
  const grid = el(o.doc, 'div', 'fut-fgrid');
  const inputs: [string, HTMLInputElement][] = [];
  // Every ship type, not only those on this body: the rule can be copied to other bodies. Away from the
  // fleet page (the settings window opens anywhere) the same list, named as the game names them.
  for (const [id, name] of shipNames(o)) {
    const [wrap, input] = numberField(o.doc, name, ships[id] ?? null, '0', o.locale);
    grid.append(wrap);
    inputs.push([id, input]);
  }
  if (!inputs.length) grid.append(el(o.doc, 'span', 'fut-fnote', o.t('fleet.noShips')));
  return {
    el: grid,
    read: () => {
      const out: Record<string, number> = {};
      for (const [id, input] of inputs) {
        const n = parseAmount(input.value);
        if (n > 0) out[id] = n;
      }
      return out;
    },
  };
}

/** Metal, crystal, deuterium to keep. */
function resourceFields(o: FleetOptions, res: Reserve['resources']): { el: HTMLElement; read: () => Reserve['resources'] } {
  const grid = el(o.doc, 'div', 'fut-fgrid');
  const inputs = (['metal', 'crystal', 'deuterium'] as const).map((k) => {
    const [wrap, input] = numberField(o.doc, o.t(`res.${k}`), res[k] || null, '0', o.locale);
    grid.append(wrap);
    return [k, input] as const;
  });
  return {
    el: grid,
    read: () => {
      const out = { metal: 0, crystal: 0, deuterium: 0 };
      for (const [k, input] of inputs) out[k] = parseAmount(input.value);
      return out;
    },
  };
}

/** Short name of a body for the lists: "Colonia" or "Colonia ☾". */
function shortName(o: FleetOptions, id: number): string {
  const b = o.bodies.find((x) => x.planetId === id || x.moonId === id);
  return b ? `${b.name}${b.moonId === id ? ' ☾' : ''}` : String(id);
}

const SWITCH: Partial<Record<ReserveSection, 'shipsOn' | 'resourcesOn' | 'gateOn'>> = { ships: 'shipsOn', resources: 'resourcesOn', gate: 'gateOn' };

/** The name of a rule, as the column heads and the boxes show it. */
function ruleName(t: FleetOptions['t'], section: ReserveSection): string {
  return t(section === 'fleetsave' ? 'fleet.fleetsave' : `fleet.rule.${section}`);
}

/** Every ship type by id, named as the fleet page or the game names them (also away from the fleet page). */
function shipNames(o: Pick<FleetOptions, 'doc' | 'store' | 'locale'>): [string, string][] {
  const onPage = readShipSlots(o.doc);
  if (onPage.length) return onPage.map((s) => [s.id, s.name]);
  const info = o.store.get<Record<string, { name: string }>>(SHIPS_INFO_KEY, {});
  const learned = o.store.get<TechNames>(TECH_NAMES_KEY, {});
  return FLEET_PAGE_SHIPS.map((id) => [String(id), info[id]?.name || techName(Number(id), o.locale, learned)]);
}

/**
 * What a rule of a body keeps, in a few words: the ships one by one, the resources by kind, the fleetsave's
 * target; "Vuota" when it keeps nothing. `brief`: the ships as one total (the list of every body).
 */
function ruleText(o: FleetOptions, p: Required<FleetProfile>, id: number, section: ReserveSection, brief = false): string {
  const { t, locale } = o;
  if (sectionEmpty(p, section)) return t('fleet.rule.empty');
  const ships = (list: Record<string, number>) => {
    if (brief) return formatUnits(Object.values(list).reduce((a, n) => a + n, 0), locale);
    const names = new Map(shipNames(o));
    return Object.entries(list)
      .filter(([, n]) => n > 0)
      .map(([sid, n]) => `${names.get(sid) ?? `#${sid}`} ${formatUnits(n, locale)}`)
      .join(', ');
  };
  switch (section) {
    case 'ships':
      return ships(p.reserve.ships);
    case 'gate':
      return ships(p.gate);
    case 'resources': {
      const r = p.reserve.resources;
      if (brief) return formatUnits(r.metal + r.crystal + r.deuterium, locale);
      return (['metal', 'crystal', 'deuterium'] as const)
        .filter((k) => r[k] > 0)
        .map((k) => `${t(`res.short.${k}`)} ${formatUnits(r[k], locale)}`)
        .join(' · ');
    }
    case 'fleetsave': {
      if (!p.save) return t('fleet.rule.saveReserveOnly');
      const save = liveFleetsave(p.save, travelOffered(o.store));
      return `${saveTarget(o, save, id)} ${t(`mission.${save.mission}`)}`;
    }
  }
}

/**
 * Whether the same rule is set on other bodies too or only on this one; "spenta per tutti i corpi" in
 * front when its switch (one for every body, at the top of the Riserve tab) is off.
 */
function ruleBadge(o: FleetOptions, section: ReserveSection): HTMLElement {
  const { doc, t } = o;
  const profiles = loadProfiles(o.store);
  const settings = loadSettings(o.store);
  const key = SWITCH[section];
  const badge = el(doc, 'span', 'fut-fbadge');
  if (sectionEmpty(profileFor(profiles, o.bodyId), section)) {
    badge.classList.add('empty');
    badge.textContent = t('fleet.rule.empty');
    return badge;
  }
  const on = key ? settings[key] : true;
  badge.classList.add(on ? 'on' : 'off');
  const ids = o.bodies.flatMap((b) => [b.planetId, b.moonId]).filter((x): x is number => x !== null);
  const same = sameSection(profiles, o.bodyId, ids, section);
  const names = same.map((id) => shortName(o, id));
  const where = same.length
    ? t('fleet.rule.alsoOn', { list: names.slice(0, 3).join(', ') + (names.length > 3 ? ` +${names.length - 3}` : '') })
    : t('fleet.rule.onlyHere');
  badge.textContent = on ? where : `${t('fleet.rule.offAll')} · ${where}`;
  badge.title = same.length ? `${t('fleet.rule.sameTitle')}\n${names.join('\n')}` : t('fleet.rule.onlyHereTitle');
  return badge;
}

/**
 * A box for one rule: title, where it stands and its own "Copia su…" always in sight; the hint and the
 * fields fold away, open when the rule holds something. The copy opens under the fields (`picker`).
 */
function ruleBox(o: FleetOptions, section: ReserveSection, hint: string, fields: HTMLElement[], picker: (done: () => void) => HTMLElement): HTMLDetailsElement {
  const { doc, t } = o;
  const title = ruleName(t, section);
  const box = el(doc, 'details', 'fut-freserve');
  box.dataset.section = section;
  box.open = !sectionEmpty(profileFor(loadProfiles(o.store), o.bodyId), section);
  const head = el(doc, 'summary', 'fut-frulehead');
  const mark = el(doc, 'span', 'fut-fruleico');
  mark.innerHTML = iconSvg(section, 18);
  const inner = el(doc, 'div', 'fut-frulebody');
  const copy = el(doc, 'button', 'fut-fbtn fut-fcopyopen', t('fleet.copyTo'));
  copy.type = 'button';
  copy.setAttribute('aria-expanded', 'false');
  copy.setAttribute('aria-label', `${t('fleet.copyTo')} ${title}`);
  const close = () => {
    inner.querySelector('.fut-fcopy')?.remove();
    copy.setAttribute('aria-expanded', 'false');
  };
  copy.addEventListener('click', (e) => {
    // Inside the <summary>: the click must not fold the box.
    e.preventDefault();
    e.stopPropagation();
    if (inner.querySelector('.fut-fcopy')) return close();
    box.open = true;
    const p = picker(() => {
      close();
      head.querySelector('.fut-fbadge')?.replaceWith(ruleBadge(o, section));
      copy.focus();
    });
    inner.append(p);
    copy.setAttribute('aria-expanded', 'true');
    // It opens under the fields, often below the screen on a phone: bring it in sight.
    p.scrollIntoView?.({ block: 'nearest' });
    // Focus moves in only from the keyboard: after a mouse click the ring on «Tutti i pianeti» read as already chosen.
    if (e.detail === 0) p.querySelector<HTMLElement>('button')?.focus();
  });
  head.append(iconEl(doc), mark, el(doc, 'h5', '', title), ruleBadge(o, section), copy);
  inner.append(el(doc, 'p', 'fut-fnote', hint), ...fields);
  box.append(head, inner);
  return box;
}

/** The fold arrow of a rule box. */
function iconEl(doc: Document): HTMLElement {
  const span = el(doc, 'span', 'fold');
  span.innerHTML = iconSvg('caret', 14);
  return span;
}

/** The saved/copied line above an editor, when it sits in the rules panel. */
function statusOf(panel: HTMLElement): HTMLElement | null {
  return panel.closest('.fut-frules-panel')?.querySelector<HTMLElement>('.fut-fsaved') ?? null;
}

/** Which rules a settings tab edits: the reserves (Riserve) or the fleetsave (its own tab, Nicola 2026-12-07). */
export type RulesKind = 'reserves' | 'fleetsave';

/**
 * The editor of one body, for one tab: the reserves (ships, resources, jump gate) or the fleetsave (target
 * and what it leaves home). Each saves only its own part of the body's profile, read fresh, so the two tabs
 * never undo each other's values.
 */
function reserveEditor(o: FleetOptions, onSaved: (msg: string) => void, kind: RulesKind = 'reserves'): HTMLElement {
  const { doc, t } = o;
  const profile = profileFor(loadProfiles(o.store), o.bodyId);
  const moon = isMoon(o.bodies, o.bodyId);
  const panel = el(doc, 'div', 'fut-feditor');
  // As every choice in the settings window: saved as soon as a field is left, nothing to lose on the way out.
  const keep = (read: () => Partial<FleetProfile>) => {
    function store() {
      const all = loadProfiles(o.store);
      all[String(o.bodyId)] = { ...profileFor(all, o.bodyId), ...read() };
      o.store.set(PROFILES_KEY, all);
    }
    panel.addEventListener('change', (e) => {
      if ((e.target as Element).closest('.fut-fcopy')) return;
      store();
      onSaved('');
      statusOf(panel)?.replaceChildren(doc.createTextNode(t('fleet.saved')));
    });
    return store;
  };
  // Each rule copies on its own; what was typed is saved first.
  const copyOf = (section: ReserveSection, store: () => void) => (done: () => void) =>
    copyPicker(o, section, store, (ids) => {
      o.store.set(PROFILES_KEY, copySections(loadProfiles(o.store), o.bodyId, ids, [section]));
      onSaved(t('fleet.copied', { count: ids.length }));
      done();
    });

  if (kind === 'reserves') {
    // Ships and resources are separate rules: either can be switched off alone (at the top of the tab).
    const ships = shipFields(o, profile.reserve.ships);
    const res = resourceFields(o, profile.reserve.resources);
    // The jump gate only exists on moons.
    const gate = moon ? shipFields(o, profile.gate) : null;
    const store = keep(() => ({ reserve: { ships: ships.read(), resources: res.read() }, ...(gate ? { gate: gate.read() } : {}) }));
    panel.append(ruleBox(o, 'ships', t('fleet.rule.shipsHint'), [ships.el], copyOf('ships', store)));
    panel.append(ruleBox(o, 'resources', t('fleet.rule.resourcesHint'), [res.el], copyOf('resources', store)));
    if (gate) panel.append(ruleBox(o, 'gate', t('fleet.rule.gateHint'), [gate.el], copyOf('gate', store)));
    return panel;
  }

  // Fleetsave: the mission first (it sets what the rest means), then the target, plus its own ships and
  // resources to keep; no switch, it ignores the others. Nicola, 2026-12-07.
  const saveGrid = el(doc, 'div', 'fut-fgrid wide');
  // As it goes: where the game has Travel, one saved with espionage opens as Travel (saved so on the next change).
  const travel = travelOffered(o.store);
  const saved = profile.save && liveFleetsave(profile.save, travel);
  // The edited body's own coordinates (the settings window opens anywhere, not only on that body).
  const own = o.bodies.find((b) => b.planetId === o.bodyId || b.moonId === o.bodyId)?.coords.split(':').map(Number);
  const origin = own && own.length === 3 ? { galaxy: own[0]!, system: own[1]! } : originCoords(doc);
  // A body saved with a mission no longer offered keeps it, as its own last option.
  const missions = fleetsaveMissions(travel, saved?.mission);
  const [misWrap, misSel] = selectField(doc, t('fleet.mission'), missions.map((m) => [String(m), t(`mission.${m}`)]), String(saved?.mission ?? missions[0]));
  const [gWrap, gIn] = numberField(doc, t('fleet.galaxy'), saved?.galaxy ?? null, origin ? String(origin.galaxy) : '');
  const [sWrap, sIn] = numberField(doc, t('fleet.system'), systemText(saved), origin ? String(origin.system) : '');
  // «+1» and «-1» too: the phone's number pad has no signs.
  sIn.inputMode = 'text';
  const [pWrap, pIn] = numberField(doc, t('fleet.position'), saved?.position ?? null, '16');
  const [typeWrap, typeSel] = selectField(
    doc,
    t('fleet.type'),
    [['1', t('fleet.typePlanet')], ['3', t('fleet.typeMoon')], ['2', t('fleet.typeDebris')]],
    String(saved?.type ?? 1),
  );
  const [holdWrap, holdSel] = selectField(doc, t('fleet.save.hold'), HOLD_HOURS.map((h) => [String(h), t('fleet.save.hours', { n: h })]), String(saved?.hold ?? 0));
  // Steps of 5 % for the General, as the game's own speed bar.
  const half = halfSpeedSteps(doc, getDispatcher());
  const [spdWrap, spdSel] = selectField(
    doc,
    t('fleet.speed'),
    speedSteps(half).map((v) => [String(v), `${v}%`]),
    String(nearestSpeed(saved?.speed ?? 10, half)),
  );
  // Schieramento goes to one of the player's own bodies: a picker fills the coordinates (the body edited is not offered).
  const mine: PickBody[] = o.bodies.flatMap((b) => [
    ...(b.planetId !== null ? [{ id: b.planetId, name: b.name, coords: b.coords, moon: false }] : []),
    ...(b.moonId !== null ? [{ id: b.moonId, name: b.name, coords: b.coords, moon: true }] : []),
  ]);
  const pickWrap = el(doc, 'div', 'fut-ffield fut-fpickto');
  const drawPicker = () => {
    const g = parseAmount(gIn.value), sys = parseSystem(sIn.value), pos = parseAmount(pIn.value), moonPicked = typeSel.value === '3';
    const current = mine.find((b) => {
      const c = parseCoords(b.coords);
      return c && c[0] === g && sys?.system === c[1] && c[2] === pos && b.moon === moonPicked;
    });
    const picker = bodyPicker(doc, {
      bodies: mine,
      current: current?.id ?? null,
      enabled: new Set(mine.map((b) => b.id).filter((id) => id !== o.bodyId)),
      moonWord: t('fleet.typeMoon'),
      label: t('fleet.save.pickOwn'),
      // The button sits at the right edge of the row: its list lines up there, inside the box.
      onPick: (id) => {
        const b = mine.find((x) => x.id === id);
        const c = b && parseCoords(b.coords);
        if (!b || !c) return;
        gIn.value = String(c[0]);
        sIn.value = String(c[1]);
        pIn.value = String(c[2]);
        typeSel.value = b.moon ? '3' : '1';
        // Saved as any field left by hand.
        gIn.dispatchEvent(new Event('change', { bubbles: true }));
        drawPicker();
      },
    });
    pickWrap.replaceChildren(el(doc, 'span', '', t('fleet.save.pickOwn')), picker);
  };
  // What each mission asks: the hours for Stazionamento, the own bodies for Schieramento.
  const showFor = (mission: number) => {
    holdWrap.hidden = mission !== HOLD_MISSION;
    pickWrap.hidden = mission !== DEPLOY_MISSION;
    if (mission === DEPLOY_MISSION) drawPicker();
  };
  misSel.addEventListener('change', () => {
    const m = Number(misSel.value);
    // The usual target of the mission, chosen by the player's change only: a saved type stays as it is on opening.
    if (m !== DEPLOY_MISSION) typeSel.value = String(fleetsaveType(m));
    // Travel goes to position 16 only: the field follows (any other mission leaves it as it is).
    if (m === TRAVEL_MISSION) pIn.value = '16';
    showFor(m);
  });
  sIn.addEventListener('input', () => sIn.toggleAttribute('aria-invalid', parseSystem(sIn.value) === null));
  showFor(Number(misSel.value));
  saveGrid.append(misWrap, pickWrap, gWrap, sWrap, pWrap, typeWrap, holdWrap, spdWrap);
  const saveShips = shipFields(o, profile.saveReserve.ships);
  const saveRes = resourceFields(o, profile.saveReserve.resources);
  const store = keep(() => {
    const position = parseAmount(pIn.value);
    // A system that does not read («1a»): the one saved stays until it is put right.
    const now = profileFor(loadProfiles(o.store), o.bodyId).save;
    const sys = parseSystem(sIn.value) ?? { system: now?.system ?? null, delta: now?.systemDelta ?? 0 };
    const mission = Number(misSel.value);
    const hold = mission === HOLD_MISSION ? Number(holdSel.value) : 0;
    // Optional parts only when they say something: two equal fleetsaves stay equal (badges, «Copia su…»).
    const save: FleetsaveProfile | null =
      position >= 1 && position <= 17
        ? {
            galaxy: parseAmount(gIn.value) || null,
            system: sys.system,
            ...(sys.system === null && sys.delta ? { systemDelta: sys.delta } : {}),
            position,
            type: Number(typeSel.value) as 1 | 2 | 3,
            mission,
            speed: Number(spdSel.value),
            ...(hold ? { hold } : {}),
          }
        : null;
    return { saveReserve: { ships: saveShips.read(), resources: saveRes.read() }, save };
  });
  const box = ruleBox(o, 'fleetsave', t('fleet.fleetsaveHint'), [
    saveGrid,
    el(doc, 'h6', '', t('fleet.rule.saveShips')),
    saveShips.el,
    el(doc, 'h6', '', t('fleet.rule.saveResources')),
    saveRes.el,
  ], copyOf('fleetsave', store));
  // The tab's only box: open even while empty, the fields are what the player came for.
  box.open = true;
  panel.append(box);
  return panel;
}

/**
 * "Copia su…" of one rule: every other body (moons only for the jump gate) with what that rule keeps there
 * now (empty, the same as here, or its own values), quick picks, and a button that says how many change.
 * Nothing is picked to start with. Copying an empty rule clears it on the bodies picked.
 */
function copyPicker(o: FleetOptions, section: ReserveSection, save: () => void, onCopy: (ids: number[]) => void): HTMLElement {
  const { doc, t } = o;
  // What was typed here and not left yet counts: the picker shows the rule as it will be copied.
  save();
  const profiles = loadProfiles(o.store);
  const src = profileFor(profiles, o.bodyId);
  const empty = sectionEmpty(src, section);
  const box = el(doc, 'div', 'fut-fcopy');
  box.setAttribute('role', 'group');
  const rule = ruleName(t, section);
  box.setAttribute('aria-label', t('fleet.copy.title', { rule, body: shortName(o, o.bodyId) }));
  box.append(el(doc, 'h6', '', t('fleet.copy.title', { rule, body: shortName(o, o.bodyId) })));
  box.append(el(doc, 'p', 'fut-fcopysrc', empty ? t('fleet.copy.srcEmpty') : ruleText(o, src, o.bodyId, section)));
  // A target written out sends every body to the same place; an empty one is each body's own.
  if (section === 'fleetsave' && src.save && (src.save.galaxy !== null || src.save.system !== null)) box.append(el(doc, 'p', 'fut-fnote warn', t('fleet.copy.saveWarn')));

  const ids = o.bodies.flatMap((b) => [b.planetId, b.moonId]).filter((x): x is number => x !== null && x !== o.bodyId);
  const same = new Set(sameSection(profiles, o.bodyId, ids, section));
  const rows: { id: number; moon: boolean; empty: boolean; input: HTMLInputElement }[] = [];
  const list = (moon: boolean) => {
    const wrap = el(doc, 'div', 'fut-fcopylist');
    for (const id of ids.filter((x) => isMoon(o.bodies, x) === moon)) {
      if (section === 'gate' && !moon) continue;
      const p = profileFor(profiles, id);
      const isEmpty = sectionEmpty(p, section);
      const label = el(doc, 'label', 'fut-fcopyrow');
      const input = el(doc, 'input');
      input.type = 'checkbox';
      const name = el(doc, 'span', 'nm');
      name.append(el(doc, 'b', '', shortName(o, id)), el(doc, 'small', '', o.bodies.find((b) => b.planetId === id || b.moonId === id)?.coords ?? ''));
      const now = el(doc, 'span', `now${same.has(id) ? ' same' : isEmpty ? ' unset' : ''}`, same.has(id) ? t('fleet.copy.same') : ruleText(o, p, id, section));
      // A long list of ships is cut on one line: the whole of it on hover.
      now.title = ruleText(o, p, id, section);
      label.append(input, name, now);
      wrap.append(label);
      rows.push({ id, moon, empty: isEmpty, input });
    }
    return wrap;
  };
  const planets = list(false);
  const moons = list(true);
  const go = el(doc, 'button', 'fut-fbtn primary');
  go.type = 'button';
  const count = () => {
    const n = rows.filter((r) => r.input.checked).length;
    go.disabled = n === 0;
    go.textContent = t(empty ? 'fleet.copy.clear' : 'fleet.copy.go', { n });
  };
  const pick = (which: (r: (typeof rows)[number]) => boolean) => {
    for (const r of rows) r.input.checked = which(r);
    count();
  };
  const quick = el(doc, 'div', 'fut-fcopyquick');
  if (planets.childElementCount) quick.append(button(doc, t('fleet.pickPlanets'), () => pick((r) => !r.moon)));
  if (moons.childElementCount) quick.append(button(doc, t('fleet.pickMoons'), () => pick((r) => r.moon)));
  if (!empty) quick.append(button(doc, t('fleet.copy.onlyEmpty'), () => pick((r) => r.empty)));
  quick.append(button(doc, t('fleet.pickNone'), () => pick(() => false)));
  const scroll = el(doc, 'div', 'fut-fcopyscroll');
  if (planets.childElementCount) scroll.append(el(doc, 'h6', '', t('dash.planets')), planets);
  if (moons.childElementCount) scroll.append(el(doc, 'h6', '', t('dash.moons')), moons);
  box.append(quick, scroll);
  box.addEventListener('change', count);
  go.addEventListener('click', (e) => {
    e.preventDefault();
    const chosen = rows.filter((r) => r.input.checked).map((r) => r.id);
    if (chosen.length) onCopy(chosen);
  });
  const actions = el(doc, 'div', 'fut-factions');
  actions.append(go);
  box.append(actions);
  count();
  return box;
}

/* ------------------------------------------------------------------ */
/* Rules of every planet and moon, shown in Future's settings window  */
/* ------------------------------------------------------------------ */

export interface BodyRulesOptions {
  doc: Document;
  store: Store;
  t: FleetOptions['t'];
  locale: string;
  bodies: FleetBody[];
  /** Body to open on (the fleet page's Regole opens the body it stands on); none = the list. */
  bodyId?: number | null;
  /** After a saved change: the fleet bar redraws. */
  onChange?: () => void;
  /** The Riserve tab (default) or the Fleetsave tab. */
  kind?: RulesKind;
}

/**
 * A body's fleetsave in the list of the Fleetsave tab, one value per column: target, mission, speed, then the
 * ships and the resources it leaves home. Null where there is nothing (shown as «da impostare» or a dash).
 */
function saveCells(o: FleetOptions, p: Required<FleetProfile>, id: number): [string, string | null][] {
  const { t, locale } = o;
  // As it goes: where the game has Travel, one saved with espionage shows as Travel.
  const save = p.save && liveFleetsave(p.save, travelOffered(o.store));
  const type = save ? ({ 1: '', 2: ` ${t('fleet.typeDebris')}`, 3: ' ☾' } as const)[save.type] : '';
  const ships = Object.values(p.saveReserve.ships).reduce((a, n) => a + n, 0);
  const r = p.saveReserve.resources;
  const res = r.metal + r.crystal + r.deuterium;
  return [
    [t('fleet.save.target'), save ? `${saveTarget(o, save, id)}${type}` : null],
    [t('fleet.mission'), save ? t(`mission.${save.mission}`) : null],
    [t('fleet.speed'), save ? `${save.speed}%` : null],
    [t('fleet.rule.ships'), ships ? formatUnits(ships, locale) : null],
    [t('fleet.rule.resources'), res ? formatUnits(res, locale) : null],
  ];
}

/** An on/off switch as the settings window draws them (its shadow root styles `.switch`). */
function switchButton(doc: Document, label: string, on: boolean, onFlip: () => void, title = ''): HTMLButtonElement {
  const b = el(doc, 'button', 'switch');
  b.type = 'button';
  b.setAttribute('role', 'switch');
  b.setAttribute('aria-checked', String(on));
  b.setAttribute('aria-label', label);
  if (title) b.title = title;
  b.append(el(doc, 'i', 'sw-track'));
  b.addEventListener('click', (e) => {
    e.preventDefault();
    onFlip();
  });
  return b;
}

/**
 * The top of the Riserve tab: the three switches for every body (off = the rule is kept, not used), then
 * where each reserve holds, one action per line under its heading, a switch per rule it can leave aside.
 */
function reserveOverview(r: BodyRulesOptions, moons: boolean, redraw: () => void): HTMLElement[] {
  const { doc, t } = r;
  const settings = loadSettings(r.store);
  const set = (next: Partial<FleetSettings>) => {
    r.store.set(SETTINGS_KEY, { ...loadSettings(r.store), ...next });
    r.onChange?.();
    redraw();
  };
  const masters = el(doc, 'div', 'fut-fmasters');
  masters.setAttribute('role', 'group');
  masters.setAttribute('aria-label', t('fleet.rules.masters'));
  for (const section of ['ships', 'resources', 'gate'] as const) {
    if (section === 'gate' && !moons) continue;
    const key = SWITCH[section]!;
    const item = el(doc, 'span', 'fut-fmaster');
    const ico = el(doc, 'span', 'fut-fruleico');
    ico.innerHTML = iconSvg(section, 16);
    item.append(ico, el(doc, 'b', '', ruleName(t, section)), switchButton(doc, ruleName(t, section), settings[key], () => set({ [key]: !settings[key] }), t('fleet.rules.mastersHint')));
    masters.append(item);
  }

  const table = el(doc, 'div', 'fut-fuses');
  table.setAttribute('role', 'table');
  table.setAttribute('aria-label', t('fleet.reserveUseTitle'));
  const head = el(doc, 'div', 'fut-fuse head');
  head.setAttribute('role', 'row');
  for (const text of ['', ruleName(t, 'ships'), ruleName(t, 'resources')]) {
    const c = el(doc, 'span', '', text);
    c.setAttribute('role', 'columnheader');
    head.append(c);
  }
  table.append(head);
  let group = '';
  for (const [use, cells] of Object.entries(RESERVE_USES) as [ReserveUse, (typeof RESERVE_USES)[ReserveUse]][]) {
    if (cells.group !== group) {
      group = cells.group;
      const g = el(doc, 'div', 'fut-fuse sect', t(`fleet.useGroup.${group}`));
      g.setAttribute('role', 'row');
      table.append(g);
    }
    const row = el(doc, 'div', 'fut-fuse');
    row.setAttribute('role', 'row');
    const name = el(doc, 'span', 'nm');
    name.setAttribute('role', 'rowheader');
    name.append(el(doc, 'b', '', t(`fleet.use.${use}`)), el(doc, 'small', '', t(`settings.use.${use}`)));
    row.append(name);
    for (const rule of ['ships', 'resources'] as const) {
      const cell = el(doc, 'span', 'cell');
      cell.setAttribute('role', 'cell');
      const master = settings[SWITCH[rule]!];
      // The rule is off for every body: its column is quiet, the choices stay as they are.
      if (!master) cell.classList.add('off');
      const key = ignoreKey(cells[rule]);
      if (key) {
        const holds = !settings[key];
        cell.append(switchButton(doc, `${t(`fleet.use.${use}`)}: ${ruleName(t, rule)}`, holds, () => set({ [key]: holds }), t(holds ? 'fleet.use.holds' : 'fleet.use.free')));
      } else {
        cell.classList.add('fixed');
        cell.textContent = cells[rule] === 'always' ? t('fleet.use.always') : '—';
        cell.title = t(cells[rule] === 'always' ? 'fleet.use.alwaysHint' : 'fleet.use.none');
      }
      row.append(cell);
    }
    table.append(row);
  }
  // Where «Salta questo corpo» holds: one switch per round (Nicola, 2026-12-08; before, expeditions only).
  const skips = el(doc, 'div', 'fut-fuses one');
  skips.setAttribute('role', 'table');
  skips.setAttribute('aria-label', t('fleet.skipUseTitle'));
  for (const use of SKIP_USES) {
    const row = el(doc, 'div', 'fut-fuse');
    row.setAttribute('role', 'row');
    const name = el(doc, 'span', 'nm');
    name.setAttribute('role', 'rowheader');
    name.append(el(doc, 'b', '', t(`fleet.skipUse.${use}`)), el(doc, 'small', '', t(`settings.skipUse.${use}`)));
    const cell = el(doc, 'span', 'cell');
    cell.setAttribute('role', 'cell');
    const holds = settings.skipIn.includes(use);
    cell.append(
      switchButton(doc, `${t('fleet.rule.skipHere')}: ${t(`fleet.skipUse.${use}`)}`, holds, () => set({ skipIn: holds ? settings.skipIn.filter((u) => u !== use) : [...settings.skipIn, use] }), t(holds ? 'fleet.skipUse.holds' : 'fleet.skipUse.free')),
    );
    row.append(name, cell);
    skips.append(row);
  }
  return [
    secTitle(doc, 'rules', t('fleet.rules.masters')),
    masters,
    secTitle(doc, 'reserve', t('fleet.reserveUseTitle')),
    table,
    el(doc, 'p', 'fut-fnote', t('fleet.use.foot')),
    secTitle(doc, 'skip', t('fleet.skipUseTitle')),
    skips,
    el(doc, 'p', 'fut-fnote', t('fleet.skipUse.foot')),
  ];
}

/**
 * The Riserve tab of the settings window: on top the switches for every body and where each reserve holds,
 * then every body with its reserves and jump gate at a glance, the empty ones marked; a tap opens that body's
 * rules. One place for them, from any page (Nicola, 2026-12-04: everything about the reserves together,
 * before split between this tab and Flotta). With `kind: 'fleetsave'` the Fleetsave tab: the same list of
 * bodies with where each one's fleet flees (Nicola, 2026-12-07: out of Riserve, where it was hidden).
 */
/** A group's title in the rules panel: its icon and its name, as every group title in the settings. */
function secTitle(doc: Document, glyph: IconName, text: string): HTMLElement {
  const h = el(doc, 'h5', 'fut-fsec');
  const gi = el(doc, 'span', 'gi');
  gi.innerHTML = iconSvg(glyph, 16);
  h.append(gi, doc.createTextNode(text));
  return h;
}

export function bodyRulesPanel(r: BodyRulesOptions): HTMLElement {
  const { doc, t } = r;
  const kind = r.kind ?? 'reserves';
  const root = el(doc, 'div', 'fut-frules-panel');
  const opts = (id: number): FleetOptions => ({ doc, store: r.store, bodyId: id, bodies: r.bodies, t, locale: r.locale });
  const ids = r.bodies.flatMap((b) => [b.planetId, b.moonId]).filter((x): x is number => x !== null);
  const status = el(doc, 'span', 'fut-fsaved');
  status.setAttribute('role', 'status');
  // Planets or moons, one list at a time, as the Dashboard shows them (Nicola: the same views everywhere).
  const moonIds = ids.filter((id) => isMoon(r.bodies, id));
  let scope: 'planet' | 'moon' = r.bodyId && moonIds.includes(r.bodyId) ? 'moon' : 'planet';
  const showList = () => {
    const profiles = loadProfiles(r.store);
    if (!moonIds.length) scope = 'planet';
    const shown = ids.filter((id) => moonIds.includes(id) === (scope === 'moon'));
    const switcher = el(doc, 'span', 'control fut-fscope');
    switcher.setAttribute('role', 'group');
    for (const [key, label, count] of [['planet', t('dash.planets'), ids.length - moonIds.length], ['moon', t('dash.moons'), moonIds.length]] as const) {
      const b = el(doc, 'button', 'seg');
      b.type = 'button';
      b.disabled = !count;
      b.setAttribute('aria-pressed', String(scope === key));
      b.append(icon(doc, key, 14), el(doc, 'span', '', label), el(doc, 'i', '', String(count)));
      b.addEventListener('click', () => {
        if (scope === key) return;
        scope = key;
        showList();
      });
      switcher.append(b);
    }
    const sections = (['ships', 'resources', 'gate'] as const).filter((sec) => sec !== 'gate' || scope === 'moon');
    // Each row: its cells as [what it is, value or null when unset].
    const cellsOf = (o: FleetOptions, p: Required<FleetProfile>, id: number): [string, string | null][] =>
      kind === 'fleetsave' ? saveCells(o, p, id) : sections.map((sec) => [ruleName(t, sec), sectionEmpty(p, sec) ? null : ruleText(o, p, id, sec, true)]);
    const table = el(doc, 'div', `fut-fbodies ${kind === 'fleetsave' ? 'saves' : scope === 'moon' ? 'moons' : 'planets'}`);
    table.setAttribute('role', 'list');
    const head = el(doc, 'div', 'fut-fbrow head');
    head.setAttribute('aria-hidden', 'true');
    table.append(head);
    for (const id of shown) {
      const o = opts(id);
      const cells = cellsOf(o, profileFor(profiles, id), id);
      if (head.childElementCount === 0) head.append(el(doc, 'span', '', ''), ...cells.map(([l]) => el(doc, 'span', '', l)));
      const row = el(doc, 'button', 'fut-fbrow');
      row.type = 'button';
      row.setAttribute('role', 'listitem');
      const name = el(doc, 'span', 'nm');
      name.append(el(doc, 'b', '', shortLabel(o, id)), el(doc, 'small', '', r.bodies.find((b) => b.planetId === id || b.moonId === id)?.coords ?? ''));
      row.append(name);
      // A body with no fleetsave at all: one «da impostare» across the row, not a line of dashes.
      if (kind === 'fleetsave' && cells.every(([, v]) => v === null)) row.append(el(doc, 'span', 'unset all', t('fleet.rule.unset')));
      else
        cells.forEach(([label, value], i) => {
          // Without a target the fleetsave is off: «da impostare» there, a dash under its other columns.
          const c = el(doc, 'span', value === null ? 'unset' : 'set', value ?? (kind === 'fleetsave' && i > 0 ? '—' : t('fleet.rule.unset')));
          // On a phone the column heads are gone: each value says what it is.
          c.dataset.l = label;
          row.append(c);
        });
      row.setAttribute('aria-label', bodyLabel(o, id));
      row.addEventListener('click', () => showBody(id));
      table.append(row);
    }
    const top = el(doc, 'div', 'fut-fbtop');
    top.append(secTitle(doc, kind === 'fleetsave' ? 'fleetsave' : 'planet', t(kind === 'fleetsave' ? 'fleet.save.listTitle' : 'fleet.rules.values')), switcher);
    if (kind === 'fleetsave') root.replaceChildren(el(doc, 'p', 'fut-fnote', t('fleet.save.listHint')), top, table);
    else root.replaceChildren(el(doc, 'p', 'fut-fnote', t('fleet.bodiesHint')), ...reserveOverview(r, moonIds.length > 0, showList), top, table);
  };
  const showBody = (id: number) => {
    const o = opts(id);
    const back = el(doc, 'button', 'fut-fbtn fut-fback');
    back.append(icon(doc, 'back', 14), doc.createTextNode(t('fleet.bodiesAll')));
    back.type = 'button';
    back.addEventListener('click', () => {
      status.textContent = '';
      showList();
    });
    const which = kind === 'fleetsave' ? 'save' : 'edit';
    const title = el(doc, 'h4', '', t(isMoon(r.bodies, id) ? `fleet.${which}TitleMoon` : `fleet.${which}TitlePlanet`, { body: bodyLabel(o, id) }));
    const top = el(doc, 'div', 'fut-fbtop');
    top.append(back, status);
    // Only the line above changes: the editor stays as it is (open boxes, scroll), a copy redraws its own badge.
    const saved = (msg: string) => {
      r.onChange?.();
      status.textContent = msg;
    };
    root.replaceChildren(top, title, reserveEditor(o, saved, kind));
  };
  if (r.bodyId && ids.includes(r.bodyId)) showBody(r.bodyId);
  else showList();
  return root;
}
