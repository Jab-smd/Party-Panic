This is the notes file the game uses to remember its direction. You can skip it; the game doesn't need it to run.

Running it: Open a terminal in the project folder and run py -m http.server 8000, then open http://localhost:8000 in your browser. Press Ctrl+C in the terminal to stop it.

Phase 1 status (fixes before Android packaging):
- Batch 1 done: Spy roles hide when the app loses focus; Chaos Skip vs Next.
- Batch 2 done: Reflex winner/tie messages, Fastest Finger cutoff, Number Guess hints.
- Batch 3 done: viewport allows zoom, safe-area padding, short-screen layout, keyboard scroll.
- Chaos Cards never repeat a card in one session (until the app is closed or reloaded).
- Randomness: shuffle() and pick() in js/ui.js use the device's secure random generator.

Still to check on real phones: safe-area spacing on Android (we confirm this once the app runs in the emulator), keyboard behaviour, touch feel.
Next: Capacitor / Android packaging, then sounds.

Visual polish (Phase 2):
- Batch 1 done: app icon and splash screen (files live in android/app/src/main/res/).
- Batch 2 done: screen fade-ins, menu tile pop, button press feedback, card slide for Skip, animated results, confetti on wins (js/fx.js). Only transform/opacity are animated. "Reduce motion" turns it all off.
- Batch 3 done: sound effects (js/sound.js). All sounds are synthesized with Web Audio, no audio files. ON/OFF switch on the main menu and in every game header; the choice is remembered on the phone. Spy role reveal and RPS picks use the same sound for everyone, so sound never gives a secret away.

Phase 3 (fun and feedback):
- Sounds vary: each button type has its own sound (go, next, pick, back, chip, menu option), small random pitch changes on repeated sounds, and wins rotate between 4 fanfares. Spies winning has its own sneaky tune.
- Result reactions (reaction() in js/fx.js): a big emoji, a fun line, a mood sound and floating emojis. Five moods: legend, great, good, meh, oops. Used for Reflex turns and results, RPS rounds, Memory Match (combos and solo rating), Number Guess (hot/cold hints, winner always positive), Spy eliminations and endings, and Chaos Cards every 5th card.
- Reaction Test: slower than 300 ms shows 💩 and plays a sad horn (SLOW_MS in js/reflex.js).
- New mode SPIN THE WHEEL (js/wheel.js): ready-made wheels (food, what to do today, silly dares, ask the wheel), "Who's the lucky one?" from typed names, and "My wheel" with your own 2-12 options saved on the phone. Any wheel can be edited; "Remove it & spin again" takes the winner off for picking an order. The winner is chosen fairly first, then the wheel animates to it.

Phase 3, part 2 (phone polish):
- Android back button (@capacitor/app): goes back to the menu; in Spy, Reflex and Mayhem it first asks "Leave this game?" (not on their game list or name-entry screens). Back closes that pop-up; back on the main menu closes the app. Logic: handleBack() in js/ui.js.
- Players are remembered (localStorage "pp-players"): every name screen starts with the last group, so "Start" is one tap. "Clear all names" empties it.
- Vibration (@capacitor/haptics): every sound has a matching buzz (BUZZ_FOR in js/sound.js), with its own ON/OFF switch on the menu. Works with sound off.
- Screen stays awake while the app is open (FLAG_KEEP_SCREEN_ON in MainActivity.java).
- Spin the Wheel: grab and swipe the wheel; letting go always carries on into a spin that starts at the finger's speed (a gentle swipe still spins). A harder flick spins longer, in the swipe's direction. A plain tap does nothing. The winner is still chosen fairly first.
- Building from the terminal needs JDK 21 (Android Studio's own Java 25 is too new for Gradle 8.14): JAVA_HOME = %USERPROFILE%\.jdks\jbr-21.0.11.

Phase 4 (visual polish):
- Locked buttons are grey with a dashed outline and say what is missing ("Add 2 more players", "Hold the button above first", "Spinning...").
- Game screens are vertically centered; Spin the Wheel keeps the wheel up top and its buttons at the bottom.
- Wheel labels shrink or wrap onto two lines before being cut short; the wheel is drawn at 340px.
- Each mode has its own accent colors (body[data-mode] in style.css, set by setTheme() in main.js): title, header line, tags and background glow.
- Font: Fredoka (SIL Open Font License, fonts/OFL-LICENSE.txt), bundled in /fonts so it works offline. Used for titles, buttons and big numbers.
- Faint emojis drift behind each screen, a different set per mode. Turned off by "reduce motion".
