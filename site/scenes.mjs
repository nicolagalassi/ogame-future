// The guide's scans: what site/capture.mjs photographs in the dev browser and where each point sits.
// A point names the element the in-game guide lights for that step (src/modules/guide POINTS), so the site's
// markers land where the tool's own guide points. Find specs, measured inside the page:
//   '.sel'                  first match in the document
//   '.sel@2'                third match
//   'win:host-id .sel@n'    inside a Future window's shadow root
//   'a || b'                the first spec that finds something
// clip: the shot is `at`'s width, from `top` (default: `at`'s top) to `bottom` (default: `at`'s bottom), `pad` above and below.
// tips: [label key, hint key, settings section key]: the setting that tunes that point, from the settings page's own
// rows (label, explanation, section), shown as «Settings › section › label: explanation».
// `optional`: the element may be missing on the account (touch bar on a desktop, an empty plan): the step stays
// in the list without a marker. Any other missing or zero-size element stops the capture.
//
// LIVE ACCOUNT: capture only navigates, opens Future windows and hovers. Never list a button that acts on the
// game (Sync, missions, Bring all, Plan, Next/Send, Scan, merchant, delete, reset, import, export, toggles).

export const SCENES = [
  {
    id: 'fleet',
    guide: 'fleet',
    url: '/game/index.php?page=ingame&component=fleetdispatch',
    clip: { at: '#inhalt', top: '#inhalt > .fleetStatus', bottom: '.fut-freserves', pad: 12 },
    points: {
      1: {
        at: '.fut-fedit .fut-ftool',
        tips: [
          ['fleet.mainShip', 'settings.mainShipHint', 'settings.section.fleet'],
          ['fleet.speed', 'settings.speedHint', 'settings.section.fleet'],
          ['fleet.defaultMission', 'settings.defaultMissionHint', 'settings.section.fleet'],
        ],
      },
      2: { at: '.fut-frules-open' },
      3: { at: '.fut-mainship.on || .fut-mainship', tips: [['fleet.secondShip', 'settings.secondShipHint', 'settings.section.fleet']] },
      4: { at: '.fut-freserves .fut-fgroup@0' },
      5: { at: '.fut-freserves .fut-fgroup@1', tips: [['fleet.expeditionStay', 'settings.expStayHint', 'settings.section.expedition']] },
      6: {
        at: '.fut-facts > .fut-fzonebox:not(.fut-fsecond)',
        tips: [
          ['fleet.expeditionExtras', 'settings.extrasHint', 'settings.section.expedition'],
          ['fleet.expeditionSpread', 'settings.expSpreadHint', 'settings.section.expedition'],
        ],
      },
      7: {
        at: '.fut-facts > .fut-fzonebox.fut-fsecond',
        tips: [
          ['fleet.loadOrder', 'settings.loadOrderHint', 'settings.section.fleet'],
          ['fleet.collectDeployRes', 'settings.collectDeployResHint', 'settings.section.fleet'],
        ],
      },
      8: { at: '.fut-fbar .fut-fread' },
      9: { at: '#fut-touchbar .send', optional: true, tips: [['settings.touch', 'settings.touchHint', 'settings.section.keys']] },
    },
  },
];
