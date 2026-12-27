// The duel log: its hash, JSON export, and an import that trusts nothing but the bids.

const LOG_FORMAT = 'botarena-duel-log/1';

/** The log as plain data: every order, every bid, every ruling, in play order. */
function duelLogOf(duel) {
  return {
    format: LOG_FORMAT,
    seed: duel.seed,
    rules: { ...RULES },
    bots: duel.bots.map(({ id, name, version }) => ({ id, name, version })),
    games: duel.games.map((game) => ({
      seats: game.seats.map((who) => duel.bots[who].id),
      rounds: game.rounds.map((round) => ({
        order: round.order.number,
        size: round.order.size,
        ceiling: round.order.ceiling,
        bids: round.bids,
        verdicts: round.verdicts,
        winner: round.winner === null ? null : round.winner + 1,
        profit: round.profit,
        capacityLeft: round.after,
        score: round.score,
      })),
      score: game.score,
    })),
    total: duel.total,
    winner: duel.winner === null ? 'draw' : duel.bots[duel.winner].id,
  };
}

/** Eight hex digits over the whole log. Same seed and same two bots: same digits. */
function hashDuelLog(duel) {
  return hash32(JSON.stringify(duelLogOf(duel))).toString(16).padStart(8, '0');
}

function exportDuelLog(duel) {
  return JSON.stringify({ ...duelLogOf(duel), hash: duel.hash }, null, 1);
}

/**
 * Read an exported log. The orders are regenerated from the seed, every logged bid is settled again by the
 * engine, and the rebuilt log must give the file's own hash. Throws an Error that says what is wrong.
 */
function importDuelLog(text) {
  let log;
  try {
    log = JSON.parse(text);
  } catch {
    throw new Error('This is not valid JSON.');
  }
  if (log === null || typeof log !== 'object' || log.format !== LOG_FORMAT) throw new Error(`Not a BotArena log: "format" must be "${LOG_FORMAT}".`);
  if (!Number.isInteger(log.seed) || normalizeSeed(log.seed) !== log.seed) throw new Error('The log has no usable seed.');
  if (!Array.isArray(log.bots) || log.bots.length !== 2) throw new Error('The log must name two bots.');
  const bots = log.bots.map((bot) => {
    if (bot === null || typeof bot !== 'object') throw new Error('The log must name two bots.');
    const clean = {};
    for (const key of ['id', 'name', 'version']) {
      if (typeof bot[key] !== 'string' || bot[key].length > 60) throw new Error(`A bot in the log has no usable ${key}.`);
      clean[key] = bot[key];
    }
    return clean;
  });
  if (!Array.isArray(log.games) || log.games.length !== 2) throw new Error('The log must hold two games, seats swapped.');
  const orders = makeOrders(log.seed);
  const games = [[0, 1], [1, 0]].map((seats, g) => {
    const rounds = log.games[g]?.rounds;
    if (!Array.isArray(rounds) || rounds.length !== RULES.orders) throw new Error(`Game ${g + 1} must hold ${RULES.orders} orders.`);
    rounds.forEach((round, i) => {
      if (round?.size !== orders[i].size || round?.ceiling !== orders[i].ceiling) throw new Error(`Game ${g + 1}, order ${i + 1}: seed ${log.seed} gives a different order.`);
      if (!Array.isArray(round.bids) || round.bids.length !== 2 || round.bids.some((bid) => bid !== null && typeof bid !== 'number')) throw new Error(`Game ${g + 1}, order ${i + 1}: two bids are needed, each a number or null.`);
    });
    return { seats, ...playGame(orders, (seat, order) => rounds[order.number - 1].bids[seat]) };
  });
  const duel = finishDuel(log.seed, bots, orders, games);
  if (duel.hash !== log.hash) throw new Error(`The log was changed: it says hash ${String(log.hash).slice(0, 16)}, its bids replay to ${duel.hash}.`);
  return duel;
}
