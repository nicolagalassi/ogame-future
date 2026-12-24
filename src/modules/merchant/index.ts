/**
 * The Merchant's entry in the game's menu is outlined and turns light blue while today's import/export offer is
 * still to be used, as OGLight does (Nicola).
 *
 * GRAY AREA: requires ToolDev approval before publishing — see AGENTS.md §3. §1.7 protects the Merchant
 * menu item from being hidden, moved, resized, faded or swapped: it keeps its place, size, words and click. Only
 * paint is added over it: the label's cyan with a soft glow, an outline inside its edge and a light tint
 * (Nicola, 2026-12-24: more visible, set apart from the other entries), through a class on <body> and Future's own
 * stylesheet (the item itself is never written to). No motion.
 * Precedent: OGLight colours it (Nicola, 2026-11-23; recorded in docs/OGLIGHT-RULES.md, not verified in
 * OGLight's source).
 */
import type { ImportExportState } from '../../data/import-export';

export const MERCHANT_CLASS = 'fut-ie-open';
const STYLE_ID = 'fut-merchant-style';
/** The Merchant in the game's left menu (the selector OGame Infinity uses; untested on this server). */
const MERCHANT = '.menubutton[data-ipi-hint="ipiToolbarTrader"]';
const on = (rest: string) => ['#menuTable', '#leftMenu'].map((menu) => `body.${MERCHANT_CLASS} ${menu} ${MERCHANT}${rest}`).join(', ');
/** Paint only (colour, outline, inner shadow): nothing here takes room, so no menu entry moves by a pixel. */
export const MERCHANT_CSS = `
${on('')} { --ie: #4FE3FF; border-radius: 5px; box-shadow: inset 0 0 0 40px color-mix(in srgb, var(--ie) 18%, transparent); }
${on(':not(:focus-visible)')} { outline: 2px solid var(--ie); outline-offset: -3px; }
${on(' .textlabel')} { color: var(--ie) !important; text-shadow: 0 0 4px color-mix(in srgb, var(--ie) 65%, transparent), 0 0 9px color-mix(in srgb, var(--ie) 35%, transparent); }`;

export const isTraderPage = (href: string): boolean => /[?&]component=trader/i.test(href);

/** Lights the Merchant's label when the offer is waiting; leaves it as the game draws it otherwise. */
export function markMerchant(doc: Document, state: ImportExportState | null): void {
  if (!doc.getElementById(STYLE_ID)) {
    const style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = MERCHANT_CSS;
    doc.head.append(style);
  }
  doc.body.classList.toggle(MERCHANT_CLASS, state?.available === true);
}
