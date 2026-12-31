/**
 * Future bootstrap. Runs once per game page.
 * Network calls are allowed only until bootstrap ends (see core/guard.ts).
 */
import { pacer, whenQuiet } from './core/when';
import { checkRecent, keepRecent, recentEntries } from './data/recent-journal';
import { publishedVersion } from './data/updates';
import { IRN, LAB } from './engines/tech';
import { gmTransport, NetworkGuard } from './core/guard';
import type { SpyEntry } from './engines/raids';
import { osyncConnect, osyncConnected, osyncConnectUrl, osyncDisconnect, osyncSendSpy } from './data/ostats-sync';
import { GMStore, Store, serverNamespace, type KeyValueStore } from './core/storage';
import { connectExtension } from './extension/store';
import { downloadBackup, importBackup } from './core/backup';
import { watchHoverCards } from './core/hover-card';
import { watchTapTips } from './core/tap-tip';
import { applyInbox, BOOT_BUDGET, chooseAccount, choosePart, partsOff, describeAccounts, followOpenAccount, forgetAccount, joinSync, leaveSync, loadSyncState, markWrites, releaseSyncLock, rememberAccountName, removedAt, restoreRemoved, runSync, startSync, syncAfterReading, syncDue, syncedAccount } from './data/device-sync';
import { mountNewsTab } from './modules/news';
import { isStatsKey, mergeStored } from './engines/merge';
import { IdleSaver } from './core/idle-saver';
import { safely } from './core/safely';
import { attachErrors, flushErrors, leavingPage, listenForErrors, recordError, scriptFile } from './core/errors';
import { detectLocale, translator } from './core/i18n';
import { SNAPSHOT_KEY, hydrateAccountOncePerSession, syncAccountOnUserClick, type AccountSnapshot } from './data/account-info';
import { currentBodyId, currentMaxTemperature, readCurrentEnergy, readCurrentResources, readPlanetList } from './data/planet-list';
import { applyPageResources, mergeNewerResources } from './engines/resources';
import { VISITED_KEY, markVisited, type Visits } from './data/visits';
import { FLIGHTS_KEY, flyingTotal, watchFlights, type Flights } from './data/flights';
import { SCORE_KEY, watchScore, type Score } from './data/score';
import { HISTORY_KEY, recordDay, type History } from './engines/history';
import { RESET_STATS, resetKeys } from './engines/reset';
import { noteErased } from './engines/erased';
import { ptreSaveSpyReport } from './data/ptre';
import { loadServerDataOnPageLoad, SERVER_DATA_KEY, type ServerData } from './data/server-data';
import { highlightPosition, isGalaxyPage, rememberShown, TARGETS_KEY, watchGalaxy } from './modules/galaxy';
import { galaxyDrawn, nextInSide, onSideFollow, onSideNavigate, openSide, restoreSide, toggleSide } from './modules/marks/side';
import { DOCK_JOURNAL_KEY, DOCK_JOURNAL_ON_KEY, DOCK_TARGETS_KEY, dockJournal, dockTargets, journalPreview, renderDock, type DockShow } from './modules/dock';
import { journalSplit, orionValues } from './modules/messages/orion-view';
import { addFooterLinks } from './modules/footer-links';
import { watchMovement } from './modules/movement';
import { watchLists } from './modules/movement/lists';
import { showPing } from './modules/ping';
import { watchQueueEnds } from './modules/queue-ends';
import { fetchImportExport, forgetImportExportRead, importExportOncePerSession } from './data/import-export';
import { isTraderPage, markMerchant } from './modules/merchant';
import { loadMarks, MARKS_KEY, migrateOld, type Marks } from './engines/marks';
import { convertOglight, convertOglightStats, isOglightDb } from './engines/oglight-import';
import { POSITIONS_KEY, POSITIONS_SURE_KEY, type Positions } from './engines/positions';
import { QUEUES_KEY, loadQueuesOnPageLoad, syncQueuesOnUserClick, withoutCancelled, type QueueSnapshot } from './data/queues';
import { readQueueBoxes } from './data/queue-box';
import { EVENTS_KEY, eventsByBody, loadEventsOnPageLoad, syncEventsOnUserClick, watchPageEvents, type Events } from './data/events';
import { ITEMS_KEY, LF_BONUS_KEY, fetchLfBonuses, hydrateLfOncePerSession, orionItemBoost, readActiveItems, type ActiveItems, type LfBonuses } from './data/bonuses';
import { closeSettings, openSettings, type Section } from './modules/settings';
import { FLEET_ZONES, GUIDE_PARAM, guideFromUrl, guideHere, guidePanel, guideUrl, offerGuides, startGuide, startWhenReady, type GuideDeps, type GuideId } from './modules/guide';
import { dayFigures, openDashboard } from './modules/dashboard';
import { DEFENCES, SHIPS, TECH_NAMES_KEY, learnTechNames, techName, type TechNames } from './data/tech-names';
import { foldName, watchFleetSim } from './modules/fleet-sim';
import { readTechList } from './data/tech-details';
import { LF_LOCKED_KEY, LF_SLOTS_KEY, readLfLocked, readLfSlots, rememberLfSlots, type LfLocked, type LfSlots } from './data/lf-slots';
import { LF_LEVELS_KEY, readLfLevels, type LfLevels } from './data/lf-production';

/** Planet id → technology id → level last seen on the game's page (in construction counted). */
const SEEN_LEVELS_KEY = 'tech.seen';
import { isFleetDispatch } from './data/fleet-page';
import { universeRanks } from './data/universe-ranks';
import { loadProfiles, renderFleetTools } from './modules/fleet';
import { gateLevelInList, watchJumpgate } from './modules/fleet/jumpgate';
import { GATE_KEY, liveTimers, type GateTimers } from './engines/jumpgate';
import { holdTouchBar, mountTouchBar, registerActions, setTouchSettings, switchBodyUrl, fleetPageUrl } from './modules/shortcuts';
import { nextBody, SETTINGS_KEY as FLEET_SETTINGS_KEY } from './engines/fleet';
import { syncTechList, watchTechPages } from './modules/tech';
import { accountResources, openPlanner } from './modules/tech/planner-view';
import { accountGap, lessReserved, PLAN_KEY, pendingFor, planCount, planLines, planLineText, planStatus, QUEUED_KEY, reservedFor, SENT_KEY, settlePlan, withQueued, type Plan, type Queued, type Shipment } from './engines/planner';
import { estimateResources } from './engines/resources';
import { JOURNAL_KEY, periodRange, sourceTotals, type Journal } from './engines/expeditions';
import { isMessagesPage, ownPlayerId } from './data/messages';
import { watchMessages } from './modules/messages';
import { mountSpyPanel, universeOf } from './modules/messages/spy-table';
import { openJournal } from './modules/messages/journal-view';
import { isHighscorePage, watchHighscore } from './modules/highscore';
import { bellButton, clockOffset, startReminders, watchEventList } from './modules/reminders';
import { cardPreview, renderPlanetMenu, watchPlanetBar, type MenuSettings, type PlanMark } from './modules/planet-menu';
import { loadMenuSettings, saveMenuSettings } from './modules/planet-menu/prefs';
import { fleetsAfterMove, PLANET_MOVES_KEY, readPlanetMove, recordPlanetMove, type PlanetMoves } from './data/planet-move';
import { decorateOverviewMove, moveBell, moveReminder } from './modules/planet-move';
import { techIcons } from './data/tech-icons';
import { isOrionPage } from './data/orion';
import { ORION_LOOK_KEY, watchOrion } from './modules/orion';
import { LAB_RES, labBonus, LOG_KEY, noteAccount, type AccountLog, type LogField } from './engines/orion-yield';
import { installFonts } from './core/fonts';
import { applyTheme, isThemeId, THEME_KEY, type ThemeId } from './themes';
import { markFirstRun, showWelcome, welcomeDue } from './modules/welcome';
import { SIM_KEY, simTool } from './engines/sim-links';
import { metalPerDay } from './engines/account';
import { discovererPhalanxBonus } from './engines/phalanx';
import { ARCHIVE_KEY as ORION_ARCHIVE_KEY, IGNORED_KEY as ORION_IGNORED_KEY, IMPORTED_KEY as ORION_IMPORTED_KEY, LEDGER_KEY as ORION_LEDGER_KEY, importLegacy, loadArchive, type Archive as OrionArchive, type Ignored as OrionIgnored, type Ledger as OrionLedger } from './engines/orion';

/** Future's own file, read while the bundle loads: errors whose stack runs through it are Future's (core/errors). */
const SELF = scriptFile(new Error().stack);

/**
 * Where Future keeps its data: Tampermonkey's storage for the userscript, the extension's bridge for the
 * browser extension (src/extension). The same bundle runs in both; the version comes from whichever loaded it.
 */
async function openStorage(): Promise<{ kv: KeyValueStore; version: string } | null> {
  if (typeof GM_getValue === 'function') return { kv: new GMStore(), version: typeof GM_info === 'undefined' ? '' : (GM_info?.script.version ?? '') };
  const extension = await connectExtension(document);
  if (!extension) console.warn('[Future] no storage: neither the userscript manager nor the extension answered');
  return extension && { kv: extension.store, version: extension.version };
}

async function bootstrap(): Promise<void> {
  const namespace = serverNamespace(document);
  if (!namespace) return; // not a logged-in game page
  listenForErrors(window, SELF);
  const opened = await openStorage();
  if (!opened) return;
  // While sync is on, each key that travels is marked as it is written: a sync then reads only those.
  opened.kv = markWrites(keepRecent(opened.kv));
  // What the last sync received in the background, joined in first, before any of Future reads its keys (no network).
  await applyInbox(opened.kv, BOOT_BUDGET).catch((e: unknown) => recordError('sync.inbox', e));
  // Nothing stored yet: this install's first game page (read before anything below writes).
  const firstRun = opened.kv.keys().length === 0;
  installFonts(document);
  // The look the player chose (one per browser), on the page before any Future surface is drawn.
  const shared = new Store(opened.kv, 'future');
  // Errors kept on this device (Settings › Data › Diagnostics): the game's component only, never the address.
  const query = new URLSearchParams(location.search);
  attachErrors(shared, { page: query.get('component') ?? query.get('page') ?? '', version: opened.version });
  // What the write gaps held back (core/errors), kept when the player leaves the page.
  window.addEventListener('pagehide', () => flushErrors());
  window.addEventListener('beforeunload', () => leavingPage());
  const saved = shared.get<unknown>(THEME_KEY, 'plancia');
  let theme: ThemeId = isThemeId(saved) ? saved : 'plancia';
  applyTheme(document, theme);

  // OStats Sync answers without CORS: its calls go through the manager's GM_xmlhttpRequest (core/guard).
  const guard = new NetworkGuard((input, init) => fetch(input, init), window.location.origin, undefined, gmTransport());
  const gm = opened.kv;
  const store = new Store(gm, namespace);
  // PTRE (team key in Settings › PTRE): Future's version goes with every call, as OGLight sends its own.
  const ptreDeps = { guard, store, host: location.host, lang: document.querySelector('meta[name="ogame-language"]')?.getAttribute('content') ?? '', version: opened.version };
  // One-time move of the galaxy targets and rivals kept before 2026-11-06 into the new marks.
  const moved = migrateOld(loadMarks(store.get<Partial<Marks> | null>(MARKS_KEY, null)), {
    targets: store.get<{ coords: string; planet: string; player: string; at: number }[]>(TARGETS_KEY, []),
    rivals: store.get<{ id: number; name: string; at: number }[]>('rivals.list', []),
  });
  if (moved) {
    store.set(MARKS_KEY, moved);
    store.set(TARGETS_KEY, []);
    store.set('rivals.list', []);
  }
  if (store.get('rivals.points', null) !== null) store.set('rivals.points', null);
  // Points since midnight from the public highscore (until 0.3.7): replaced by PTRE's snapshot.
  for (const type of [0, 1, 2, 3, 8]) if (store.get(`hs.daily.${type}`, null) !== null) store.set(`hs.daily.${type}`, null);
  const locale = detectLocale(document);
  const t = translator(locale);
  // Guides seen are shared by every universe of this browser: a guide seen once is seen (modules/guide).
  const guide: GuideDeps = { doc: document, store: shared, t };
  markFirstRun(guide.store, firstRun);
  let snapshot: AccountSnapshot | null = store.get<AccountSnapshot | null>(SNAPSHOT_KEY, null);
  const saver = new IdleSaver(() => {
    if (!snapshot) return;
    // Merge, do not replace: other tabs may have saved newer amounts of other bodies meanwhile.
    const stored = store.get<AccountSnapshot | null>(SNAPSHOT_KEY, null);
    store.set(SNAPSHOT_KEY, stored ? mergeNewerResources(stored, snapshot) : snapshot);
  });
  window.addEventListener('beforeunload', () => saver.saveNow());

  const bodyIds = readPlanetList(document).flatMap((e) => [e.planetId, e.moonId]).filter((id): id is number => id !== null);
  let queues: QueueSnapshot | null = store.get<QueueSnapshot | null>(QUEUES_KEY, null);
  // Relocations in progress: read on the moving planet's overview, kept until they land (no request).
  const serverOffset = clockOffset(document, Date.now());
  const seenMove = readPlanetMove(document);
  const moves = recordPlanetMove(store.get<PlanetMoves>(PLANET_MOVES_KEY, {}), seenMove, Date.now() + serverOffset);
  store.set(PLANET_MOVES_KEY, moves);
  // Fleets in flight (event list): read once while the page loads, so an attack shows on the player's
  // next page and never by itself (AGENTS.md §1.3, §4; Nicola, 2026-11-26).
  const eventDeps = { guard, store, doc: document, offset: clockOffset(document, Date.now()) };
  let eventsLoad: Promise<unknown> = Promise.resolve();
  /** The page load's reads, when Future drew before they landed. */
  let bootLate: Promise<void> | null = null;
  let endSyncPass: (() => void) | null = null;
  // This account for the other devices (Settings › Sync): its name for the lists, and synced unless left out.
  const openAccount = namespace.slice('future:'.length);
  const meta = (name: string) => document.querySelector(`meta[name="${name}"]`)?.getAttribute('content') ?? '';
  rememberAccountName(gm, openAccount, [meta('ogame-universe-name'), meta('ogame-player-name')].filter(Boolean).join(' · '));
  followOpenAccount(gm, openAccount);
  /** A sync left halfway (the player moved on): the lock goes with the page, so the next one syncs at once. */
  const untilLeft = (sync: Promise<unknown>) => {
    const leave = () => releaseSyncLock(gm);
    window.addEventListener('pagehide', leave);
    return sync.catch((e: unknown) => recordError('sync', e)).finally(() => window.removeEventListener('pagehide', leave));
  };
  try {
    const boot = Promise.allSettled([
      hydrateAccountOncePerSession({ guard, store, session: window.sessionStorage }),
      loadQueuesOnPageLoad({ guard, store, ids: bodyIds }),
      // Lifeform bonuses for the expedition size: once per session, like accountInfo.
      hydrateLfOncePerSession({ guard, store, session: window.sessionStorage }),
      // Universe size and fleet speeds: public API, at most once a week.
      loadServerDataOnPageLoad({ guard, store, origin: location.origin }),
      // Top score of the universe for the expedition size (the game's table changes below 100M points):
      // only on the fleet page, public API, cached an hour.
      isFleetDispatch(document) ? universeRanks({ guard, store, origin: location.origin }) : Promise.resolve(null),
      // Today's import/export offer, for the Merchant's colour in the menu: once per session.
      importExportOncePerSession({ guard, store, session: window.sessionStorage }),
    ]);
    // Started inside the page-load window (the guard checks it at the call), queued after the reads above and
    // not awaited: the menu is drawn without waiting for it and redrawn when it lands.
    eventsLoad = loadEventsOnPageLoad(eventDeps).catch((e: unknown) => recordError('load.events', e));
    const landed = ([account, queue, lf, , , importExport]: Awaited<typeof boot>) => {
      if (importExport.status === 'fulfilled') markMerchant(document, importExport.value);
      else recordError('load.merchant', importExport.reason);
      // On the Merchant's pages the offer may be bought or taken now: read it again on the next page.
      if (isTraderPage(location.href)) forgetImportExportRead(store, window.sessionStorage);
      if (lf.status === 'rejected') recordError('load.lifeforms', lf.reason);
      if (account.status === 'fulfilled') snapshot = account.value;
      else recordError('load.account', account.reason);
      if (queue.status === 'fulfilled') queues = queue.value;
      else recordError('load.queues', queue.reason);
    };
    // What an earlier page stored is enough to draw: Future draws at once from it, and again when the reads
    // land (never waiting on the game's answers). Nothing stored yet (this account's first page): it waits.
    if (snapshot && queues) bootLate = boot.then(landed);
    else landed(await boot);
  } finally {
    // The player's other devices (Settings › Sync, after a code), at most every few minutes: this page load's
    // sync, let finish once Future is drawn (started at the end below), so the page never waits for it.
    endSyncPass = syncDue(gm, Date.now()) ? guard.openSyncPass() : null;
    // COMPLIANCE: from here on no background call can leave the page (AGENTS.md §4); only that sync's own
    // calls to Future's sync server, never the game's.
    guard.closePageLoadWindow();
  }

  // Keep the viewed body exact by reading the game's resource bar: no network call.
  const bodyId = currentBodyId(document);
  const onPage = readCurrentResources(document);
  const pageResources = () => {
    if (snapshot && bodyId && onPage && applyPageResources(snapshot, bodyId, onPage, Date.now())) saver.markDirty();
  };
  pageResources();
  // The planet menu's timers: only a page the player opened on a body restarts that body's timer, never a sync.
  if (bodyId) store.set(VISITED_KEY, markVisited(store.get<Visits>(VISITED_KEY, {}), bodyId, Date.now()));

  // The game's own queue boxes on this page, as it was loaded.
  const boxes = bodyId ? { bodyId, at: Date.now(), boxes: readQueueBoxes(document) } : undefined;
  // On every page: planned levels under way are followed until they are built, the cancelled ones go back to the
  // plan, and what the game has started (resources taken), built or dropped is no longer held back.
  const pruneQueued = () => {
    const seen = queues && boxes ? withoutCancelled(queues, boxes) : queues;
    if (seen !== queues) store.set(QUEUES_KEY, (queues = seen));
    const [plan, queued] = [store.get<Plan>(PLAN_KEY, {}), store.get<Queued>(QUEUED_KEY, {})];
    const after = settlePlan(plan, queued, { queues, page: boxes });
    if (after.plan !== plan) store.set(PLAN_KEY, after.plan);
    if (after.queued !== queued) store.set(QUEUED_KEY, after.queued);
  };
  pruneQueued();

  // Active items: accountInfo lists them once per session, the overview's buff bar at every visit; the last one seen stays.
  const items = readActiveItems(document);
  if (items) store.set(ITEMS_KEY, items);

  // Technology names in the player's language, from any technology page the player opens.
  const techNames = store.get<TechNames>(TECH_NAMES_KEY, {});
  const techList = readTechList(document);
  if (learnTechNames(techNames, techList)) store.set(TECH_NAMES_KEY, techNames);

  // Lifeform research slots in use on this planet, from the game's own page (lifeforms mix).
  const lfSlots = store.get<LfSlots>(LF_SLOTS_KEY, {});
  const seenSlots = readLfSlots(document, techList);
  if (seenSlots && bodyId && rememberLfSlots(lfSlots, bodyId, seenSlots)) store.set(LF_SLOTS_KEY, lfSlots);
  // How much each species' level adds to its technologies, from the lifeform settings page.
  // Levels on the technology page opened (built or in construction): the investments tab strikes what is done,
  // the dashboard shows Project Orion's buildings from them.
  const rememberLevels = (list: typeof techList) => {
    if (!bodyId || !list.length) return;
    const seen = store.get<Record<string, Record<string, number>>>(SEEN_LEVELS_KEY, {});
    const mine = { ...seen[String(bodyId)] };
    let changed = false;
    for (const e of list) if (mine[String(e.id)] !== e.level) { mine[String(e.id)] = e.level; changed = true; }
    if (changed) store.set(SEEN_LEVELS_KEY, { ...seen, [String(bodyId)]: mine });
  };
  rememberLevels(techList);
  // Lifeform buildings / research locked by their requirements on this planet, from the same pages.
  const seenLocked = readLfLocked(document);
  if (seenLocked && bodyId) {
    const locked = store.get<LfLocked>(LF_LOCKED_KEY, {});
    locked[String(bodyId)] = { ...locked[String(bodyId)], [seenLocked.part]: seenLocked.ids };
    store.set(LF_LOCKED_KEY, locked);
  }
  const seenLevels = readLfLevels(document);
  if (seenLevels) store.set(LF_LEVELS_KEY, seenLevels);

  // Points are on the overview page only, typed in by the game's own script after load: keep the last value seen.
  watchScore(document, () => Date.now(), (score) => {
    store.set(SCORE_KEY, score);
    // History: one entry per day from what is already known (page DOM + stored snapshot), no network.
    store.set(HISTORY_KEY, recordDay(store.get<History>(HISTORY_KEY, []), { at: score.at, points: score.points, rank: score.rank, ...dayFigures(snapshot) }));
  });

  const deps = { guard, store, session: window.sessionStorage };
  let settings: MenuSettings = loadMenuSettings(store);
  /** Per planned body: what is planned and where its resources stand (shown in the planet list). */
  const planMarks = (): Record<string, PlanMark> => {
    const plan = store.get<Plan>(PLAN_KEY, {});
    const sent = store.get<Shipment[]>(SENT_KEY, []);
    const queued = store.get<Queued>(QUEUED_KEY, {});
    const now = Date.now();
    const here = currentBodyId(document);
    const onScreen = readCurrentResources(document);
    const out: Record<string, PlanMark> = {};
    for (const [key, items] of Object.entries(plan)) {
      if (!items.length) continue;
      const id = Number(key);
      const body = snapshot?.bodies.find((b) => b.id === id);
      const stock = here === id && onScreen ? onScreen : body ? estimateResources(body, now) : null;
      // Resources waiting for levels queued in the game are not free for the plan.
      const have = stock ? lessReserved(stock, reservedFor(queued, id)) : null;
      const pending = pendingFor(sent, id, here === id ? now : (body?.resourcesAt ?? 0));
      const { state, lack } = planStatus(items, have, pending, now);
      out[key] = { state, lack, pending, items: planLines(items).map((l) => planLineText(l, t, locale)) };
    }
    return out;
  };
  /** What the whole account still misses for the plan, in MSU (resources on the way count as there). */
  const planGap = (): number | null => {
    const plan = store.get<Plan>(PLAN_KEY, {});
    const sent = store.get<Shipment[]>(SENT_KEY, []);
    const now = Date.now();
    const here = currentBodyId(document);
    const onScreen = readCurrentResources(document);
    const stock = (id: number) => {
      const body = snapshot?.bodies.find((b) => b.id === id);
      return here === id && onScreen ? onScreen : body ? estimateResources(body, now) : null;
    };
    const inFlight = { metal: 0, crystal: 0, deuterium: 0 };
    for (const key of Object.keys(plan)) {
      const id = Number(key);
      const p = pendingFor(sent, id, here === id ? now : (snapshot?.bodies.find((b) => b.id === id)?.resourcesAt ?? 0));
      inFlight.metal += p.metal;
      inFlight.crystal += p.crystal;
      inFlight.deuterium += p.deuterium;
    }
    // Queued levels still have their resources on the bodies: they count on the cost side too.
    const gap = accountGap(withQueued(plan, store.get<Queued>(QUEUED_KEY, {})), accountResources(snapshot?.bodies ?? [], stock, inFlight)).missing;
    return gap ? gap.metal + gap.crystal * 1.5 + gap.deuterium * 3 : null;
  };
  /** Redraws the inbox panels after a choice in the settings (set once the inbox is watched). */
  let refreshInbox: (() => void) | null = null;
  let refreshOrion: (() => void) | null = null;
  let refreshLists: (() => void) | undefined;
  let refreshSpyTable: (() => void) | null = null;
  let refreshFleet: (() => void) | null = null;
  // Planet menu facts the settings show (whether the side view fits, colonies); updated by the menu.
  let menuCtx = { colonies: '' };
  /** The stored settings changed under the page (a reset, an import): the menu follows, so its next choice does not write the old ones back. */
  const settingsAgain = () => {
    settings = loadMenuSettings(store);
    draw();
    drawDock?.();
    refreshInbox?.();
    refreshOrion?.();
    refreshFleet?.();
  };
  const openFutureSettings = (section?: Section) => {
    openSettings({
      doc: document,
      store,
      t,
      menu: {
        get settings() { return settings; },
        onChange: (next) => {
          settings = next;
          saveMenuSettings(store, next);
          draw();
        },
      },
      // Only the userscript: the browser updates the extension from its store.
      published: typeof GM_info === 'undefined' ? undefined : () => publishedVersion(guard),
      onDockChange: () => drawDock?.(),
      cardPreview,
      dockPreviews: () => journalPreviews?.() ?? null,
      theme: {
        current: theme,
        onPick: (id) => {
          theme = id;
          shared.set(THEME_KEY, id);
          applyTheme(document, id);
        },
      },
      backup: {
        onExport: () => downloadBackup(document, gm, Date.now()),
        // Another device's statistics joined in from its backup: nothing else of this device is touched.
        onImportStats: (text) => importBackup(gm, text, mergeStored, isStatsKey),
        onImport: (text) => {
          // OGLight's "Export data" file: converted into this universe's marks and positions.
          let json: unknown = null;
          try { json = JSON.parse(text); } catch { /* not JSON: importBackup says so */ }
          // Statistics join record by record: what this device logged is never replaced by the file's copy.
          if (!isOglightDb(json)) {
            const n = importBackup(gm, text, mergeStored);
            settingsAgain();
            return n;
          }
          const out = convertOglight(json, loadMarks(store.get<Partial<Marks> | null>(MARKS_KEY, null)), store.get<Positions>(POSITIONS_KEY, {}), Date.now());
          store.set(MARKS_KEY, out.marks);
          store.set(POSITIONS_KEY, out.positions);
          const days = convertOglightStats(json.stats ?? {}, store.get<Journal>(JOURNAL_KEY, {}));
          store.set(JOURNAL_KEY, days.journal);
          return t('settings.oglightDone', { players: out.players, seen: out.seen, exp: days.expeditions.toLocaleString(locale), raids: days.raids.toLocaleString(locale), days: days.days });
        },
      },
      reset: (kind) => {
        if (kind === 'stats') for (const key of RESET_STATS) noteErased(store, key, Date.now());
        for (const key of resetKeys(gm.keys(), namespace, kind)) gm.delete(key);
        settingsAgain();
        return t(`settings.resetDone.${kind}`);
      },
      notes: [menuCtx.colonies, snapshot ? t('toolbar.lastSync', { time: new Date(snapshot.fetchedAt).toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) }) : ''].filter(Boolean),
      onMailChange: () => refreshInbox?.(),
      onListsChange: () => refreshLists?.(),
      onOrionChange: () => refreshOrion?.(),
      sync: {
        state: () => loadSyncState(gm),
        start: (picked) => startSync({ guard, kv: gm, open: openAccount }, picked),
        accounts: () => describeAccounts(gm, openAccount).map((a) => ({ ...a, open: a.id === openAccount, synced: syncedAccount(gm, a.id) })),
        choose: (id, on) => chooseAccount(gm, id, on),
        off: () => partsOff(gm),
        choosePart: (part, on) => choosePart(gm, part, on),
        forget: (id) => forgetAccount(gm, id),
        join: (code) => joinSync({ guard, kv: gm, open: openAccount }, code),
        now: () => runSync({ guard, kv: gm, open: openAccount }, 'user-sync'),
        leave: (wipe) => leaveSync({ guard, kv: gm }, wipe),
        removed: () => removedAt(gm),
        restore: () => restoreRemoved(gm),
      },
      ostats: {
        available: guard.canReachOstatsSync,
        connected: () => osyncConnected(store),
        connectUrl: osyncConnectUrl(location.host, document.querySelector('meta[name="ogame-player-name"]')?.getAttribute('content') ?? ''),
        connect: (code) => osyncConnect({ guard, store, host: location.host }, code, {
          nick: document.querySelector('meta[name="ogame-player-name"]')?.getAttribute('content') ?? '',
          playerId: Number(document.querySelector('meta[name="ogame-player-id"]')?.getAttribute('content')) || 0,
        }),
        disconnect: () => osyncDisconnect({ guard, store, host: location.host }),
      },
      bodies: readPlanetList(document).flatMap((b) => [
        ...(b.planetId ? [{ id: b.planetId, name: b.name, coords: b.coords, moon: false }] : []),
        ...(b.moonId ? [{ id: b.moonId, name: b.name, coords: b.coords, moon: true }] : []),
      ]),
      onFleetChange: () => {
        refreshFleet?.();
        mountTouchBar(document, store, t);
      },
      section,
      rules: { bodies: readPlanetList(document).map(({ planetId, moonId, name, coords }) => ({ planetId, moonId, name, coords })), bodyId: currentId, locale },
      onHelp: (at) => startGuide(guide, at === 'sync' ? 'sync' : 'settings'),
      guide: (redraw) => guidePanel({ doc: document, t, store: guide.store, steps: firstSteps(), onStart: runGuide, redraw, onWelcome: () => {
        closeSettings(document);
        showWelcome({ ...guide, version: opened.version, onGuide: () => startWhenReady(guide, 'board'), onClose: () => {} });
      } }),
    });
    offerGuides(guide, ['settings']);
  };
  /** Relocations still to land, as the menu and the dashboard show them: the planet, its arrival (local clock), and whether an own fleet would break it off. */
  const moveViews = () => {
    if (!Object.keys(moves).length) return [];
    const list = readPlanetList(document);
    const fleets = store.get<Events | null>(EVENTS_KEY, null)?.list ?? [];
    return Object.entries(moves).flatMap(([id, move]) => {
      const entry = list.find((e) => String(e.planetId) === id);
      const endLocal = move.end - serverOffset;
      if (!entry || endLocal <= Date.now()) return [];
      return [{ planetId: Number(id), name: entry.name, coords: entry.coords, move, endLocal, clash: fleetsAfterMove(fleets, entry.coords, endLocal) }];
    });
  };
  /** The player's planets and moons as event-list places (`coords|p`, `coords|m`). */
  const ownPlaces = (entries = readPlanetList(document)) => new Set(entries.flatMap((e) => [...(e.planetId ? [`${e.coords}|p`] : []), ...(e.moonId ? [`${e.coords}|m`] : [])]));
  // The windows, opened from the planet menu, the dock and the Guide tab; each offers its guide the first time.
  const openDash = () => {
    openDashboard({
      doc: document,
      snapshot,
      entries: readPlanetList(document),
      score: store.get<Score | null>(SCORE_KEY, null),
      history: store.get<History>(HISTORY_KEY, []),
      bell: (r) => bellButton(document, store, t, r),
      moves: moveViews().map((v) => ({
        name: v.name,
        from: v.coords,
        to: v.move.to,
        end: v.endLocal,
        warn: v.clash ? t('move.clash') : v.move.problem,
        reminder: moveReminder(v.planetId, v.move, v.name, t, Date.now() + serverOffset),
      })),
      moveBell: (r) => moveBell(document, store, t, r, 'fut-bell'),
      queues,
      names: techNames,
      lfSlots,
      lfLevels: store.get<LfLevels | null>(LF_LEVELS_KEY, null),
      lfLocked: store.get<LfLocked>(LF_LOCKED_KEY, {}),
      seenLevels: store.get<Record<string, Record<string, number>>>(SEEN_LEVELS_KEY, {}),
      icons: techIcons(document, store),
      store,
      now: Date.now(),
      locale,
      t,
      onHelp: () => startGuide(guide, 'dashboard'),
    });
    offerGuides(guide, ['dashboard']);
  };
  const openPlan = (focus?: number) => {
    const id = currentBodyId(document);
    const resources = readCurrentResources(document);
    openPlanner({
      doc: document,
      store,
      entries: readPlanetList(document),
      snapshot,
      current: id && resources ? { id, resources } : null,
      now: Date.now(),
      locale,
      t,
      onChange: () => draw(),
      focus,
      href: location.href,
      navigate: (url) => location.assign(url),
      onHelp: () => startGuide(guide, 'planner'),
      seenLevels: store.get<Record<string, Record<string, number>>>(SEEN_LEVELS_KEY, {}),
    });
    offerGuides(guide, ['planner']);
  };
  const openJour = () => {
    openJournal({ doc: document, store, now: Date.now(), locale, t, onHelp: () => startGuide(guide, 'journal') });
    offerGuides(guide, ['journal']);
  };
  /** The first steps to set Future up, as the Guide tab lists them: done or not, and where «Mostrami» leads. */
  const firstSteps = () => {
    const onFleet = isFleetDispatch(document);
    const goTo = (id: GuideId) => {
      const url = guideUrl(location.href, id);
      if (url) location.assign(url);
    };
    return [
      { key: 'sync' as const, done: !!snapshot, show: () => (closeSettings(document), startGuide(guide, 'board', [4])) },
      { key: 'fleetsave' as const, done: Object.values(loadProfiles(store)).some((p) => p?.save), show: () => openFutureSettings('fleetsave') },
      {
        key: 'mainShip' as const,
        done: store.get<{ mainShip?: number }>(FLEET_SETTINGS_KEY, {}).mainShip !== undefined,
        show: () => (onFleet ? (closeSettings(document), startGuide(guide, 'fleet', [3])) : goTo('fleet')),
      },
      { key: 'plan' as const, done: planCount(store.get<Plan>(PLAN_KEY, {})) > 0, show: () => goTo('tech') },
      { key: 'journal' as const, done: Object.keys(store.get<Journal>(JOURNAL_KEY, {})).length > 0, show: () => goTo('messages') },
    ];
  };
  /** «Avvia» in the Guide tab: the guide here, its window opened first, or its page (the guide starts there). */
  const runGuide = (id: GuideId) => {
    if (id !== 'settings') closeSettings(document);
    const windows: Partial<Record<GuideId, () => void>> = {
      dashboard: openDash, planner: () => openPlan(), journal: openJour,
      targets: () => openSide(side, { player: null }), sync: () => openFutureSettings('sync'),
    };
    windows[id]?.();
    if (id === 'settings' || windows[id] || guideHere(document, id)) return startGuide(guide, id);
    const url = guideUrl(location.href, id);
    if (url) location.assign(url);
    else startGuide(guide, id);
  };
  /** Draws the dock under the game's menu (set once the targets side bar is ready, below). */
  let drawDock: (() => void) | null = null;
  /** The journal card's previews for the settings window: the day is read once for all of them. */
  let journalPreviews: (() => (show: DockShow) => HTMLElement) | null = null;
  const draw = () => {
    const entries = readPlanetList(document);
    renderPlanetMenu({
      doc: document,
      entries,
      snapshot,
      queues,
      visits: store.get<Visits>(VISITED_KEY, {}),
      flying: flyingTotal(store.get<Flights | null>(FLIGHTS_KEY, null), Date.now()),
      events: eventsByBody(store.get<Events | null>(EVENTS_KEY, null)?.list ?? [], Date.now(), ownPlaces(entries)),
      moves,
      gates: liveTimers(store.get<GateTimers>(GATE_KEY, {}), Date.now()),
      offset: serverOffset,
      moveClash: new Set(moveViews().filter((v) => v.clash).map((v) => String(v.planetId))),
      settings,
      now: Date.now(),
      locale,
      t,
      techName: (id) => techName(id, locale, techNames, t),
      onOpenSettings: (ctx) => {
        menuCtx = ctx;
        openFutureSettings();
      },
      onOpenDashboard: () => openDash(),
      planCount: planCount(store.get<Plan>(PLAN_KEY, {})),
      planGap: planGap(),
      planMarks: planMarks(),
      onOpenPlanner: (focus?: number) => openPlan(focus),
      // COMPLIANCE: runs only from the Sync button's click (reason 'user-sync', no cp).
      onSync: async () => {
        try {
          const [account, queue] = await Promise.allSettled([
            syncAccountOnUserClick(deps),
            syncQueuesOnUserClick({ guard, store, ids: bodyIds }),
            fetchLfBonuses({ guard, store }, 'user-sync'),
            fetchImportExport({ guard, store }, 'user-sync').then((state) => markMerchant(document, state)),
            syncEventsOnUserClick(eventDeps),
          ]);
          if (queue.status === 'fulfilled') queues = queue.value;
          if (account.status === 'rejected') {
            recordError('sync.account', account.reason);
            return false;
          }
          snapshot = account.value;
          draw();
          return true;
        } catch (error) {
          recordError('sync', error);
          return false;
        }
      },
    });
    // After the menu: the targets' line lives in the toolbar just drawn.
    drawDock?.();
  };
  const currentId = currentBodyId(document);
  holdTouchBar(true);
  const breathe = pacer(window);
  // Every part below mounts on its own (core/safely): one that fails on this page leaves the others working.
  safely('menu', () => {
    draw();
    // The game reloads the planet bar by itself now and then: draw the menu again when it does.
    watchPlanetBar(document, draw);
  });

  await breathe();
  const list = readPlanetList(document);

  // Keyboard, as in OGLight: I / O = previous / next planet (from a moon: previous / next moon).
  // A normal page change with cp, the same as clicking the planet list.
  if (currentId) safely('keys', () => {
    const go = (backwards: boolean) => {
      const id = nextBody(list, currentId, { backwards });
      if (id) location.assign(switchBodyUrl(location.href, id));
    };
    registerActions(document, store, t, {
      'planet.prev': () => go(true),
      'planet.next': () => go(false),
      // F: the fleet page, from any other (a normal page change, the same as the game's menu).
      ...(new URL(location.href).searchParams.get('component') === 'fleetdispatch' ? {} : { 'page.fleet': () => location.assign(fleetPageUrl(location.href)) }),
    });
    // Jump gate dialog: keeps the moon's gate reserve at home; its button opens this moon's Regole, where it is set.
    // Its reply to a jump also starts the recharge clock of both moons, shown in the planet list.
    watchJumpgate(document, store, currentId, t, () => openFutureSettings('bodies'), {
      levelOf: (id) => gateLevelInList(document, id) ?? (snapshot?.bodies.find((b) => b.id === id)?.levels['43'] || null),
      warSpeed: () => store.get<ServerData | null>(SERVER_DATA_KEY, null)?.speedFleetWar || Number(document.querySelector('meta[name="ogame-universe-speed-fleet-war"]')?.getAttribute('content')) || 1,
      onJump: () => draw(),
    });
  });

  // Building, research, shipyard and defence pages: cost panel and construction plan.
  if (currentId) safely('tech', () => {
    const techOptions = { quiet: () => isOrionPage(document) && store.get<string>(ORION_LOOK_KEY, 'always') === 'never', doc: document, store, bodyId: currentId, t, locale, have: () => readCurrentResources(document), energy: () => readCurrentEnergy(document), maxTemp: currentMaxTemperature(document), onPlanChange: () => draw(), metalPerDay: () => metalPerDay(snapshot),
      // Sensor Phalanx range: the Discoverer's bonus with its Kaelesh enhancement, and the galaxy's shape (no network call).
      phalanx: () => {
        const u = universeOf(document, store.get<ServerData | null>(SERVER_DATA_KEY, null));
        const discoverer = document.querySelector('meta[name="ogame-player-characterclass-id"]')?.getAttribute('content') === '3';
        return { bonus: discovererPhalanxBonus(discoverer, store.get<LfBonuses | null>(LF_BONUS_KEY, null)?.classBooster?.['3'] ?? 0), systems: u.systems, round: u.donutSystem };
      },
      // Research network: lab levels from the last sync (no network call here).
      labs: () => {
        const planets = (snapshot?.bodies ?? []).filter((b) => b.type === 'planet');
        const here = planets.find((b) => b.id === currentId);
        if (!snapshot || !here) return null;
        const lab = (b: { levels: Record<string, number> }) => b.levels[String(LAB)] ?? 0;
        return { here: lab(here), others: planets.filter((b) => b !== here).map(lab), irn: snapshot.researches[String(IRN)] ?? 0 };
      } };
    watchTechPages(techOptions);
    // Project Orion: the control centre's buildings come with their tab, after the page or in place of the
    // list the page opened with. Each new list is read like a technology page (names, levels, plan); the cost
    // panel is set up the first time. A list already there at load was read above. A new list is a new first
    // tile: the game may swap the whole list or only its tiles.
    if (isOrionPage(document)) {
      const firstTile = () => document.querySelector('#technologies .technology[data-technology]');
      let shown = firstTile();
      // watchTechPages above set itself up as soon as the list was there.
      let watching = !!document.querySelector('#technologies');
      new MutationObserver(() => {
        const tile = firstTile();
        if (!tile || tile === shown) return;
        shown = tile;
        const list = readTechList(document);
        if (learnTechNames(techNames, list)) store.set(TECH_NAMES_KEY, techNames);
        rememberLevels(list);
        if (watching) syncTechList(techOptions);
        else watchTechPages({ ...techOptions, late: true });
        watching = true;
      }).observe(document.body, { childList: true, subtree: true });
    }
  });

  // Targets side bar: stays open across pages as the player left it; M = next position of its list.
  const side = { doc: document, store, guard, t, locale, ptre: ptreDeps, onHelp: () => startGuide(guide, 'targets') };
  // Dock under the game's menu: journal and targets at a glance; redrawn with the planet menu.
  const journalDays = () => {
    const { rest, orion: harvests } = journalSplit(store, Date.now(), recentEntries(store, Date.now()));
    const prefs = dockJournal(store.get<unknown>(DOCK_JOURNAL_KEY, null));
    // Orion's events are valued only when the player counts them: the dock redraws on every page.
    const orion = prefs.sources.includes('orion') ? orionValues(document, store, locale, Date.now(), harvests) : [];
    const stats = (period: 'today' | 'yesterday') => sourceTotals(rest, orion, periodRange(period, Date.now()));
    return { today: stats('today'), yesterday: stats('yesterday'), prefs };
  };
  journalPreviews = () => {
    const journal = journalDays();
    return (show) => journalPreview({ doc: document, t, locale, journal }, show);
  };
  drawDock = () => {
    renderDock({
      doc: document,
      t,
      locale,
      journal: journalDays(),
      marks: loadMarks(store.get<Partial<Marks> | null>(MARKS_KEY, null)),
      targets: dockTargets(store.get(DOCK_TARGETS_KEY, 'top')),
      journalOn: store.get<boolean>(DOCK_JOURNAL_ON_KEY, true),
      onOpenJournal: () => openJour(),
      onOpenTargets: (view) => (view ? openSide(side, view) : toggleSide(side)),
    });
  };
  safely('dock', drawDock);
  whenQuiet(document, () => safely('dock', () => { if (checkRecent(store, window.sessionStorage, Date.now())) drawDock?.(); }));
  // Quick links in the game's footer, as OGLight adds its own (ostats.eu).
  safely('footer', () => addFooterLinks(document));
  // Own fleets in their mission's colour (event list, movement page); on the movement page the time a fleet would be home if recalled now.
  safely('movement', () => watchMovement(document, t));
  safely('fleet-lists', () => { refreshLists = watchLists(document, store, t); });
  // The game's ping next to its clock, from this page's own load timing (no request).
  safely('ping', () => showPing(document, t, locale));
  // The hour each running construction ends, beside the game's countdown (read from the page, no request).
  safely('queue-ends', () => watchQueueEnds(document, t, locale, clockOffset(document, Date.now())));
  // On the moving planet's overview: the arrival time beside the game's countdown, and the reminder bell.
  safely('planet-move', () => {
    if (seenMove?.move) decorateOverviewMove({ doc: document, store, t, locale, planetId: seenMove.planetId, move: seenMove.move, offset: serverOffset, name: document.querySelector('meta[name="ogame-planet-name"]')?.getAttribute('content') ?? '' });
  });
  safely('side', () => {
    onSideNavigate(highlightPosition);
    onSideFollow(() => rememberShown?.());
    // The first run of the version that reads the system from the rows: earlier readings are to be checked again.
    if (!store.get<number>(POSITIONS_SURE_KEY, 0)) store.set(POSITIONS_SURE_KEY, Date.now());
    restoreSide(side);
    registerActions(document, store, t, { 'targets.next': () => void nextInSide(document) });
    setTouchSettings(document, () => openFutureSettings());
  });
  const pageMeta = (name: string) => document.querySelector(`meta[name="${name}"]`)?.getAttribute('content') ?? '';

  // Manual reminders: due ones are shown on the page; bells on the game's event list.
  const reminders = { doc: document, store, t, locale, offset: clockOffset(document, Date.now()) };
  safely('reminders', () => {
    startReminders(reminders);
    watchEventList(reminders);
  });
  // Cargo of the fleets in flight, from the event list the game shows: counted in the account totals.
  safely('flights', () =>
    watchFlights(document, reminders.offset, (list) => {
      store.set(FLIGHTS_KEY, { readAt: Date.now(), list } satisfies Flights);
      draw();
    }),
  );
  // The same table, per planet and moon: enemies landing and own fleets follow what the player opened
  // (a DOM read, no call).
  // The spy table marks the targets the player's own attacks are flying to: it follows the same list.
  // Only the table is drawn again (stored data, no call): never the whole inbox, whose reading can talk to PTRE.
  // The account and the queues read on this page load, landed after Future drew, are taken in first (the event
  // list is read after them, in the same queue): one redraw for both.
  void bootLate?.then(() => {
    pageResources();
    pruneQueued();
  });
  void Promise.all([eventsLoad, bootLate]).then(() => {
    draw();
    refreshSpyTable?.();
  });
  safely('events', () =>
    watchPageEvents(document, reminders.offset, (list) => {
      store.set(EVENTS_KEY, { readAt: Date.now(), list } satisfies Events);
      draw();
      refreshSpyTable?.();
    }),
  );

  await breathe();
  // Project Orion: one-time copy of what the Orion Calculator userscript kept in this page's
  // localStorage (same origin, nothing leaves the browser), as Nicola chose; then its pages.
  if (!store.get<boolean>(ORION_IMPORTED_KEY, false)) {
    try {
      const read = (key: string): unknown => {
        const raw = window.localStorage.getItem(key);
        return raw ? (JSON.parse(raw) as unknown) : undefined;
      };
      const old = { archive: read('orionArchive.v1'), ledger: read('orionAddons.anomalies'), ignored: read('orionAddons.ignored') };
      if (old.archive || old.ledger || old.ignored) {
        const merged = importLegacy({ archive: loadArchive(store.get<OrionArchive | null>(ORION_ARCHIVE_KEY, null)), ledger: store.get<OrionLedger>(ORION_LEDGER_KEY, {}), ignored: store.get<OrionIgnored>(ORION_IGNORED_KEY, {}) }, old);
        store.set(ORION_ARCHIVE_KEY, merged.archive);
        store.set(ORION_LEDGER_KEY, merged.ledger);
        store.set(ORION_IGNORED_KEY, merged.ignored);
      }
      store.set(ORION_IMPORTED_KEY, true);
    } catch (error) {
      recordError('orion.import', error);
    }
  }
  // What changes the anomalies' yield, written down when it changes: from what this page and the last reading say.
  safely('orion-log', () => {
    const now = Date.now();
    const read: [LogField, number, number][] = [];
    const cls = Number(pageMeta('ogame-player-characterclass-id'));
    if (cls) read.push(['cls', now, cls]);
    const active = store.get<ActiveItems | null>(ITEMS_KEY, null);
    for (const [field, kind] of [['res', 'res'], ['ships', 'ships']] as const) {
      if (!active?.orion) continue;
      // When it was read, and again at each end that has passed since.
      for (const at of [active.at, ...active.orion.flatMap((i) => (i.kind === kind && i.until && i.until <= now ? [i.until] : []))]) read.push([field, at, orionItemBoost(active, kind, at)]);
    }
    const lf = store.get<LfBonuses | null>(LF_BONUS_KEY, null);
    if (lf?.classBooster) read.push(['boost', lf.at, lf.classBooster['2'] ?? 0]);
    const lab = snapshot ? labBonus(snapshot.bodies, LAB_RES) : null;
    if (snapshot && lab !== null) read.push(['lab', snapshot.fetchedAt, lab]);
    const scan = Math.max(0, ...(snapshot?.bodies ?? []).map((b) => b.levels['45'] ?? 0));
    if (snapshot && scan) read.push(['scan', snapshot.fetchedAt, scan]);
    const log = noteAccount(store.get<AccountLog>(LOG_KEY, {}), read);
    if (log) store.set(LOG_KEY, log);
  });
  if (isOrionPage(document)) safely('orion', () => {
    refreshOrion = watchOrion({
      doc: document, store, t, locale,
      // The waves' simulator links: the player's side as for the inbox reports (research from the last sync).
      sim: {
      server: pageMeta('ogame-universe').split('.')[0] ?? '',
      lang: pageMeta('ogame-ui-language') || pageMeta('ogame-language'),
        tool: () => simTool(store.get<string>(SIM_KEY, 'osims')),
        player: () => ({
          coords: '0:0:0',
        researches: snapshot?.researches ?? {},
        classId: Number(pageMeta('ogame-player-characterclass-id')) || 0,
        allianceClass: Number(pageMeta('ogame-allianceclass-id')) || 0,
        lf: store.get<LfBonuses | null>(LF_BONUS_KEY, null) ?? undefined,
        }),
      },
    });
  });

  // Event list and sensor phalanx: «Simula» in the fleet tooltips, seconds since the last scan.
  safely('fleet-sim', () => {
    const units = [...SHIPS, ...DEFENCES];
    watchFleetSim({
      doc: document, t,
      sim: {
        server: pageMeta('ogame-universe').split('.')[0] ?? '',
        lang: pageMeta('ogame-ui-language') || pageMeta('ogame-language'),
        tool: () => simTool(store.get<string>(SIM_KEY, 'osims')),
        player: () => ({
          coords: snapshot?.bodies.find((b) => b.id === currentId)?.coords ?? '0:0:0',
          researches: snapshot?.researches ?? {},
          classId: Number(pageMeta('ogame-player-characterclass-id')) || 0,
          allianceClass: Number(pageMeta('ogame-allianceclass-id')) || 0,
          lf: store.get<LfBonuses | null>(LF_BONUS_KEY, null) ?? undefined,
        }),
      },
      home: (coords, moon) => {
        const body = snapshot?.bodies.find((b) => b.coords === coords && (b.type === 'moon') === moon);
        if (!body) return null;
        const pick = (ids: readonly number[]) => Object.fromEntries(ids.map((id) => [String(id), body.levels[String(id)] ?? 0]));
        return { ships: pick(SHIPS), defence: pick(DEFENCES.filter((id) => id < 500)) };
      },
      // Names as the game writes them: learned on its pages, Future's own, English.
      names: () => {
        const learned = store.get<TechNames>(TECH_NAMES_KEY, {});
        const map = new Map<string, number>();
        for (const id of units) for (const name of [techName(id, locale, learned, t), techName(id, locale, {}, t), techName(id, 'en')]) map.set(foldName(name), id);
        return map;
      },
    });
  });

  // Highscore: gap to the player, days to catch up, rival star.
  if (isHighscorePage(document)) safely('highscore', () => watchHighscore({ doc: document, store, locale, t, guard }));

  // Inbox: a summary on each report; expedition reports go into the journal.
  // Future's own tab after the inbox's: what changed in each version.
  if (isMessagesPage(document)) safely('news', () => mountNewsTab({ doc: document, shared, t, locale, version: opened.version.split('+')[0] ?? '' }));
  if (isMessagesPage(document)) safely('messages', () => {
    const spy = {
      bases: (snapshot?.bodies ?? []).map((b) => ({ id: b.id, name: b.name, coords: b.coords, moon: b.type === 'moon' })),
        researches: snapshot?.researches ?? {},
        classId: Number(pageMeta('ogame-player-characterclass-id')) || 0,
        server: pageMeta('ogame-universe').split('.')[0] ?? '',
        lang: pageMeta('ogame-ui-language') || pageMeta('ogame-language'),
        allianceClass: Number(pageMeta('ogame-allianceclass-id')) || 0,
        lf: store.get<LfBonuses | null>(LF_BONUS_KEY, null),
      // The table shows the button only while a team key is saved (read on every draw): no key, nothing sent.
      ptre: (apiKey: string) => ptreSaveSpyReport(ptreDeps, apiKey),
      // OStats Sync, the alternative to PTRE (Settings › OStats): only where it can be reached (not the extension).
      ostats: guard.canReachOstatsSync ? (entry: SpyEntry) => osyncSendSpy({ guard, store, host: location.host }, entry) : undefined,
    };
    refreshInbox = watchMessages({
      doc: document, store, playerId: ownPlayerId(document), locale, t,
      // "Diario oggi" in the toolbar follows the reports as they are read.
      onJournal: () => draw(),
      // The reports just logged go to the player's other devices at once (Settings › Sync, after a code).
      onReport: () => void untilLeft(syncAfterReading({ guard, kv: gm, open: openAccount })),
      ptre: ptreDeps,
      spy,
    });
    refreshSpyTable = () => mountSpyPanel({ doc: document, store, t, locale, spy });
  });

  // Fleet page helpers: reserves and fleetsave, on the game's own form.
  if (isFleetDispatch(document) && currentId) safely('fleet', () => {
    const bodies = readPlanetList(document).map(({ planetId, moonId, name, coords }) => ({ planetId, moonId, name, coords }));
    const fleet = { doc: document, store, bodyId: currentId, bodies, t, locale, offset: eventDeps.offset, onOpenSettings: (s?: 'fleet' | 'bodies' | 'fleetsave') => openFutureSettings(s ?? 'fleet'),
      onHelp: (zone: keyof typeof FLEET_ZONES) => startGuide(guide, 'fleet', [FLEET_ZONES[zone]]) };
    renderFleetTools(fleet);
    refreshFleet = () => renderFleetTools(fleet);
  });

  // Galaxy view: system summary, marks, debris in MSU, targets and the scores card.
  if (isGalaxyPage(document)) safely('galaxy', () => {
    const ownPlanetIds = new Set(readPlanetList(document).flatMap((e) => (e.planetId ? [e.planetId] : [])));
    watchGalaxy({ doc: document, store, guard, ownPlanetIds, locale, t, ptre: ptreDeps, ostats: { guard, store, host: location.host }, onSystem: galaxyDrawn, onPlayer: (id) => openSide(side, { player: id }) });
    // Touch bar: the game's own galaxy arrows (the keyboard already moves them).
    const arrow = (key: string) => () => document.querySelector<HTMLElement>(`#galaxycomponent .galaxy_icons[onclick*="'${key}'"]`)?.click();
    registerActions(document, store, t, { 'galaxy.left': arrow('ArrowLeft'), 'galaxy.right': arrow('ArrowRight'), 'galaxy.down': arrow('ArrowDown'), 'galaxy.up': arrow('ArrowUp') });
  });

  holdTouchBar(false);
  await breathe();
  // Guides: the one the player asked for on another page (Guide tab), else the welcome of a new install (its
  // button starts the planet menu's guide), else the first-visit invites of what this page shows. Nothing
  // dims or blocks the page; a guide starts only from a click (modules/guide, modules/welcome).
  safely('guides', () => {
    const asked = guideFromUrl(location.href);
    const invites = () => offerGuides(guide, ['board', 'fleet', 'galaxy', 'targets', 'orion', 'messages', 'tech']);
    if (asked) {
      const clean = new URL(location.href);
      clean.searchParams.delete(GUIDE_PARAM);
      history.replaceState(history.state, '', clean.toString());
      startWhenReady(guide, asked);
    } else if (welcomeDue(guide.store)) {
      showWelcome({ ...guide, version: opened.version, onGuide: () => startWhenReady(guide, 'board'), onClose: invites });
    } else invites();
  });

  // Last: the sync of this page load, in the background. What it receives waits for the next page (applyInbox).
  if (endSyncPass) {
    const end = endSyncPass;
    void untilLeft(runSync({ guard, kv: gm, open: openAccount, background: true }, 'page-load')).finally(end);
  }
}

// What fails before the parts mount (storage, the account snapshot) is logged as Future's.
// One Future per page: with both the userscript and the extension installed, the first to start runs. The mark
// sits on the page, which both see (Tampermonkey's sandbox and the page do not share globals).
const start = () => {
  const root = document.documentElement;
  if (root.hasAttribute('data-future')) return;
  root.setAttribute('data-future', '');
  // On a phone the titles never show: a tap on one of Future's explains it.
  watchTapTips(document);
  watchHoverCards(document);
  void bootstrap().catch((error: unknown) => recordError('boot', error));
};
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start, { once: true });
} else {
  start();
}
