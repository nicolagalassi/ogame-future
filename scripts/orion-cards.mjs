// Orion cards as the game writes them (scanner_result and missions tab, 13.2.2), filled with whatever a mission can
// give: for scripts/bench.mjs cards. Never part of Future.

const WORDS = {
  it: { locale: 'it-IT', level: 'Livello', head: ['Livello', 'Destinazione', 'Durata', 'Ondate', 'Distanza', 'Tipo', 'Costi della ricompensa'], combat: 'Battaglia', delivery: 'Consegna', rewards: 'Possibili ricompense', briefing: 'Briefing sulle missioni', go: 'Ricerca', wave: 'Ondata', none: 'Nessuna ricompensa', hours: 'h', name: 'Salvataggio Forme di vita', ready: ['Prossima ondata', 'Rimuovi', 'Apparse'], send: 'Invia flotta', collect: 'Non ci sono ricompense disponibili' },
  en: { locale: 'en-GB', level: 'Level', head: ['Level', 'Target', 'Duration', 'Waves', 'Distance', 'Type', 'Reward Costs'], combat: 'Combat', delivery: 'Delivery', rewards: 'Possible Rewards', briefing: 'Mission Briefing', go: 'Investigate', wave: 'Wave', none: 'No rewards', hours: 'h', name: 'Lifeform Rescue', ready: ['Next wave', 'Removal', 'Spawned'], send: 'Send fleet', collect: 'No rewards available' },
  fr: { locale: 'fr-FR', level: 'Niveau', head: ['Niveau', 'Destination', 'Durée', 'Vagues', 'Distance', 'Type', 'Coûts de récompense'], combat: 'Combat', delivery: 'Livraison', rewards: 'Récompenses possibles', briefing: 'Briefing de mission', go: 'Rechercher', wave: 'Vague', none: 'Aucune récompense', hours: 'h', name: 'Sauvetage de formes de vie', ready: ['Prochaine vague', 'Suppression', 'Apparue'], send: 'Envoyer la flotte', collect: 'Aucune récompense disponible' },
  de: { locale: 'de-DE', level: 'Stufe', head: ['Stufe', 'Ziel', 'Dauer', 'Wellen', 'Entfernung', 'Typ', 'Belohnungskosten'], combat: 'Kampf', delivery: 'Lieferung', rewards: 'Mögliche Belohnungen', briefing: 'Missionsbriefing', go: 'Erforschen', wave: 'Welle', none: 'Keine Belohnungen', hours: 'h', name: 'Lebensformen-Rettungsmission', ready: ['Nächste Welle', 'Entfernung', 'Erschienen'], send: 'Flotte senden', collect: 'Keine Belohnungen verfügbar' },
};
export const LANGS = Object.keys(WORDS);

/** Every kind of reward the game's own style sheet draws in the strip, in its order. */
const KINDS = [
  ['resource-icon', 'metal', 'Metal'], ['resource-icon', 'crystal', 'Crystal'], ['resource-icon', 'deuterium', 'Deuterium'],
  ['resource-icon', 'speciesExperience', 'Lifeform Experience'], ['resource-icon', 'artifact', 'Artefacts'], ['technology-icon', 'randomShips', 'Random Ships'],
  ['lithium-icon', '', 'Lithium'], ['shopitem-icon', 'mysteryItem', 'Mystery item'],
];
export const MOST = KINDS.length;

/** Amounts: a late account's usual ones, or as long as they get (billions, wide ranges). */
const amounts = (locale, long) => {
  const n = (v) => v.toLocaleString(locale);
  return long
    ? [`≈${n(1_377_492_705)}`, `≈${n(1_170_997_080)}`, `≈${n(1_018_287_125)}`, `${n(107_350)} – ${n(1_073_500)}`, `${n(10_490)} – ${n(104_900)}`, `${n(210_741)} – ${n(1_103_700)}`, n(16_409_187), '1']
    : [`≈${n(13_037_164)}`, `≈${n(5_736_352)}`, `≈${n(1_477_545)}`, `${n(7_350)} – ${n(73_500)}`, `${n(49)} – ${n(490)}`, `${n(741)} – ${n(3_700)}`, n(409_187), '1'];
};

const lines = (o, w) => (Array.isArray(o.rewards) ? o.rewards : Array.from({ length: o.rewards }, (_, i) => i)).map((i) => {
  const [tag, cls, name] = KINDS[i];
  return `<span class="rewardLine"><${tag} class="${cls} tooltip" data-tooltip-title="${name}"></${tag}><span class="rewardName">${name}</span><span class="rewardAmount">${amounts(w.locale, o.long)[i]}</span></span>`;
}).join('\n');
const stars = (n) => '<img src="/cdn/img/avatars/tierstar.png" style="width: 12px; height: 12px;">'.repeat(n);
const BRIEF = 'Ricevi una chiamata di emergenza: nelle vicinanze dell`anomalia c`è una nave alla deriva. Invia la tua flotta e respingi tutte le ondate di attacchi nemici.';

/** One offer of the scanner. `rewards`: how many kinds, or which (indexes); `cost`: lithium. */
export function scanCard(o) {
  const w = WORDS[o.lang];
  const cost = o.cost.toLocaleString(w.locale);
  const cells = [o.level ?? 490, `<a href="#">[3:267:${o.n}]</a>`, `4${w.hours} 48m`, o.waves ?? 5, (2795).toLocaleString(w.locale), `<span class="scannerResultTypeIcon pvp titleTypeIcon">${w.combat}</span>`];
  return `<div class="scannerResultCard"><div class="scannerResultTitleContainer"><div class="scannerResultTitle">
    <span class="scannerResultName">${o.name ?? w.name}</span><span class="scannerResultStars">${stars(3)}</span><span class="scannerResultTypeIcon tooltip pve">PvE</span></div></div>
    <div class="scannerResultContentContainer"><div class="scannerResultContentData"><div class="scannerResultTable">
    <div class="scannerResultRow header">${w.head.map((x) => `<span class="cell">${x}</span>`).join('')}</div>
    <div class="scannerResultRow">${cells.map((x) => `<span class="cell">${x}</span>`).join('')}<span class="cell tooltip" data-tooltip-title="${cost}">${cost}<lithium-icon class="tooltipRight" sq16 icon-blue></lithium-icon></span></div></div>
    <div class="scannerResultRewards"><span class="scannerResultRewardsTitle">${w.rewards}</span><span class="scannerResultRewardsList">${lines(o, w)}</span></div>
    <div class="scannerResultBriefingRow"><div class="scannerResultBriefing"><div class="scannerResultBriefingTitle">${w.briefing}</div><div class="scannerResultBriefingText">${BRIEF}</div></div>
    <div class="scannerResultButtonContainer"><gradient-button><button class="custom_btn green discoverButton"><span>${w.go}</span></button></gradient-button></div></div></div></div></div>`;
}

/** One mission under way, its details open. */
export function missionCard(o) {
  const w = WORDS[o.lang];
  const cost = o.cost.toLocaleString(w.locale);
  const cell = (label, body) => `<span class="cell"><span class="cellLabel">${label}</span>${body}</span>`;
  return `<div class="anomalyMission pvp" data-space-object-id="${900 + o.n}"><a href="javascript:void(0);" class="missionDetailsToggle"><span class="toggleArrow"></span></a>
    <div class="missionDetailsTitle"><span class="missionNameText">${o.name ?? w.name}</span><a class="missionNameEdit" href="javascript:void(0);"><img src="/cdn/img/icons/edit.png" alt=""></a><div class="missionDetailsSubtitle"><span class="missionLevel">${w.level} 497</span><span class="missionSubtitleSep">-</span><span class="scannerResultTypeIcon pvp titleTypeIcon">PvP</span><span class="scannerResultTypeIcon pvp titleTypeIcon">${o.delivery ? w.delivery : w.combat}</span><span class="missionDifficultyStars">${stars(o.stars ?? 4)}</span></div></div>
    <div class="missionRouteLabels"><div class="routeLabelCell"></div><div class="routeLabelSpacer"></div><div class="routeLabelCell"><span class="nodeLabel missionNameCompact">${o.name ?? w.name}</span><a class="nodeCoords" href="#">3:256:${o.n}</a></div><div class="routeLabelSpacer"></div><div class="routeLabelCell"><span class="nodeLabel">${w.wave} 1</span><span class="nodeWave">${w.wave}: 1 / 9</span></div></div>
    <div class="missionActionBar"><div class="actionLeft"></div><div class="actionCenter"><gradient-button><button class="custom_btn collectRewards" disabled><span>${w.collect}</span></button></gradient-button></div><div class="actionRight"><gradient-button><button class="custom_btn green primaryAction"><span>${w.send}</span></button></gradient-button></div></div>
    <div class="anomalyMissionDetails" style="display: block"><div class="missionDetailsTable">
    <div class="missionDetailsRow">${cell(w.ready[0], '<span>34m 47s</span>')}${cell(w.ready[1], `<span id="despawn_${900 + o.n}" data-seconds="13800">3${w.hours} 49m</span>`)}${cell(w.head[6], `<span class="rewardCostsValue tooltip" data-tooltip-title="${cost}">${cost}<lithium-icon sq16 icon-blue></lithium-icon></span>`)}<span class="cell spawnedCell"><span class="cellLabel">${w.ready[2]}</span><span>22.12.2026 08:55:50</span></span></div>
    <div class="missionDetailsRow"><span class="cell possibleRewardsCell"><span class="cellLabel">${w.rewards}</span><span class="possibleRewardsList">${lines(o, w)}</span></span></div>
    <div class="missionDetailsRow"><span class="cell briefingCell"><span class="cellLabel">${w.briefing}</span><span class="briefingText">${BRIEF}</span></span></div></div>
    <div class="missionDetailsTable"><div class="missionDetailsRow"><span class="cell rewardsCell"><span class="rewardLine rewardLineEmpty">${w.none}</span></span></div></div></div></div>`;
}
