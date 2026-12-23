// The duel engine: pure functions, no DOM, no clock, no Math.random. Every screen is drawn from what
// runDuel returns; nothing else in the app decides a winner or a score.

const RULES = Object.freeze({
  orders: 30,
  capacity: 24,
  unitCost: 3,
  minSize: 1,
  maxSize: 5,
  minCeiling: 8,
  maxCeiling: 28,
  tiePriority: 'seat1',
});

/** Turn anything typed in a seed box into the unsigned 32-bit integer the generator uses. */
function normalizeSeed(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.abs(Math.trunc(number)) >>> 0 : 0;
}

/** Mulberry32: a small seeded generator, identical in every browser. */
function seededRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a over UTF-16 code units, 32 bits. */
function hash32(text, basis = 0x811c9dc5) {
  let h = basis >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** The 30 delivery orders of a seed. */
function makeOrders(seed) {
  const random = seededRandom(normalizeSeed(seed));
  const between = (low, high) => low + Math.floor(random() * (high - low + 1));
  return Array.from({ length: RULES.orders }, (_, i) => ({
    number: i + 1,
    size: between(RULES.minSize, RULES.maxSize),
    ceiling: between(RULES.minCeiling, RULES.maxCeiling),
  }));
}

/** Everything a bot may know about one order. Nothing about the rival, and never the seed. */
function visibleState(order, capacity, random) {
  return Object.freeze({
    order: order.number,
    ordersLeft: RULES.orders - order.number,
    size: order.size,
    ceiling: order.ceiling,
    cost: order.size * RULES.unitCost,
    capacity,
    random,
  });
}

/** 'ok', 'pass', or the rule the bid breaks. */
function judgeBid(bid, order, capacity) {
  if (bid === null || bid === undefined) return 'pass';
  if (!Number.isInteger(bid)) return 'not-integer';
  if (bid <= order.size * RULES.unitCost) return 'not-above-cost';
  if (bid > order.ceiling) return 'over-ceiling';
  if (order.size > capacity) return 'no-capacity';
  return 'ok';
}

/** Settle one order from two sealed bids. `capacity` is [seat 1, seat 2] and is not changed. */
function settleOrder(order, bids, capacity) {
  const verdicts = [judgeBid(bids[0], order, capacity[0]), judgeBid(bids[1], order, capacity[1])];
  const valid = verdicts.map((verdict) => verdict === 'ok');
  let winner = null;
  if (valid[0] && valid[1]) winner = bids[1] < bids[0] ? 1 : 0;
  else if (valid[0]) winner = 0;
  else if (valid[1]) winner = 1;
  return {
    verdicts,
    winner,
    tie: valid[0] && valid[1] && bids[0] === bids[1],
    profit: winner === null ? 0 : bids[winner] - order.size * RULES.unitCost,
  };
}

/** Ask a bot for its bid. A bot that throws passes; the log keeps a number exactly as it was handed in. */
function askBot(bot, state) {
  let answer;
  try {
    answer = bot.bid(state);
  } catch {
    return null;
  }
  return typeof answer === 'number' && Number.isFinite(answer) ? answer : null;
}

/** One playing of the 30 orders. `bidder(seat, order, capacity)` supplies each sealed bid. */
function playGame(orders, bidder) {
  const capacity = [RULES.capacity, RULES.capacity];
  const score = [0, 0];
  const rounds = orders.map((order) => {
    const before = [...capacity];
    const bids = [bidder(0, order, before[0]), bidder(1, order, before[1])];
    const result = settleOrder(order, bids, before);
    if (result.winner !== null) {
      capacity[result.winner] -= order.size;
      score[result.winner] += result.profit;
    }
    return { order, bids, ...result, before, after: [...capacity], score: [...score] };
  });
  return { rounds, score };
}

/**
 * A duel: the same orders twice, seats swapped. In game 1 bot A has seat 1 (it wins ties), in game 2 bot B has.
 * `games[g].seats` maps seat -> bot index, so games[1].seats[0] === 1 means bot B sits in seat 1.
 */
function runDuel(botA, botB, seed) {
  const cleanSeed = normalizeSeed(seed);
  const bots = [botA, botB];
  const orders = makeOrders(cleanSeed);
  const luck = bots.map((bot) => {
    const random = seededRandom(hash32(`${cleanSeed}/${bot.id}`));
    return orders.map(() => random());
  });
  const games = [[0, 1], [1, 0]].map((seats) => ({
    seats,
    ...playGame(orders, (seat, order, capacity) => {
      const who = seats[seat];
      return askBot(bots[who], visibleState(order, capacity, luck[who][order.number - 1]));
    }),
  }));
  return finishDuel(cleanSeed, bots.map(({ id, name, version }) => ({ id, name, version })), orders, games);
}

/** Totals, winner and log hash: shared by a fresh duel and an imported one. */
function finishDuel(seed, bots, orders, games) {
  const total = [0, 1].map((who) => games.reduce((sum, game) => sum + game.score[game.seats.indexOf(who)], 0));
  const duel = { seed, bots, orders, games, total, winner: total[0] === total[1] ? null : total[0] > total[1] ? 0 : 1 };
  duel.hash = hashDuelLog(duel);
  return duel;
}

/** The same order seen from bot A and bot B instead of from the seats. */
function roundByBot(duel, gameIndex, roundIndex) {
  const { seats, rounds } = duel.games[gameIndex];
  const round = rounds[roundIndex];
  const pick = (pair) => [pair[seats.indexOf(0)], pair[seats.indexOf(1)]];
  return {
    order: round.order,
    bids: pick(round.bids),
    verdicts: pick(round.verdicts),
    before: pick(round.before),
    after: pick(round.after),
    score: pick(round.score),
    winner: round.winner === null ? null : seats[round.winner],
    tie: round.tie,
    profit: round.profit,
    priority: seats[0],
  };
}

/** Why an order went the way it did, in words, and what would have won it for the bot that lost. */
function explainRound(round, names) {
  const { order, bids, verdicts, before, winner, tie, priority } = round;
  const cost = order.size * RULES.unitCost;
  const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const need = count(order.size, 'unit');
  const sides = [0, 1].map((who) => {
    const bid = bids[who];
    if (order.size > before[who] && verdicts[who] === 'pass') return `Passed. It had ${before[who]} left and the order needs ${need}.`;
    switch (verdicts[who]) {
      case 'pass': return cost >= order.ceiling ? 'Passed. No bid could be valid here.' : 'Passed, although it had room.';
      case 'not-integer': return `${bid} is not a whole number, so the bid is void.`;
      case 'not-above-cost': return `${bid} is not above the cost of ${cost}, so the bid is void.`;
      case 'over-ceiling': return `${bid} is over the ceiling of ${order.ceiling}, so the bid is void.`;
      case 'no-capacity': return `Bid ${bid}, but had only ${before[who]} left for ${need}. The bid is void.`;
      default:
        if (winner === who) return `Bid ${bid}, cost ${cost}: ${count(round.profit, 'point')}.`;
        return tie ? `Bid ${bid}. Equal, but it has seat 2.` : `Bid ${bid}. Valid, but not the lowest.`;
    }
  });
  if (winner === null) {
    const headline = cost >= order.ceiling ? `Nobody can win: ceiling ${order.ceiling} is not above cost ${cost}` : 'Nobody wins: no valid bid';
    return { headline, sides, missed: null };
  }
  const loser = 1 - winner;
  const why = tie ? `equal bids, and ${names[winner]} has seat 1` : verdicts[loser] === 'ok' ? `${bids[winner]} is lower than ${bids[loser]}` : 'the only valid bid';
  const best = priority === loser ? bids[winner] : bids[winner] - 1;
  let missed;
  if (order.size > before[loser]) missed = `${names[loser]} had no room for it.`;
  else if (best <= cost) missed = `No bid from ${names[loser]} could have beaten ${bids[winner]}.`;
  else missed = best === cost + 1 ? `Only a bid of ${best} would have won it for ${names[loser]}.` : `Any bid from ${cost + 1} to ${best} would have won it for ${names[loser]}.`;
  return { headline: `${names[winner]} wins: ${why}`, sides, missed };
}

/** One order told in plain words, for someone who has never seen the rules: what happened, then what it was worth. */
function narrateRound(round, names) {
  const { order, bids, verdicts, before, winner, tie, profit } = round;
  const cost = order.size * RULES.unitCost;
  const noSpace = [0, 1].map((who) => order.size > before[who]);
  const absent = (who) => {
    if (noSpace[who]) return `${names[who]} has no space`;
    return verdicts[who] === 'pass' ? `${names[who]} passes` : `${names[who]}'s bid of ${bids[who]} breaks the rules`;
  };
  if (winner === null) {
    if (cost >= order.ceiling) return { lead: 'Nobody can take this one.', rest: `It costs ${cost} to carry and pays ${order.ceiling} at most.` };
    if (noSpace[0] && noSpace[1]) return { lead: 'Nobody takes it.', rest: `Neither van has ${order.size} units free.` };
    if (!noSpace[0] && !noSpace[1] && verdicts.every((verdict) => verdict === 'pass')) return { lead: 'Nobody takes it.', rest: 'Both bots pass and save their space.' };
    return { lead: 'Nobody takes it.', rest: `${absent(0)}, and ${absent(1)}.` };
  }
  const loser = 1 - winner;
  const earns = `earns ${bids[winner]} \u2212 ${cost} cost = ${profit} ${profit === 1 ? 'point' : 'points'}.`;
  if (tie) return { lead: 'Equal bids, and seat 1 wins ties.', rest: `${names[winner]} ${earns}` };
  if (verdicts[loser] === 'ok') return { lead: `${names[winner]} wins with the lower bid.`, rest: `It ${earns}` };
  return { lead: `${absent(loser)}, so ${names[winner]} wins.`, rest: `It ${earns}` };
}
