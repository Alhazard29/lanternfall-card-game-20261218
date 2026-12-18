// Lanternfall rules engine: pure state transitions, no DOM. render.js draws
// whatever this returns, ai.js chooses the Keeper's moves through the same
// functions the player uses, so both sides obey identical rules.
import { CARDS, KEYWORDS, PLAYER_DECK, KEEPER_DECK, SUIT_ORDER, hasKeyword } from './cards.js';

export const LANES = 3;
export const START_LIFE = 24;
export const MAX_HAND = 7;

let uidCounter = 1;
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
function shuffled(ids, rng) {
  const a = ids.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function hero(name, deckIds, rng) {
  return {
    name, life: START_LIFE, shield: 0, ember: 0, emberMax: 0,
    deck: shuffled(deckIds, rng), hand: [], board: [null, null, null],
    fatigue: 0, burnedThisTurn: false, suitsPlayed: [],
  };
}

export function createGame(seed = Date.now() % 2147483647, difficulty = 'keeper') {
  const rng = makeRng(seed);
  const game = {
    seed, difficulty, rng, turn: 1, active: 'player', phase: 'title',
    favored: SUIT_ORDER[0], log: [], events: [], winner: null,
    stats: { played: 0, damageDealt: 0, creaturesLost: 0, resonances: 0 },
    player: hero('You', PLAYER_DECK, rng),
    keeper: hero('The Keeper', KEEPER_DECK, rng),
  };
  if (difficulty === 'warden') game.keeper.life = 28;
  if (difficulty === 'spark') game.keeper.life = 20;
  return game;
}

export function otherSide(side) { return side === 'player' ? 'keeper' : 'player'; }
export function say(game, text) { game.log.push(text); if (game.log.length > 40) game.log.shift(); }
export function emit(game, kind, detail) { game.events.push({ kind, ...detail }); }

export function drawCards(game, side, count) {
  const h = game[side];
  for (let i = 0; i < count; i++) {
    if (h.deck.length === 0) {
      h.fatigue += 1;
      hurtHero(game, side, h.fatigue, 'fatigue');
      say(game, `${h.name} draws from an empty deck — fatigue ${h.fatigue}!`);
    } else if (h.hand.length < MAX_HAND) {
      h.hand.push(h.deck.pop());
      emit(game, 'draw', { side });
    } else {
      say(game, `${h.name}'s hand is full; a card burns away.`);
      h.deck.pop();
    }
  }
}

export function startMatch(game) {
  game.phase = 'play';
  drawCards(game, 'player', 4);
  drawCards(game, 'keeper', 4);
  beginTurn(game, 'player');
  say(game, 'The nine bells toll. Ember is favored this round.');
}

export function beginTurn(game, side) {
  const h = game[side];
  game.active = side;
  if (side === 'player') {
    game.favored = SUIT_ORDER[(game.turn - 1) % SUIT_ORDER.length];
  }
  h.emberMax = Math.min(8, h.emberMax + 1);
  h.ember = h.emberMax;
  h.burnedThisTurn = false;
  h.suitsPlayed = [];
  for (const c of h.board) if (c) { c.ready = true; c.attacked = false; }
  // Venom ticks at the start of the victim owner's turn.
  for (const c of h.board) {
    if (c && c.poison > 0) {
      c.hp -= c.poison;
      emit(game, 'poison', { side, lane: c.lane, amount: c.poison });
      say(game, `${CARDS[c.id].name} festers for ${c.poison}.`);
    }
  }
  sweepDead(game);
  if (game.turn > 1 || side === 'keeper') drawCards(game, side, 1);
  checkWinner(game);
}

export function hurtHero(game, side, amount, source = 'hit') {
  const h = game[side];
  const soaked = Math.min(h.shield, amount);
  h.shield -= soaked;
  h.life -= (amount - soaked);
  emit(game, 'heroHit', { side, amount, soaked, source });
  if (side === 'keeper' && source !== 'fatigue') game.stats.damageDealt += amount;
  checkWinner(game);
  return amount - soaked;
}

export function healHero(game, side, amount) {
  const h = game[side];
  h.life = Math.min(START_LIFE + 6, h.life + amount);
  emit(game, 'heal', { side, amount });
}

export function sweepDead(game) {
  for (const side of ['player', 'keeper']) {
    const h = game[side];
    h.board = h.board.map((c, lane) => {
      if (c && c.hp <= 0) {
        say(game, `${CARDS[c.id].name} is extinguished.`);
        emit(game, 'death', { side, lane });
        if (side === 'player') game.stats.creaturesLost += 1;
        return null;
      }
      return c;
    });
  }
}

export function checkWinner(game) {
  if (game.winner) return game.winner;
  if (game.keeper.life <= 0 && game.player.life > 0) game.winner = 'player';
  else if (game.player.life <= 0) game.winner = 'keeper';
  if (game.winner) {
    game.phase = 'over';
    emit(game, 'gameOver', { winner: game.winner });
    say(game, game.winner === 'player' ? 'The Keeper bows. The lanterns are yours!' : 'Your last lantern gutters out.');
  }
  return game.winner;
}

// Resonance: the second card of one suit in a turn rings the bell —
// bonus damage to the enemy hero, or a heal if the suit is Thorn/Tide.
function resonanceCheck(game, side, suit) {
  const h = game[side];
  const count = h.suitsPlayed.filter((s) => s === suit).length;
  if (count === 2) {
    if (side === 'player') game.stats.resonances += 1;
    emit(game, 'resonance', { side, suit });
    if (suit === 'thorn' || suit === 'tide') {
      healHero(game, side, 3);
      say(game, `Resonance! The ${suit} bell mends ${h.name} for 3.`);
    } else {
      hurtHero(game, otherSide(side), 2, 'resonance');
      say(game, `Resonance! The ${suit} bell strikes for 2.`);
    }
  }
}

export function canAfford(game, side, handIndex) {
  const id = game[side].hand[handIndex];
  return id !== undefined && CARDS[id].cost <= game[side].ember;
}
export function freeLanes(game, side) {
  return game[side].board.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
}

// target: { lane } for creatures, { targetSide, targetLane } for aimed spells,
// targetLane === -1 means the hero. Returns true when the play was legal.
export function playCard(game, side, handIndex, target = {}) {
  const h = game[side];
  const foe = otherSide(side);
  const id = h.hand[handIndex];
  if (!id || game.winner) return false;
  const def = CARDS[id];
  if (def.cost > h.ember) return false;
  if (def.kind === 'creature') {
    const lane = target.lane;
    if (lane === undefined || h.board[lane]) return false;
    h.hand.splice(handIndex, 1);
    h.ember -= def.cost;
    const favoredBonus = def.suit === game.favored ? 1 : 0;
    const creature = {
      uid: uidCounter++, id, lane, atk: def.atk + favoredBonus, hp: def.hp,
      maxHp: def.hp, poison: 0, ready: hasKeyword(id, 'swift'), attacked: false,
      justPlayed: true,
    };
    h.board[lane] = creature;
    emit(game, 'summon', { side, lane, id });
    say(game, `${h.name} summons ${def.name}${favoredBonus ? ' (favored +1 attack)' : ''}.`);
    if (hasKeyword(id, 'sparkHero')) hurtHero(game, foe, 1, 'spark');
    if (hasKeyword(id, 'mend')) healHero(game, side, 4);
    if (hasKeyword(id, 'drawOnSummon')) drawCards(game, side, 1);
    if (hasKeyword(id, 'sparkCreature')) {
      const victim = pickSparkTarget(game, side, target);
      if (victim) damageCreature(game, foe, victim.lane, 2);
    }
  } else {
    if (!spellTargetLegal(game, side, def, target)) return false;
    h.hand.splice(handIndex, 1);
    h.ember -= def.cost;
    emit(game, 'spell', { side, id });
    say(game, `${h.name} casts ${def.name}.`);
    resolveSpell(game, side, def, target);
  }
  h.suitsPlayed.push(def.suit);
  if (side === 'player') game.stats.played += 1;
  resonanceCheck(game, side, def.suit);
  sweepDead(game);
  checkWinner(game);
  return true;
}

function pickSparkTarget(game, side, target) {
  const foeBoard = game[otherSide(side)].board;
  if (target.targetLane !== undefined && foeBoard[target.targetLane]) return foeBoard[target.targetLane];
  const alive = foeBoard.filter(Boolean);
  return alive.length ? alive.reduce((a, b) => (a.hp <= b.hp ? a : b)) : null;
}

export function spellNeedsTarget(def) {
  return def.fx === 'strike' || def.fx === 'bounce';
}
function spellTargetLegal(game, side, def, target) {
  if (!spellNeedsTarget(def)) return true;
  if (def.fx === 'bounce') {
    return target.targetSide === otherSide(side) && !!game[otherSide(side)].board[target.targetLane];
  }
  if (target.targetLane === -1) return target.targetSide === 'player' || target.targetSide === 'keeper';
  return !!game[target.targetSide]?.board[target.targetLane];
}

function resolveSpell(game, side, def, target) {
  const foe = otherSide(side);
  switch (def.fx) {
    case 'blastAll':
      game[foe].board.forEach((c, lane) => { if (c) damageCreature(game, foe, lane, def.amount); });
      break;
    case 'energy':
      game[side].ember += def.amount;
      break;
    case 'bounce': {
      const c = game[foe].board[target.targetLane];
      game[foe].board[target.targetLane] = null;
      if (game[foe].hand.length < MAX_HAND) game[foe].hand.push(c.id);
      emit(game, 'bounce', { side: foe, lane: target.targetLane });
      say(game, `${CARDS[c.id].name} washes back to hand.`);
      break;
    }
    case 'draw':
      drawCards(game, side, def.amount);
      break;
    case 'buffAll':
      for (const c of game[side].board) if (c) { c.atk += def.amount; c.hp += def.amount; c.maxHp += def.amount; }
      emit(game, 'buff', { side });
      break;
    case 'shield':
      game[side].shield += def.amount;
      drawCards(game, side, 1);
      emit(game, 'shield', { side, amount: def.amount });
      break;
    case 'strike':
      if (target.targetLane === -1) hurtHero(game, target.targetSide, def.amount, 'spell');
      else damageCreature(game, target.targetSide, target.targetLane, def.amount);
      break;
  }
}

export function damageCreature(game, side, lane, amount) {
  const c = game[side].board[lane];
  if (!c) return;
  c.hp -= amount;
  emit(game, 'creatureHit', { side, lane, amount });
  sweepDead(game);
}

// Lane rule: a creature strikes the enemy in its own lane; only an empty
// lane lets it through to the hero. Guard creatures anywhere must be
// answered first by spells, not attacks — attacks stay lane-bound.
export function attackTarget(game, side, lane) {
  const foe = otherSide(side);
  return game[foe].board[lane] ? { targetSide: foe, targetLane: lane } : { targetSide: foe, targetLane: -1 };
}

export function attack(game, side, lane) {
  const h = game[side];
  const foe = otherSide(side);
  const attacker = h.board[lane];
  if (!attacker || !attacker.ready || attacker.attacked || game.winner) return false;
  attacker.attacked = true;
  attacker.ready = false;
  const defender = game[foe].board[lane];
  emit(game, 'attack', { side, lane, face: !defender });
  if (defender) {
    say(game, `${CARDS[attacker.id].name} clashes with ${CARDS[defender.id].name}.`);
    defender.hp -= attacker.atk;
    attacker.hp -= defender.atk;
    if (hasKeyword(attacker.id, 'venom') && defender.hp > 0) defender.poison += 2;
    if (hasKeyword(defender.id, 'venom') && attacker.hp > 0) attacker.poison += 2;
    emit(game, 'creatureHit', { side: foe, lane, amount: attacker.atk });
    emit(game, 'creatureHit', { side, lane, amount: defender.atk });
  } else {
    say(game, `${CARDS[attacker.id].name} strikes ${game[foe].name} for ${attacker.atk}!`);
    hurtHero(game, foe, attacker.atk, 'attack');
  }
  sweepDead(game);
  checkWinner(game);
  return true;
}

// Burn: once per turn, discard a hand card to gain 1 Ember — the decision
// that saves a turn when the draw is wrong.
export function burnCard(game, side, handIndex) {
  const h = game[side];
  if (h.burnedThisTurn || !h.hand[handIndex] || game.winner) return false;
  const [id] = h.hand.splice(handIndex, 1);
  h.burnedThisTurn = true;
  h.ember += 1;
  emit(game, 'burn', { side, id });
  say(game, `${h.name} burns ${CARDS[id].name} for 1 Ember.`);
  return true;
}

export function endTurn(game, side) {
  for (const c of game[side].board) if (c) c.justPlayed = false;
  if (side === 'keeper') game.turn += 1;
  beginTurn(game, otherSide(side));
}

export function keywordsOf(id) { return KEYWORDS[id] || []; }
