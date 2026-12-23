// Future for OGame, presentation site: screenshot tabs and the top bar's edge. Nothing is loaded or sent.

for (const list of document.querySelectorAll('[role="tablist"]')) {
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  const select = (tab, focus) => {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    }
    if (focus) tab.focus();
  };
  list.addEventListener('click', (e) => {
    const tab = e.target.closest('[role="tab"]');
    if (tab) select(tab, false);
  });
  list.addEventListener('keydown', (e) => {
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    select(tabs[(next + tabs.length) % tabs.length], true);
  });
}

const bar = document.querySelector('.top');
if (bar) {
  const edge = () => bar.classList.toggle('is-scrolled', window.scrollY > 8);
  edge();
  window.addEventListener('scroll', edge, { passive: true });
}

// Guide page: the contents list marks the section being read (the last one whose top has passed the bar).
const toc = document.querySelector('.g-toc');
if (toc) {
  const links = [...toc.querySelectorAll('a')];
  const secs = links.map((a) => document.getElementById(a.hash.slice(1)));
  let queued = false;
  const mark = () => {
    queued = false;
    let at = 0;
    secs.forEach((sec, i) => { if (sec && sec.getBoundingClientRect().top < 160) at = i; });
    links.forEach((a, i) => (i === at ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  };
  mark();
  window.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(mark); } }, { passive: true });
}

// Guide scans: a marker or a list title picks its point; the shot dims around it and a card tells what it does.
const ICONS = {
  prev: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  next: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  close: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
};
const wide = window.matchMedia('(min-width: 761px)');
const still = window.matchMedia('(prefers-reduced-motion: reduce)');
for (const scan of document.querySelectorAll('.scan')) {
  const shot = scan.querySelector('.scan-shot');
  const frame = scan.querySelector('.scan-frame');
  const stage = scan.querySelector('.scan-stage');
  const focus = scan.querySelector('.scan-focus');
  const markers = [...scan.querySelectorAll('.hs')];
  const order = markers.map((m) => m.dataset.p);
  const rect = (p) => scan.querySelector(`.hs[data-p="${p}"]`).dataset.r.split(',').map(Number);
  // The shot at most at its own size (CSS pixels of the game); on a phone wider than the screen, and panned.
  const natural = Number(stage.querySelector('img').getAttribute('width'));
  shot.style.maxWidth = `${natural}px`;
  const fit = () => { stage.style.width = wide.matches ? '' : `${natural < 600 ? natural : Math.round(Math.max(600, natural * 0.9))}px`; };
  fit();
  for (const m of markers) {
    const [x, y, w, h] = m.dataset.r.split(',').map(Number);
    // On a small element (an icon, a 20px mark) the number would cover it: it sits centred just above it, or
    // beside it where the rows are tight (`mark: 'left'` or `'right'` in scenes.mjs).
    const small = (w / 100) * natural < 48;
    if (m.dataset.mark === 'left' || m.dataset.mark === 'right') {
      m.style.left = m.dataset.mark === 'left' ? `calc(${x}% - 18px)` : `calc(${x + w}% + 14px)`;
      m.style.top = `calc(${y + h / 2}% - 2px)`;
    } else {
      m.style.left = small ? `calc(${x + w / 2}% - 2px)` : `${x}%`;
      m.style.top = small ? `calc(${y}% - 16px)` : `${y}%`;
    }
    m.setAttribute('aria-pressed', 'false');
  }
  const card = document.createElement('div');
  card.className = 'scan-card';
  card.hidden = true;
  card.setAttribute('role', 'region');
  card.setAttribute('aria-live', 'polite');
  shot.append(card);
  let current = null;
  let tour = 0;
  const stop = () => { clearTimeout(tour); tour = -1; };

  const button = (cls, label, icon, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.setAttribute('aria-label', label);
    b.innerHTML = icon;
    b.addEventListener('click', fn);
    return b;
  };

  const place = ([x, y, w, h]) => {
    if (!wide.matches) {
      card.style.left = card.style.top = '';
      const sw = stage.offsetWidth;
      frame.scrollTo({ left: ((x + w / 2) / 100) * sw - frame.clientWidth / 2, behavior: still.matches ? 'auto' : 'smooth' });
      return;
    }
    const sw = stage.offsetWidth, sh = stage.offsetHeight, cw = card.offsetWidth, gap = 16;
    let L = (x / 100) * sw, T = (y / 100) * sh, R = ((x + w) / 100) * sw, B = ((y + h) / 100) * sh;
    // A number set beside its element (`mark: 'left'|'right'`) is part of what the card must leave in view.
    const own = current && scan.querySelector(`.hs[data-p="${current}"]`);
    if (own) {
      const m = own.getBoundingClientRect(), s = stage.getBoundingClientRect();
      L = Math.min(L, m.left - s.left); R = Math.max(R, m.right - s.left);
      T = Math.min(T, m.top - s.top); B = Math.max(B, m.bottom - s.top);
    }
    // A narrow shot (a side bar, 388px) leaves the column free on its right: the card may sit there.
    const room = Math.max(sw, shot.parentElement.getBoundingClientRect().right - shot.getBoundingClientRect().left);
    const ch = card.offsetHeight;
    let left, top;
    if (R + gap + cw <= room) { left = R + gap; top = Math.max(0, Math.min(T, sh - ch)); }
    else if (L - gap - cw >= 0) { left = L - gap - cw; top = Math.max(0, Math.min(T, sh - ch)); }
    else {
      // A wide element: under it, else over it; never on it. With no room either way it stays under, past the
      // shot's bottom edge (over the list, which says the same).
      left = Math.min(Math.max(L, 0), sw - cw);
      top = B + gap + ch <= sh || T - gap - ch < 0 ? B + gap : T - gap - ch;
    }
    card.style.left = `${left}px`;
    card.style.top = `${top}px`;
  };

  const pick = (p, from) => {
    if (from !== 'tour') stop();
    if (p === null || p === current) {
      current = null;
      scan.classList.remove('has-pick');
      card.hidden = true;
      for (const m of markers) m.setAttribute('aria-pressed', 'false');
      for (const li of scan.querySelectorAll('.scan-list li')) li.classList.remove('is-on');
      return;
    }
    current = p;
    const r = rect(p);
    const item = scan.querySelector(`.scan-list li[data-p="${p}"]`);
    focus.style.left = `${r[0]}%`;
    focus.style.top = `${r[1]}%`;
    focus.style.width = `${r[2]}%`;
    focus.style.height = `${r[3]}%`;
    scan.classList.add('has-pick');
    for (const m of markers) m.setAttribute('aria-pressed', String(m.dataset.p === p));
    for (const li of scan.querySelectorAll('.scan-list li')) li.classList.toggle('is-on', li === item);
    const i = order.indexOf(p);
    card.replaceChildren();
    const count = document.createElement('p');
    count.className = 'scan-count';
    count.textContent = `${p} ${scan.dataset.of} ${order.length}`;
    const title = document.createElement('h4');
    title.textContent = item.querySelector('.scan-pick').lastChild.textContent;
    const nav = document.createElement('div');
    nav.className = 'scan-nav';
    const prev = button('scan-prev', scan.dataset.prev, ICONS.prev, () => pick(order[i - 1], 'nav'));
    const next = button('scan-next', scan.dataset.next, ICONS.next, () => pick(order[i + 1], 'nav'));
    prev.disabled = i === 0;
    next.disabled = i === order.length - 1;
    nav.append(prev, next, button('scan-x', scan.dataset.close, ICONS.close, () => { pick(null); scan.querySelector(`.hs[data-p="${p}"]`).focus(); }));
    card.append(count, title, ...item.querySelector('.scan-text').cloneNode(true).childNodes, nav);
    // On a phone the card would push the page down by itself: there the points only light up, one after the other.
    card.hidden = from === 'tour' && !wide.matches;
    // Read out only what the reader asked for.
    card.setAttribute('aria-live', from === 'tour' ? 'off' : 'polite');
    place(r);
    if (from === 'nav') card.querySelector(i + 1 < order.length ? '.scan-next' : '.scan-prev').focus();
    if (from === 'list' && shot.getBoundingClientRect().top < 0) shot.scrollIntoView({ block: 'start', behavior: still.matches ? 'auto' : 'smooth' });
  };

  for (const m of markers) m.addEventListener('click', () => pick(m.dataset.p, 'marker'));
  for (const b of scan.querySelectorAll('.scan-pick:not(:disabled)')) b.addEventListener('click', () => pick(b.dataset.p, 'list'));
  scan.addEventListener('keydown', (e) => { if (e.key === 'Escape' && current) { const p = current; pick(null); scan.querySelector(`.hs[data-p="${p}"]`).focus(); } });
  // The points introduce themselves once, one at a time, while the shot is in view; the first touch, click or key
  // on it stops them. Never with less motion asked for.
  if (order.length > 1 && !still.matches) {
    let i = 0;
    const step = () => {
      if (tour === -1) return;
      if (i === order.length) { pick(null, 'tour'); tour = -1; see.disconnect(); return; }
      pick(order[i++], 'tour');
      const words = scan.querySelector(`.scan-list li[data-p="${current}"]`).textContent.trim().split(/\s+/).length;
      tour = setTimeout(step, wide.matches ? Math.min(7000, 1800 + words * 160) : 1800);
    };
    const see = new IntersectionObserver(([e]) => {
      if (tour === -1) { see.disconnect(); return; }
      clearTimeout(tour);
      if (e.isIntersecting) tour = setTimeout(step, 600);
    }, { threshold: 0.6 });
    see.observe(shot);
    for (const type of ['pointerdown', 'keydown', 'focusin']) scan.addEventListener(type, stop);
  }
  wide.addEventListener('change', () => { fit(); if (current) place(rect(current)); });
  window.addEventListener('resize', () => current && wide.matches && place(rect(current)));
  scan.classList.add('is-live');
}

// Guide films: loaded and played only while in view, never with sound. Asked for less motion, or to save data, the
// still stays until the player presses play. A film that cannot play leaves the still: nothing is lost.
const PLAY = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>';
const PAUSE = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>';
for (const film of document.querySelectorAll('.film')) {
  const shot = film.querySelector('.film-shot');
  const steps = [...film.querySelectorAll('.film-steps li')];
  let video = null;
  let wanted = !still.matches && !navigator.connection?.saveData;
  let inView = false;
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'film-toggle';
  const face = () => {
    const on = !!video && !video.paused;
    toggle.innerHTML = on ? PAUSE : PLAY;
    toggle.setAttribute('aria-label', on ? film.dataset.pause : film.dataset.play);
  };
  const starts = () => steps.map((li) => Number(wide.matches ? li.dataset.pc : li.dataset.phone));
  const mark = () => {
    const at = video?.currentTime ?? 0;
    const from = starts();
    const now = from.findLastIndex((s) => at >= s - 0.05);
    steps.forEach((li, i) => {
      const end = from[i + 1] ?? video?.duration ?? from[i] + 1;
      li.classList.toggle('is-on', i === Math.max(0, now));
      li.style.setProperty('--done', String(i < now ? 1 : i > now ? 0 : Math.min(1, Math.max(0, (at - from[i]) / (end - from[i])))));
    });
  };
  const run = () => { mark(); if (video && !video.paused) requestAnimationFrame(run); };
  const load = () => {
    if (video) return;
    video = document.createElement('video');
    // Muted as an attribute too: some browsers let only that one start by itself.
    for (const a of ['muted', 'loop', 'playsinline']) video.setAttribute(a, '');
    video.muted = true;
    video.setAttribute('aria-hidden', 'true');
    video.tabIndex = -1;
    video.src = `/film/${film.id.slice(5)}-${wide.matches ? 'pc' : 'phone'}.mp4`;
    video.addEventListener('playing', () => { video.classList.add('is-on'); face(); run(); });
    video.addEventListener('pause', face);
    shot.insertBefore(video, toggle);
  };
  const play = () => { load(); video.play().catch(() => face()); };
  const drop = () => { video?.pause(); video?.remove(); video = null; mark(); face(); };
  toggle.addEventListener('click', () => {
    wanted = !video || video.paused;
    if (wanted) play(); else video.pause();
  });
  steps.forEach((li, i) => {
    const b = li.querySelector('.film-pick');
    b.disabled = false;
    b.addEventListener('click', () => {
      wanted = true;
      load();
      const go = () => { video.currentTime = starts()[i] + 0.01; play(); };
      if (video.readyState) go(); else video.addEventListener('loadedmetadata', go, { once: true });
    });
  });
  new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    if (inView && wanted) play(); else video?.pause();
  }, { threshold: 0.35 }).observe(shot);
  // Another width, another film (a computer's or a phone's).
  wide.addEventListener('change', () => { drop(); if (inView && wanted) play(); });
  shot.append(toggle);
  film.classList.add('is-live');
  mark();
  face();
}
