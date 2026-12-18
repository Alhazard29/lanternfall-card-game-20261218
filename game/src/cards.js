// Card catalogue for Lanternfall: four suits told apart by colour AND shape,
// every card an original name, glyph and rule. Costs, attack and health are
// printed large on the card face by render.js.
export const SUITS = {
  ember: { name: 'Ember', shape: '▲', color: '#ff7a45', deep: '#7a2410', glow: 'rgba(255,122,69,.55)' },
  tide:  { name: 'Tide',  shape: '●', color: '#4fc3ff', deep: '#0d3d63', glow: 'rgba(79,195,255,.55)' },
  thorn: { name: 'Thorn', shape: '◆', color: '#7fe07a', deep: '#1d5220', glow: 'rgba(127,224,122,.5)' },
  moon:  { name: 'Moon',  shape: '☾', color: '#c99aff', deep: '#3d2166', glow: 'rgba(201,154,255,.55)' },
};
export const SUIT_ORDER = ['ember', 'tide', 'thorn', 'moon'];

// kind: 'creature' | 'spell'. fx names are resolved by engine.js.
// Keywords: swift (attacks the turn it lands), guard (soaks lane attacks),
// venom (poisons what it wounds), spark (pings on summon), mend, draw.
export const CARDS = {
  cindermoth:  { name: 'Cindermoth',   suit: 'ember', kind: 'creature', cost: 1, atk: 2, hp: 1, glyph: '🦋', text: 'Swift. A spark with wings.' },
  bellowsImp:  { name: 'Bellows Imp',  suit: 'ember', kind: 'creature', cost: 2, atk: 3, hp: 2, glyph: '👺', text: 'Spark 1: singe the enemy hero.' },
  kilnGiant:   { name: 'Kiln Giant',   suit: 'ember', kind: 'creature', cost: 5, atk: 6, hp: 6, glyph: '🗿', text: 'Guard. The kiln walks.' },
  flareDancer: { name: 'Flare Dancer', suit: 'ember', kind: 'creature', cost: 3, atk: 4, hp: 3, glyph: '💃', text: 'Swift. First to the fire.' },
  emberfall:   { name: 'Emberfall',    suit: 'ember', kind: 'spell',    cost: 3, glyph: '☄️', fx: 'blastAll', amount: 2, text: 'Deal 2 to every enemy creature.' },
  kindle:      { name: 'Kindle',       suit: 'ember', kind: 'spell',    cost: 0, glyph: '🔥', fx: 'energy', amount: 2, text: 'Gain 2 Ember this turn.' },
  tidewarden:  { name: 'Tidewarden',   suit: 'tide',  kind: 'creature', cost: 2, atk: 1, hp: 5, glyph: '🐢', text: 'Guard. The reef holds.' },
  mistArcher:  { name: 'Mist Archer',  suit: 'tide',  kind: 'creature', cost: 3, atk: 3, hp: 3, glyph: '🏹', text: 'Spark 2: shoot any creature.' },
  leviathan:   { name: 'Lantern Leviathan', suit: 'tide', kind: 'creature', cost: 6, atk: 7, hp: 8, glyph: '🐋', text: 'Guard. It carries the last light.' },
  riptide:     { name: 'Riptide',      suit: 'tide',  kind: 'spell',    cost: 2, glyph: '🌊', fx: 'bounce', text: 'Return an enemy creature to its hand.' },
  deepBreath:  { name: 'Deep Breath',  suit: 'tide',  kind: 'spell',    cost: 1, glyph: '🫧', fx: 'draw', amount: 2, text: 'Draw 2 cards.' },
  thornCub:    { name: 'Thorn Cub',    suit: 'thorn', kind: 'creature', cost: 1, atk: 1, hp: 3, glyph: '🦔', text: 'Venom: wounds keep bleeding.' },
  briarKnight: { name: 'Briar Knight', suit: 'thorn', kind: 'creature', cost: 4, atk: 4, hp: 5, glyph: '♞', text: 'Guard. Thorns for a shield.' },
  groveMother: { name: 'Grove Mother', suit: 'thorn', kind: 'creature', cost: 5, atk: 4, hp: 7, glyph: '🌳', text: 'Mend 4: heal your hero.' },
  overgrowth:  { name: 'Overgrowth',   suit: 'thorn', kind: 'spell',    cost: 2, glyph: '🌿', fx: 'buffAll', amount: 1, text: 'Your creatures gain +1/+1.' },
  moonMoth:    { name: 'Moon Moth',    suit: 'moon',  kind: 'creature', cost: 2, atk: 2, hp: 3, glyph: '🦉', text: 'Draw 1 when summoned.' },
  bellringer:  { name: 'Ninth Bellringer', suit: 'moon', kind: 'creature', cost: 4, atk: 5, hp: 4, glyph: '🔔', text: 'Swift. The ninth bell tolls.' },
  eclipse:     { name: 'Eclipse',      suit: 'moon',  kind: 'spell',    cost: 4, glyph: '🌑', fx: 'strike', amount: 5, text: 'Deal 5 to any creature or hero.' },
  starlight:   { name: 'Starlight Veil', suit: 'moon', kind: 'spell',   cost: 2, glyph: '✨', fx: 'shield', amount: 4, text: 'Gain 4 Shield. Draw 1.' },
  cometLance:  { name: 'Comet Lance',  suit: 'moon',  kind: 'spell',    cost: 1, glyph: '☄', fx: 'strike', amount: 2, text: 'Deal 2 to any creature or hero.' },
};

export const KEYWORDS = {
  cindermoth: ['swift'], flareDancer: ['swift'], bellringer: ['swift'],
  kilnGiant: ['guard'], tidewarden: ['guard'], leviathan: ['guard'], briarKnight: ['guard'],
  thornCub: ['venom'], bellowsImp: ['sparkHero'], mistArcher: ['sparkCreature'],
  groveMother: ['mend'], moonMoth: ['drawOnSummon'],
};

// Two different 24-card decks: yours leans Ember/Moon aggression with answers,
// the Keeper leans Tide/Thorn walls. Same pool, different plan to counter.
export const PLAYER_DECK = [
  'cindermoth', 'cindermoth', 'bellowsImp', 'bellowsImp', 'flareDancer', 'flareDancer',
  'kilnGiant', 'emberfall', 'kindle', 'kindle', 'tidewarden', 'mistArcher',
  'deepBreath', 'thornCub', 'thornCub', 'briarKnight', 'overgrowth',
  'moonMoth', 'moonMoth', 'bellringer', 'eclipse', 'starlight', 'cometLance', 'cometLance',
];
export const KEEPER_DECK = [
  'tidewarden', 'tidewarden', 'mistArcher', 'mistArcher', 'leviathan', 'riptide', 'riptide',
  'deepBreath', 'thornCub', 'thornCub', 'briarKnight', 'briarKnight', 'groveMother',
  'overgrowth', 'bellowsImp', 'flareDancer', 'emberfall', 'moonMoth', 'bellringer',
  'eclipse', 'starlight', 'cometLance', 'cindermoth', 'kilnGiant',
];

export function cardDef(id) { return CARDS[id]; }
export function suitOf(id) { return SUITS[CARDS[id].suit]; }
export function hasKeyword(id, word) { return (KEYWORDS[id] || []).includes(word); }
