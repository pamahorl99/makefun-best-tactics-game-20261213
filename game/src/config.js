// Thornbanner Tactics — classes, terrain, abilities and the three campaign maps.
export const COLS = 12, ROWS = 9, TILE = 64;

export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, def: 0, avo: 0, desc: 'Open ground. No bonus.' },
  'F': { name: 'Pinewood', cost: 2, def: 1, avo: 20, desc: '+1 DEF, +20 avoid. Slow to cross.' },
  'H': { name: 'Highland', cost: 2, def: 1, avo: 10, desc: '+1 DEF, +10 avoid, +10 hit for ranged.' },
  '~': { name: 'River', cost: 99, def: 0, avo: 0, desc: 'Impassable. Cross at a bridge.' },
  '=': { name: 'Bridge', cost: 1, def: 0, avo: 0, desc: 'A wooden bridge over the river.' },
  '#': { name: 'Ruin Wall', cost: 99, def: 0, avo: 0, desc: 'Broken stone. Blocks movement.' },
  'S': { name: 'Shrine', cost: 1, def: 1, avo: 10, heal: 4, desc: 'Restores 4 HP at turn start. +1 DEF.' },
  'R': { name: 'Road', cost: 1, def: 0, avo: 0, desc: 'A worn road. Fast and exposed.' },
};

export const CLASSES = {
  knight:   { title: 'Knight',   hp: 32, atk: 12, def: 7, spd: 5,  move: 4, range: [1, 1], hit: 90, crit: 5,  weapon: 'Oathblade',   ability: 'shieldwall', color: '#4f8ff7', dark: '#2456a6', glyph: '♞' },
  cavalier: { title: 'Cavalier', hp: 26, atk: 10, def: 5, spd: 9,  move: 7, range: [1, 1], hit: 88, crit: 10, weapon: 'Thornlance',  ability: 'charge',     color: '#39c2a5', dark: '#1c7a66', glyph: '♘' },
  archer:   { title: 'Archer',   hp: 22, atk: 11, def: 3, spd: 10, move: 5, range: [2, 3], hit: 92, crit: 15, weapon: 'Yew Longbow', ability: 'volley',     color: '#8bd450', dark: '#4d8a24', glyph: '➶' },
  mage:     { title: 'Ember Mage', hp: 20, atk: 14, def: 2, spd: 7, move: 5, range: [1, 2], hit: 86, crit: 10, weapon: 'Cinder Tome', ability: 'nova',       color: '#ff9f43', dark: '#b35c12', glyph: '✦' },
  cleric:   { title: 'Cleric',   hp: 20, atk: 7,  def: 3, spd: 8,  move: 5, range: [1, 2], hit: 84, crit: 0,  weapon: 'Dawn Staff',  ability: 'mend',       color: '#ffe08a', dark: '#b98a1e', glyph: '✚' },
  raider:   { title: 'Raider',   hp: 22, atk: 9, def: 4, spd: 7,  move: 5, range: [1, 1], hit: 86, crit: 8,  weapon: 'Notched Axe', ability: null, color: '#e05252', dark: '#8f2424', glyph: '⚔' },
  crossbow: { title: 'Crossbowman', hp: 20, atk: 10, def: 3, spd: 6, move: 4, range: [2, 3], hit: 88, crit: 10, weapon: 'Iron Crossbow', ability: null, color: '#c94f7c', dark: '#7e2749', glyph: '➹' },
  hexer:    { title: 'Hexer',    hp: 18, atk: 12, def: 2, spd: 7,  move: 5, range: [1, 2], hit: 84, crit: 8,  weapon: 'Gloom Hex',   ability: null, color: '#a06cd5', dark: '#5f3a8f', glyph: '☾' },
  brute:    { title: 'Brute',    hp: 34, atk: 12, def: 6, spd: 3,  move: 4, range: [1, 1], hit: 80, crit: 5,  weapon: 'Maul',        ability: null, color: '#d96c33', dark: '#8a3d16', glyph: '♜' },
  warlord:  { title: 'Warlord',  hp: 42, atk: 14, def: 7, spd: 6,  move: 5, range: [1, 1], hit: 90, crit: 12, weapon: 'Ashbrand',    ability: null, color: '#ff3b57', dark: '#8f1026', glyph: '♛', boss: true },
};

export const ABILITIES = {
  shieldwall: { name: 'Shield Wall', icon: '🛡', desc: 'Self: +5 DEF and taunt nearby foes until next turn.' },
  charge:     { name: 'Thorn Charge', icon: '🐎', desc: 'Strike a foe within 2 tiles: +4 damage, then move 2 tiles.' },
  volley:     { name: 'Arrow Volley', icon: '🏹', desc: 'Rain arrows on a 3×3 area at range 2–4 for 60% damage.' },
  nova:       { name: 'Ember Nova', icon: '🔥', desc: 'Blast a 3×3 area at range 1–3. Ignores terrain DEF.' },
  mend:       { name: 'Mend', icon: '✚', desc: 'Restore 12 HP to an ally within 3 tiles (or self).' },
};

const HEROES = [
  ['knight', 'Bram', 1, 4], ['cavalier', 'Sera', 1, 2], ['archer', 'Wren', 0, 5],
  ['mage', 'Isolde', 0, 3], ['cleric', 'Miren', 0, 6],
];

export const MAPS = [
  {
    id: 'ford', chapter: 'Chapter I', name: 'The Ashen Ford', objective: 'Rout the raiders holding the bridge',
    intro: 'Raiders have seized the ford and the shrine road. Bram\'s banner must cross before dusk — use the pinewood for cover and keep Wren behind the line.',
    grid: [
      '....F..~.F..', '.FF....~..F.', '..F..H.~....', '....F..~.FF.', '.S.RRRR=RR..',
      '....F..~....', '.FF....~.H..', '....H..~..F.', '..F....~.F..',
    ],
    heroes: HEROES,
    foes: [['raider', 'Raider', 8, 3], ['raider', 'Raider', 9, 5], ['crossbow', 'Crossbowman', 10, 2],
           ['hexer', 'Hexer', 10, 6], ['raider', 'Raider', 7, 4], ['brute', 'Brute', 11, 4]],
  },
  {
    id: 'ruins', chapter: 'Chapter II', name: 'Ruins of Vesskar', objective: 'Defeat every foe among the broken walls',
    intro: 'The old watchtower ruins funnel every road into killing lanes. Highland archers rule here — unless Isolde burns them out of cover first.',
    grid: [
      '..F..##..F..', '.F...##...H.', '...F....F...', '.H..FFFF..H.', '....FSSF....',
      '..#......#..', '..#..HH..#..', '.F...##...F.', '....F##..F..',
    ],
    heroes: HEROES,
    foes: [['raider', 'Raider', 9, 1], ['crossbow', 'Crossbowman', 10, 3], ['hexer', 'Hexer', 10, 5],
           ['brute', 'Brute', 8, 4], ['raider', 'Raider', 9, 7], ['crossbow', 'Crossbowman', 11, 7], ['hexer', 'Hexer', 11, 1]],
  },
  {
    id: 'throne', chapter: 'Chapter III', name: 'The Warlord\'s Court', objective: 'Defeat Warlord Kaiz and his guard',
    intro: 'Kaiz waits beyond the river court with his brute guard. Mend early, focus fire, and never let the Warlord reach Miren.',
    grid: [
      '.F....~~..F.', '....H.~~.H..', '..F...~~....', '...FF.==.FF.', '.S....==..S.',
      '...FF.==.FF.', '..F...~~....', '....H.~~.H..', '.F....~~..F.',
    ],
    heroes: HEROES,
    foes: [['warlord', 'Warlord Kaiz', 10, 4], ['brute', 'Brute', 9, 3], ['brute', 'Brute', 9, 5],
           ['hexer', 'Hexer', 11, 2], ['crossbow', 'Crossbowman', 11, 6], ['raider', 'Raider', 8, 4], ['hexer', 'Hexer', 11, 4]],
  },
];

export const SKIRMISH = {
  id: 'skirmish', chapter: 'Skirmish', name: 'Random Encounter', objective: 'Rout the enemy force',
  intro: 'A patrol clash in the border wilds. Terrain and foes are reshuffled every time.',
  grid: null, heroes: HEROES, foes: null,
};
