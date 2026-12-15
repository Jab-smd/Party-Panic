// Sound effects (and matching vibrations) for every game. All sounds are made on the fly with the Web Audio API,
// so there are no audio files to load, nothing to download, and it works offline.
//
//   sfx('tap')            play a named sound (does nothing when sound is OFF)
//   soundToggle('full')   a ready-made ON/OFF button (remembers the choice)
//
// Phones only allow audio after the first touch, so the audio engine starts on the first
// tap anywhere. It is paused when the app goes to the background to save battery.
// Any audio error is swallowed: a missing sound must never break the game.

const STORE_KEY = 'pp-sound';
const MASTER_VOLUME = 0.55;

let ctx = null;
let master = null;
let noiseBuf = null;
let enabled = readSetting();
let detune = 1; // small random pitch change per play, so repeated sounds don't feel robotic

function readSetting() {
  try { return localStorage.getItem(STORE_KEY) !== 'off'; } catch { return true; }
}

function saveSetting() {
  try { localStorage.setItem(STORE_KEY, enabled ? 'on' : 'off'); } catch { /* private mode: fine */ }
}

// Creates the audio engine the first time it is needed, and wakes it if the phone paused it.
function audio() {
  if (!ctx) {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = MASTER_VOLUME;
      // A gentle limiter so several sounds at once never clip or get painfully loud.
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.ratio.value = 8;
      master.connect(limiter).connect(ctx.destination);
    } catch {
      ctx = null;
      return null;
    }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

// ----- Building blocks -----

// One note. freq -> to makes it slide. Times are in seconds, relative to "now".
function tone({ freq, to = freq, type = 'sine', dur = 0.12, vol = 0.3, at = 0, attack = 0.005 }) {
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq * detune, t);
  if (to !== freq) osc.frequency.exponentialRampToValueAtTime(to * detune, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

// A burst of filtered noise: whooshes, swishes and drum-like hits.
function noise({ dur = 0.2, vol = 0.25, at = 0, freq = 1200, to = freq, q = 1, kind = 'bandpass' }) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); // 1 second, reused
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filter = ctx.createBiquadFilter();
  filter.type = kind;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(freq, t);
  if (to !== freq) filter.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

// A quick run of notes, e.g. a little fanfare.
function arp(freqs, { step = 0.08, type = 'triangle', dur = 0.16, vol = 0.25, at = 0 } = {}) {
  freqs.forEach((f, i) => tone({ freq: f, type, dur, vol, at: at + i * step }));
}

// One brassy "wah" note: a buzzy wave through a filter that opens and closes, like a horn
// played with a plunger mute. wobble adds vibrato (for the long last note of a sad horn).
function hornNote({ freq, to = freq, dur = 0.3, vol = 0.22, at = 0, wobble = 0 }) {
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(freq, t);
  if (to !== freq) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  let lfo = null;
  if (wobble) {
    lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 6;
    depth.gain.value = wobble;
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + dur + 0.02);
  }
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 4;
  filter.frequency.setValueAtTime(300, t);
  filter.frequency.exponentialRampToValueAtTime(1400, t + Math.min(0.12, dur * 0.4)); // "wah" opens
  filter.frequency.exponentialRampToValueAtTime(350, t + dur);                        // and closes
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
  g.gain.setValueAtTime(vol, t + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(filter).connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

// The four Memory Sequence pads each have their own note (C, E, G, high C).
const PAD_NOTES = [523.25, 659.25, 783.99, 1046.5];

// ----- The sound library -----
const SOUNDS = {
  // General UI
  tap: () => tone({ freq: 620, to: 520, type: 'triangle', dur: 0.06, vol: 0.18 }),
  // Every kind of button has its own voice, so tapping around never sounds samey.
  tapGo: () => tone({ freq: 500, to: 900, type: 'triangle', dur: 0.09, vol: 0.2 }),            // orange "go" buttons: up-chirp
  tapNext: () => tone({ freq: 380, to: 760, type: 'sine', dur: 0.08, vol: 0.28 }),            // cyan "next" buttons: bubble pop
  tapPick: () => {                                                                         // purple picks: wood block
    tone({ freq: 900, type: 'square', dur: 0.035, vol: 0.1 });
    tone({ freq: 450, type: 'sine', dur: 0.08, vol: 0.25 });
  },
  tapBack: () => tone({ freq: 520, to: 330, type: 'triangle', dur: 0.08, vol: 0.16 }),         // ghost/back buttons: soft down-blip
  tapChip: () => tone({ freq: 1200, to: 1000, type: 'sine', dur: 0.05, vol: 0.16 }),           // chips: tiny pluck
  tapOption: () => {                                                                       // game list: two-note "ding-dong"
    tone({ freq: 740, type: 'triangle', dur: 0.08, vol: 0.18 });
    tone({ freq: 988, type: 'triangle', dur: 0.1, vol: 0.18, at: 0.06 });
  },
  open: () => {
    noise({ dur: 0.22, vol: 0.12, freq: 600, to: 3000, q: 0.8 });
    arp([523, 784], { step: 0.07, dur: 0.12, vol: 0.18 });
  },
  toggleOn: () => arp([660, 990], { step: 0.06, dur: 0.1, vol: 0.2 }),

  // Chaos Cards
  card: () => {
    noise({ dur: 0.18, vol: 0.22, freq: 2500, to: 700, q: 0.7 });
    tone({ freq: 300, to: 520, type: 'triangle', dur: 0.12, vol: 0.12, at: 0.05 });
  },
  skip: () => {
    noise({ dur: 0.16, vol: 0.18, freq: 900, to: 3500, q: 0.7 });
    tone({ freq: 520, to: 330, type: 'triangle', dur: 0.14, vol: 0.15 });
  },
  allDone: () => arp([523, 659, 784, 1047], { step: 0.09, dur: 0.22, vol: 0.22 }),

  // Countdowns and timing
  tick: () => tone({ freq: 880, type: 'square', dur: 0.07, vol: 0.12 }),
  go: () => {
    tone({ freq: 1320, type: 'square', dur: 0.22, vol: 0.16 });
    tone({ freq: 660, type: 'triangle', dur: 0.22, vol: 0.18 });
  },
  buzz: () => {
    tone({ freq: 150, type: 'sawtooth', dur: 0.35, vol: 0.2 });
    tone({ freq: 157, type: 'sawtooth', dur: 0.35, vol: 0.2 });
  },
  whistle: () => {
    tone({ freq: 2100, to: 2400, type: 'sine', dur: 0.12, vol: 0.18 });
    tone({ freq: 2100, to: 1900, type: 'sine', dur: 0.3, vol: 0.18, at: 0.13 });
  },
  ding: () => {
    tone({ freq: 1568, type: 'sine', dur: 0.5, vol: 0.22 });
    tone({ freq: 3136, type: 'sine', dur: 0.3, vol: 0.06 });
  },
  // Fastest Finger: rises in pitch the more you tap (capped so it stays pleasant).
  fingerTap: (n = 0) => tone({ freq: 400 + Math.min(n, 60) * 12, type: 'square', dur: 0.04, vol: 0.08 }),

  // Memory Sequence pads
  pad: (i = 0) => tone({ freq: PAD_NOTES[i % PAD_NOTES.length], type: 'triangle', dur: 0.38, vol: 0.26 }),
  roundUp: () => arp([784, 988, 1175], { step: 0.07, dur: 0.14, vol: 0.2 }),

  // Memory Match / small successes and misses
  flip: () => noise({ dur: 0.06, vol: 0.2, freq: 3000, q: 1.5 }),
  match: () => arp([880, 1320], { step: 0.07, dur: 0.18, vol: 0.22, type: 'sine' }),
  miss: () => tone({ freq: 260, to: 200, type: 'triangle', dur: 0.2, vol: 0.18 }),

  // Rock Paper Scissors
  lock: () => {
    tone({ freq: 180, to: 90, type: 'sine', dur: 0.12, vol: 0.3 });
    noise({ dur: 0.05, vol: 0.12, freq: 2000, q: 1 });
  },
  clash: () => {
    noise({ dur: 0.3, vol: 0.28, freq: 800, to: 200, q: 0.6, kind: 'lowpass' });
    tone({ freq: 110, to: 55, type: 'sine', dur: 0.3, vol: 0.35 });
  },

  // Number Guess
  higher: () => arp([440, 554, 659], { step: 0.06, dur: 0.1, vol: 0.18, type: 'square' }),
  lower: () => arp([659, 554, 440], { step: 0.06, dur: 0.1, vol: 0.18, type: 'square' }),
  error: () => tone({ freq: 220, type: 'square', dur: 0.12, vol: 0.12 }),

  // Who's the Spy?
  reveal: () => {
    tone({ freq: 110, to: 220, type: 'sine', dur: 0.35, vol: 0.25 });
    noise({ dur: 0.3, vol: 0.08, freq: 400, to: 1600, q: 2 });
  },
  vote: () => {
    tone({ freq: 200, to: 120, type: 'sine', dur: 0.1, vol: 0.3 });
    noise({ dur: 0.07, vol: 0.14, freq: 1500, q: 1 });
  },
  tie: () => {
    tone({ freq: 400, to: 300, type: 'triangle', dur: 0.18, vol: 0.18 });
    tone({ freq: 300, to: 400, type: 'triangle', dur: 0.18, vol: 0.18, at: 0.18 });
  },
  caught: () => {
    tone({ freq: 196, type: 'sawtooth', dur: 0.2, vol: 0.12 });
    arp([392, 523, 659], { step: 0.1, dur: 0.25, vol: 0.2, at: 0.12 });
  },
  sad: () => {
    [392, 370, 349, 311].forEach((f, i) => tone({
      freq: f, to: i === 3 ? 262 : f, type: 'sawtooth', dur: i === 3 ? 0.6 : 0.24, vol: 0.12, at: i * 0.26
    }));
  },

  // Sad horn "wah wah wah waaah" (Reaction Test: slower than 300 ms)
  sadHorn: () => {
    hornNote({ freq: 233, dur: 0.28, at: 0 });
    hornNote({ freq: 220, dur: 0.28, at: 0.32 });
    hornNote({ freq: 208, dur: 0.28, at: 0.64 });
    hornNote({ freq: 196, to: 185, dur: 0.9, at: 0.96, wobble: 7 });
  },

  // ----- Result reactions (one sound per mood) -----
  rxLegend: () => {                                   // rocket launch + sparkle
    noise({ dur: 0.5, vol: 0.14, freq: 400, to: 5000, q: 0.7 });
    arp([784, 988, 1175, 1568, 1976], { step: 0.06, dur: 0.18, vol: 0.18, type: 'sine', at: 0.25 });
  },
  rxGreat: () => {                                    // happy "woo-hoo" slide
    tone({ freq: 400, to: 900, type: 'triangle', dur: 0.18, vol: 0.22 });
    tone({ freq: 600, to: 1200, type: 'triangle', dur: 0.22, vol: 0.2, at: 0.2 });
  },
  rxGood: () => {                                     // springy boing
    tone({ freq: 220, to: 660, type: 'sine', dur: 0.12, vol: 0.28 });
    tone({ freq: 660, to: 440, type: 'sine', dur: 0.2, vol: 0.18, at: 0.12 });
  },
  rxMeh: () => tone({ freq: 900, to: 300, type: 'sine', dur: 0.6, vol: 0.2 }),   // slide whistle going down
  rxOops: () => {                                     // cartoon bonk
    tone({ freq: 300, to: 80, type: 'sine', dur: 0.25, vol: 0.4 });
    noise({ dur: 0.08, vol: 0.2, freq: 1800, q: 2 });
  },
  milestone: () => arp([659, 784, 1047], { step: 0.07, dur: 0.14, vol: 0.2, type: 'square' }),

  // ----- Spin the Wheel -----
  wheelSpin: () => noise({ dur: 0.6, vol: 0.18, freq: 300, to: 2400, q: 0.8 }),
  wheelTick: (speed = 1) => {                         // the clicker hitting a peg; higher when fast
    tone({ freq: 1400 + speed * 900, type: 'square', dur: 0.02, vol: 0.06 });
    noise({ dur: 0.025, vol: 0.12, freq: 3500, q: 3 });
  },
  wheelStop: () => {
    tone({ freq: 523, type: 'triangle', dur: 0.12, vol: 0.2 });
    tone({ freq: 784, type: 'triangle', dur: 0.12, vol: 0.2, at: 0.1 });
    tone({ freq: 1047, type: 'triangle', dur: 0.5, vol: 0.24, at: 0.2 });
    tone({ freq: 1319, type: 'sine', dur: 0.5, vol: 0.12, at: 0.2 });
  },

  // Spies win: a sneaky, tiptoeing minor riff instead of a happy fanfare.
  spiesWin: () => {
    [220, 262, 311, 294, 262, 247, 220].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.14, vol: 0.22, at: i * 0.13 }));
    tone({ freq: 110, type: 'sine', dur: 0.9, vol: 0.25, at: 0.9 });
  },

  // Big wins (played together with the confetti). 'win' picks one of these at random.
  winBrass: () => {                                   // "ta-da!" chord
    hornNote({ freq: 392, dur: 0.14, vol: 0.16 });
    hornNote({ freq: 523, dur: 0.6, vol: 0.18, at: 0.16 });
    hornNote({ freq: 659, dur: 0.6, vol: 0.14, at: 0.16 });
    hornNote({ freq: 784, dur: 0.6, vol: 0.12, at: 0.16 });
  },
  winXylo: () => {                                    // sparkly xylophone run up and back
    [1047, 1319, 1568, 2093, 1568, 2093].forEach((f, i) => tone({ freq: f, type: 'sine', dur: 0.25, vol: 0.2, at: i * 0.07 }));
  },
  winParty: () => {                                   // party horn blast + claps
    hornNote({ freq: 330, to: 660, dur: 0.35, vol: 0.18 });
    for (let i = 0; i < 6; i++) noise({ dur: 0.05, vol: 0.2, freq: 1800, q: 1.2, at: 0.4 + i * 0.11 + Math.random() * 0.03 });
  },
  win: () => {
    const pick = Math.floor(Math.random() * 4);
    if (pick === 1) return SOUNDS.winBrass();
    if (pick === 2) return SOUNDS.winXylo();
    if (pick === 3) return SOUNDS.winParty();
    arp([523, 659, 784], { step: 0.1, dur: 0.18, vol: 0.22 });
    tone({ freq: 1047, type: 'triangle', dur: 0.6, vol: 0.25, at: 0.3 });
    tone({ freq: 1319, type: 'sine', dur: 0.6, vol: 0.12, at: 0.3 });
    noise({ dur: 0.5, vol: 0.06, freq: 6000, q: 0.5, kind: 'highpass', at: 0.3 });
  },
};

// ----- Vibration (haptics) -----
// Every sound has a matching buzz, so the phone "feels" the game too. Inside the Android app it
// uses Capacitor's Haptics plugin; in a browser it falls back to navigator.vibrate where supported.
// Vibration has its own ON/OFF switch, so it also works with the sound turned off.
const VIBRATE_KEY = 'pp-vibrate';
let vibrateEnabled = (() => { try { return localStorage.getItem(VIBRATE_KEY) !== 'off'; } catch { return true; } })();
let lastBuzzAt = 0;

// Kinds of buzz: light/medium/heavy taps, success/error patterns, and long rumbles.
const BUZZ_FOR = {
  tap: 'light', tapGo: 'light', tapNext: 'light', tapPick: 'light', tapBack: 'light', tapChip: 'light', tapOption: 'light',
  flip: 'light', card: 'light', skip: 'light', tick: 'light', lock: 'medium', vote: 'medium', pad: 'light',
  fingerTap: 'light', wheelTick: 'tick', higher: 'light', lower: 'light', reveal: 'medium', open: 'medium',
  go: 'heavy', clash: 'heavy', match: 'medium', milestone: 'medium', rxGood: 'medium', tie: 'medium', toggleOn: 'medium',
  miss: 'warning', error: 'warning', rxMeh: 'warning',
  buzz: 'error', rxOops: 'error',
  ding: 'success', roundUp: 'success', allDone: 'success', caught: 'success', rxGreat: 'success', wheelStop: 'success',
  win: 'party', winBrass: 'party', winXylo: 'party', winParty: 'party', rxLegend: 'party',
  sadHorn: 'rumble', sad: 'rumble', spiesWin: 'rumble',
};
// Browser fallback patterns (milliseconds of vibrate / pause / vibrate ...).
const WEB_PATTERN = {
  tick: 6, light: 10, medium: 22, heavy: 45, warning: [25, 40, 25], error: [60, 40, 60],
  success: [20, 50, 35], party: [30, 50, 30, 50, 80], rumble: [300, 120, 500],
};

function buzz(kind) {
  if (!vibrateEnabled || !kind) return;
  const now = performance.now();
  // Light buzzes are skipped when they come too close together (wheel clicks, fast tapping).
  if ((kind === 'tick' || kind === 'light') && now - lastBuzzAt < 45) return;
  lastBuzzAt = now;
  try {
    const H = globalThis.Capacitor?.Plugins?.Haptics;
    if (H) {
      const done = (p) => { if (p && typeof p.catch === 'function') p.catch(() => {}); };
      if (kind === 'tick') return done(H.selectionChanged());
      if (kind === 'light') return done(H.impact({ style: 'LIGHT' }));
      if (kind === 'medium') return done(H.impact({ style: 'MEDIUM' }));
      if (kind === 'heavy') return done(H.impact({ style: 'HEAVY' }));
      if (kind === 'warning') return done(H.notification({ type: 'WARNING' }));
      if (kind === 'error') return done(H.notification({ type: 'ERROR' }));
      if (kind === 'success') return done(H.notification({ type: 'SUCCESS' }));
      if (kind === 'party') {
        done(H.notification({ type: 'SUCCESS' }));
        setTimeout(() => done(H.impact({ style: 'HEAVY' })), 260);
        return;
      }
      if (kind === 'rumble') return done(H.vibrate({ duration: 700 }));
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(WEB_PATTERN[kind] || 10);
  } catch { /* vibration is a bonus: never let it break the game */ }
}

// Play a sound by name (and its matching vibration). Extra values (like a pad number) go to the sound.
// Sounds that get a slightly different pitch every time (not musical ones like the pads).
const VARY = new Set(['tap', 'tapGo', 'tapNext', 'tapPick', 'tapBack', 'tapChip', 'tapOption', 'flip',
  'card', 'skip', 'lock', 'vote', 'miss', 'fingerTap', 'wheelTick', 'rxGood', 'rxOops', 'rxGreat']);

export function sfx(name, ...args) {
  buzz(BUZZ_FOR[name]);
  if (!enabled) return;
  const make = SOUNDS[name];
  if (!make || !audio()) return;
  detune = VARY.has(name) ? 0.94 + Math.random() * 0.12 : 1;
  try { make(...args); } catch { /* never let a sound break the game */ }
  detune = 1;
}

export function soundOn() {
  return enabled;
}

export function setSound(on) {
  enabled = !!on;
  saveSetting();
  document.querySelectorAll('.sound-toggle').forEach(paintToggle); // keep every ON/OFF button in sync
  if (enabled) sfx('toggleOn');
}

export function setVibrate(on) {
  vibrateEnabled = !!on;
  try { localStorage.setItem(VIBRATE_KEY, vibrateEnabled ? 'on' : 'off'); } catch { /* fine */ }
  document.querySelectorAll('.sound-toggle').forEach(paintToggle);
  if (vibrateEnabled) buzz('medium'); // a little buzz so you can feel it is back on
}

function paintToggle(b) {
  const full = b.dataset.style === 'full';
  if (b.dataset.kind === 'vibrate') {
    b.textContent = vibrateEnabled ? '📳 Vibration ON' : '📴 Vibration OFF';
    b.setAttribute('aria-pressed', String(vibrateEnabled));
    b.setAttribute('aria-label', vibrateEnabled ? 'Vibration is on. Tap to turn it off.' : 'Vibration is off. Tap to turn it on.');
    return;
  }
  b.textContent = full ? (enabled ? '🔊 Sound ON' : '🔇 Sound OFF') : (enabled ? '🔊' : '🔇');
  b.setAttribute('aria-pressed', String(enabled));
  b.setAttribute('aria-label', enabled ? 'Sound is on. Tap to mute.' : 'Sound is off. Tap to turn it on.');
}

function makeToggle(kind, style, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `sound-toggle sound-toggle-${style}`;
  b.dataset.style = style;
  b.dataset.kind = kind;
  b.addEventListener('click', onClick);
  paintToggle(b);
  return b;
}

// ON/OFF buttons. 'full' shows text (main menu), 'icon' is a small round button (game headers).
export function soundToggle(style = 'icon') {
  return makeToggle('sound', style, () => setSound(!enabled));
}

export function vibrateToggle() {
  return makeToggle('vibrate', 'full', () => setVibrate(!vibrateEnabled));
}

// ----- Automatic setup -----
if (typeof document !== 'undefined') {
  // Unlock audio on the very first touch (phones block sound before that).
  document.addEventListener('pointerdown', () => { if (enabled) audio(); }, { capture: true, passive: true });

  // A click for ordinary buttons, chips and menu options, with a different sound for each kind.
  // Buttons that make their own special sound carry data-quiet so they don't get a second one.
  const TAP_FOR = [
    ['.btn-primary', 'tapGo'], ['.btn-cyan', 'tapNext'], ['.btn-purple', 'tapPick'],
    ['.btn-ghost', 'tapBack'], ['.chip', 'tapChip'], ['.game-option', 'tapOption'], ['.btn', 'tap'],
  ];
  document.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target.closest('.btn, .chip, .game-option') : null;
    if (!target || target.closest('[data-quiet]')) return;
    const hit = TAP_FOR.find(([sel]) => target.matches(sel));
    sfx(hit ? hit[1] : 'tap');
  }, true);

  // Pause the audio engine while the app is in the background.
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {});
    else if (enabled) ctx.resume().catch(() => {});
  });
}
