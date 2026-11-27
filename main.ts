// main.ts — Gobbleton: The Last Gobble (turkey-run-game-01).
// Node 22, standard library only. Copies game/ and screenshots/ from this
// repository to the output directory and writes dossier.json with
// buildDossier from vendor/makefun-game.ts. Runs twice, writes the same
// bytes twice: no timestamps, no randomness, no network.
//
//   MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
//
// Outside the grader MAKEFUN_OUTPUT_DIR stands in for /output (the default).

import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Safety: never let a stray MAKEFUN_OUTPUT_DIR point at the repository
// itself — clearOutputDir deletes the output's contents, and the repo is
// the one directory that must never be emptied.
const repoRootResolved = resolve(repoRoot);
const outputDirResolved = resolve(outputDir);
if (outputDirResolved === repoRootResolved || outputDirResolved.startsWith(repoRootResolved + sep)) {
  throw new Error(`main.ts: MAKEFUN_OUTPUT_DIR (${outputDir}) must not be the repository or inside it`);
}

// The gate's caps for this bounty (competition.yaml / gate.json).
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Empty the output directory's CONTENTS only: the directory itself is never
// removed (it may be a mount the grader owns), and nothing outside it is
// touched.
function clearOutputDir(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const child of readdirSync(dir)) {
    rmSync(join(dir, child), { recursive: true, force: true });
  }
}

function main(): void {
  clearOutputDir(outputDir);
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
  const dossier = buildDossier(outputDir, DOSSIER_CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
}

main();
