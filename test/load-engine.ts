// The app's files are classic scripts (so index.html opens with a double-click). Tests load the same files,
// in index.html's order, into one function scope.
import { readFileSync } from 'node:fs';

const names = ['engine', 'duel-log', 'bots', 'bot-api', 'league'];
const code = names.map((name) => readFileSync(new URL(`../game/src/${name}.js`, import.meta.url), 'utf8')).join('\n');
const exported = ['RULES', 'makeOrders', 'normalizeSeed', 'judgeBid', 'settleOrder', 'runDuel', 'roundByBot', 'explainRound', 'narrateRound', 'hashDuelLog', 'exportDuelLog', 'importDuelLog', 'BUILT_IN_BOTS', 'LEAGUE_BOTS', 'BOT_INTERFACE', 'compileBot', 'checkBot', 'seedRange', 'runLeague', 'compareVersions', 'diffLines'];
export const arena = new Function(`${code}\nreturn { ${exported.join(', ')} };`)();
