// MINI MAYHEM: a small menu of quick party games.
import { el, button, header, screen, panel, playerSetup, shuffle } from './ui.js';
import { celebrate, reaction, emojiBurst } from './fx.js';
import { sfx } from './sound.js';

const MOVES = [
  { id: 'rock', icon: '✊', beats: 'scissors', verb: 'Rock smashes scissors!' },
  { id: 'paper', icon: '✋', beats: 'rock', verb: 'Paper wraps up rock!' },
  { id: 'scissors', icon: '✌️', beats: 'paper', verb: 'Scissors snip paper!' }
];
const EMOJIS = ['🍕', '🎈', '🚀', '🐸', '🌈', '⭐', '🍩', '🎸'];

export function start(root, goHome) {
  let pending = [];
  const later = (ms, fn) => {
    const id = setTimeout(fn, ms);
    pending.push(() => clearTimeout(id));
  };
  const stopTimers = () => {
    pending.forEach(cancel => cancel());
    pending = [];
  };
  const home = () => { stopTimers(); goHome(); };

  // The phone's back button asks "leave this game?" during a game, but not on the game list.
  let onList = false;
  const show = (...nodes) => root.replaceChildren(screen(header('MINI MAYHEM', home, { confirmLeave: !onList }), ...nodes));

  const GAMES = [
    { title: 'Rock Paper Scissors', blurb: 'Secret picks, pass the phone. First to 3 round wins takes the match.', run: runRps },
    { title: 'Memory Match', blurb: 'Find matching pairs. A match means you go again!', run: runMemory },
    { title: 'Number Guess', blurb: 'The phone picks a secret number from 1 to 100. Take turns guessing!', run: runGuess }
  ];

  function menu() {
    stopTimers();
    const list = el('div', 'mode-list');
    GAMES.forEach((g) => {
      const b = el('button', 'game-option');
      b.type = 'button';
      b.append(el('h3', '', g.title), el('p', 'muted', g.blurb));
      b.addEventListener('click', () => g.run(ctx));
      list.append(b);
    });
    onList = true;
    show(list);
    onList = false;
  }

  const ctx = { show, menu, later, stopTimers };
  menu();
}

// ----- Rock Paper Scissors (two players, pass-and-pick) -----
function runRps({ show, menu }) {
  const names = ['Player 1', 'Player 2'];
  let score = [0, 0];
  let picks = [null, null];

  function play() {
    score = [0, 0];
    picks = [null, null];
    pickFor(0);
  }

  function pickFor(p) {
    const row = el('div', 'move-row');
    let chosen = false; // ignores repeated taps so one pick can only count once
    MOVES.forEach((m) => {
      const b = el('button', 'move-btn', m.icon);
      b.type = 'button';
      b.setAttribute('aria-label', m.id);
      b.addEventListener('click', () => {
        if (chosen) return;
        chosen = true;
        picks[p] = m;
        sfx('lock');
        if (p === 0) cover();
        else reveal();
      });
      row.append(b);
    });
    show(panel(
      el('h3', 'center', `${names[p]}, pick your move`),
      el('p', 'muted center', 'Keep it secret from the other player!'),
      row
    ));
  }

  function cover() {
    show(panel(
      el('h3', 'center', 'Pass the phone to Player 2'),
      el('p', 'muted center', 'Player 1, look away!'),
      button("I'm Player 2 ➜", () => pickFor(1), 'cyan')
    ));
  }

  function reveal() {
    const [a, b] = picks;
    let winner = -1;
    if (a.id !== b.id) winner = a.beats === b.id ? 0 : 1;
    if (winner >= 0) score[winner] += 1;
    const matchOver = score.some(s => s >= 3);

    const next = matchOver
      ? el('div', 'row')
      : button('Next round ➜', () => pickFor(0), 'primary');
    if (matchOver) {
      next.append(
        button('Play again', play, 'cyan'),
        button('All games', menu, 'ghost')
      );
    }

    // The clash/tie sound (or the win fanfare) already plays, so the reaction stays quiet.
    const rx = matchOver
      ? reaction('legend', { line: `${names[winner]} is the champion!`, sound: false })
      : winner < 0
        ? reaction('good', { emoji: '🤝', line: 'Great minds think alike!', sound: false })
        : reaction('great', { emoji: picks[winner].icon, line: picks[winner].verb, sound: false });
    show(panel(
      el('h3', 'center', winner < 0 ? "It's a tie!" : `${names[winner]} wins the round!`),
      el('div', 'vs-row', `${a.icon}  vs  ${b.icon}`),
      rx,
      el('p', 'center big-score', `${score[0]} : ${score[1]}`),
      matchOver
        ? el('h3', 'center result-title', `🏆 ${names[score[0] >= 3 ? 0 : 1]} wins the match!`)
        : el('p', 'muted center', 'First to 3 round wins takes the match.'),
      next
    ));
    if (matchOver) celebrate();
    else sfx(winner < 0 ? 'tie' : 'clash');
  }

  play();
}

// ----- Memory Match (turn-based, matches keep your turn) -----
function runMemory({ show, menu, later }) {
  const setup = () => show(playerSetup({
    min: 1,
    max: 4,
    title: 'Who is playing?',
    onStart: beginBoard
  }));

  function beginBoard(names) {
    const deck = shuffle([...EMOJIS, ...EMOJIS]).map(e => ({ e, open: false, done: false }));
    const scores = names.map(() => 0);
    let turn = 0;
    let first = null;   // { card, btn }
    let locked = false;
    let matched = 0;
    let misses = 0;  // wrong pairs, used to rate a solo game
    let streak = 0;  // matches in a row by the same player

    const info = el('p', 'center muted');
    const grid = el('div', 'memory-grid');
    const buttons = deck.map((card) => {
      const b = el('button', 'mem-card', '?');
      b.type = 'button';
      b.addEventListener('click', () => flip(card, b));
      return b;
    });
    grid.append(...buttons);

    function renderInfo() {
      info.textContent = `${names[turn]}'s turn · ${names.map((n, i) => `${n} ${scores[i]}`).join(' · ')}`;
    }

    function setFace(btn, card, open) {
      btn.textContent = open ? card.e : '?';
      btn.classList.toggle('open', open);
    }

    function flip(card, btn) {
      if (locked || card.open || card.done) return;
      card.open = true;
      setFace(btn, card, true);
      sfx('flip');

      if (!first) {
        first = { card, btn };
        return;
      }

      locked = true;
      if (first.card.e === card.e) {
        const a = first;
        a.card.done = true;
        card.done = true;
        a.btn.classList.add('matched');
        btn.classList.add('matched');
        scores[turn] += 1;
        matched += 2;
        first = null;
        locked = false;
        renderInfo();
        streak += 1;
        if (matched === deck.length) finish(); // finish() plays the win sound
        else if (streak >= 2) {
          // Combo! Several matches in a row get a bigger sound and a few flames.
          sfx('milestone');
          emojiBurst(['🔥', '⚡', '🤩'], 4 + streak * 2);
          info.textContent = `🔥 ${streak} in a row! ${info.textContent}`;
        } else sfx('match');
        return;
      }

      const a = first;
      first = null;
      misses += 1;
      streak = 0;
      later(350, () => sfx('miss'));
      later(800, () => {
        a.card.open = false;
        card.open = false;
        setFace(a.btn, a.card, false);
        setFace(btn, card, false);
        turn = (turn + 1) % names.length;
        locked = false;
        renderInfo();
      });
    }

    function finish() {
      const best = Math.max(...scores);
      const winners = names.filter((_, i) => scores[i] === best);
      const headline = winners.length === 1
        ? `🏆 ${winners[0]} wins!`
        : `🤝 It's a tie: ${winners.join(' & ')}`;
      // Solo: rate the game by how few wrong pairs it took. Groups: cheer for the winner.
      const solo = names.length === 1;
      const mood = !solo ? 'legend'
        : misses <= 4 ? 'legend' : misses <= 8 ? 'great' : misses <= 12 ? 'good' : misses <= 18 ? 'meh' : 'oops';
      const party = mood === 'legend' || mood === 'great';
      show(panel(
        el('h3', 'center result-title', solo ? `🧠 All pairs found!` : headline),
        reaction(mood, {
          line: solo ? `${misses} wrong guess${misses === 1 ? '' : 'es'}. ${mood === 'legend' ? 'Memory master!' : ''}`.trim() : undefined,
          sound: !party
        }),
        el('p', 'center', names.map((n, i) => `${n}: ${scores[i]} pair${scores[i] === 1 ? '' : 's'}`).join('  ·  ')),
        button('Play again', () => beginBoard(names), 'primary'),
        button('All games', menu, 'ghost')
      ));
      if (party) celebrate();
    }

    renderInfo();
    show(panel(info, grid));
  }

  setup();
}

// ----- Number Guess (phone picks a secret, players take turns) -----
function runGuess({ show, menu }) {
  const setup = () => show(playerSetup({
    min: 2,
    max: 6,
    title: 'Who is guessing?',
    onStart: beginGuess
  }));

  function beginGuess(names) {
    const secret = 1 + Math.floor(Math.random() * 100);
    let turn = 0;
    let guesses = 0;
    const tried = new Set(); // numbers already guessed, so nobody wastes a turn repeating one

    const hint = el('h3', 'center', `${names[turn]}, guess a number from 1 to 100`);
    const msg = el('p', 'muted center'); // errors and notes show here, the turn line stays put
    const input = el('input', 'text-input');
    input.type = 'number';
    input.inputMode = 'numeric';
    input.min = '1';
    input.max = '100';
    input.placeholder = '1 to 100';
    input.setAttribute('aria-label', 'Your guess');
    const log = el('div', 'guess-log');

    function submit() {
      const n = Number(input.value);
      if (input.value.trim() === '' || !Number.isInteger(n) || n < 1 || n > 100) {
        msg.textContent = 'Type a whole number from 1 to 100.';
        sfx('error');
        return;
      }
      if (tried.has(n)) {
        msg.textContent = `${n} was already guessed. Try a different number!`;
        input.select();
        sfx('error');
        return;
      }
      tried.add(n);
      msg.textContent = '';
      guesses += 1;
      if (n === secret) {
        // The winner always gets a happy reaction; it just gets bigger the faster it was found.
        const mood = guesses <= 3 ? 'legend' : guesses <= 6 ? 'great' : 'good';
        const line = mood === 'legend' ? 'Mind reader! 🔮' : guesses > 10 ? 'Took a while, but you got it! 😅' : undefined;
        show(panel(
          el('h3', 'center result-title', `🎉 ${names[turn]} wins!`),
          reaction(mood, { line, sound: false }),
          el('p', 'center', `The number was ${secret}. It took ${guesses} guess${guesses === 1 ? '' : 'es'}.`),
          button('Play again', () => beginGuess(names), 'primary'),
          button('All games', menu, 'ghost')
        ));
        celebrate();
        return;
      }
      const dir = n < secret ? 'Higher ⬆️' : 'Lower ⬇️';
      sfx(n < secret ? 'higher' : 'lower');
      // Hot / cold hint so younger players get a feel for how close they are.
      const gap = Math.abs(n - secret);
      const heat = gap <= 3 ? '🔥 Super hot!' : gap <= 10 ? '♨️ Warm' : gap <= 25 ? '🌤️ Cool' : '🥶 Freezing!';
      log.prepend(el('div', 'log-row', `${names[turn]} guessed ${n}: ${dir}  ${heat}`));
      turn = (turn + 1) % names.length;
      hint.textContent = `${names[turn]}'s turn`;
      input.value = '';
      input.focus();
    }

    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
    const row = el('div', 'row');
    const guessBtn = button('Guess ➜', submit, 'cyan');
    guessBtn.dataset.quiet = ''; // the result of the guess makes the sound
    row.append(input, guessBtn);
    show(panel(hint, row, msg, log));
    input.focus();
  }

  setup();
}
