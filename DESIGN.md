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
