// The make.fun entrypoint (Node 22, standard library only): hands in game/ and screenshots/ as they are in this
// repository and writes dossier.json from them with make.fun's own buildDossier.
//
//   node main.ts                              writes /output
//   MAKEFUN_OUTPUT_DIR=out node main.ts       writes ./out
import { cpSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const repository = import.meta.dirname;
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The bounty's gate: 3 to 4 screenshots of at most 256 KiB, game/ within 993 entries and 48 MiB. */
const caps: DossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

mkdirSync(output, { recursive: true });
for (const folder of ['game', 'screenshots']) cpSync(join(repository, folder), join(output, folder), { recursive: true });

const shots = readdirSync(join(output, 'screenshots'));
if (shots.length < 3) throw new Error(`screenshots/ holds ${shots.length} images; the bounty asks for 3 or 4 (node tools/capture.ts takes them)`);

const dossier = buildDossier(output, caps);
writeFileSync(join(output, 'dossier.json'), dossier);
console.log(`game/ and ${shots.length} screenshots (${shots.map((name) => `${name} ${Math.ceil(statSync(join(output, 'screenshots', name)).size / 1024)} KiB`).join(', ')}), dossier.json ${dossier.length} bytes`);
