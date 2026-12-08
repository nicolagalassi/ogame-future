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
