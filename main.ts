// Lumenfall's hand-in program: the game is the static tree under game/ and the
// four screenshots under screenshots/. This program copies both into the output
// directory and writes dossier.json with the kit's own makefun-game library, so
// the grader and the local run agree byte for byte.

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const target = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's own limits: text the judge reads, the screenshot budget, the count
// and weight of the game tree, and how long one path inside it may be.
const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn(): void {
  // The output directory is the grader's mount point: it can be written into but
  // never removed, renamed or chmodded. So it is emptied, never replaced.
  mkdirSync(target, { recursive: true });
  for (const entry of readdirSync(target)) {
    rmSync(join(target, entry), { recursive: true, force: true });
  }

  const gameTree = join(root, 'game');
  if (!existsSync(join(gameTree, 'index.html'))) {
    throw new Error('game/index.html is missing: nothing to hand in');
  }
  cpSync(gameTree, join(target, 'game'), { recursive: true });

  const shots = join(root, 'screenshots');
  if (existsSync(shots)) {
    cpSync(shots, join(target, 'screenshots'), { recursive: true });
  }

  const dossier = buildDossier(target, GATE_CAPS);
  const dossierPath = join(target, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  // The gate reads the output as another user: pin the mode instead of trusting umask.
  chmodSync(dossierPath, 0o644);
  console.log(`dossier.json written: ${statSync(dossierPath).size} bytes`);
}

try {
  handIn();
} catch (error) {
  if (error instanceof DossierError) {
    console.error(`dossier refused: ${error.message}`);
  } else {
    console.error(`hand-in failed: ${(error as Error).message}`);
  }
  process.exitCode = 1;
}
