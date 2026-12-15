// Copies the game files into the "www" folder, which is what Capacitor puts inside the Android app.
// Run it with:  npm run build   (the "sync" command runs it for you).
import { cpSync, rmSync, mkdirSync, existsSync } from 'node:fs';

const OUT = 'www';
const FILES = ['index.html', 'style.css', 'main.js'];
const FOLDERS = ['js', 'fonts'];

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

for (const f of FILES) {
  if (!existsSync(f)) throw new Error(`Missing file: ${f}. Run this from the project folder.`);
  cpSync(f, `${OUT}/${f}`);
}
for (const d of FOLDERS) {
  if (!existsSync(d)) throw new Error(`Missing folder: ${d}. Run this from the project folder.`);
  cpSync(d, `${OUT}/${d}`, { recursive: true });
}
console.log(`Copied the game into ./${OUT}`);
