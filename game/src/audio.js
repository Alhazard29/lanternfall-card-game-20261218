// Tiny WebAudio synth: every sound is generated, no audio files ship.
// Bells for resonance, paper snaps for cards, a low toll for defeat.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, seconds, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + seconds);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.05);
}

export function playSound(name) {
  switch (name) {
    case 'draw': tone(660, 0.09, 'triangle', 0.05, 0, 880); break;
    case 'summon': tone(196, 0.22, 'triangle', 0.14); tone(392, 0.18, 'sine', 0.08, 0.05); break;
    case 'spell': tone(880, 0.3, 'sine', 0.1, 0, 1320); tone(1174, 0.25, 'sine', 0.06, 0.08); break;
    case 'attack': tone(160, 0.16, 'sawtooth', 0.1, 0, 70); break;
    case 'hit': tone(110, 0.2, 'square', 0.08, 0, 55); break;
    case 'death': tone(330, 0.4, 'triangle', 0.1, 0, 82); break;
    case 'resonance':
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'sine', 0.09, i * 0.09));
      break;
    case 'burn': tone(240, 0.25, 'sawtooth', 0.06, 0, 480); break;
    case 'shield': tone(440, 0.3, 'sine', 0.09); tone(660, 0.3, 'sine', 0.07, 0.07); break;
    case 'win': [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.7, 'triangle', 0.12, i * 0.14)); break;
    case 'lose': [392, 330, 262, 196].forEach((f, i) => tone(f, 0.8, 'sine', 0.12, i * 0.22)); break;
    case 'click': tone(740, 0.05, 'triangle', 0.04); break;
    default: break;
  }
}
