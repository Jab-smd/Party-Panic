// Small visual effects shared by the games: confetti for wins, result reactions, floating
// emojis, and a "reduce motion" check. Everything is plain HTML moved with CSS (transform +
// opacity only), so it stays smooth on ordinary phones. Nothing here can block gameplay.
import { sfx } from './sound.js';

const COLORS = ['#ff8a1f', '#22d3ee', '#a855f7', '#ff4fa3', '#facc15'];

// True when the phone's "reduce motion / remove animations" setting is on.
export function reducedMotion() {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// A short burst of confetti falling over the screen. It removes itself afterwards.
// The win fanfare plays even with reduce motion on (sound is not motion).
// sound: which win sound to play ('win' picks a random fanfare), or false for none.
export function celebrate(count = 26, sound = 'win') {
  if (sound) sfx(sound);
  if (reducedMotion()) return;
  const layer = document.createElement('div');
  layer.className = 'confetti';
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < count; i++) {
    const piece = document.createElement('span');
    piece.className = 'confetti-piece';
    piece.style.left = `${Math.round(Math.random() * 100)}%`;
    piece.style.background = COLORS[i % COLORS.length];
    piece.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 160)}px`);
    piece.style.setProperty('--rot', `${Math.round(Math.random() * 720 - 360)}deg`);
    piece.style.setProperty('--delay', `${(Math.random() * 0.35).toFixed(2)}s`);
    piece.style.setProperty('--dur', `${(1.3 + Math.random() * 0.8).toFixed(2)}s`);
    layer.append(piece);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 2600);
}

// ----- Result reactions -----
// A big bouncing emoji with a fun line, a sound that matches the mood, and a burst of
// floating emojis. Five moods, from best to worst. Each pick is random so it stays fresh.
const MOODS = {
  legend: {
    emojis: ['🚀', '🤯', '👑', '🦄', '🏆'],
    lines: ['LEGENDARY!', 'Are you even human?!', 'Hall of fame!', 'Unstoppable!', 'Absolute superstar!'],
    sound: 'rxLegend',
  },
  great: {
    emojis: ['🔥', '😎', '⭐', '💪', '🎯'],
    lines: ['On fire!', 'So cool!', 'Awesome job!', 'Nailed it!', 'Big brain move!'],
    sound: 'rxGreat',
  },
  good: {
    emojis: ['👍', '😄', '🙌', '✨', '🐬'],
    lines: ['Nice one!', 'Not bad at all!', 'Solid!', 'Good stuff!', 'Nicely done!'],
    sound: 'rxGood',
  },
  meh: {
    emojis: ['🐢', '😅', '🥱', '🐌', '🦥'],
    lines: ['Slow and steady...', 'Did you fall asleep?', 'Wakey wakey!', 'The snail says hi!', 'Warm-up round, right?'],
    sound: 'rxMeh',
  },
  oops: {
    emojis: ['💥', '🙈', '🤡', '🫠', '🙃'],
    lines: ['Oopsie!', 'Whoops-a-daisy!', 'That did NOT go to plan!', 'Ouch!', 'Better luck next time!'],
    sound: 'rxOops',
  },
};

const randomFrom = (list) => list[Math.floor(Math.random() * list.length)];

// Builds the reaction element and plays its sound and emoji burst right away.
//   mood:  'legend' | 'great' | 'good' | 'meh' | 'oops'
//   line:  optional text instead of a random one; emoji: optional emoji instead of a random one
//   sound: false when the game already played a sound for this moment
export function reaction(mood, { line, emoji, sound = true } = {}) {
  const m = MOODS[mood] || MOODS.good;
  const face = emoji || randomFrom(m.emojis);
  const box = document.createElement('div');
  box.className = `reaction reaction-${mood}`;
  const big = document.createElement('div');
  big.className = 'reaction-emoji';
  big.textContent = face;
  big.setAttribute('aria-hidden', 'true');
  const text = document.createElement('p');
  text.className = 'reaction-line';
  text.textContent = line || randomFrom(m.lines);
  box.append(big, text);
  if (sound) sfx(m.sound);
  emojiBurst([face, ...m.emojis.filter(e => e !== face).slice(0, 2)], mood === 'legend' ? 18 : 10);
  return box;
}

// Emojis that float up from the bottom of the screen and fade out.
export function emojiBurst(emojis, count = 10) {
  if (reducedMotion() || !emojis.length) return;
  const layer = document.createElement('div');
  layer.className = 'emoji-burst';
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < count; i++) {
    const piece = document.createElement('span');
    piece.className = 'emoji-float';
    piece.textContent = emojis[i % emojis.length];
    piece.style.left = `${Math.round(5 + Math.random() * 90)}%`;
    piece.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 80)}px`);
    piece.style.setProperty('--size', `${(1.4 + Math.random() * 1.4).toFixed(2)}rem`);
    piece.style.setProperty('--delay', `${(Math.random() * 0.4).toFixed(2)}s`);
    piece.style.setProperty('--dur', `${(1.4 + Math.random() * 0.9).toFixed(2)}s`);
    layer.append(piece);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 2800);
}
