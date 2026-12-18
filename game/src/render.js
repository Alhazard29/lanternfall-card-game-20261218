// DOM renderer: draws the whole table from engine state each change.
// Cards are big, high-contrast and readable shrunk to a thumbnail.
import { CARDS, SUITS, SUIT_ORDER } from './cards.js';
import { keeperIntent } from './ai.js';

const $ = (id) => document.getElementById(id);
const LANE_NAMES = ['LEFT LANE', 'CENTRE LANE', 'RIGHT LANE'];

export function cardElement(id, opts = {}) {
  const def = CARDS[id];
  const suit = SUITS[def.suit];
  const el = document.createElement('div');
  el.className = 'card' + (opts.className ? ' ' + opts.className : '');
  el.style.setProperty('--suit', suit.color);
  el.style.setProperty('--deep', suit.deep);
  el.style.setProperty('--glow', suit.glow);
  const atk = opts.atk ?? def.atk;
  const hp = opts.hp ?? def.hp;
  const badges = def.kind === 'creature'
    ? `<span class="atkBadge" title="Attack">⚔ ${atk}</span>
       <span class="hpBadge${hp < (opts.maxHp ?? def.hp) ? ' hurt' : ''}" title="Health">♥ ${hp}</span>`
    : `<span class="spellTag">✦ SPELL</span><span class="spellTag">${suit.shape}</span>`;
  el.innerHTML = `
    <div class="costOrb" title="Ember cost">${def.cost}</div>
    <div class="suitChip">${suit.shape} ${suit.name}</div>
    <div class="art">${def.glyph}</div>
    <div class="cardName">${def.name}</div>
    <div class="cardText">${def.text}</div>
    ${opts.poison ? `<div class="poisonTag">☠ venom ${opts.poison}</div>` : ''}
    <div class="badges">${badges}</div>
    ${opts.keyHint ? `<div class="keyHint">[${opts.keyHint}]</div>` : ''}`;
  if (opts.onClick) el.addEventListener('click', opts.onClick);
  if (opts.title) el.title = opts.title;
  return el;
}

function heroRow(game, side, ui) {
  const h = game[side];
  const row = $(side === 'keeper' ? 'keeperRow' : 'playerRow');
  const pct = Math.max(0, Math.min(100, (h.life / 30) * 100));
  const aiming = ui.aiming && ui.aiming.targetsHero;
  row.className = 'heroRow' + (aiming ? ' targetable' : '');
  row.innerHTML = `
    <div class="heroFace ${side}">${side === 'keeper' ? '🎭' : '🏮'}</div>
    <div class="heroName">${side === 'keeper' ? 'THE KEEPER' : 'YOU'}
      <small>${side === 'keeper' ? 'keeper of the ninth bell' : 'lantern-bearer'} · hand ${h.hand.length}</small></div>
    <div class="lifeBar"><div class="lifeFill ${side}" style="width:${pct}%"></div>
      <div class="lifeText">♥ ${h.life} life</div></div>
    ${h.shield > 0 ? `<div class="shieldBadge">🛡 Shield ${h.shield}</div>` : ''}
    ${side === 'keeper' ? `<div class="handBacks" title="The Keeper's hand">${'<i>🏮</i>'.repeat(h.hand.length)}</div>` : ''}
    <div class="deckBadge">🂠 Deck ${h.deck.length}</div>`;
  row.onclick = aiming ? () => ui.onHeroTarget(side) : null;
}

function boardRow(game, side, ui) {
  const row = $(side === 'keeper' ? 'keeperBoard' : 'playerBoard');
  row.innerHTML = '';
  game[side].board.forEach((creature, lane) => {
    const laneEl = document.createElement('div');
    const foeCreature = game[side === 'player' ? 'keeper' : 'player'].board[lane];
    laneEl.className = 'lane'
      + (ui.openLanes.includes(lane) && side === 'player' ? ' open' : '')
      + (side === 'player' && !creature && foeCreature ? ' threatened' : '');
    laneEl.innerHTML = `<span class="laneLabel">${LANE_NAMES[lane]}${side === 'player' && !creature && foeCreature ? ' · ⚠ OPEN!' : ''}</span>`;
    if (creature) {
      const ready = side === 'player' && creature.ready && !creature.attacked && game.active === 'player' && !ui.busy;
      const targetable = ui.aiming && ui.aiming.targetsCreature && side === ui.aiming.targetSide;
      const card = cardElement(creature.id, {
        atk: creature.atk, hp: creature.hp, maxHp: creature.maxHp, poison: creature.poison,
        className: [
          ready ? 'attackable readyGlow' : '',
          targetable ? 'targetable' : '',
          !creature.ready && !creature.attacked ? 'sleeping' : '',
          creature.justPlayed ? 'justPlayed' : '',
        ].join(' '),
        title: ready ? 'Click to attack straight ahead' : CARDS[creature.id].text,
        onClick: () => ui.onCreatureClick(side, lane),
      });
      card.dataset.side = side;
      card.dataset.lane = lane;
      laneEl.appendChild(card);
    } else if (ui.openLanes.includes(lane) && side === 'player') {
      laneEl.addEventListener('click', () => ui.onLaneClick(lane));
    }
    row.appendChild(laneEl);
  });
}

function handRow(game, ui) {
  const hand = $('hand');
  hand.innerHTML = '';
  const h = game.player;
  h.hand.forEach((id, i) => {
    const def = CARDS[id];
    const tilt = (i - (h.hand.length - 1) / 2) * 2.2;
    const card = cardElement(id, {
      keyHint: i + 1,
      className: [
        ui.selected === i ? 'selected' : '',
        def.cost > h.ember ? 'unaffordable' : '',
        ui.justDealt ? 'dealt' : '',
      ].join(' '),
      title: def.cost > h.ember ? `Needs ${def.cost} Ember` : 'Click to select',
      onClick: () => ui.onHandClick(i),
    });
    card.style.transform = `rotate(${tilt}deg) translateY(${Math.abs(tilt) * 2}px)`;
    card.style.animationDelay = `${i * 70}ms`;
    hand.appendChild(card);
  });
  if (!h.hand.length) hand.innerHTML = '<div style="color:#a98fd6;font-weight:800;padding-bottom:70px">No cards in hand — end the turn to draw.</div>';
  const orbs = '●'.repeat(Math.min(10, h.ember)) + '○'.repeat(Math.max(0, h.emberMax - h.ember));
  $('emberBox').innerHTML = `<div>EMBER</div><div class="emberNum">🔥 ${h.ember}<small>/${h.emberMax}</small></div>
    <div class="orbs">${orbs}</div><div style="font-size:11px;color:#cdb8ff">turn ${game.turn}</div>`;
}

export function render(game, ui) {
  const favored = SUITS[game.favored];
  $('favoredBanner').innerHTML =
    `Favored suit: <span style="color:${favored.color}">${favored.shape} ${favored.name}</span> <small>(+1 attack on summon)</small>`;
  $('favoredBanner').style.borderColor = favored.color;
  $('intentBar').textContent = game.phase === 'play' ? keeperIntent(game) : '';
  heroRow(game, 'keeper', ui);
  heroRow(game, 'player', ui);
  boardRow(game, 'keeper', ui);
  boardRow(game, 'player', ui);
  handRow(game, ui);
  $('log').innerHTML = game.log.slice(-9).map((line) => `<div>${line}</div>`).join('');
  $('endTurnBtn').disabled = ui.busy || game.active !== 'player' || game.phase !== 'play';
  $('burnBtn').disabled = ui.busy || ui.selected === null || game.player.burnedThisTurn || game.phase !== 'play';
  $('burnBtn').innerHTML = game.player.burnedThisTurn
    ? '🔥 Burn used<br><small>once a turn</small>'
    : '🔥 Burn selected<br><small>+1 Ember, once a turn (B)</small>';
}

export function suitLegend() {
  $('suitLegend').innerHTML = SUIT_ORDER.map((key) => {
    const s = SUITS[key];
    return `<span style="color:${s.color};border-color:${s.color}">${s.shape} ${s.name}</span>`;
  }).join('');
}

export function floater(side, lane, text, color) {
  const selector = lane === -1
    ? `#${side === 'keeper' ? 'keeperRow' : 'playerRow'} .heroFace`
    : `.card[data-side="${side}"][data-lane="${lane}"]`;
  const anchor = document.querySelector(selector);
  if (!anchor) return;
  const rect = anchor.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'floater';
  el.textContent = text;
  el.style.color = color;
  el.style.left = `${rect.left + rect.width / 2 - 24}px`;
  el.style.top = `${rect.top + 8}px`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

export function shakeCard(side, lane) {
  const el = document.querySelector(`.card[data-side="${side}"][data-lane="${lane}"]`);
  if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
}

let toastTimer = null;
export function toast(text) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1250);
}
