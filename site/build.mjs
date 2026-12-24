// Builds the presentation site into site/dist: one page per language from site/content.mjs, plus the files
// in site/public. No dependencies: `node site/build.mjs`. Deployed as Cloudflare Worker static assets
// (site/wrangler.jsonc), never by this script.
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LINKS, en, it } from './content.mjs';
import { FILMS } from './films.mjs';
import { SCENES } from './scenes.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = join(ROOT, 'dist');
const ORIGIN = 'https://future.ovalue.net';

/** The tool's own strings: the guide page reads its guides (tour.*) from them, so site and tool say the same. */
const I18N = {
  en: JSON.parse(readFileSync(join(ROOT, '..', 'src', 'i18n', 'en.json'), 'utf8')),
  it: JSON.parse(readFileSync(join(ROOT, '..', 'src', 'i18n', 'it.json'), 'utf8')),
};
/** Scans measured by site/capture.mjs: shot size in CSS pixels and each point as % of the shot. */
const SCANS = JSON.parse(readFileSync(join(ROOT, 'scans.json'), 'utf8'));
/** Films shot by site/film.mjs: size, length and when each caption starts, on a computer and on a phone. */
const SHOT = JSON.parse(readFileSync(join(ROOT, 'films.json'), 'utf8'));
/** Guide steps that only make sense beside a lit element in the game (welcome card, hand-over, closing card). */
const SKIP = { board: [0, 9], fleet: [10] };
/**
 * Site-only patches to guide lines written beside a lit element ("this mark", "here"): [key, from, to]. Each `from`
 * must still be in the tool's text, or the build stops, so the site never drifts from the tool unnoticed.
 */
const PATCH = {
  en: [
    ['tour.tech.0', 'Adds this building to the Plan', 'Adds the building you picked to the Plan'],
    ['tour.fleet.2', 'a tap opens it', 'a click opens it'],
    ['tour.fleet.3', 'Tap this mark on the cargo ship you use most', 'Click the mark on the cargo ship you use most'],
    ['tour.fleet.4', 'What never leaves here', 'What never leaves the planet or moon you are on'],
    ['tour.fleet.5', 'Skip planet (or Skip moon): the round skips it.', '«Skip planet» (or «Skip moon») leaves the one you are on out of the round.'],
    ['tour.fleet.7', "everything to this planet's moon", 'everything to the moon of the planet you are on'],
    ['tour.fleet.8', 'Here Future says what it prepared or what is missing.', 'The line under the mission buttons says what Future prepared or what is missing.'],
    ['tour.settings.2', 'tap a row', 'click a row'],
  ],
  it: [
    ['tour.tech.0', 'Aggiunge questa costruzione al Piano', 'Aggiunge al Piano la costruzione scelta'],
    ['tour.fleet.2', 'un tocco la apre', 'un clic la apre'],
    ['tour.fleet.3', 'Tocca questo simbolo sul cargo che usi di più', 'Fai clic sul simbolo del cargo che usi di più'],
    ['tour.fleet.4', 'Cosa non parte mai da qui', 'Cosa non parte mai dal pianeta o dalla luna in cui sei'],
    ['tour.fleet.5', 'Salta pianeta (o Salta luna): il giro lo salta.', '«Salta pianeta» (o «Salta luna») toglie dal giro quello in cui sei.'],
    ['tour.fleet.7', 'tutto verso la luna di questo pianeta', 'tutto verso la luna del pianeta in cui sei'],
    ['tour.fleet.8', 'Qui Future dice cosa ha preparato o cosa manca.', 'La riga sotto i pulsanti delle missioni dice cosa ha preparato Future o cosa manca.'],
    ['tour.settings.2', 'tocca una riga', 'fai clic su una riga'],
  ],
};
for (const [lang, rows] of Object.entries(PATCH)) {
  for (const [key, from, to] of rows) {
    if (!I18N[lang][key]?.includes(from)) throw new Error(`guide patch out of date: ${lang} ${key} no longer says «${from}»`);
    I18N[lang][key] = I18N[lang][key].replace(from, to);
  }
}
/** Steps whose later lines talk to the player inside the tour: only their first paragraph is kept. */
const FIRST_LINE = { fleet: [0] };

/** Pixel sizes of the home's screenshots, so the page reserves their space before they load: whole, and the part a phone shows. */
const HOME = JSON.parse(readFileSync(join(ROOT, 'home.json'), 'utf8'));
// The journal's photo is older and stays (scenes.mjs, HOME).
const IMG = { journal: [860, 1114], ...Object.fromEntries(Object.entries(HOME).map(([k, v]) => [k, v.size])) };
const PHONE = { journal: [832, 385], ...Object.fromEntries(Object.entries(HOME).filter(([, v]) => v.phone).map(([k, v]) => [k, v.phone])) };

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const ICON = {
  install: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14"/></svg>',
  out: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h10v10M19 5 6 18"/></svg>',
  plus: '<svg class="ic ic-plus" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
};

/** The brand's orbit chart (the banner's polar grid): rings and spokes around a centre below the left edge. */
function orbit() {
  const cx = -260, cy = 1500;
  const rings = Array.from({ length: 11 }, (_, i) => `<circle cx="${cx}" cy="${cy}" r="${380 + i * 290}"/>`).join('');
  const spokes = Array.from({ length: 16 }, (_, i) => {
    const a = (-88 + i * 6) * (Math.PI / 180);
    return `<line x1="${cx}" y1="${cy}" x2="${(cx + Math.cos(a) * 4000).toFixed(0)}" y2="${(cy + Math.sin(a) * 4000).toFixed(0)}"/>`;
  }).join('');
  return `<div class="orbit" aria-hidden="true"><svg viewBox="0 0 1440 900" preserveAspectRatio="xMinYMax slice"><g class="orbit-g">${rings}${spokes}</g></svg></div>`;
}

function img(name, alt, { eager = false } = {}) {
  const [w, h] = IMG[name];
  const tag = `<img src="/img/${name}.webp" width="${w}" height="${h}" alt="${esc(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
  if (!PHONE[name]) return tag;
  const [pw, ph] = PHONE[name];
  return `<picture><source media="(max-width: 700px)" srcset="/img/${name}-m.webp" width="${pw}" height="${ph}">${tag}</picture>`;
}

function shots(t, ch) {
  if (ch.shots.length === 1) {
    const s = ch.shots[0];
    return `<figure class="shot shot-${s.img}"><a href="/img/${s.img}.webp" title="${esc(t.open_full)}">${img(s.img, s.alt)}</a></figure>`;
  }
  const tabs = ch.shots
    .map((s, i) => `<button type="button" role="tab" id="tab-${ch.id}-${i}" aria-controls="panel-${ch.id}-${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(s.tab)}</button>`)
    .join('');
  const panels = ch.shots
    .map((s, i) => `<figure class="shot shot-${s.img}" role="tabpanel" id="panel-${ch.id}-${i}" aria-labelledby="tab-${ch.id}-${i}"${i ? ' hidden' : ''}><a href="/img/${s.img}.webp" title="${esc(t.open_full)}">${img(s.img, s.alt)}</a></figure>`)
    .join('');
  return `<div class="tabs" role="tablist" aria-label="${esc(t.tabs_label)}">${tabs}</div><div class="panels">${panels}</div>`;
}

function storeRow(t) {
  const store = (name, url) =>
    url
      ? `<a class="store" href="${url}">${name}${ICON.out}</a>`
      : `<span class="store is-pending">${name}<em>${esc(t.hero.review)}</em></span>`;
  // Stores already open come first, the ones still in review after.
  const stores = [['Chrome', LINKS.chrome], ['Firefox', LINKS.firefox]].sort(([, a], [, b]) => Number(!a) - Number(!b));
  return `<div class="stores"><span class="stores-label">${esc(t.hero.stores)}</span>${stores.map(([n, u]) => store(n, u)).join('')}</div>`;
}

function page(t, other) {
  const chapters = t.chapters
    .map(
      (ch) => `
    <section class="chapter ch-${ch.id}" id="${ch.id}" aria-labelledby="h-${ch.id}">
      <div class="ch-copy">
        <h2 id="h-${ch.id}">${esc(ch.h2)}</h2>
        <p>${esc(ch.text)}</p>
      </div>
      <div class="ch-media">${shots(t, ch)}</div>
    </section>`,
    )
    .join('');

  return `${head(t, other, { path: t.path, otherPath: other.path, title: t.title, description: t.description })}
${header(t, other, '', other.path)}
<main id="main">
  <section class="hero" aria-labelledby="h-hero">
    <div class="hero-copy">
      <img class="lockup" src="/img/lockup.webp" width="855" height="220" alt="Future for OGame">
      <h1 id="h-hero">${esc(t.hero.h1)}</h1>
      <p class="lede">${esc(t.hero.lede)}</p>
      <div class="get">
        <a class="btn" href="${LINKS.greasyfork}">${ICON.install}${esc(t.hero.cta)}</a>
        <p class="get-note">${esc(t.hero.cta_note)}</p>
      </div>
    </div>
    <figure class="hero-shot">${img('dashboard', t.hero.shot_alt, { eager: true })}</figure>
    ${storeRow(t)}
  </section>

  <div id="features" class="chapters">${chapters}
  </div>

  <section class="rules" id="rules" aria-labelledby="h-rules">
    <div class="sec-head"><h2 id="h-rules">${esc(t.rules.h2)}</h2><p>${esc(t.rules.lede)}</p></div>
    <dl class="rule-list">${t.rules.items.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>
  </section>

  <section class="privacy" id="privacy" aria-labelledby="h-privacy">
    <div class="sec-head"><h2 id="h-privacy">${esc(t.privacy.h2)}</h2><p>${esc(t.privacy.text)}</p></div>
    <div class="privacy-calls">
      <p>${esc(t.privacy.optional)}</p>
      <dl>${t.privacy.items.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>
      <a class="link" href="${LINKS.privacy}">${esc(t.privacy.link)}${ICON.out}</a>
    </div>
  </section>

  <section class="install" id="install" aria-labelledby="h-install">
    <h2 id="h-install">${esc(t.install.h2)}</h2>
    <ol class="steps">${t.install.steps.map(([a, b]) => `<li><strong>${esc(a)}</strong><span>${esc(b)}</span></li>`).join('')}</ol>
    <div class="install-get">
      <a class="btn" href="${LINKS.greasyfork}">${ICON.install}${esc(t.hero.cta)}</a>
      <a class="link" href="${LINKS.tampermonkey}">${esc(t.install.tm)}${ICON.out}</a>
      <a class="link" href="${t.guide.path}">${esc(t.guide.link)}</a>
    </div>
    <div class="install-ext">
      <h3>${esc(t.install.ext_h)}</h3>
      <p>${esc(t.install.ext)}</p>
      ${storeRow(t)}
    </div>
  </section>

  <section class="faq" id="faq" aria-labelledby="h-faq">
    <h2 id="h-faq">${esc(t.faq.h2)}</h2>
    <div class="faq-list">${t.faq.items.map(([q, a]) => `<details><summary>${esc(q)}${ICON.plus}</summary><p>${esc(a)}</p></details>`).join('')}</div>
  </section>

  <section class="close" aria-labelledby="h-close">
    <img class="close-mark" src="/img/mark.png" width="305" height="200" alt="">
    <h2 id="h-close">${esc(t.close.h2)}</h2>
    <p>${esc(t.close.text)}</p>
    <div class="close-get">
      <a class="btn" href="${LINKS.greasyfork}">${ICON.install}${esc(t.hero.cta)}</a>
      <a class="link" href="${LINKS.kofi}">${esc(t.close.kofi)}${ICON.out}</a>
    </div>
  </section>
</main>

${footer(t, other.path)}`;
}


/** <head> of every page; `meta` holds the page's own path, its other-language path, title and description. */
function head(t, other, meta) {
  return `<!DOCTYPE html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(meta.title)}</title>
<meta name="description" content="${esc(meta.description)}">
<meta name="theme-color" content="#0A101A">
<link rel="canonical" href="${ORIGIN}${meta.path}">
<link rel="alternate" hreflang="${t.lang}" href="${ORIGIN}${meta.path}">
<link rel="alternate" hreflang="${other.lang}" href="${ORIGIN}${meta.otherPath}">
<link rel="alternate" hreflang="x-default" href="${ORIGIN}${t.lang === 'en' ? meta.path : meta.otherPath}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(meta.title)}">
<meta property="og:description" content="${esc(meta.description)}">
<meta property="og:url" content="${ORIGIN}${meta.path}">
<meta property="og:image" content="${ORIGIN}/img/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/img/icon-64.png" sizes="64x64">
<link rel="apple-touch-icon" href="/img/icon-180.png">
<link rel="preload" href="/fonts/barlow-semi-condensed-600.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/site.css">
<script src="/site.js" defer></script>
</head>
<body>
${orbit()}
<a class="skip" href="#main">${t.lang === 'it' ? 'Vai al contenuto' : 'Skip to content'}</a>`;
}

/** Top bar. `base` is '' on the home page and the home path elsewhere, so section links lead home. */
function header(t, other, base, otherPath, current = '') {
  const cur = (id) => (current === id ? ' aria-current="page"' : '');
  return `<header class="top">
  <a class="top-brand" href="${t.path}" aria-label="Future"><img src="/img/mark.png" width="305" height="200" alt=""><span>Future</span></a>
  <nav aria-label="${t.lang === 'it' ? 'Sezioni' : 'Sections'}">
    <a href="${base}#features">${esc(t.nav.features)}</a>
    <a href="${t.guide.path}"${cur('guide')}>${esc(t.nav.guide)}</a>
    <a href="${base}#rules">${esc(t.nav.rules)}</a>
    <a href="${base}#privacy">${esc(t.nav.privacy)}</a>
    <a href="${base}#faq">${esc(t.nav.faq)}</a>
  </nav>
  <a class="top-lang" href="${otherPath}" hreflang="${other.lang}" lang="${other.lang}">${esc(t.nav.other)}</a>
  <a class="btn btn-sm" href="${base}#install">${esc(t.nav.install_cta)}</a>
</header>`;
}

function footer(t, otherPath) {
  return `<footer class="foot">
  <nav aria-label="${t.lang === 'it' ? 'Collegamenti' : 'Links'}">
    <a href="${t.guide.path}">${esc(t.nav.guide)}</a>
    <a href="${LINKS.github}">${esc(t.footer.github)}</a>
    <a href="${LINKS.issues}">${esc(t.footer.issues)}</a>
    <a href="${LINKS.privacy}">${esc(t.footer.privacy)}</a>
    <a href="${LINKS.licence}">${esc(t.footer.licence)}</a>
    <a href="${otherPath}" hreflang="${t.lang === 'it' ? 'en' : 'it'}" lang="${t.lang === 'it' ? 'en' : 'it'}">${esc(t.nav.other)}</a>
  </nav>
  <p>${esc(t.footer.legal)} ${esc(t.footer.credit)}</p>
</footer>
</body>
</html>
`;
}

/** One guide of the tool as { n, title, paras } rows, read from its tour.<id>.<n> strings ("Title|Text"). */
function tourSteps(lang, id) {
  const dict = I18N[lang];
  const rows = [];
  for (let n = 0; dict[`tour.${id}.${n}`] !== undefined; n++) {
    if (SKIP[id]?.includes(n)) continue;
    const [raw, text = ''] = dict[`tour.${id}.${n}`].split('|');
    // The tour numbers the Fleet setup («1 · Fleet settings»); on the page every guide's rows read alike.
    const title = raw.replace(/^\d+ · /, '');
    const paras = text.split('\n').filter(Boolean);
    rows.push({ n, title, paras: FIRST_LINE[id]?.includes(n) ? paras.slice(0, 1) : paras });
  }
  return rows;
}

/** A setting that tunes a point, as the settings page names it: «Settings › section › label» and its explanation. */
function tip(lang, [label, hint, section]) {
  const dict = I18N[lang];
  for (const key of [label, hint, section]) if (dict[key] === undefined) throw new Error(`scan tip: ${lang} has no ${key}`);
  return `<p class="g-tip"><span>${esc(dict['tour.name.settings'])} › ${esc(dict[section])} › ${esc(dict[label])}</span> ${esc(dict[hint])}</p>`;
}

/**
 * A string of the tool for a point of a scan: a missing key or a {placeholder} left unfilled stops the build.
 * `params` fills a string that has them with a sample value (a speed of 50%), as the tool would.
 */
function word(lang, key, params = {}) {
  const raw = I18N[lang][key];
  if (raw === undefined) throw new Error(`scan: ${lang} has no ${key}`);
  const v = raw.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m));
  if (/\{\w+\}/.test(v)) throw new Error(`scan: ${lang} ${key} has a {placeholder}`);
  return v;
}

/**
 * The points of a scene: its section's guide steps (tour.<id>.<n>) unless `tour: false`, then its extra points.
 * Points with a marker come first; a step the shot could not show (no touch bar on a desktop) goes last, unnumbered
 * on the shot but complete in the list.
 */
function scanItems(t, scene, steps) {
  const scan = SCANS[scene.id];
  const tour = scene.tour === false ? [] : steps.map((st) => ({ ...st, at: scan.points[st.n], tips: scene.points?.[st.n]?.tips ?? [], mark: scene.points?.[st.n]?.mark }));
  const extra = (scene.extra ?? []).map((x, i) => ({
    title: word(t.lang, x.title),
    paras: x.text.map((k) => (Array.isArray(k) ? word(t.lang, k[0], k[1]) : word(t.lang, k))),
    at: scan.points[`x${i + 1}`],
    tips: x.tips ?? [],
    mark: x.mark,
  }));
  const all = [...tour, ...extra];
  return [...all.filter((it) => it.at), ...all.filter((it) => !it.at)].map((it, i) => ({ ...it, num: i + 1 }));
}

/**
 * One scan: the shot with one marker per point it measured, and the full list of points (complete without
 * JavaScript). site.js turns it live: a marker or a list title selects its point. `sub`: a further scan of the
 * section, under its own h3.
 */
function scanBlock(t, scene, items, alt, sub, hint = true) {
  const g = t.guide;
  const scan = SCANS[scene.id];
  const hx = sub ? 'h4' : 'h3';
  const markers = items
    .filter((it) => it.at)
    .map((it) => `<button type="button" class="hs" data-p="${it.num}" data-r="${it.at.join(',')}"${it.mark ? ` data-mark="${it.mark}"` : ''} aria-label="${esc(`${it.num} · ${it.title}`)}" aria-controls="${scene.id}-p${it.num}">${it.num}</button>`)
    .join('');
  const list = items
    .map(
      (it) => `<li id="${scene.id}-p${it.num}" data-p="${it.num}"${it.at ? '' : ' class="is-off"'}>
        <${hx}><button type="button" class="scan-pick" data-p="${it.num}"${it.at ? '' : ' disabled'}><span class="scan-num">${it.at ? it.num : '·'}</span>${esc(it.title)}</button></${hx}>
        <div class="scan-text">${it.paras.map((p) => `<p>${esc(p)}</p>`).join('')}${it.tips.map((tp) => tip(t.lang, tp)).join('')}</div>
      </li>`,
    )
    .join('');
  return `${sub ? `
      <h3 class="scan-sub" id="${scene.id}">${esc(sub)}</h3>` : ''}
      <div class="scan" data-of="${esc(g.scan.of)}" data-prev="${esc(g.scan.prev)}" data-next="${esc(g.scan.next)}" data-close="${esc(g.scan.close)}">
${hint ? `        <p class="scan-hint">${esc(g.scan.hint)}</p>
` : ''}        <div class="scan-shot">
          <div class="scan-frame">
            <div class="scan-stage">
              <img src="/img/scan-${scene.id}.webp" width="${scan.w}" height="${scan.h}" alt="${esc(`${alt}.`)}" loading="lazy" decoding="async">
              <div class="scan-dim" aria-hidden="true"><div class="scan-focus"></div></div>
              ${markers}
            </div>
          </div>
        </div>
        <ol class="scan-list">${list}</ol>
      </div>`;
}

/**
 * One film: its first frame as a still (all there is without JavaScript or with less motion asked for) and its
 * captions. site.js puts the video over the still when it comes into view, at the still's own size: nothing moves.
 */
function filmBlock(t, film) {
  const f = t.guide.film;
  const text = f.texts[film.id];
  const { pc, phone } = SHOT[film.id];
  const keys = Object.keys(pc.chapters);
  if (keys.join() !== Object.keys(text.steps).join() || keys.join() !== Object.keys(phone.chapters).join()) throw new Error(`film ${film.id}: ${t.lang} captions and film do not match`);
  const src = (d) => `/film/${film.id}-${d}`;
  const steps = keys
    .map((k) => `<li data-pc="${pc.chapters[k]}" data-phone="${phone.chapters[k]}"><button type="button" class="film-pick" disabled>${esc(text.steps[k][0])}</button><p>${esc(text.steps[k][1])}</p></li>`)
    .join('');
  return `
      <div class="film${pc.h > pc.w ? ' film-tall' : ''}" id="film-${film.id}" data-pc="${src('pc')}.mp4" data-phone="${src('phone')}.mp4" data-play="${esc(f.play)}" data-pause="${esc(f.pause)}">
        <h3 class="film-title">${esc(text.title)}</h3>
        <p class="film-lede">${esc(text.lede)}</p>
        <div class="film-shot">
          <picture>
            <source media="(max-width: 760px)" srcset="${src('phone')}.webp" width="${phone.w}" height="${phone.h}">
            <img src="${src('pc')}.webp" width="${pc.w}" height="${pc.h}" alt="${esc(text.alt)}" loading="lazy" decoding="async">
          </picture>
        </div>
        <ol class="film-steps">${steps}</ol>
      </div>`;
}

function guidePage(t, other) {
  const g = t.guide;
  const dict = I18N[t.lang];
  const name = (id) => g.sections.find((sec) => sec.id === id)?.title ?? dict[`tour.name.${id}`];
  const first = ['sync', 'fleetsave', 'mainShip', 'plan', 'journal'];
  const toc = [['first', g.first], ...g.sections.map((sec) => [sec.id, name(sec.id)])]
    .map(([id, label]) => `<li><a href="#${id}">${esc(label)}</a></li>`)
    .join('');
  const sections = g.sections
    .map((sec) => {
      const steps = tourSteps(t.lang, sec.id);
      // A first step named like the section ("The Fleet page", "Dashboard") is its introduction, not a row.
      const title0 = steps[0]?.title.toLowerCase() ?? '';
      const intro = title0.includes(name(sec.id).toLowerCase()) ? steps.shift().paras : [];
      const scenes = SCENES.filter((sc) => sc.guide === sec.id && SCANS[sc.id]);
      const main = scenes.find((sc) => sc.tour !== false);
      const films = FILMS.filter((x) => x.guide === sec.id && SHOT[x.id]).map((x) => filmBlock(t, x)).join('');
      let body;
      if (main) body = scanBlock(t, main, scanItems(t, main, steps), name(sec.id));
      else {
        const rows = steps
          .map(({ title, paras }) => `<div><dt>${esc(title)}</dt><dd>${paras.map((p) => `<p>${esc(p)}</p>`).join('')}</dd></div>`)
          .join('');
        body = rows ? `
      <dl class="g-steps">${rows}</dl>` : '';
        if (sec.img && !scenes.length)
          body += `<figure class="shot g-shot shot-${sec.img}"><a href="/img/${sec.img}.webp" title="${esc(t.open_full)}">${img(sec.img, `${name(sec.id)}.`)}</a></figure>`;
      }
      // Further scans of the section (the planet card, the scrap merchant): their own title, their own points.
      // How to use a scan is said once per section, on its first one.
      for (const [i, sc] of scenes.filter((x) => x.tour === false).entries()) {
        const sub = sc.heading?.[t.lang] ?? (sc.title ? word(t.lang, sc.title) : '');
        body += scanBlock(t, sc, scanItems(t, sc, steps), sub || name(sec.id), sub, !main && i === 0);
      }
      return `
    <section class="g-sec" id="${sec.id}" aria-labelledby="h-${sec.id}">
      <h2 id="h-${sec.id}">${esc(name(sec.id))}</h2>
      <p class="g-where"><span>${esc(g.where)}</span> ${esc(sec.where)}</p>${intro.map((p) => `<p class="g-intro">${esc(p)}</p>`).join('')}${films}${body}
    </section>`;
    })
    .join('');
  return `${head(t, other, { path: g.path, otherPath: other.guide.path, title: g.title, description: g.description })}
${header(t, other, t.path, other.guide.path, 'guide')}

<main id="main" class="guide">
  <header class="g-head">
    <h1>${esc(g.h1)}</h1>
    <p>${esc(g.lede)}</p>
  </header>
  <nav class="g-toc" aria-label="${esc(g.toc)}"><ol>${toc}</ol></nav>
  <div class="g-body">
    <section class="g-sec" id="first" aria-labelledby="h-first">
      <h2 id="h-first">${esc(g.first)}</h2>
      <p class="g-where">${esc(g.first_lede)}</p>
      <ol class="g-first">${first.map((k) => `<li><strong>${esc(dict[`tour.step.${k}`])}</strong><span>${esc(dict[`tour.step.${k}Hint`])}</span></li>`).join('')}</ol>
    </section>${sections}
  </div>
</main>

${footer(t, other.guide.path)}`;
}

function notFound() {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Not found · Future for OGame</title><link rel="icon" href="/img/icon-64.png"><link rel="stylesheet" href="/site.css"></head>
<body>${orbit()}<main class="lost"><img src="/img/lockup.webp" width="855" height="220" alt="Future for OGame"><h1>This page is not on the chart.</h1><p><a class="btn" href="/">Back to Future</a> <a class="link" href="/it/">Torna a Future</a></p></main></body></html>
`;
}

rmSync(OUT, { recursive: true, force: true });
// Provenance sidecars (img/*.json, impeccable embed-prompt) stay in the repo and are not served.
cpSync(join(ROOT, 'public'), OUT, { recursive: true, filter: (src) => !src.endsWith('.webp.json') });
/** Every image, film, style and script is asked for with its own fingerprint: a new one never waits for old copies to expire. */
const stamp = (html) => html.replace(/(["\s])(\/(?:img|film)\/[\w.-]+|\/site\.(?:css|js))(?=["\s])/g, (_, before, path) => `${before}${path}?v=${createHash('sha256').update(readFileSync(join(OUT, path))).digest('hex').slice(0, 10)}`);
writeFileSync(join(OUT, 'index.html'), stamp(page(en, it)));
mkdirSync(join(OUT, 'it'), { recursive: true });
writeFileSync(join(OUT, 'it', 'index.html'), stamp(page(it, en)));
for (const [t, other] of [[en, it], [it, en]]) {
  mkdirSync(join(OUT, t.guide.path), { recursive: true });
  writeFileSync(join(OUT, t.guide.path, 'index.html'), stamp(guidePage(t, other)));
}
writeFileSync(join(OUT, '404.html'), stamp(notFound()));
writeFileSync(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${ORIGIN}/sitemap.xml\n`);
writeFileSync(
  join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${ORIGIN}/</loc></url>\n  <url><loc>${ORIGIN}/it/</loc></url>\n  <url><loc>${ORIGIN}${en.guide.path}</loc></url>\n  <url><loc>${ORIGIN}${it.guide.path}</loc></url>\n</urlset>\n`,
);
console.log('site built:', OUT);
