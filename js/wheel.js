// SPIN THE WHEEL: can't decide? Let the wheel decide your day.
//   Ready-made wheels (food, what to do, silly dares, yes/no), a "who's the lucky one?" wheel
//   built from player names, and "My wheel" that you fill with your own options (saved on the phone).
//   Every wheel can be edited, and a winner can be taken off the wheel for the next spin.
import { el, button, header, screen, panel, playerSetup, randomInt } from './ui.js';
import { sfx } from './sound.js';
import { celebrate, reaction } from './fx.js';

const STORE_KEY = 'pp-my-wheel';
const MIN_OPTIONS = 2;
const MAX_OPTIONS = 12;
const MAX_LABEL = 22;
const BUTTON_SPEED = 2.1;   // degrees per millisecond at the start of a button spin
const MIN_SWIPE_DEG = 12;   // turning the wheel less than this by hand counts as a tap, not a spin
const MIN_FLICK = 0.6;      // a gentle swipe still spins at least this fast (degrees per millisecond)
const MAX_FLICK = 6;        // the hardest flick counts as this fast
const SPEED_WINDOW = 120;   // how many ms of finger movement before letting go set the spin speed
const mod360 = (deg) => ((deg % 360) + 360) % 360;

const COLORS = ['#ff8a1f', '#22d3ee', '#a855f7', '#ff4fa3', '#facc15', '#22c55e', '#3b82f6', '#f97316'];
const DARK_TEXT = new Set(['#22d3ee', '#facc15', '#ff8a1f', '#22c55e', '#f97316']); // light colors get dark text

const PRESETS = [
  {
    id: 'food', icon: '🍔', title: 'What should I eat?', blurb: 'Hungry and stuck? The wheel picks the menu.',
    options: ['Pizza', 'Tacos', 'Burgers', 'Pasta', 'Sushi', 'Pancakes', 'Noodles', 'Mystery leftovers'],
    says: 'Tonight you eat'
  },
  {
    id: 'day', icon: '🎯', title: 'What should we do today?', blurb: 'Bored? Spin for your next adventure.',
    options: ['Movie marathon', 'Go to the park', 'Board games', 'Dance party', 'Bake something', 'Build a blanket fort', 'Draw a comic', 'Go for a walk'],
    says: 'Today you will'
  },
  {
    id: 'dare', icon: '😜', title: 'Silly dare wheel', blurb: 'Spin it and do the dare. No chickening out!',
    options: ['Talk like a pirate', '10 jumping jacks', 'Sing your next sentence', 'Socks on your hands', 'Speak only in rhymes', 'Best animal impression', 'Tell your worst joke', 'Walk like a robot'],
    says: 'Your dare'
  },
  {
    id: 'yesno', icon: '🔮', title: 'Ask the wheel', blurb: 'Ask a yes-or-no question out loud, then spin.',
    options: ['YES!', 'No way', 'Maybe...', 'Ask again', 'Totally!', 'Not today'],
    says: 'The wheel says'
  },
];

function loadMine() {
  try {
    const list = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    return Array.isArray(list) ? list.filter(x => typeof x === 'string' && x.trim()).slice(0, MAX_OPTIONS) : [];
  } catch { return []; }
}

function saveMine(list) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(list)); } catch { /* private mode: keeps working, just not saved */ }
}

export function start(root, goHome) {
  // A spin in progress is cancelled when the screen changes, so nothing keeps animating off screen.
  let spinToken = 0;
  const home = () => { spinToken += 1; goHome(); };
  const show = (...nodes) => {
    spinToken += 1;
    root.replaceChildren(screen(header('SPIN THE WHEEL', home), ...nodes));
  };

  function pickWheel() {
    const list = el('div', 'mode-list');
    const intro = el('p', 'muted center wheel-intro', "Can't make up your mind? Let the wheel decide your day!");

    const mine = loadMine();
    const options = [
      ...PRESETS.map(p => ({ ...p, run: () => wheelScreen(p) })),
      {
        icon: '🍀', title: "Who's the lucky one?", blurb: 'Type the names. The wheel picks who goes first, who chooses, or who does the dishes!',
        run: () => show(playerSetup({
          min: MIN_OPTIONS, max: MAX_OPTIONS, title: 'Who is on the wheel?',
          onStart: (names) => wheelScreen({ icon: '🍀', title: "Who's the lucky one?", options: names, says: 'The lucky one is', people: true })
        }))
      },
      {
        icon: '✏️', title: mine.length >= MIN_OPTIONS ? 'My wheel' : 'Make your own wheel',
        blurb: mine.length >= MIN_OPTIONS ? `${mine.length} options: ${mine.slice(0, 3).join(', ')}${mine.length > 3 ? '...' : ''}` : 'Fill the wheel with your own choices.',
        run: () => (mine.length >= MIN_OPTIONS ? wheelScreen(myWheel(mine)) : editWheel([], 'My wheel'))
      },
    ];

    options.forEach((o) => {
      const b = el('button', 'game-option');
      b.type = 'button';
      b.append(el('h3', '', `${o.icon} ${o.title}`), el('p', 'muted', o.blurb));
      b.addEventListener('click', o.run);
      list.append(b);
    });
    show(intro, list);
  }

  const myWheel = (options) => ({ icon: '✏️', title: 'My wheel', options, says: 'The wheel picked', mine: true });

  // ----- Editor: add, remove and save your own options -----
  function editWheel(startWith, title) {
    const items = startWith.slice(0, MAX_OPTIONS);
    const input = el('input', 'text-input');
    input.type = 'text';
    input.placeholder = 'Type an option';
    input.maxLength = MAX_LABEL;
    input.setAttribute('aria-label', 'Wheel option');
    const info = el('p', 'muted center');
    const chips = el('div', 'chips');
    const saveBtn = button('Save & spin ➜', () => {
      saveMine(items);
      wheelScreen(myWheel([...items]));
    }, 'primary');

    function render() {
      chips.replaceChildren(...items.map((text, i) => {
        const c = el('button', 'chip chip-on', `${text} ✕`);
        c.type = 'button';
        c.setAttribute('aria-label', `Remove ${text}`);
        c.addEventListener('click', () => { items.splice(i, 1); render(); });
        return c;
      }));
      info.textContent = items.length < MIN_OPTIONS
        ? `Add at least ${MIN_OPTIONS} options (${items.length}/${MAX_OPTIONS})`
        : `${items.length}/${MAX_OPTIONS} options. Tap one to remove it.`;
      saveBtn.disabled = items.length < MIN_OPTIONS;
      const missing = MIN_OPTIONS - items.length;
      saveBtn.textContent = missing > 0 ? `Add ${missing} more option${missing === 1 ? '' : 's'}` : 'Save & spin ➜';
    }

    function add() {
      const text = input.value.trim();
      if (!text || items.length >= MAX_OPTIONS) return;
      if (items.some(x => x.toLowerCase() === text.toLowerCase())) {
        info.textContent = 'That one is already on the wheel.';
        sfx('error');
        return;
      }
      items.push(text);
      input.value = '';
      render();
      input.focus();
    }

    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
    const row = el('div', 'row');
    row.append(input, button('Add', add, 'cyan'));
    const clearBtn = button('Clear all', () => { items.length = 0; render(); }, 'ghost');
    show(panel(
      el('h3', 'center', `✏️ ${title}`),
      el('p', 'muted center', title !== 'My wheel' && loadMine().length >= MIN_OPTIONS
        ? 'Saving this replaces your current "My wheel".'
        : 'Your wheel is saved on this phone for next time.'),
      row, chips, info, saveBtn, clearBtn
    ));
    render();
  }

  // ----- The wheel itself -----
  function wheelScreen(wheel) {
    let options = [...wheel.options];
    let rotation = 0;     // current angle in degrees (clockwise)
    let spinning = false;
    let lastPick = '';

    const size = 340; // drawing size; matches the largest the wheel is shown, so it stays sharp
    const canvas = el('canvas', 'wheel-canvas');
    canvas.setAttribute('role', 'img');
    const wrap = el('div', 'wheel-wrap');
    const pointer = el('div', 'wheel-pointer');
    pointer.setAttribute('aria-hidden', 'true');
    const hub = el('button', 'wheel-hub', 'SPIN');
    hub.type = 'button';
    hub.setAttribute('aria-label', 'Spin the wheel');
    wrap.append(canvas, pointer, hub);

    const result = el('div', 'wheel-result');
    result.setAttribute('aria-live', 'polite');
    const spinBtn = button('🎡 SPIN!', spin, 'primary');
    spinBtn.dataset.quiet = ''; // the spin has its own whoosh
    hub.dataset.quiet = '';
    hub.addEventListener('click', () => spin());
    const removeBtn = button('Remove it & spin again', () => {
      options = options.filter(o => o !== lastPick);
      draw();
      spin();
    }, 'cyan');
    removeBtn.hidden = true;
    removeBtn.dataset.quiet = '';
    const editBtn = button('✏️ Edit this wheel', () => editWheel(options, wheel.mine ? 'My wheel' : `${wheel.title} (your copy)`), 'ghost');
    const backBtn = button('Other wheels', pickWheel, 'ghost');
    const tools = el('div', 'row');
    tools.append(editBtn, backBtn);

    function draw() {
      const dpr = Math.min(globalThis.devicePixelRatio || 1, 3);
      canvas.width = size * dpr;
      canvas.height = size * dpr;
      canvas.setAttribute('aria-label', `Wheel with: ${options.join(', ')}`);
      const c = canvas.getContext('2d');
      if (!c) return;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const r = size / 2;
      const seg = (Math.PI * 2) / options.length;
      c.clearRect(0, 0, size, size);
      // Avoid two neighbours (first and last) getting the same color.
      const palette = options.length % COLORS.length === 1 ? COLORS.slice(0, -1) : COLORS;
      options.forEach((text, i) => {
        const start = -Math.PI / 2 + i * seg; // segment 0 starts at the top and goes clockwise
        const color = palette[i % palette.length];
        c.beginPath();
        c.moveTo(r, r);
        c.arc(r, r, r - 4, start, start + seg);
        c.closePath();
        c.fillStyle = color;
        c.fill();
        c.lineWidth = 3;
        c.strokeStyle = '#1b0b2e';
        c.stroke();
        // Label along the middle of the slice, reading outwards.
        c.save();
        c.translate(r, r);
        c.rotate(start + seg / 2);
        c.fillStyle = DARK_TEXT.has(color) ? '#1b0b2e' : '#ffffff';
        // Fit the label: shrink it, then try two lines, and only cut it short as a last resort.
        const maxWidth = r - 52;
        const base = options.length > 8 ? 13 : options.length > 5 ? 15 : 17;
        const setFont = (px) => { c.font = `700 ${px}px Fredoka, "Trebuchet MS", system-ui, sans-serif`; };
        const fits = (lines, px) => { setFont(px); return lines.every(l => c.measureText(l).width <= maxWidth); };
        let lines = [text];
        let px = base;
        while (px > 12 && !fits(lines, px)) px -= 1;
        if (!fits(lines, px) && text.includes(' ')) {
          // Split at the space closest to the middle.
          const spaces = [...text].map((ch, k) => (ch === ' ' ? k : -1)).filter(k => k > 0);
          const cut = spaces.reduce((best, k) => (Math.abs(k - text.length / 2) < Math.abs(best - text.length / 2) ? k : best), spaces[0]);
          lines = [text.slice(0, cut), text.slice(cut + 1)];
          px = base;
          while (px > 10 && !fits(lines, px)) px -= 1;
        }
        setFont(px);
        lines = lines.map((line) => {
          if (c.measureText(line).width <= maxWidth) return line;
          let cutLine = line;
          while (cutLine.length > 2 && c.measureText(`${cutLine}…`).width > maxWidth) cutLine = cutLine.slice(0, -1);
          return `${cutLine}…`;
        });
        c.fillStyle = DARK_TEXT.has(color) ? '#1b0b2e' : '#ffffff';
        c.textAlign = 'right';
        c.textBaseline = 'middle';
        const lineGap = px * 1.05;
        lines.forEach((line, k) => c.fillText(line, r - 16, (k - (lines.length - 1) / 2) * lineGap));
        c.restore();
      });
      // Pegs around the edge, like a real prize wheel.
      for (let i = 0; i < options.length; i++) {
        const a = -Math.PI / 2 + i * seg;
        c.beginPath();
        c.arc(r + Math.cos(a) * (r - 10), r + Math.sin(a) * (r - 10), 4, 0, Math.PI * 2);
        c.fillStyle = '#fff7ee';
        c.fill();
      }
      canvas.style.transform = `rotate(${rotation}deg)`;
    }

    // Which option is under the pointer (at the top) for a given rotation.
    const indexAt = (deg) => {
      const segDeg = 360 / options.length;
      const a = ((360 - (deg % 360)) % 360 + 360) % 360;
      return Math.floor(a / segDeg) % options.length;
    };

    // speed: degrees per millisecond at the start (minus = anti-clockwise). A flick passes how
    // fast the finger was moving; the SPIN button uses a normal speed with a little randomness.
    function spin(speed) {
      if (spinning || options.length < MIN_OPTIONS) return;
      if (typeof speed !== 'number' || !Number.isFinite(speed)) speed = BUTTON_SPEED * (0.85 + Math.random() * 0.3);
      spinning = true;
      const token = spinToken;
      spinBtn.disabled = true;
      spinBtn.textContent = '🎡 Spinning...';
      removeBtn.hidden = true;
      editBtn.disabled = true;
      result.replaceChildren(el('p', 'wheel-waiting', 'Spinning...'));
      sfx('wheelSpin');

      // Pick the winner fairly first, then work out where the wheel must stop.
      const pick = randomInt(options.length);
      const segDeg = 360 / options.length;
      const inSlice = (0.15 + Math.random() * 0.7) * segDeg; // stop somewhere inside the slice, not on an edge
      const targetMod = mod360(360 - (pick * segDeg + inSlice));

      // A harder flick spins longer and further. With the slow-down curve used below, the
      // starting speed is 4 x distance / duration, so the distance follows from speed and time.
      const dir = speed < 0 ? -1 : 1;
      const power = Math.min(Math.abs(speed), MAX_FLICK);
      const guess = Math.max(3000, Math.min(6500, 2600 + power * 900));
      const turns = Math.max(2, Math.floor((power * guess / 4) / 360));
      const from = rotation;
      const extra = dir > 0 ? mod360(targetMod - mod360(from)) : mod360(mod360(from) - targetMod);
      const distance = turns * 360 + extra;
      const to = from + dir * distance;
      // Pick the time so the wheel starts exactly as fast as the finger left it (no jump).
      const duration = Math.max(2500, Math.min(7000, (4 * distance) / power));

      const done = () => {
        rotation = mod360(to);
        canvas.style.transform = `rotate(${rotation}deg)`;
        spinning = false;
        spinBtn.disabled = false;
        spinBtn.textContent = '🎡 SPIN AGAIN!';
        editBtn.disabled = false;
        announce(options[pick]);
      };

      // The wheel always spins, even with the phone's "reduce motion / remove animations" setting on
      // (power-saving mode turns that on for many phones): watching it spin is the whole game.
      const t0 = performance.now();
      let lastIndex = indexAt(from);
      let lastTickAt = 0;
      const frame = (now) => {
        if (token !== spinToken || !canvas.isConnected) return; // left the screen: stop quietly
        const p = Math.min(1, (now - t0) / duration);
        const eased = 1 - Math.pow(1 - p, 4); // fast start, long slow finish
        rotation = from + (to - from) * eased;
        canvas.style.transform = `rotate(${rotation}deg)`;
        const idx = indexAt(rotation);
        if (idx !== lastIndex) {
          lastIndex = idx;
          // A click per peg, but never more than ~25 per second so it stays pleasant.
          if (now - lastTickAt > 40) {
            tick(1 - eased);
            lastTickAt = now;
          }
        }
        if (p < 1) requestAnimationFrame(frame);
        else done();
      };
      requestAnimationFrame(frame);
    }

    function tick(speed) {
      sfx('wheelTick', speed);
      pointer.classList.remove('flick');
      void pointer.offsetWidth; // restart the little pointer flick animation
      pointer.classList.add('flick');
    }

    // ----- Grab and flick the wheel with a finger -----
    // The whole square around the wheel listens, so a flick that starts just off the edge still counts.
    let drag = null; // { pointerId, angle, samples: [{ t, rot }], lastIndex, lastTickAt, moved }
    const fingerAngle = (e) => {
      const box = canvas.getBoundingClientRect();
      return Math.atan2(e.clientY - (box.top + box.height / 2), e.clientX - (box.left + box.width / 2)) * 180 / Math.PI;
    };

    wrap.addEventListener('pointerdown', (e) => {
      // Taps on the round SPIN button in the middle stay normal button taps.
      if (spinning || options.length < MIN_OPTIONS || e.target === hub) return;
      e.preventDefault();
      try { wrap.setPointerCapture(e.pointerId); } catch { /* older WebViews: fine without */ }
      const now = performance.now();
      drag = { pointerId: e.pointerId, angle: fingerAngle(e), startRot: rotation, samples: [{ t: now, rot: rotation }], lastIndex: indexAt(rotation), lastTickAt: 0, moved: 0 };
    });

    wrap.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.pointerId) return;
      const a = fingerAngle(e);
      let d = a - drag.angle;
      if (d > 180) d -= 360;   // take the short way round when the angle wraps
      if (d < -180) d += 360;
      drag.angle = a;
      drag.moved += Math.abs(d);
      rotation += d;
      canvas.style.transform = `rotate(${rotation}deg)`;
      const now = performance.now();
      drag.samples.push({ t: now, rot: rotation });
      while (drag.samples.length > 2 && now - drag.samples[0].t > SPEED_WINDOW) drag.samples.shift();
      const idx = indexAt(rotation);
      if (idx !== drag.lastIndex) {
        drag.lastIndex = idx;
        if (now - drag.lastTickAt > 40) { tick(0.3); drag.lastTickAt = now; }
      }
    });

    const release = (e) => {
      if (!drag || e.pointerId !== drag.pointerId) return;
      const { samples, moved, startRot } = drag;
      drag = null;
      if (moved < MIN_SWIPE_DEG) return; // just a touch, not a swipe
      // Speed of the finger just before letting go. Fingers slow down as they lift off,
      // so any swipe still spins: at least MIN_FLICK, in the direction it was going.
      const first = samples[0];
      const last = samples[samples.length - 1];
      const recent = last.t > first.t ? (last.rot - first.rot) / (last.t - first.t) : 0;
      const dir = Math.abs(recent) > 0.02 ? Math.sign(recent) : Math.sign(rotation - startRot) || 1;
      spin(dir * Math.max(Math.abs(recent), MIN_FLICK));
    };
    wrap.addEventListener('pointerup', release);
    wrap.addEventListener('pointercancel', release);

    function announce(choice) {
      lastPick = choice;
      sfx('wheelStop');
      const card = el('div', 'wheel-card');
      card.append(el('p', 'wheel-says', wheel.says), el('p', 'wheel-choice', choice));
      const mood = wheel.id === 'yesno'
        ? (/yes|totally/i.test(choice) ? 'great' : /no/i.test(choice) ? 'oops' : 'good')
        : 'great';
      result.replaceChildren(card, reaction(mood, { sound: false, line: pickLine(wheel, choice) }));
      celebrate(18, false); // confetti only: the wheel already made its "ta-da"
      removeBtn.hidden = options.length <= MIN_OPTIONS;
    }

    draw();
    result.replaceChildren(el('p', 'muted center', wheel.people
      ? 'Spin to pick someone. Tap “Remove it” to pick an order!'
      : 'Tap SPIN or flick the wheel, and let fate decide!'));
    const actions = el('div', 'wheel-actions');
    actions.append(spinBtn, removeBtn, tools);
    show(
      el('p', 'round-tag wheel-tag', `${wheel.icon} ${wheel.title}`),
      wrap,
      result,
      actions
    );
    // Draw again once the party font has loaded, so the labels use it.
    if (document.fonts && document.fonts.load) document.fonts.load('700 16px Fredoka').then(() => { if (canvas.isConnected) draw(); }, () => {});
  }

  pickWheel();
}

// A fun line to go with the result.
function pickLine(wheel, choice) {
  const lines = {
    food: ['Yum yum! 😋', 'Chef wheel has spoken!', 'Bon appétit!'],
    day: ['Adventure time!', 'Best. Day. Ever.', "Let's gooo!"],
    dare: ['No backing out now! 😆', 'Do it, do it, do it!', 'Everyone is watching...'],
    yesno: [/yes|totally/i.test(choice) ? 'The stars agree! ✨' : /no/i.test(choice) ? 'The wheel has doubts... 😬' : 'Hmm, the wheel is thinking...'],
  };
  const pool = lines[wheel.id] || (wheel.people ? ['Lucky you! 🍀', 'The wheel has chosen!', 'Everyone, cheer!'] : ['The wheel has spoken!', 'Destiny!', 'So it is written!']);
  return pool[Math.floor(Math.random() * pool.length)];
}
