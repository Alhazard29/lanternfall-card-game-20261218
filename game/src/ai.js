// The Keeper: a readable opponent. Its intent for next turn is computed from
// the same plan it will actually follow, so the player can counter it —
// shield the threatened lane, bounce the big summon, or race the face.
import { CARDS } from './cards.js';
import {
  attack, burnCard, endTurn, freeLanes, playCard, spellNeedsTarget,
} from './engine.js';

function creatureScore(game, id) {
  const d = CARDS[id];
  let score = d.atk * 2 + d.hp;
  if (d.suit === game.favored) score += 2;
  return score;
}
function bestLaneFor(game, id) {
  const lanes = freeLanes(game, 'keeper');
  if (!lanes.length) return -1;
  const d = CARDS[id];
  // Prefer a lane where we kill their creature and live, then an open lane.
  let best = lanes[0]; let bestValue = -Infinity;
  for (const lane of lanes) {
    const foe = game.player.board[lane];
    let value = 0;
    if (!foe) value = 4 + d.atk;
    else if (d.atk >= foe.hp && foe.atk < d.hp) value = 10;
    else if (d.atk >= foe.hp) value = 5;
    else value = 1;
    if (value > bestValue) { bestValue = value; best = lane; }
  }
  return best;
}
function spellPlan(game, id) {
  const d = CARDS[id];
  const mine = game.keeper.board.filter(Boolean).length;
  const theirs = game.player.board.filter(Boolean);
  switch (d.fx) {
    case 'blastAll': return theirs.length >= 2 ? {} : null;
    case 'buffAll': return mine >= 2 ? {} : null;
    case 'bounce': {
      const big = game.player.board
        .map((c, lane) => ({ c, lane })).filter((x) => x.c && CARDS[x.c.id].cost >= 4)
        .sort((a, b) => b.c.atk - a.c.atk)[0];
      return big ? { targetSide: 'player', targetLane: big.lane } : null;
    }
    case 'strike': {
      if (game.player.life <= d.amount) return { targetSide: 'player', targetLane: -1 };
      const kill = game.player.board
        .map((c, lane) => ({ c, lane })).filter((x) => x.c && x.c.hp <= d.amount && x.c.atk >= 3)
        .sort((a, b) => b.c.atk - a.c.atk)[0];
      return kill ? { targetSide: 'player', targetLane: kill.lane } : null;
    }
    case 'shield': return game.keeper.life <= 12 ? {} : null;
    default: return {};
  }
}

// One planned action at a time; main.js animates between steps.
export function keeperNextAction(game) {
  const h = game.keeper;
  if (game.winner) return null;
  // 1) Play the best affordable card, creatures before spells of equal value.
  let best = null;
  h.hand.forEach((id, handIndex) => {
    const d = CARDS[id];
    if (d.cost > h.ember) return;
    if (d.kind === 'creature') {
      const lane = bestLaneFor(game, id);
      if (lane < 0) return;
      const value = creatureScore(game, id) - d.cost;
      if (!best || value > best.value) best = { type: 'play', handIndex, target: { lane }, value };
    } else {
      const target = spellPlan(game, id);
      if (target === null) return;
      const value = 3 - d.cost + (spellNeedsTarget(d) ? 2 : 0);
      if (!best || value > best.value) best = { type: 'play', handIndex, target, value };
    }
  });
  if (best) return best;
  // 2) Burn a dead card if it unlocks a play.
  if (!h.burnedThisTurn) {
    const unlock = h.hand.findIndex((id) => CARDS[id].cost === h.ember + 1);
    const fodder = h.hand.findIndex((id, i) => i !== unlock && CARDS[id].cost >= 4);
    if (unlock >= 0 && fodder >= 0) return { type: 'burn', handIndex: fodder };
  }
  // 3) Attack with anything ready — face damage unless a trade is free.
  for (let lane = 0; lane < 3; lane++) {
    const c = h.board[lane];
    if (c && c.ready && !c.attacked) return { type: 'attack', lane };
  }
  return { type: 'end' };
}

export function keeperStep(game) {
  const action = keeperNextAction(game);
  if (!action) return 'done';
  if (action.type === 'play') playCard(game, 'keeper', action.handIndex, action.target);
  else if (action.type === 'burn') burnCard(game, 'keeper', action.handIndex);
  else if (action.type === 'attack') attack(game, 'keeper', action.lane);
  else { endTurn(game, 'keeper'); return 'ended'; }
  return action.type;
}

// The intent banner: an honest summary of the plan above, in plain words.
export function keeperIntent(game) {
  const h = game.keeper;
  const threats = h.board
    .map((c, lane) => ({ c, lane }))
    .filter((x) => x.c && !game.player.board[x.lane])
    .reduce((sum, x) => sum + x.c.atk, 0);
  const biggest = h.hand
    .filter((id) => CARDS[id].kind === 'creature')
    .sort((a, b) => CARDS[b].cost - CARDS[a].cost)[0];
  const parts = [];
  if (biggest && CARDS[biggest].cost <= h.emberMax + 1) {
    parts.push(`summon ${CARDS[biggest].name} (${CARDS[biggest].atk}/${CARDS[biggest].hp})`);
  }
  if (threats > 0) parts.push(`strike your hero for ${threats} through open lanes`);
  const removal = h.hand.some((id) => CARDS[id].fx === 'strike' || CARDS[id].fx === 'bounce');
  if (removal) parts.push('answer your biggest creature');
  if (!parts.length) parts.push('gather Ember and wait');
  return `Keeper intent: ${parts.join(' · ')}`;
}
