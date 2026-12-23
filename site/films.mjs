// The guide's films: Future used for real in the dev browser (film.mjs), a few seconds each.
// `prep` runs before the camera: it only puts Future's own windows in the starting position.
// `steps`: what is done on camera, in order. `chapter` starts one of the film's captions (content.mjs, by the same key).
//   click: a Future control · key: a key of the keyboard · wait: ms to look at what changed.
// Never a control of the game that sends, builds, spies, writes or deletes: a film that would end there stops before.
// `hide`: what belongs to other players, blurred before it is ever drawn; film.mjs also checks every frame.
const side = "document.getElementById('fut-side').shadowRoot";

/** The targets bar on its list, the round off and set to skip who is away: where the film begins (and ends). */
const TARGETS_LIST = `(async () => {
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  if (!document.getElementById('fut-side')) { document.querySelectorAll('#fut-dock section.card button.head')[1].click(); await w(1500); }
  const q = (s) => ${side}.querySelector(s);
  if (q('.sum')) { q('.head > button.ib').click(); await w(500); }
  ${side}.querySelectorAll('.chip')[1].click(); await w(300);
  // Each sheet once: the public list of that player's planets.
  for (let i = 0; i < ${side}.querySelectorAll('.ps .pname').length; i++) {
    if (!/\\+$/.test(${side}.querySelectorAll('.ps .row > .cell-r:nth-child(3)')[i].textContent)) continue;
    ${side}.querySelectorAll('.ps .pname')[i].click();
    for (let k = 0; k < 40 && !(q('.sum') && q('.pl .row')); k++) await w(150);
    q('.head > button.ib').click(); await w(300);
  }
  if (q('.round .sw').checked) { q('.round .sw').click(); await w(200); }
  q('.sort button').click(); await w(200);
  const short = [...${side}.querySelectorAll('.ps .row > .cell-r:nth-child(3)')].filter((c) => /\\+$/.test(c.textContent)).length;
  if (short) throw new Error(short + ' players without their list of planets');
})()`;

export const FILMS = [
  {
    id: 'round',
    guide: 'targets',
    url: '/game/index.php?page=ingame&component=galaxy&galaxy=1&system=159',
    prep: TARGETS_LIST,
    scroll: '#galaxyHeader',
    hide: {
      page: '#galaxyContent .ctContentRow :is(.cellPlanetName, .cellPlayerName, .cellAlliance), #galaxy_input, #system_input',
      side: '.pname, .pnote, .rank, .where2 span, .coords, .pn',
    },
    // The bar and the galaxy beside it; on a phone Future puts the bar under the galaxy, and the whole screen is the shot.
    clip: { pc: ['win:fut-side .side', '#galaxyContent'] },
    steps: [
      { chapter: 'list', wait: 1300 },
      { chapter: 'on', click: 'win:fut-side .round .sw', wait: 1100 },
      { chapter: 'press', key: 'm', wait: 1500 },
      { key: 'm', wait: 1200 },
      { key: 'm', wait: 900 },
      { key: 'm', wait: 900 },
      { chapter: 'next', key: 'm', wait: 1300 },
      { key: 'm', wait: 1500 },
    ],
  },
];
