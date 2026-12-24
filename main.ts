// Saltwind Archipelago — The Lantern Tide: hand-in program (Node 22,
// standard library only). The game is this repository's game/ folder of
// static files; this program copies game/ and screenshots/ beside itself
// into the output directory (/output in the grader, MAKEFUN_OUTPUT_DIR
// elsewhere) and writes dossier.json with the vendored make.fun library,
// exactly as the gate rebuilds it. Screenshot order: 1-cover is the cover,
// then sailing, the full chart, and the Tideglass Temple dialogue.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: only text_max_bytes shapes the dossier bytes; the
// others refuse an entry the scorer would refuse anyway (more than 4
// screenshots or one over 256 KiB; more than 993 entries in game/, 48 MiB
// of game files, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}
writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
console.log('Saltwind Archipelago: game/, screenshots/ and dossier.json written to', out);
