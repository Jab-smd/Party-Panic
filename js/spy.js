// WHO'S THE SPY?: secret word, hidden roles, clues, and a secret group vote.
import { el, button, header, screen, panel, playerSetup, pick, shuffle } from './ui.js';
import { celebrate, reaction } from './fx.js';
import { sfx } from './sound.js';

const WORDS = [
  'Pizza', 'Beach', 'Volcano', 'Library', 'Robot', 'Birthday party', 'Circus',
  'Airport', 'Hospital', 'Dinosaur', 'Pirate ship', 'Zoo', 'Cinema', 'Snowman',
  'Rainbow', 'Football', 'Ice cream', 'Castle', 'Spaceship', 'Jungle', 'Bakery',
  'School', 'Mountain', 'Submarine', 'Skateboard', 'Campfire', 'Waterfall'
];

const spyWord = (n) => (n === 1 ? 'spy' : 'spies');

export function start(root, goHome) {
  let players = [];   // { name, role: 'crew' | 'spy', alive }
  let word = '';
  let spyCount = 1;
  let round = 1;

  // Listeners on document/window must be removed when the screen changes or
  // the player leaves, otherwise they pile up. show() and home() clean them.
  let cleanups = [];
  const listen = (target, type, fn) => {
    target.addEventListener(type, fn);
    cleanups.push(() => target.removeEventListener(type, fn));
  };
  const clearListeners = () => {
    cleanups.forEach(undo => undo());
    cleanups = [];
  };
  const home = () => { clearListeners(); goHome(); };
  // The phone's back button asks "leave this game?" once roles are dealt, not while typing names.
  let onSetup = false;

  const show = (...nodes) => {
    clearListeners();
    root.replaceChildren(screen(header("WHO'S THE SPY?", home, { confirmLeave: !onSetup }), ...nodes));
  };

  function setup() {
    onSetup = true;
    show(playerSetup({
      min: 3,
      max: 10,
      title: 'Who is playing?',
      onStart: (names) => {
        players = names.map(name => ({ name, role: 'crew', alive: true }));
        onSetup = false;
        chooseSpies();
      }
    }));
  }

  function chooseSpies() {
    const max = Math.max(1, Math.floor(players.length / 3));
    spyCount = Math.min(spyCount, max);
    const opts = el('div', 'chips');
    for (let n = 1; n <= max; n++) {
      const b = el('button', `chip${n === spyCount ? ' chip-on' : ''}`, n === 1 ? '1 spy' : `${n} spies`);
      b.type = 'button';
      b.addEventListener('click', () => { spyCount = n; chooseSpies(); });
      opts.append(b);
    }
    show(panel(
      el('h3', 'center', 'How many spies?'),
      el('p', 'muted center', `${players.length} players. Up to ${max} ${spyWord(max)} allowed.`),
      opts,
      button('Deal the roles ➜', newGame, 'primary')
    ));
  }

  function newGame() {
    word = pick(WORDS);
    players.forEach(p => { p.role = 'crew'; p.alive = true; });
    // Shuffle all seat numbers, then the first spyCount seats become spies.
    // Every player has the same chance, and every new game reshuffles from scratch.
    shuffle(players.map((_, i) => i)).slice(0, spyCount).forEach(i => { players[i].role = 'spy'; });
    round = 1;
    showPass(0);
  }

  // Privacy step 1: the phone goes to one player, nothing secret on screen yet.
  function showPass(i) {
    const p = players[i];
    show(panel(
      el('h3', 'center', `Pass the phone to ${p.name}`),
      el('p', 'muted center', 'Everyone else, look away!'),
      button(`I am ${p.name} ➜`, () => showReveal(i), 'cyan')
    ));
  }

  // Privacy step 2: the role appears only while the button is held down.
  // It is hidden again if the player lets go, slides off the button, the touch is
  // cancelled, or the page loses focus / goes to the background.
  function showReveal(i) {
    const p = players[i];
    const secret = el('div', 'secret', 'Hold the button to see your role');
    const hold = el('button', 'btn btn-primary btn-block', 'Hold to reveal');
    hold.type = 'button';
    hold.dataset.quiet = ''; // makes its own sound when the role appears
    const isLast = i + 1 >= players.length;
    const doneBtn = button(isLast ? 'Everyone has seen their role ➜' : 'Done, next player ➜',
      () => (isLast ? showDiscuss() : showPass(i + 1)), 'cyan');
    doneBtn.disabled = true; // unlocked after the role has been viewed once
    const doneLabel = doneBtn.textContent;
    doneBtn.textContent = '👆 Hold the button above first';

    const on = () => {
      if (document.hidden) return;
      secret.textContent = p.role === 'spy'
        ? '🕵️ YOU ARE THE SPY!\nBluff your way through.'
        : `Secret word:\n${word}`;
      secret.classList.add('shown');
      sfx('reveal');
      doneBtn.disabled = false;
      doneBtn.textContent = doneLabel;
    };
    const off = () => {
      secret.textContent = 'Hold the button to see your role';
      secret.classList.remove('shown');
    };
    hold.addEventListener('pointerdown', (e) => { e.preventDefault(); on(); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => hold.addEventListener(ev, off));
    hold.addEventListener('contextmenu', (e) => e.preventDefault());

    show(panel(
      el('h3', 'center', p.name),
      secret,
      hold,
      doneBtn
    ));

    // Registered after show() so they belong to this screen and are cleaned up with it.
    listen(document, 'visibilitychange', () => { if (document.hidden) off(); });
    listen(window, 'blur', off);
    listen(window, 'pagehide', off);
  }

  function showDiscuss() {
    const alive = players.filter(p => p.alive);
    show(panel(
      el('p', 'round-tag', `Round ${round}`),
      el('h3', 'center', 'Give a clue!'),
      el('p', 'muted center', 'Go around the group. Each person says one word or short sentence about the secret word. Spies must bluff!'),
      el('p', 'muted center', `Still in: ${alive.map(p => p.name).join(', ')}`),
      button('Time to vote ➜', () => beginVote(alive, false), 'cyan')
    ));
  }

  // Secret vote: each living player passes the phone and taps one name (not their own).
  // A tie triggers one revote between only the tied names. If the revote also ties,
  // nobody is voted out and the round continues.
  function beginVote(candidates, isRevote) {
    const voters = players.filter(p => p.alive);
    const votes = new Map(); // player -> number of votes

    const askVoter = (i) => {
      if (i >= voters.length) return tally();
      const voter = voters[i];
      const note = isRevote
        ? 'Revote: only the tied players are on the ballot.'
        : 'Vote in secret. Everyone else, look away!';
      const kids = [
        el('h3', 'center', `Pass the phone to ${voter.name}`),
        el('p', 'muted center', note),
        button(`I am ${voter.name} ➜`, () => showBallot(i), 'cyan')
      ];
      if (i === 0 && !isRevote) kids.push(button('Back to clues', showDiscuss, 'ghost'));
      show(panel(...kids));
    };

    const showBallot = (i) => {
      const voter = voters[i];
      const list = el('div', 'vote-list');
      let voted = false; // ignores repeated taps so one ballot counts once
      candidates.filter(c => c !== voter).forEach((c) => {
        const b = button(c.name, () => {
          if (voted) return;
          voted = true;
          sfx('vote');
          votes.set(c, (votes.get(c) || 0) + 1);
          askVoter(i + 1);
        }, 'purple');
        b.dataset.quiet = '';
        list.append(b);
      });
      show(panel(
        el('h3', 'center', `${voter.name}, who should leave?`),
        el('p', 'muted center', 'Tap one name. You cannot vote for yourself.'),
        list
      ));
    };

    const tally = () => {
      const max = Math.max(0, ...candidates.map(c => votes.get(c) || 0));
      const top = candidates.filter(c => (votes.get(c) || 0) === max);
      const summary = candidates.map(c => `${c.name} ${votes.get(c) || 0}`).join(' · ');

      if (top.length === 1) return eliminate(top[0], summary);

      const tiedNames = top.map(p => p.name).join(' & ');
      sfx('tie');
      if (!isRevote) {
        show(panel(
          el('h3', 'center', "It's a tie! 🤝"),
          el('p', 'center', `Votes: ${summary}`),
          el('p', 'muted center', `${tiedNames} are tied. Vote again, just between them.`),
          button('Vote again ➜', () => beginVote(top, true), 'cyan')
        ));
        return;
      }
      show(panel(
        el('h3', 'center', 'Still a tie!'),
        el('p', 'center', `Votes: ${summary}`),
        el('p', 'muted center', 'Nobody is voted out this round.'),
        button('Next round ➜', () => { round += 1; showDiscuss(); }, 'cyan')
      ));
    };

    askVoter(0);
  }

  function eliminate(p, summary) {
    p.alive = false;
    const spiesLeft = players.filter(q => q.alive && q.role === 'spy').length;
    const crewLeft = players.filter(q => q.alive && q.role === 'crew').length;

    if (spiesLeft === 0) return showResult('crew', p, summary);
    if (spiesLeft >= crewLeft) return showResult('spies', p, summary);

    round += 1;
    sfx(p.role === 'spy' ? 'caught' : 'sad');
    show(panel(
      el('h3', 'center', p.role === 'spy' ? `${p.name} was a SPY! 🕵️` : `${p.name} was innocent 😬`),
      p.role === 'spy'
        ? reaction('great', { emoji: '🔍', line: 'Gotcha, sneaky spy!', sound: false })
        : reaction('oops', { emoji: '😬', line: 'Oh no, wrong person!', sound: false }),
      el('p', 'muted center', `Votes: ${summary}`),
      el('p', 'muted center', `${spiesLeft} ${spyWord(spiesLeft)} still hiding among ${crewLeft} crew.`),
      button('Next round ➜', showDiscuss, 'cyan')
    ));
  }

  function showResult(winner, last, summary) {
    const spies = players.filter(p => p.role === 'spy').map(p => p.name).join(', ');
    show(panel(
      el('h3', 'center result-title', winner === 'crew' ? '🎉 The crew wins!' : '🕵️ The spies win!'),
      winner === 'crew'
        ? reaction('legend', { emoji: '🕵️', line: 'Case closed, detectives!', sound: false })
        : reaction('great', { emoji: '😈', line: 'Sneaky sneaky! Nobody saw it coming.', sound: false }),
      el('p', 'center', `Last one out: ${last.name} (${last.role === 'spy' ? 'spy' : 'crew'})`),
      el('p', 'muted center', `Votes: ${summary}`),
      el('p', 'center', `The ${spyCount > 1 ? 'spies were' : 'spy was'}: ${spies}`),
      el('p', 'center', `Secret word: ${word}`),
      button('Play again ➜', newGame, 'primary'),
      button('Change players', setup, 'ghost')
    ));
    celebrate(26, winner === 'crew' ? 'win' : 'spiesWin');
  }

  setup();
}
