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

// ----- Phone back button -----
// The newest header on screen decides what the phone's back button does. Games where
// leaving would lose progress pass { confirmLeave: true } and get an "are you sure?" first.
let backTarget = null;   // { onBack, confirmLeave } or null on the main menu
let closeDialog = null;  // closes the open dialog, if there is one

export function header(title, onBack, { confirmLeave = false } = {}) {
  backTarget = { onBack, confirmLeave };
  const h = el('div', 'mode-header');
  h.append(button('← Menu', onBack, 'ghost'), el('h2', 'mode-title', title), soundToggle('icon'));
  return h;
}

// Called by the main menu: back now means "leave the app".
export function clearBack() {
  backTarget = null;
  if (closeDialog) closeDialog();
}

// Handles one press of the phone's back button. Returns false when there is nowhere
// to go back to (main menu), so the caller can close the app.
export function handleBack() {
  if (closeDialog) { closeDialog(); return true; }          // back closes a dialog = "keep playing"
  if (!backTarget) return false;
  const { onBack, confirmLeave } = backTarget;
  if (!confirmLeave) { onBack(); return true; }
  confirmDialog({
    title: 'Leave this game?',
    text: 'The game in progress will be lost.',
    yes: '← Back to menu',
    no: 'Keep playing',
    onYes: onBack,
  });
  return true;
}

// A small pop-up with two choices. Tapping outside it, or pressing back, picks "no".
export function confirmDialog({ title, text, yes, no, onYes }) {
  if (closeDialog) closeDialog();
  const backdrop = el('div', 'dialog-backdrop');
  const box = el('div', 'dialog');
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', title);
  const close = () => {
    backdrop.remove();
    if (closeDialog === close) closeDialog = null;
  };
  const noBtn = button(no, close, 'cyan');
  box.append(
    el('h3', 'center', title),
    el('p', 'muted center', text),
    noBtn,
    button(yes, () => { close(); onYes(); }, 'ghost')
  );
  backdrop.append(box);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  document.body.append(backdrop);
  closeDialog = close;
  noBtn.focus();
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

// The last group of players is remembered on the phone, so the next game is one tap away.
const PLAYERS_KEY = 'pp-players';

function loadPlayers() {
  try {
    const list = JSON.parse(localStorage.getItem(PLAYERS_KEY) || '[]');
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    return list.filter((n) => {
      if (typeof n !== 'string' || !n.trim() || seen.has(n.toLowerCase())) return false;
      seen.add(n.toLowerCase());
      return true;
    }).map(n => n.trim().slice(0, 12));
  } catch { return []; }
}

function savePlayers(names) {
  try { localStorage.setItem(PLAYERS_KEY, JSON.stringify(names)); } catch { /* private mode: just not remembered */ }
}

// A reusable "who is playing?" screen: type names, tap a name to remove it.
// It starts filled with the last group (up to this game's maximum).
export function playerSetup({ min = 2, max = 8, title, onStart }) {
  const names = loadPlayers().slice(0, max);
  let remembered = names.length > 0; // true until the list is changed
  const input = el('input', 'text-input');
  input.type = 'text';
  input.placeholder = 'Type a name';
  input.maxLength = 12;
  input.setAttribute('aria-label', 'Player name');
  const info = el('p', 'muted center');
  const chips = el('div', 'chips');
  const startBtn = button('Start game ➜', () => {
    savePlayers(names);
    onStart([...names]);
  }, 'primary');
  const clearBtn = button('Clear all names', () => { names.length = 0; remembered = false; render(); input.focus(); }, 'ghost');

  function render() {
    chips.replaceChildren(...names.map((name, i) => {
      const c = el('button', 'chip chip-on', `${name} ✕`);
      c.type = 'button';
      c.setAttribute('aria-label', `Remove ${name}`);
      c.addEventListener('click', () => { names.splice(i, 1); remembered = false; render(); });
      return c;
    }));
    if (names.length < min) {
      info.textContent = `Add at least ${min} player${min > 1 ? 's' : ''} (${names.length}/${max})`;
    } else if (remembered) {
      info.textContent = 'Same players as last time? Just tap Start!';
    } else {
      info.textContent = `${names.length} player${names.length > 1 ? 's' : ''} ready. Tap a name to remove it.`;
    }
    startBtn.disabled = names.length < min;
    // A locked button says what is missing, so nobody thinks the game is frozen.
    const missing = min - names.length;
    startBtn.textContent = missing > 0 ? `Add ${missing} more player${missing === 1 ? '' : 's'}` : 'Start game ➜';
    clearBtn.hidden = names.length === 0;
  }

  function add() {
    const name = input.value.trim();
    if (!name || names.length >= max) return;
    if (names.some(n => n.toLowerCase() === name.toLowerCase())) {
      info.textContent = 'That name is already in the game.';
      return;
    }
    names.push(name);
    remembered = false;
    input.value = '';
    render();
    input.focus();
  }

  input.addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
  const row = el('div', 'row');
  row.append(input, button('Add', add, 'cyan'));
  const wrap = panel(el('h3', 'center', title), row, chips, info, startBtn, clearBtn);
  render();
  return wrap;
}
