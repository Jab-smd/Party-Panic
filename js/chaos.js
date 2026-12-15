// CHAOS CARDS: random challenge and question cards with categories and skip.
//   Next card = "we did it / answered it, show the next card" (counts up the card number).
//   Skip      = "pass on this card, no pressure" (shows a Skipped banner, number does not go up).
// A card is never shown twice in the same session. "Session" means until the app is
// closed or reloaded, even if you leave Chaos Cards and come back, or change category.
import { el, button, header, screen, shuffle } from './ui.js';
import { CARDS, CATEGORIES } from './cards-data.js';
import { sfx } from './sound.js';
import { emojiBurst } from './fx.js';

const MILESTONE_EVERY = 5; // every 5th card gets a little party

const FILTERS = ['All', ...CATEGORIES];
const seen = new Set(); // every card already shown this session (lives outside start())

const isValid = (c) => c && c.text && c.category;

export function start(root, goHome) {
  let filter = 'All';
  let deck = [];
  let shown = 0;           // card number for the current category
  let exhausted = false;   // true when every card in the category was already shown

  const cardBox = el('div', 'card-box');
  const notice = el('p', 'notice');
  notice.hidden = true;
  notice.setAttribute('aria-live', 'polite');
  const info = el('p', 'muted center');
  const chipRow = el('div', 'chips');

  const inFilter = () => CARDS.filter(c => isValid(c) && (filter === 'All' || c.category === filter));
  const unseen = () => inFilter().filter(c => !seen.has(c));

  function refillDeck() {
    deck = shuffle(unseen());
  }

  function updateButtons() {
    skipBtn.disabled = exhausted;
    nextBtn.textContent = exhausted ? 'Reshuffle ➜' : 'Next card ➜';
  }

  function showEmpty() {
    const total = inFilter().length;
    exhausted = total > 0;
    sfx(total > 0 ? 'allDone' : 'miss');
    cardBox.replaceChildren(el('div', 'card card-empty',
      total === 0
        ? 'No cards in this category yet.'
        : `You have played all ${total} ${filter === 'All' ? '' : filter + ' '}cards! 🎉`));
    notice.hidden = true;
    info.textContent = total === 0
      ? 'Pick another category.'
      : 'Pick another category, or tap Reshuffle to play this one again.';
    updateButtons();
  }

  // skipped = true  -> show the Skipped banner, keep the card number the same
  // skipped = false -> count this as a new card
  function drawCard(skipped = false) {
    if (deck.length === 0) refillDeck();
    const card = deck.pop();
    if (!card) return showEmpty();

    seen.add(card);
    exhausted = false;
    if (!skipped || shown === 0) shown += 1;

    const view = el('div', `card card-${card.category.toLowerCase()}${skipped ? ' card-skipped' : ''}`);
    view.append(
      el('span', 'card-tag', card.category),
      el('p', 'card-text', card.text),
      el('p', 'card-hint', 'Optional. Skip anytime.')
    );
    cardBox.replaceChildren(view);
    sfx(skipped ? 'skip' : 'card');

    if (skipped) {
      notice.textContent = '⏭ Skipped! No pressure, here is a new card.';
      notice.hidden = false;
    } else if (shown % MILESTONE_EVERY === 0) {
      notice.textContent = `🎉 ${shown} cards! The chaos is strong with this group!`;
      notice.hidden = false;
      sfx('milestone');
      emojiBurst(['🎉', '🤪', '🔥'], 10);
    } else {
      notice.hidden = true;
    }
    const left = deck.length;
    info.textContent = `Card #${shown} · ${left} left in ${filter}`;
    updateButtons();
  }

  // Next button: normal draw, or start the category over once it is used up.
  function onNext() {
    if (exhausted) {
      inFilter().forEach(c => seen.delete(c));
      shown = 0;
      deck = [];
    }
    drawCard(false);
  }

  function renderChips() {
    chipRow.replaceChildren(...FILTERS.map((f) => {
      const b = el('button', `chip${f === filter ? ' chip-on' : ''}`, f);
      b.type = 'button';
      b.dataset.quiet = ''; // drawing the card makes the sound
      b.addEventListener('click', () => {
        filter = f;
        shown = 0;
        exhausted = false;
        deck = [];
        renderChips();
        drawCard();
      });
      return b;
    }));
  }

  const skipBtn = button('Skip', () => drawCard(true), 'ghost');
  const nextBtn = button('Next card ➜', onNext, 'primary');
  skipBtn.dataset.quiet = '';
  nextBtn.dataset.quiet = '';
  const row = el('div', 'row');
  row.append(skipBtn, nextBtn);

  refillDeck();
  cardBox.replaceChildren(el('div', 'card card-empty', 'Tap “Next card” to start the chaos!'));
  info.textContent = 'Pick a category, then draw.';
  renderChips();

  root.replaceChildren(screen(
    header('CHAOS CARDS', goHome),
    chipRow,
    cardBox,
    notice,
    info,
    row
  ));
}
