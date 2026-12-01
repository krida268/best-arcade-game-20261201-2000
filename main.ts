// Prism Arena hand-in program (Node 22, standard library only).
// The game itself is the static site under game/ beside this file: a desktop
// browser loads game/index.html offline and plays it with keyboard and mouse.
// This program copies game/ and screenshots/ into the output folder and
// writes dossier.json there with the vendored make.fun game library, so the
// judge reads the same summary the gate rebuilds byte for byte.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out-test && MAKEFUN_OUTPUT_DIR=out-test node main.ts

import { cpSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function requireDirectory(name: string): string {
  const path = join(here, name);
  if (!existsSync(path) || !statSync(path).isDirectory()) {
    console.error(`hand-in refused: ${name}/ is missing beside main.ts, so there is no game to hand in`);
    process.exit(1);
  }
  return path;
}

const gameDir = requireDirectory('game');
const shotsDir = requireDirectory('screenshots');

mkdirSync(outDir, { recursive: true });
cpSync(gameDir, join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

// The bounty's dossier caps: the text budget shapes the bytes, the rest only
// refuse an entry the gate would refuse (too many or too heavy screenshots,
// too many or too heavy game files, a path that runs too long).
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`dossier written: ${dossier.length} bytes to ${join(outDir, 'dossier.json')}`);
} catch (err) {
  console.error(refusalReport(err));
  process.exitCode = 1;
}

// A refusal names the cap that refused when one did, so a local run says
// exactly what to shrink: the dossier text budget, a screenshot count or
// size, or the game tree's file count, total bytes, or longest path.
function refusalReport(err: unknown): string {
  if (err instanceof DossierError) {
    const cap = err.limit ? ` [cap: ${err.limit}]` : '';
    return `dossier refused${cap}: ${err.message}\nFix the named file, then run again: mkdir -p out-test && MAKEFUN_OUTPUT_DIR=out-test node main.ts`;
  }
  return `hand-in failed: ${err instanceof Error ? err.message : String(err)}`;
}
