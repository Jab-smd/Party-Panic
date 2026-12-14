import { el } from './js/ui.js';
import * as chaos from './js/chaos.js';
import * as spy from './js/spy.js';
import * as reflex from './js/reflex.js';
import * as mayhem from './js/mayhem.js';

const root = document.getElementById('game-root');

const MODES = [
  { id: 'chaos', title: 'CHAOS CARDS', blurb: 'Silly challenges and questions', icon: '🃏', mod: chaos },
  { id: 'spy', title: "WHO'S THE SPY?", blurb: 'Give clues, bluff and vote', icon: '🕵️', mod: spy },
  { id: 'reflex', title: 'REFLEX RIVALS', blurb: 'Fast hands and sharp memory', icon: '⚡', mod: reflex },
  { id: 'mayhem', title: 'MINI MAYHEM', blurb: 'Tiny games, big rivalries', icon: '🎲', mod: mayhem },
];

function showMenu() {
  const logo = el('div', 'logo');
  logo.append(
    el('h1', 'logo-main', 'PARTY PANIC!'),
    el('p', 'logo-sub', 'Pass the phone. Break the ice.')
  );

  const grid = el('div', 'mode-grid');
  MODES.forEach((m) => {
    const tile = el('button', `mode-tile tile-${m.id}`);
    tile.type = 'button';
    tile.append(
      el('span', 'tile-icon', m.icon),
      el('span', 'tile-title', m.title),
      el('span', 'tile-blurb', m.blurb)
    );
    tile.addEventListener('click', () => openMode(m));
    grid.append(tile);
  });

  const section = el('section', 'screen menu');
  section.append(logo, grid, el('p', 'footer-note', 'One phone, all friends. Works offline.'));
  root.replaceChildren(section);
}

function openMode(m) {
  root.replaceChildren();
  m.mod.start(root, showMenu);
}

// When the on-screen keyboard opens, make sure the box being typed in stays visible.
document.addEventListener('focusin', (e) => {
  if (e.target instanceof HTMLInputElement) {
    setTimeout(() => e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
  }
});

showMenu();
