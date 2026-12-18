// Lanternfall hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ into the output directory
// (/output in the grader, MAKEFUN_OUTPUT_DIR elsewhere) and writes
// dossier.json there with the vendored make.fun library, byte for byte the
// way the sealed gate rebuilds it. Deterministic: same inputs, same bytes.
import { chmodSync, cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';

// The grader reads /output as a different user than the one running this
// program, so every file and folder written must stay world-readable.
process.umask(0o022);
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's own caps: index.html and the dossier text are shaped by these,
// and an entry over any of them is refused rather than judged.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(repoRoot, name);
  if (!existsSync(from)) throw new Error(`missing ${name}/ beside main.ts`);
  mkdirSync(join(outputDir, name), { recursive: true });
  cpSync(from, join(outputDir, name), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
if (!existsSync(join(repoRoot, 'game', 'index.html'))) {
  throw new Error('game/index.html is missing — nothing playable to hand in');
}
copyTree('game');
copyTree('screenshots');

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier, { mode: 0o644 });
  chmodSync(join(outputDir, 'dossier.json'), 0o644);
  console.log(`lanternfall: dossier.json written (${dossier.length} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
