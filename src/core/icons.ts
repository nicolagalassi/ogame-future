/**
 * Small drawn icons shared by every Future surface (one stroke, one weight), instead of
 * text glyphs such as × ✓ ☾ whose look depends on the font.
 */
const PATHS = {
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  moon: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>',
  eye: '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  eyeOff: '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/><path d="M4 4l16 16"/>',
  warn: '<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5M12 17.2v.3"/>',
  farm: '<path d="M4 20.5V10l8-5.5 8 5.5v10.5z"/><path d="M9.5 20.5v-6h5v6"/>',
  user: '<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5c.8-4 3.8-6 7.5-6s6.7 2 7.5 6"/>',
  swap: '<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/>',
  flag: '<path d="M5.5 21V4M5.5 4.5h11l-2.5 4 2.5 4h-11"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  target: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  up: '<path d="M12 19V5.5M6 11.5l6-6 6 6"/>',
  cup: '<path d="M5 9.5h11.5v5a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5z"/><path d="M16.5 11h1a2.3 2.3 0 0 1 0 4.6h-1.2M8.5 3.5v2.5M13 3.5v2.5"/>',
  back: '<path d="M19 12H5.5M11 5.5L4.5 12l6.5 6.5"/>',
  pen: '<path d="M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19z"/><path d="M13.5 7l3.5 3.5"/>',
  chart: '<path d="M4 20.5h16"/><path d="M7 17v-5M12 17V6.5M17 17v-8"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  planet: '<circle cx="12" cy="12" r="6"/><path d="M3 15.5c2.5 1.6 15.5-3.5 18-7"/>',
  fleet: '<path d="M12 2.8c3.3 2.5 4.8 5.6 4.8 9.2v5H7.2v-5c0-3.6 1.5-6.7 4.8-9.2z"/><path d="M7.2 12.5L3.8 16v3.5l3.4-2M16.8 12.5l3.4 3.5v3.5l-3.4-2M12 20v1.2"/><circle cx="12" cy="10.5" r="1.3" fill="currentColor"/>',
  info: '<circle cx="12" cy="12" r="8.8"/><path d="M12 11.2v5M12 7.6v.2"/>',
  home: '<path d="M3 11.5L12 4l9 7.5"/><path d="M6 9.5V20h12V9.5"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="1.5"/><path d="M15.5 8.5V5.5a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3"/>',
  note: '<path d="M5 4h14v11l-5 5H5z"/><path d="M14 20v-5h5M8.5 9h7M8.5 12.5h4"/>',
  chevron: '<path d="M6 9.5l6 6 6-6"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  next: '<path d="M4.5 12h14M13 5.5l6.5 6.5-6.5 6.5"/>',
  shield: '<path d="M12 3l7 3v5c0 4.4-3 8-7 10-4-2-7-5.6-7-10V6z"/>',
  sword: '<path d="M19.5 4.5L9 15M19.5 4.5V9M19.5 4.5H15"/><path d="M6.5 12.5l5 5M8 16l-3.5 3.5"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
  upload: '<path d="M12 15.5V4.5M7.5 9L12 4.5 16.5 9"/><path d="M4.5 15v4.5h15V15"/>',
  more: '<path d="M5.5 12h.01M12 12h.01M18.5 12h.01" stroke-width="3.2"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z"/>',
  link: '<path d="M10 14a4.2 4.2 0 0 0 6 0l3-3a4.2 4.2 0 0 0-6-6l-1.2 1.2"/><path d="M14 10a4.2 4.2 0 0 0-6 0l-3 3a4.2 4.2 0 0 0 6 6l1.2-1.2"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.4 9.3a2.7 2.7 0 1 1 3.7 2.5c-.7.3-1.1.9-1.1 1.6v.5M12 16.9v.2"/>',
  // Expedition outcomes (inbox, beside the outcome word).
  alien: '<path d="M12 3.5c4.4 0 7.5 2.9 7.5 7 0 4.8-4.3 10-7.5 10s-7.5-5.2-7.5-10c0-4.1 3.1-7 7.5-7z"/><path d="M7.6 11.2l3 1.6M16.4 11.2l-3 1.6"/>',
  pirate: '<path d="M5.5 11a6.5 6.5 0 0 1 13 0v3.2l-2 1.3V19h-9v-3.5l-2-1.3z"/><path d="M9.5 11.5h.01M14.5 11.5h.01" stroke-width="3"/><path d="M10.5 19v-2M13.5 19v-2"/>',
  crate: '<path d="M4 7.8L12 4l8 3.8v8.4L12 20l-8-3.8z"/><path d="M4 7.8l8 3.8 8-3.8M12 11.6V20"/>',
  trader: '<path d="M5 8.5h14l-1.3 11.5H6.3z"/><path d="M9 8.5V7a3 3 0 0 1 6 0v1.5"/>',
  vortex: '<path d="M12 12a1.8 1.8 0 0 1 3.6 0 3.6 3.6 0 0 1-7.2 0 5.4 5.4 0 0 1 10.8 0 7.2 7.2 0 0 1-14.4 0"/>',
  empty: '<circle cx="12" cy="12" r="7.5"/><path d="M6.7 17.3L17.3 6.7"/>',
  rewind: '<path d="M11.5 6l-6 6 6 6M19 6l-6 6 6 6"/>',
  helix: '<path d="M8 3.5c0 5.5 8 5.5 8 8.5s-8 3-8 8.5M16 3.5c0 5.5-8 5.5-8 8.5s8 3 8 8.5M9.3 7.5h5.4M9.3 16.5h5.4"/>',
  gem: '<path d="M7.5 4.5h9l4 4.5L12 20 3.5 9z"/><path d="M3.5 9h17M9.5 9L12 20l2.5-11"/>',
  // The other reports (inbox, beside the report's word).
  blade: '<path d="M19.5 4.5l-.8 4.2-8.2 8.2-3.4-3.4 8.2-8.2z"/><path d="M5.5 13l5.5 5.5M8.2 15.8l-3.7 3.7"/>',
  deliver: '<path d="M12 4v10M7.5 9.5L12 14l4.5-4.5"/><path d="M4.5 15v4.5h15V15"/>',
  recycle: '<path d="M19.5 12a7.5 7.5 0 0 1-13 5.1M4.5 12a7.5 7.5 0 0 1 13-5.1"/><path d="M17.5 3.5v3.4h-3.4M6.5 20.5v-3.4h3.4"/>',
  orbit: '<ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(-25 12 12)"/><circle cx="12" cy="12" r="2.8"/>',
} as const;

export type IconName = keyof typeof PATHS;

/** Each drawing is parsed once per page, then copied: a page of reports shows hundreds of the same few. */
const parsed = new WeakMap<Document, Map<string, SVGSVGElement>>();
export function svgOnce(doc: Document, key: string, build: () => SVGSVGElement): SVGSVGElement {
  let known = parsed.get(doc);
  if (!known) parsed.set(doc, (known = new Map()));
  let svg = known.get(key);
  if (!svg) known.set(key, (svg = build()));
  return svg.cloneNode(true) as SVGSVGElement;
}

export function icon(doc: Document, name: IconName, size = 14, cls = 'fut-ico'): SVGSVGElement {
  return svgOnce(doc, `${name} ${size} ${cls}`, () => drawIcon(doc, name, size, cls));
}

function drawIcon(doc: Document, name: IconName, size: number, cls: string): SVGSVGElement {
  const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2.2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', cls);
  svg.innerHTML = PATHS[name];
  return svg;
}
