// Neon Delta Grand Prix — the hand-in program for make.fun.
// Run with Node 22: it copies the playable game and its screenshots into
// the output directory and writes dossier.json there, using buildDossier
// from vendor/makefun-game.ts (the kit file, kept byte-for-byte).
// Locally: `node serve.ts` serves the game on http://localhost:8080.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = path.dirname(fileURLToPath(import.meta.url));
const dest = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTree(fromDir, toDir) {
  fs.mkdirSync(toDir, { recursive: true });
  for (const name of fs.readdirSync(fromDir)) {
    const from = path.join(fromDir, name);
    const to = path.join(toDir, name);
    if (fs.statSync(from).isDirectory()) copyTree(from, to);
    else fs.copyFileSync(from, to);
  }
}

copyTree(path.join(root, 'game'), path.join(dest, 'game'));
const shotsDir = path.join(root, 'screenshots');
if (fs.existsSync(shotsDir)) copyTree(shotsDir, path.join(dest, 'screenshots'));

const dossier = buildDossier(dest, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
fs.writeFileSync(path.join(dest, 'dossier.json'), dossier);
