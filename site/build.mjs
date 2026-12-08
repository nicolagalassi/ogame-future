// Builds the presentation site into site/dist: one page per language from site/content.mjs, plus the files
// in site/public. No dependencies: `node site/build.mjs`. Deployed as Cloudflare Worker static assets
// (site/wrangler.jsonc), never by this script.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LINKS, en, it } from './content.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = join(ROOT, 'dist');
const ORIGIN = 'https://future.ovalue.net';

/** Pixel sizes of the screenshots in public/img, so the page reserves their space before they load. */
const IMG = {
  dashboard: [1121, 1102], menu: [230, 818], planner: [793, 704], scrap: [1120, 751], journal: [860, 1114],
  fleet: [664, 702], orion: [860, 1163], 'reserve-settings': [880, 760], galaxy: [1800, 914],
  'theme-plancia': [1119, 515], 'theme-rame': [1119, 515], 'theme-nebula': [1119, 515], 'theme-neon': [1119, 515],
};
/** Narrow crops of each screenshot's focal zone, shown on phones instead of the whole window shrunk down. */
const PHONE = {
  dashboard: [772, 330], planner: [553, 263], fleet: [370, 259], scrap: [553, 525], journal: [832, 385], orion: [832, 385],
  'reserve-settings': [660, 440], galaxy: [385, 760],
  'theme-plancia': [790, 515], 'theme-rame': [790, 515], 'theme-nebula': [790, 515], 'theme-neon': [790, 515],
};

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
  const tag = `<img src="/img/${name}.webp" width="${w}" height="${h}" alt="${esc(alt)}" ${eager ? 'fetchpriority="high"' : ''} decoding="async">`;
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
  return `<div class="stores"><span class="stores-label">${esc(t.hero.stores)}</span>${store('Chrome', LINKS.chrome)}${store('Firefox', LINKS.firefox)}</div>`;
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

  return `<!DOCTYPE html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t.title)}</title>
<meta name="description" content="${esc(t.description)}">
<meta name="theme-color" content="#0A101A">
<link rel="canonical" href="${ORIGIN}${t.path}">
<link rel="alternate" hreflang="${t.lang}" href="${ORIGIN}${t.path}">
<link rel="alternate" hreflang="${other.lang}" href="${ORIGIN}${other.path}">
<link rel="alternate" hreflang="x-default" href="${ORIGIN}/">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(t.title)}">
<meta property="og:description" content="${esc(t.description)}">
<meta property="og:url" content="${ORIGIN}${t.path}">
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
<a class="skip" href="#main">${t.lang === 'it' ? 'Vai al contenuto' : 'Skip to content'}</a>
<header class="top">
  <a class="top-brand" href="${t.path}"><img src="/img/mark.png" width="305" height="200" alt=""><span>Future</span></a>
  <nav aria-label="${t.lang === 'it' ? 'Sezioni' : 'Sections'}">
    <a href="#features">${esc(t.nav.features)}</a>
    <a href="#rules">${esc(t.nav.rules)}</a>
    <a href="#privacy">${esc(t.nav.privacy)}</a>
    <a href="#faq">${esc(t.nav.faq)}</a>
  </nav>
  <a class="top-lang" href="${other.path}" hreflang="${other.lang}" lang="${other.lang}">${esc(t.nav.other)}</a>
  <a class="btn btn-sm" href="#install">${esc(t.nav.install_cta)}</a>
</header>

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

<footer class="foot">
  <nav aria-label="${t.lang === 'it' ? 'Collegamenti' : 'Links'}">
    <a href="${LINKS.github}">${esc(t.footer.github)}</a>
    <a href="${LINKS.issues}">${esc(t.footer.issues)}</a>
    <a href="${LINKS.privacy}">${esc(t.footer.privacy)}</a>
    <a href="${LINKS.licence}">${esc(t.footer.licence)}</a>
    <a href="${other.path}" hreflang="${other.lang}" lang="${other.lang}">${esc(t.nav.other)}</a>
  </nav>
  <p>${esc(t.footer.legal)} ${esc(t.footer.credit)}</p>
</footer>
</body>
</html>
`;
}

function notFound() {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Not found · Future for OGame</title><link rel="icon" href="/img/icon-64.png"><link rel="stylesheet" href="/site.css"></head>
<body>${orbit()}<main class="lost"><img src="/img/lockup.webp" width="855" height="220" alt="Future for OGame"><h1>This page is not on the chart.</h1><p><a class="btn" href="/">Back to Future</a> <a class="link" href="/it/">Torna a Future</a></p></main></body></html>
`;
}

rmSync(OUT, { recursive: true, force: true });
// Provenance sidecars (img/*.json, impeccable embed-prompt) stay in the repo and are not served.
cpSync(join(ROOT, 'public'), OUT, { recursive: true, filter: (src) => !src.endsWith('.webp.json') });
writeFileSync(join(OUT, 'index.html'), page(en, it));
mkdirSync(join(OUT, 'it'), { recursive: true });
writeFileSync(join(OUT, 'it', 'index.html'), page(it, en));
writeFileSync(join(OUT, '404.html'), notFound());
writeFileSync(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${ORIGIN}/sitemap.xml\n`);
writeFileSync(
  join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${ORIGIN}/</loc></url>\n  <url><loc>${ORIGIN}/it/</loc></url>\n</urlset>\n`,
);
console.log('site built:', OUT);
