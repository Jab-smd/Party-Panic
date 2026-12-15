// Small shared helpers for building screens with plain DOM calls.
import { soundToggle } from './sound.js';

export function el(tag, cls = '', text = '') {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}

export function button(label, onClick, variant = 'primary') {
  const b = el('button', `btn btn-${variant}`, label);
  b.type = 'button';
  b.addEventListener('click', () => onClick());
  return b;
}

export function screen(...children) {
  const s = el('section', 'screen');
  s.append(...children);
  return s;
}

export function header(title, onBack) {
  const h = el('div', 'mode-header');
  h.append(button('← Menu', onBack, 'ghost'), el('h2', 'mode-title', title), soundToggle('icon'));
  return h;
}

export function panel(...children) {
  const p = el('div', 'panel');
  p.append(...children);
  return p;
}

// Random whole number from 0 to n-1. Uses the device's secure random generator
// when available (no bias, no patterns) and falls back to Math.random.
export function randomInt(n) {
  const c = globalThis.crypto;
  if (c && typeof c.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / n) * n; // reject values that would favour small numbers
    do { c.getRandomValues(buf); } while (buf[0] >= limit);
    return buf[0] % n;
  }
  return Math.floor(Math.random() * n);
}

// Fisher-Yates shuffle: every ordering is equally likely.
export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pick(list) {
  return list[randomInt(list.length)];
}

// A reusable "who is playing?" screen: type names, tap a name to remove it.
export function playerSetup({ min = 2, max = 8, title, onStart }) {
  const names = [];
  const input = el('input', 'text-input');
  input.type = 'text';
  input.placeholder = 'Type a name';
  input.maxLength = 12;
  input.setAttribute('aria-label', 'Player name');
  const info = el('p', 'muted center');
  const chips = el('div', 'chips');
  const startBtn = button('Start game ➜', () => onStart([...names]), 'primary');

  function render() {
    chips.replaceChildren(...names.map((name, i) => {
      const c = el('button', 'chip chip-on', `${name} ✕`);
      c.type = 'button';
      c.addEventListener('click', () => { names.splice(i, 1); render(); });
      return c;
    }));
    info.textContent = names.length < min
      ? `Add at least ${min} player${min > 1 ? 's' : ''} (${names.length}/${max})`
      : `${names.length} player${names.length > 1 ? 's' : ''} ready. Tap a name to remove it.`;
    startBtn.disabled = names.length < min;
  }

  function add() {
    const name = input.value.trim();
    if (!name || names.length >= max) return;
    if (names.some(n => n.toLowerCase() === name.toLowerCase())) {
      info.textContent = 'That name is already in the game.';
      return;
    }
    names.push(name);
    input.value = '';
    render();
    input.focus();
  }

  input.addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
  const row = el('div', 'row');
  row.append(input, button('Add', add, 'cyan'));
  const wrap = panel(el('h3', 'center', title), row, chips, info, startBtn);
  render();
  return wrap;
}
