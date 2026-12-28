// Walks every guide of the tool to its end in the dev browser, on a computer and on a phone, as a player would: each
// step's title is noted, its bubble must be whole on screen, and a step that never shows is named. A guide skips a step
// whose control is not there, so nothing else would say it. `MAY_MISS`: steps that wait for something the account may
// not have. Only Future's own buttons are pressed (a window's «?», the bubble's «Next»).
// The plan, the targets and the journal are filled first, and what Future remembers is put back at the end.
//   node site/tours.mjs [guide ...] [--shots folder]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EL, openTab, sleep } from './browser.mjs';
import { fillJournal, fillPlan, fillTargets, putAllBack, putAside, quiet } from './stage.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const texts = JSON.parse(readFileSync(join(ROOT, '..', 'src', 'i18n', 'en.json'), 'utf8'));
const OVERVIEW = 'component=overview';
const FROM = {
  board: { page: OVERVIEW, url: true },
  fleet: { page: 'component=fleetdispatch', url: true },
  settings: { page: OVERVIEW, open: ['.fut-tool-settings', 'win:fut-settings-window .item[data-section="look"]'], help: 'win:fut-settings-window .close.help' },
  sync: { page: OVERVIEW, open: ['.fut-tool-settings', 'win:fut-settings-window .item[data-section="sync"]'], help: 'win:fut-settings-window .close.help' },
  dashboard: { page: OVERVIEW, open: ['.fut-toolbar > button.fut-cell@0'], help: 'win:fut-dashboard .close.help' },
  planner: { page: OVERVIEW, open: ['.fut-toolbar > button.fut-cell@1'], help: 'win:fut-planner .close.help' },
  journal: { page: OVERVIEW, open: ['[data-fut-dock="journal"] button.head'], help: 'win:fut-journal .close.help' },
  orion: { page: 'component=orion&tab=scanner', url: true },
  galaxy: { page: 'component=galaxy', url: true },
  targets: { page: OVERVIEW, open: ['[data-fut-dock="targets"] button.head'], help: 'win:fut-side .head > button.ib@0' },
  messages: { page: 'component=messages', url: true },
  tech: { page: 'component=supplies&openTech=1', url: true },
};
const MAY_MISS = {
  // The touch bar: only where fingers are used.
  board: { pc: [8] },
  fleet: { pc: [9] },
  // On a phone the list of sections comes alone, without a page beside it.
  settings: { phone: [1] },
  // The plan and the list are full here (stage.mjs): the step of the empty ones waits. A sync code turns two steps into two others.
  planner: { pc: [3], phone: [3] },
  targets: { pc: [1], phone: [1] },
  sync: { pc: [2, 3, 4, 5], phone: [2, 3, 4, 5] },
  // Without an anomaly found there is no card to explain.
  orion: { pc: [4, 5], phone: [4, 5] },
};
const DEVICES = { pc: { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }, phone: { width: 412, height: 860, deviceScaleFactor: 2, mobile: true } };

const args = process.argv.slice(2);
const at = args.indexOf('--shots');
const shots = at < 0 ? null : args.splice(at, 2)[1];
if (shots) mkdirSync(shots, { recursive: true });
const guides = Object.keys(FROM).filter((g) => !args.length || args.includes(g));
const left = [...new Set(Object.keys(texts).map((k) => /^tour\.(\w+)\.\d+$/.exec(k)?.[1]).filter(Boolean))].filter((g) => !FROM[g]);
if (left.length) throw new Error(`no way in for: ${left.join(', ')}`);

const b = await openTab();
const { send, ev, goto } = b;
const press = (spec) => ev(`(() => { const el = (${EL})(${JSON.stringify(spec)}); el?.click(); return !!el; })()`);
const until = async (expr, ms = 9000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) if (await ev(expr)) return true; return false; };
const LOOK = `(() => {
  const card = document.getElementById('fut-tour')?.shadowRoot?.querySelector('.card');
  if (!card) return null;
  const r = card.getBoundingClientRect(), v = visualViewport;
  const over = Math.max(v.offsetLeft - r.left, v.offsetTop - r.top, r.right - v.offsetLeft - v.width, r.bottom - v.offsetTop - v.height);
  return { title: card.querySelector('h3').textContent, over: Math.round(over) };
})()`;
const before = await putAside(b);
const faults = [];
let walked = 0;
try {
  await quiet(b);
  if (guides.includes('planner')) await fillPlan(b);
  if (guides.some((g) => ['targets', 'galaxy'].includes(g))) await fillTargets(b);
  if (guides.includes('journal')) await fillJournal(b);
  for (const [device, metrics] of Object.entries(DEVICES)) {
    await send('Emulation.setDeviceMetricsOverride', metrics);
    await send('Emulation.setTouchEmulationEnabled', { enabled: device === 'phone' });
    for (const id of guides) {
      const { page, url, open = [], help } = FROM[id];
      await goto(`/game/index.php?page=ingame&${page}${url ? `&futguide=${id}` : ''}`);
      if (!url) {
        await until(`!!document.querySelector('.fut-toolbar')`);
        // A bar left open stays open across pages: its button would close it.
        const there = await ev(`(() => !!(${EL})(${JSON.stringify(help)}))()`);
        for (const spec of there ? [] : open) if (!(await until(`(() => !!(${EL})(${JSON.stringify(spec)}))()`)) || !(await press(spec))) { faults.push(`${id} ${device}: nothing at ${spec}`); break; } else await sleep(700);
        if (!(await until(`(() => !!(${EL})(${JSON.stringify(help)}))()`, 3000)) || !(await press(help))) { faults.push(`${id} ${device}: no «?» at ${help}`); continue; }
      }
      if (!(await until(`!!${LOOK}`, 12000))) { faults.push(`${id} ${device}: the guide did not start`); continue; }
      const seen = [];
      for (let n = 0; n < 20; n++) {
        await sleep(350);
        const now = await ev(LOOK);
        if (!now) break;
        seen.push(now.title);
        walked++;
        if (now.over > 1) faults.push(`${id} ${device}: «${now.title}» runs ${now.over}px off the screen`);
        if (shots) writeFileSync(join(shots, `${id}-${device}-${n}.png`), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
        await ev(`document.getElementById('fut-tour').shadowRoot.querySelector('.b.primary').click()`);
      }
      if (await ev(LOOK)) faults.push(`${id} ${device}: no end after 20 steps`);
      const all = [];
      for (let n = 0; texts[`tour.${id}.${n}`]; n++) all.push(texts[`tour.${id}.${n}`].split('|')[0]);
      const missed = all.map((title, n) => [title, n]).filter(([title]) => !seen.includes(title));
      for (const [title, n] of missed) if (!MAY_MISS[id]?.[device]?.includes(n)) faults.push(`${id} ${device}: step ${n} «${title}» never shows`);
      console.log(`${id} ${device}: ${seen.length} of ${all.length}${missed.length ? ` (not here: ${missed.map(([title]) => title).join(', ')})` : ''}`);
    }
  }
} finally {
  await send('Emulation.clearDeviceMetricsOverride');
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await putAllBack(b, before);
  b.close();
}
console.log(faults.length ? `\n${faults.join('\n')}` : `\n${walked} steps walked, no fault`);
process.exitCode = faults.length ? 1 : 0;
