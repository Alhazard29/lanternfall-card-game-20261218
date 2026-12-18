// Lanternfall boot + input: mouse and keyboard drive the same engine calls.
// The Keeper's turn plays out step by step so every choice can be read.
import { CARDS, SUITS } from './cards.js';
import {
  attack, burnCard, createGame, endTurn, freeLanes, playCard, spellNeedsTarget, startMatch,
} from './engine.js';
import { keeperStep } from './ai.js';
import { floater, render, shakeCard, suitLegend, toast } from './render.js';
import { isMuted, playSound, setMuted } from './audio.js';

const $ = (id) => document.getElementById(id);
let game = createGame(20261218, 'keeper');
let difficulty = 'keeper';
const ui = {
  selected: null, aiming: null, openLanes: [], busy: false, justDealt: false,
  onHandClick, onLaneClick, onCreatureClick, onHeroTarget,
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function refresh() { render(game, ui); }
function clearSelection() { ui.selected = null; ui.aiming = null; ui.openLanes = []; }

// Translate engine events into sound, floaters and shakes, then clear them.
function playEvents() {
  for (const ev of game.events.splice(0)) {
    if (ev.kind === 'summon') playSound('summon');
    else if (ev.kind === 'spell') playSound('spell');
    else if (ev.kind === 'attack') playSound('attack');
    else if (ev.kind === 'heroHit') {
      playSound('hit');
      floater(ev.side, -1, ev.soaked ? `🛡-${ev.amount}` : `-${ev.amount}`, '#ff8a7a');
    } else if (ev.kind === 'creatureHit') {
      shakeCard(ev.side, ev.lane);
      floater(ev.side, ev.lane, `-${ev.amount}`, '#ffb84e');
    } else if (ev.kind === 'heal') { playSound('shield'); floater(ev.side, -1, `+${ev.amount}`, '#8aff9a'); }
    else if (ev.kind === 'death') playSound('death');
    else if (ev.kind === 'resonance') { playSound('resonance'); toast(`🔔 ${SUITS[ev.suit].shape} RESONANCE!`); }
    else if (ev.kind === 'burn') playSound('burn');
    else if (ev.kind === 'shield') playSound('shield');
    else if (ev.kind === 'draw' && ev.side === 'player') playSound('draw');
    else if (ev.kind === 'poison') floater(ev.side, ev.lane, `☠-${ev.amount}`, '#8aff9a');
  }
}
function afterAction() {
  refresh();
  playEvents();
  if (game.winner) showEnd();
}

function onHandClick(index) {
  if (ui.busy || game.phase !== 'play' || game.active !== 'player') return;
  playSound('click');
  if (ui.selected === index) { clearSelection(); refresh(); return; }
  const id = game.player.hand[index];
  const def = CARDS[id];
  if (def.cost > game.player.ember) { toast(`Needs ${def.cost} Ember 🔥`); return; }
  ui.selected = index;
  ui.aiming = null;
  ui.openLanes = [];
  if (def.kind === 'creature') {
    ui.openLanes = freeLanes(game, 'player');
    if (!ui.openLanes.length) { toast('All lanes are full!'); clearSelection(); }
  } else if (spellNeedsTarget(def)) {
    ui.aiming = def.fx === 'bounce'
      ? { targetsCreature: true, targetsHero: false, targetSide: 'keeper' }
      : { targetsCreature: true, targetsHero: true, targetSide: 'keeper' };
    toast(def.fx === 'bounce' ? 'Choose an enemy creature 🌊' : 'Choose a target ✦');
  } else {
    playCard(game, 'player', index, {});
    clearSelection();
    afterAction();
    return;
  }
  refresh();
}

function onLaneClick(lane) {
  if (ui.selected === null) return;
  if (playCard(game, 'player', ui.selected, { lane })) {
    clearSelection();
    afterAction();
  }
}

function onCreatureClick(side, lane) {
  if (ui.busy || game.phase !== 'play') return;
  if (ui.aiming && ui.selected !== null && side === ui.aiming.targetSide) {
    if (playCard(game, 'player', ui.selected, { targetSide: side, targetLane: lane })) {
      clearSelection();
      afterAction();
    }
    return;
  }
  if (side === 'player' && game.active === 'player') {
    const creature = game.player.board[lane];
    if (creature && creature.ready && !creature.attacked) {
      attack(game, 'player', lane);
      clearSelection();
      afterAction();
    } else if (creature) {
      toast(creature.attacked ? 'Already attacked this turn' : 'Summoning sickness — ready next turn (Swift attacks at once)');
    }
  }
}

function onHeroTarget(side) {
  if (ui.selected === null) return;
  if (playCard(game, 'player', ui.selected, { targetSide: side, targetLane: -1 })) {
    clearSelection();
    afterAction();
  }
}

async function runKeeperTurn() {
  ui.busy = true;
  clearSelection();
  refresh();
  await sleep(650);
  for (let step = 0; step < 24 && !game.winner; step++) {
    const result = keeperStep(game);
    afterAction();
    if (result === 'ended' || result === 'done') break;
    await sleep(result === 'attack' ? 780 : 620);
  }
  ui.busy = false;
  ui.justDealt = true;
  refresh();
  setTimeout(() => { ui.justDealt = false; }, 600);
  if (!game.winner) toast(`Turn ${game.turn} — ${SUITS[game.favored].shape} ${SUITS[game.favored].name} favored`);
}

function playerEndsTurn() {
  if (ui.busy || game.phase !== 'play' || game.active !== 'player') return;
  playSound('click');
  endTurn(game, 'player');
  afterAction();
  if (!game.winner) runKeeperTurn();
}

function burnSelected() {
  if (ui.selected === null || ui.busy) return;
  if (burnCard(game, 'player', ui.selected)) {
    clearSelection();
    afterAction();
  }
}

function newMatch() {
  game = createGame((Date.now() % 2147483647) || 7, difficulty);
  clearSelection();
  ui.busy = false;
  ui.justDealt = true;
  startMatch(game);
  $('titleScreen').classList.add('hidden');
  $('endScreen').classList.add('hidden');
  refresh();
  playEvents();
  setTimeout(() => { ui.justDealt = false; refresh(); }, 700);
}

function showEnd() {
  const won = game.winner === 'player';
  playSound(won ? 'win' : 'lose');
  $('endArt').textContent = won ? '🏆🏮' : '🌑🕯';
  $('endTitle').textContent = won ? 'VICTORY!' : 'DEFEAT';
  $('endText').textContent = won
    ? 'The ninth bell rings for you. Every lantern on the river lights at once.'
    : 'The Keeper snuffs your last lantern — but the bells will toll again.';
  const s = game.stats;
  $('endStats').innerHTML = `
    <div><b>${game.turn}</b>turns</div>
    <div><b>${s.played}</b>cards played</div>
    <div><b>${s.damageDealt}</b>damage dealt</div>
    <div><b>${s.resonances}</b>resonances rung</div>
    <div><b>${game.player.life}</b>life left</div>`;
  setTimeout(() => $('endScreen').classList.remove('hidden'), 900);
  if (won) launchConfetti();
}

// --- Screenshot/demo states: real engine states, reached by URL hash, so
// the maker's screenshots are honest renders of this exact code. ---
function placeCreature(side, lane, id, atk, hp, poison = 0) {
  const def = CARDS[id];
  game[side].board[lane] = {
    uid: 9000 + lane + (side === 'keeper' ? 100 : 0), id, lane,
    atk: atk ?? def.atk, hp: hp ?? def.hp, maxHp: def.hp, poison,
    ready: side === 'player', attacked: false, justPlayed: false,
  };
}
function demoState(kind) {
  game = createGame(424242, 'keeper');
  startMatch(game);
  game.turn = 6;
  game.favored = 'ember';
  game.player.life = 17; game.player.shield = 4;
  game.keeper.life = 13;
  game.player.ember = 5; game.player.emberMax = 6;
  game.keeper.ember = 0; game.keeper.emberMax = 6;
  game.player.hand = ['flareDancer', 'eclipse', 'moonMoth', 'kindle', 'briarKnight'];
  game.keeper.hand = ['leviathan', 'riptide', 'cometLance'];
  placeCreature('player', 0, 'briarKnight', 5, 4);
  placeCreature('player', 1, 'flareDancer', 5, 3);
  placeCreature('player', 2, 'thornCub', 1, 3);
  placeCreature('keeper', 0, 'tidewarden', 1, 3);
  placeCreature('keeper', 1, 'bellringer', 5, 2, 2);
  game.log = [
    'Turn 6 — Ember ▲ is favored.',
    'You summon Flare Dancer (favored +1 attack).',
    'Resonance! The ember bell strikes for 2.',
    'Thorn Cub poisons the Ninth Bellringer.',
    'Your move: strike, summon, or burn for Ember.',
  ];
  game.stats = { played: 11, damageDealt: 16, creaturesLost: 2, resonances: 2 };
  $('titleScreen').classList.add('hidden');
  if (kind === 'battle') { refresh(); return; }
  if (kind === 'win') {
    game.keeper.life = 0; game.winner = 'player'; game.phase = 'over';
    refresh(); showEnd(); $('endScreen').classList.remove('hidden');
  } else if (kind === 'loss') {
    game.player.life = 0; game.winner = 'keeper'; game.phase = 'over';
    refresh(); showEnd(); $('endScreen').classList.remove('hidden');
  }
}

// --- Ambient sky: drifting lanterns over the table. ---
function animateSky() {
  const canvas = $('sky');
  const ctx = canvas.getContext('2d');
  let lanterns = [];
  function resize() {
    canvas.width = innerWidth; canvas.height = innerHeight;
    lanterns = Array.from({ length: 42 }, (_, i) => ({
      x: (i * 173) % innerWidth, y: (i * 97) % innerHeight,
      r: 1.5 + (i % 5), speed: 0.12 + (i % 7) * 0.05, hue: 28 + (i % 4) * 14,
    }));
  }
  resize();
  addEventListener('resize', resize);
  (function frame() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const l of lanterns) {
      l.y -= l.speed;
      l.x += Math.sin((l.y + l.r * 40) / 60) * 0.25;
      if (l.y < -12) { l.y = canvas.height + 12; l.x = Math.random() * canvas.width; }
      const grad = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r * 7);
      grad.addColorStop(0, `hsla(${l.hue}, 95%, 72%, .85)`);
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(l.x, l.y, l.r * 7, 0, Math.PI * 2); ctx.fill();
    }
    requestAnimationFrame(frame);
  })();
}

function launchConfetti() {
  const canvas = $('confetti');
  const ctx = canvas.getContext('2d');
  canvas.width = innerWidth; canvas.height = innerHeight;
  const pieces = Array.from({ length: 170 }, (_, i) => ({
    x: Math.random() * canvas.width, y: -30 - Math.random() * 240,
    vx: -1.6 + Math.random() * 3.2, vy: 2 + Math.random() * 3.4,
    size: 5 + Math.random() * 8, rot: Math.random() * Math.PI,
    color: ['#ffd98a', '#ff7a45', '#4fc3ff', '#7fe07a', '#c99aff'][i % 5],
  }));
  const started = performance.now();
  (function frame(now) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of pieces) {
      p.x += p.vx; p.y += p.vy; p.rot += 0.08;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
      ctx.restore();
    }
    if (now - started < 3400) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  })(started);
}

// --- Wiring ---
suitLegend();
animateSky();
refresh();
const shot = new URLSearchParams(location.hash.slice(1)).get('shot');
if (shot === 'battle' || shot === 'win' || shot === 'loss') demoState(shot);
else if (shot === 'title') { /* title screen over a fresh table */ }

$('startBtn').addEventListener('click', () => { playSound('resonance'); newMatch(); });
$('againBtn').addEventListener('click', newMatch);
$('menuBtn').addEventListener('click', () => {
  $('endScreen').classList.add('hidden');
  $('titleScreen').classList.remove('hidden');
});
$('restartBtn').addEventListener('click', () => { if (game.phase !== 'title') newMatch(); });
$('endTurnBtn').addEventListener('click', playerEndsTurn);
$('burnBtn').addEventListener('click', burnSelected);
$('helpBtn').addEventListener('click', () => $('helpScreen').classList.remove('hidden'));
$('closeHelpBtn').addEventListener('click', () => $('helpScreen').classList.add('hidden'));
$('muteBtn').addEventListener('click', () => {
  setMuted(!isMuted());
  $('muteBtn').textContent = isMuted() ? '🔇 Muted (M)' : '🔊 Sound (M)';
});
document.querySelectorAll('#difficultyRow button').forEach((btn) => {
  btn.addEventListener('click', () => {
    difficulty = btn.dataset.diff;
    document.querySelectorAll('#difficultyRow button').forEach((b) => b.classList.toggle('chosen', b === btn));
    playSound('click');
  });
});

addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'h') { $('helpScreen').classList.toggle('hidden'); return; }
  if (key === 'm') { $('muteBtn').click(); return; }
  if (!$('titleScreen').classList.contains('hidden')) {
    if (key === 'enter' || key === ' ') { event.preventDefault(); newMatch(); }
    return;
  }
  if (game.phase !== 'play' || ui.busy) return;
  if (key >= '1' && key <= '7') onHandClick(Number(key) - 1);
  else if (key === 'q' || key === 'w' || key === 'e') {
    const lane = { q: 0, w: 1, e: 2 }[key];
    if (ui.openLanes.includes(lane)) onLaneClick(lane);
    else onCreatureClick('player', lane);
  } else if (key === 'b') burnSelected();
  else if (key === ' ' || key === 'enter') { event.preventDefault(); playerEndsTurn(); }
  else if (key === 'escape') { clearSelection(); refresh(); }
});
