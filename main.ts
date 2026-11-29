// Tumbleyard's hand-in program (Node 22, standard library only). The game
// is this directory's game/ folder — plain static files a desktop browser
// loads offline — and the screenshots in screenshots/. This program copies
// both into /output and writes /output/dossier.json, the summary the judge
// reads, using the vendored make.fun library. It is deterministic: two runs
// over the same files write the same bytes.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the gate enforces, from the kit's RULES.txt: the dossier text is
// capped at 160 KiB, at most 4 screenshots of 256 KiB each, game/ holds at
// most 993 files and directories and 48 MiB in all.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(src: string, dst: string): void {
  mkdirSync(dst, { recursive: true });
  cpSync(src, dst, { recursive: true });
}

function countEntries(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  const walk = (d: string): void => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const path = join(d, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) {
        files++;
        bytes += statSync(path).size;
      }
    }
  };
  walk(dir);
  return { files, bytes };
}

mkdirSync(out, { recursive: true });
copyTree(join(here, 'game'), join(out, 'game'));
if (existsSync(join(here, 'screenshots'))) {
  copyTree(join(here, 'screenshots'), join(out, 'screenshots'));
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    // buildDossier stops at its first refusal; say what it met, then what a
    // quick local walk of the same caps finds, so the fix is visible here
    // instead of only in the grader's run.
    const lines = [`main.ts: no dossier.json written: ${err.message}`];
    const game = countEntries(join(out, 'game'));
    if (game.files > 993) lines.push(`  game/ has ${game.files} files (max 993)`);
    if (game.bytes > 50331648) lines.push(`  game/ is ${game.bytes} bytes (max 50331648)`);
    const shots = existsSync(join(out, 'screenshots'))
      ? readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.'))
      : [];
    if (shots.length > 4) lines.push(`  screenshots/ has ${shots.length} files (max 4)`);
    for (const name of shots) {
      const size = statSync(join(out, 'screenshots', name)).size;
      if (size > DOSSIER_MAX_BYTES) lines.push(`  screenshots/${name} is ${size} bytes (max ${DOSSIER_MAX_BYTES})`);
    }
    if (shots.length > DOSSIER_MAX_IMAGES) lines.push(`  screenshots/ has ${shots.length} images (max ${DOSSIER_MAX_IMAGES})`);
    console.error(lines.join('\n'));
    process.exitCode = 1;
  } else {
    throw err;
  }
}
