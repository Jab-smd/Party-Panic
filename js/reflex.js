// REFLEX RIVALS: reaction test, fastest finger, and memory sequence.
import { el, button, header, screen, panel, playerSetup } from './ui.js';
import { celebrate, reaction as moodReaction } from './fx.js';
import { sfx } from './sound.js';

// Reaction Test sentinel scores. They rank below any real reaction time.
const FALSE_START = 9999;
const TOO_SLOW = 10000;
// A valid reaction slower than this gets the 💩 + sad horn treatment.
const SLOW_MS = 300;

const GAMES = {
  reaction: {
    title: 'Reaction Test',
    blurb: 'Wait for the box to turn green, then tap. Lowest time wins. Tapping early is a false start!',
    better: 'low',
    // A real time is below the sentinel values. False starts and timeouts can never win.
    valid: v => v < FALSE_START,
    nobody: 'Nobody set a valid time. Everyone tapped too early or too slowly!',
    format: v => (v === TOO_SLOW ? 'Too slow' : v >= FALSE_START ? 'False start' : `${v} ms`),
    mood: v => (v >= FALSE_START ? 'oops' : v < 200 ? 'legend' : v < 250 ? 'great' : v <= SLOW_MS ? 'good' : 'meh'),
    run: reaction
  },
  finger: {
    title: 'Fastest Finger',
    blurb: 'Tap the big button as many times as you can in 5 seconds. Most taps wins.',
    better: 'high',
    valid: v => v > 0,
    nobody: 'Nobody got a single tap in. Try again!',
    format: v => `${v} tap${v === 1 ? '' : 's'}`,
    mood: v => (v >= 40 ? 'legend' : v >= 30 ? 'great' : v >= 20 ? 'good' : v >= 10 ? 'meh' : 'oops'),
    run: finger
  },
  memory: {
    title: 'Memory Sequence',
    blurb: 'Watch the colors light up, then repeat the pattern. It gets longer every round.',
    better: 'high',
    valid: v => v > 0,
    nobody: 'Nobody completed a round. Try again!',
    format: v => `${v} round${v === 1 ? '' : 's'}`,
    mood: v => (v >= 8 ? 'legend' : v >= 5 ? 'great' : v >= 3 ? 'good' : v >= 1 ? 'meh' : 'oops'),
    run: memory
  }
};

const PAD_COLORS = ['#ff8a1f', '#22d3ee', '#a855f7', '#facc15'];

export function start(root, goHome) {
  let gameKey = null;
  let names = [];
  let scores = [];
  let turn = 0;

  // Every timer goes through later/every so leaving the mode or finishing a turn cancels it.
  let pending = [];
  const later = (ms, fn) => {
    const id = setTimeout(fn, ms);
    pending.push(() => clearTimeout(id));
  };
  const every = (ms, fn) => {
    const id = setInterval(fn, ms);
    pending.push(() => clearInterval(id));
  };
  const stopTimers = () => {
    pending.forEach(cancel => cancel());
    pending = [];
  };
  const home = () => { stopTimers(); goHome(); };
  // The phone's back button asks "leave this game?" during a game, but not on the game list.
  let onList = false;

  const show = (...nodes) => {
    root.replaceChildren(screen(header('REFLEX RIVALS', home, { confirmLeave: !onList }), ...nodes));
  };

  function pickGame() {
    stopTimers();
    const list = el('div', 'mode-list');
    Object.entries(GAMES).forEach(([key, g]) => {
      const b = el('button', 'game-option');
      b.type = 'button';
      b.append(el('h3', '', g.title), el('p', 'muted', g.blurb));
      b.addEventListener('click', () => { gameKey = key; setupPlayers(); });
      list.append(b);
    });
    onList = true;
    show(list);
    onList = false;
  }

  function setupPlayers() {
    show(playerSetup({
      min: 1,
      max: 6,
      title: 'Who is playing?',
      onStart: (list) => { names = list; scores = []; turn = 0; nextTurn(); }
    }));
  }

  function nextTurn() {
    if (turn >= names.length) return showResults();
    const g = GAMES[gameKey];
    show(panel(
      el('p', 'round-tag', `${g.title} · ${turn + 1} of ${names.length}`),
      el('h3', 'center', `Pass the phone to ${names[turn]}`),
      el('p', 'muted center', g.blurb),
      button("I'm ready ➜", () => runTurn(names[turn]), 'cyan')
    ));
  }

  function runTurn(name) {
    stopTimers();
    const stage = el('div', 'stage');
    show(stage);
    let finished = false; // a turn can only end once, even if two events fire together
    const finish = (score) => {
      if (finished) return;
      finished = true;
      stopTimers();
      scores[turn] = { name, score };
      showTurnResult(name, score);
    };
    GAMES[gameKey].run(stage, finish, { later, every });
  }

  function showTurnResult(name, score) {
    const g = GAMES[gameKey];
    const last = turn + 1 >= names.length;
    const mood = g.mood(score);
    // A slow Reaction Test tap already played the long sad horn, so stay quiet over it.
    const quiet = gameKey === 'reaction' && mood === 'meh';
    show(panel(
      el('p', 'round-tag', `${name} scored`),
      el('h3', 'center big-score', g.format(score)),
      moodReaction(mood, { sound: !quiet }),
      button(last ? 'See results ➜' : 'Next player ➜', () => { turn += 1; nextTurn(); }, 'cyan')
    ));
  }

  function showResults() {
    const g = GAMES[gameKey];
    const sorted = [...scores].sort((a, b) => (g.better === 'low' ? a.score - b.score : b.score - a.score));
    const rows = sorted.map((r, i) => {
      const row = el('div', 'score-row', `${i + 1}. ${r.name}: ${g.format(r.score)}`);
      row.style.animationDelay = `${0.12 + i * 0.07}s`; // rows slide in one after another
      return row;
    });

    // Only valid scores can win. Equal best scores are a tie, and a solo player has no "winner".
    const valid = sorted.filter(r => g.valid(r.score));
    let headline;
    let sub = '';
    if (valid.length === 0) {
      headline = '😅 No winner this time';
      sub = g.nobody;
    } else if (names.length === 1) {
      headline = '🏁 Your result';
    } else {
      const bestScore = valid[0].score;
      const winners = valid.filter(r => r.score === bestScore).map(r => r.name);
      headline = winners.length === 1
        ? `🏆 ${winners[0]} wins!`
        : `🤝 It's a tie: ${winners.join(' & ')}`;
    }
    const win = valid.length > 0 && names.length > 1; // celebrate real wins and ties, not solo runs
    // Nobody valid: oops. Win: the winner's mood, quietly (the fanfare plays). Solo: their own mood.
    const rx = valid.length === 0
      ? moodReaction('oops')
      : moodReaction(g.mood(valid[0].score), { sound: !win });
    show(panel(
      el('p', 'round-tag', g.title),
      el('h3', win ? 'center result-title' : 'center', headline),
      rx,
      ...(sub ? [el('p', 'muted center', sub)] : []),
      ...rows,
      button('Play again ➜', () => { scores = []; turn = 0; nextTurn(); }, 'primary'),
      button('Change game', pickGame, 'ghost')
    ));
    if (win) celebrate();
  }

  pickGame();
}

// ----- Reaction test -----
function reaction(stage, finish, { later }) {
  const box = el('button', 'react-box react-wait', 'Wait for GREEN...');
  box.type = 'button';
  stage.append(box, el('p', 'muted center', 'Get ready. Do not tap until it turns green.'));

  let goTime = 0;
  let locked = false;

  later(2000 + Math.random() * 3000, () => {
    if (locked) return; // a false start already happened, so do not turn green
    goTime = performance.now();
    box.className = 'react-box react-go';
    sfx('go');
    box.textContent = 'TAP!';
    // Maximum timeout: no tap within 2 seconds of green counts as too slow.
    later(2000, () => {
      if (locked) return;
      locked = true;
      box.className = 'react-box react-fail';
      box.textContent = 'TOO SLOW!';
      sfx('buzz');
      later(900, () => finish(TOO_SLOW));
    });
  });

  box.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (locked) return;
    locked = true;
    if (!goTime) {
      box.className = 'react-box react-fail';
      box.textContent = 'FALSE START!';
      sfx('buzz');
      later(900, () => finish(FALSE_START));
      return;
    }
    const ms = Math.round(performance.now() - goTime);
    box.className = 'react-box react-done';
    // Slower than 300 ms gets a poop emoji and a sad horn; quick taps get a happy ding.
    const slow = ms > SLOW_MS;
    box.textContent = slow ? `💩 ${ms} ms` : `${ms} ms`;
    sfx(slow ? 'sadHorn' : 'ding');
    later(900, () => finish(ms));
  });
}

// ----- Fastest finger -----
function finger(stage, finish, { later, every }) {
  const label = el('p', 'center big-timer', '3');
  const counter = el('p', 'center muted', 'Taps: 0');
  const big = el('button', 'finger-btn', 'Get ready');
  big.type = 'button';
  big.disabled = true;
  stage.append(label, counter, big);

  let taps = 0;
  let active = false;
  let endAt = 0; // the exact moment the 5 seconds are over

  sfx('tick');
  later(1000, () => { label.textContent = '2'; sfx('tick'); });
  later(2000, () => { label.textContent = '1'; sfx('tick'); });
  later(3000, () => {
    sfx('go');
    label.textContent = '5.0';
    big.textContent = 'TAP!';
    big.disabled = false;
    active = true;
    const startedAt = performance.now();
    endAt = startedAt + 5000;
    every(100, () => {
      const left = Math.max(0, (endAt - performance.now()) / 1000);
      label.textContent = left.toFixed(1);
      if (left <= 0 && active) {
        active = false;
        big.disabled = true;
        big.textContent = 'Time!';
        sfx('whistle');
        // Short pause so fast tapping cannot hit buttons on the result screen by accident.
        later(900, () => finish(taps));
      }
    });
  });

  big.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    // Check the real clock too, so a tap after 5.0 s never counts even if the timer has not ticked yet.
    if (!active || performance.now() >= endAt) return;
    taps += 1;
    sfx('fingerTap', taps);
    counter.textContent = `Taps: ${taps}`;
  });
}

// ----- Memory sequence -----
function memory(stage, finish, { later }) {
  const status = el('p', 'center big-timer', '');
  const pads = PAD_COLORS.map((color, i) => {
    const b = el('button', 'pad');
    b.type = 'button';
    b.style.background = color;
    b.setAttribute('aria-label', `Color ${i + 1}`);
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); press(i); });
    return b;
  });
  const grid = el('div', 'pad-grid');
  grid.append(...pads);
  stage.append(status, grid);

  let seq = [randomPad(), randomPad(), randomPad()];
  let input = [];
  let successes = 0;
  let phase = 'show';

  function randomPad() {
    return Math.floor(Math.random() * PAD_COLORS.length);
  }

  function flash(i) {
    pads[i].classList.add('lit');
    sfx('pad', i);
    later(450, () => pads[i].classList.remove('lit'));
  }

  function playSeq() {
    phase = 'show';
    input = [];
    status.textContent = `Round ${successes + 1}: watch...`;
    seq.forEach((c, i) => later(400 + i * 650, () => flash(c)));
    later(400 + seq.length * 650, () => {
      phase = 'input';
      status.textContent = 'Your turn! Repeat it.';
    });
  }

  function press(i) {
    if (phase !== 'input') return;
    flash(i);
    if (i !== seq[input.length]) {
      phase = 'over';
      status.textContent = 'Wrong!';
      sfx('buzz');
      later(700, () => finish(successes));
      return;
    }
    input.push(i);
    if (input.length === seq.length) {
      successes += 1;
      phase = 'show';
      status.textContent = 'Nice! Get ready...';
      later(250, () => sfx('roundUp')); // after the last pad's note
      seq.push(randomPad());
      later(900, playSeq);
    }
  }

  playSeq();
}
