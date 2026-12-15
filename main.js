import { el, clearBack, handleBack } from './js/ui.js';
import { reducedMotion } from './js/fx.js';
import { sfx, soundToggle, vibrateToggle } from './js/sound.js';
import * as chaos from './js/chaos.js';
import * as spy from './js/spy.js';
import * as reflex from './js/reflex.js';
import * as mayhem from './js/mayhem.js';
import * as wheel from './js/wheel.js';

const root = document.getElementById('game-root');

const MODES = [
  { id: 'chaos', title: 'CHAOS CARDS', blurb: 'Silly challenges and questions', icon: '🃏', mod: chaos },
  { id: 'spy', title: "WHO'S THE SPY?", blurb: 'Give clues, bluff and vote', icon: '🕵️', mod: spy },
  { id: 'reflex', title: 'REFLEX RIVALS', blurb: 'Fast hands and sharp memory', icon: '⚡', mod: reflex },
  { id: 'mayhem', title: 'MINI MAYHEM', blurb: 'Tiny games, big rivalries', icon: '🎲', mod: mayhem },
  { id: 'wheel', title: 'SPIN THE WHEEL', blurb: "Can't decide? Let the wheel choose your day!", icon: '🎡', mod: wheel },
];

let opening = false; // stops a double tap from opening a mode twice

// ----- Background: each mode gets its own colors and slowly drifting emojis -----
const BG_EMOJIS = {
  menu: ['🎉', '🎈', '⭐', '🃏', '🎲', '🎡', '⚡', '🕵️'],
  chaos: ['🃏', '🤪', '🎭', '💥', '🙃', '🎉'],
  spy: ['🕵️', '🔍', '❓', '🤫', '👀', '🗝️'],
  reflex: ['⚡', '⏱️', '👆', '🧠', '💨', '🎯'],
  mayhem: ['🎲', '✊', '✋', '✌️', '🍕', '🎈'],
  wheel: ['🎡', '🍀', '🔮', '⭐', '🍔', '🎯'],
};
const bgLayer = el('div', 'bg-layer');
bgLayer.setAttribute('aria-hidden', 'true');
document.body.prepend(bgLayer);

function setTheme(id) {
  document.body.dataset.mode = id;
  const set = BG_EMOJIS[id] || BG_EMOJIS.menu;
  const pieces = [];
  for (let i = 0; i < 10; i++) {
    const s = el('span', 'bg-emoji', set[i % set.length]);
    const dur = 18 + Math.random() * 16;
    s.style.left = `${Math.round(i * 10 + Math.random() * 8)}%`;
    s.style.setProperty('--s', `${(1.8 + Math.random() * 1.8).toFixed(2)}rem`);
    s.style.setProperty('--d', `${dur.toFixed(1)}s`);
    s.style.setProperty('--delay', `${(-Math.random() * dur).toFixed(1)}s`); // already spread out on screen
    s.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 120)}px`);
    s.style.setProperty('--r', `${Math.round((Math.random() - 0.5) * 360)}deg`);
    pieces.push(s);
  }
  bgLayer.replaceChildren(...pieces);
}

function showMenu() {
  setTheme('menu');
  const logo = el('div', 'logo');
  logo.append(
    el('h1', 'logo-main', 'PARTY PANIC!'),
    el('p', 'logo-sub', 'Pass the phone. Break the ice.')
  );

  const grid = el('div', 'mode-grid');
  MODES.forEach((m) => {
    const tile = el('button', `mode-tile tile-${m.id}`);
    tile.type = 'button';
    tile.dataset.quiet = ''; // plays its own "open" sound below
    tile.append(
      el('span', 'tile-icon', m.icon),
      el('span', 'tile-title', m.title),
      el('span', 'tile-blurb', m.blurb)
    );
    tile.addEventListener('click', () => {
      if (opening) return;
      opening = true;
      sfx('open');
      const go = () => { opening = false; openMode(m); };
      if (reducedMotion()) return go();
      // Quick "pressed" pop on the chosen tile, then open the game.
      tile.classList.add('picked');
      grid.classList.add('has-pick');
      setTimeout(go, 160);
    });
    grid.append(tile);
  });

  clearBack(); // on the menu, the phone's back button closes the app
  const section = el('section', 'screen menu');
  const settings = el('div', 'settings-row');
  settings.append(soundToggle('full'), vibrateToggle());
  section.append(logo, grid, settings, el('p', 'footer-note', 'One phone, all friends. Works offline.'));
  root.replaceChildren(section);
}

function openMode(m) {
  setTheme(m.id);
  root.replaceChildren();
  m.mod.start(root, showMenu);
}

// When the on-screen keyboard opens, make sure the box being typed in stays visible.
document.addEventListener('focusin', (e) => {
  if (e.target && e.target.tagName === 'INPUT') {
    const box = e.target;
    setTimeout(() => {
      if (box.isConnected && typeof box.scrollIntoView === 'function') {
        box.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    }, 300);
  }
});

// Phone back button (Android): go back inside the game; on the main menu, close the app.
// window.Capacitor.Plugins only exists inside the Android app, not in a normal browser.
const App = globalThis.Capacitor?.Plugins?.App;
if (App && typeof App.addListener === 'function') {
  App.addListener('backButton', () => {
    if (!handleBack()) App.exitApp();
  });
}

showMenu();
