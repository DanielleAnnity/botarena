// The app's files are classic scripts (so index.html opens with a double-click). Tests load the same files,
// in index.html's order, into one function scope.
import { readFileSync } from 'node:fs';

const names = ['sealed-bid-engine', 'duel-log-hash-json-export-import', 'built-in-bots', 'bot-interface', 'round-robin-and-version-diff'];
const code = names.map((name) => readFileSync(new URL(`../game/src/${name}.js`, import.meta.url), 'utf8')).join('\n');
const exported = ['RULES', 'makeOrders', 'normalizeSeed', 'judgeBid', 'settleOrder', 'runDuel', 'roundByBot', 'explainRound', 'narrateRound', 'hashDuelLog', 'exportDuelLog', 'importDuelLog', 'BUILT_IN_BOTS', 'LEAGUE_BOTS', 'BOT_INTERFACE', 'compileBot', 'checkBot', 'seedRange', 'runLeague', 'compareVersions', 'diffLines'];
export const arena = new Function(`${code}\nreturn { ${exported.join(', ')} };`)();
