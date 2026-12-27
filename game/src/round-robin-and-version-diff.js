// Many duels at once: the round-robin leaderboard and the version comparison.

const seedRange = (first, count) => Array.from({ length: count }, (_, i) => normalizeSeed(first) + i);

/** Every pair of bots, both seat orders (a duel already plays both), on every seed. 3 points a win, 1 a draw. */
function runLeague(bots, seeds) {
  const rows = bots.map((bot) => ({ bot, played: 0, wins: 0, draws: 0, losses: 0, points: 0, scored: 0 }));
  const pairs = bots.map(() => bots.map(() => null));
  for (let a = 0; a < bots.length; a += 1) {
    for (let b = a + 1; b < bots.length; b += 1) {
      const here = { wins: 0, draws: 0, losses: 0, seeds: [] };
      const there = { wins: 0, draws: 0, losses: 0, seeds: [] };
      for (const seed of seeds) {
        const { winner, total } = runDuel(bots[a], bots[b], seed);
        const [won, lost] = winner === null ? ['draws', 'draws'] : winner === 0 ? ['wins', 'losses'] : ['losses', 'wins'];
        here[won] += 1;
        there[lost] += 1;
        here.seeds.push({ seed, total });
        there.seeds.push({ seed, total: [total[1], total[0]] });
        rows[a].scored += total[0];
        rows[b].scored += total[1];
      }
      pairs[a][b] = here;
      pairs[b][a] = there;
      for (const [row, side] of [[rows[a], here], [rows[b], there]]) {
        row.played += seeds.length;
        for (const key of ['wins', 'draws', 'losses']) row[key] += side[key];
      }
    }
  }
  for (const row of rows) {
    row.points = row.wins * 3 + row.draws;
    row.average = row.played === 0 ? 0 : row.scored / row.played;
  }
  const order = rows.map((_, i) => i).sort((x, y) => rows[y].points - rows[x].points || rows[y].average - rows[x].average || x - y);
  return { rows: order.map((i) => rows[i]), pairs: order.map((i) => order.map((j) => pairs[i][j])) };
}

/** The lines of two texts in one list: ' ' in both, '-' only in the old one, '+' only in the new one. */
function diffLines(before, after) {
  // longest[i][j] is the length of the longest common run of lines from before[i] and after[j] on.
  const longest = Array.from({ length: before.length + 1 }, () => new Array(after.length + 1).fill(0));
  for (let i = before.length - 1; i >= 0; i -= 1) {
    for (let j = after.length - 1; j >= 0; j -= 1) longest[i][j] = before[i] === after[j] ? longest[i + 1][j + 1] + 1 : Math.max(longest[i + 1][j], longest[i][j + 1]);
  }
  const list = [];
  let [i, j] = [0, 0];
  while (i < before.length || j < after.length) {
    if (i < before.length && j < after.length && before[i] === after[j]) {
      list.push({ sign: ' ', line: before[i] });
      i += 1;
      j += 1;
    } else if (j === after.length || (i < before.length && longest[i + 1][j] >= longest[i][j + 1])) list.push({ sign: '-', line: before[i++] });
    else list.push({ sign: '+', line: after[j++] });
  }
  return list;
}

const resultFor = (duel) => (duel.winner === null ? 'draw' : duel.winner === 0 ? 'win' : 'loss');

/** What bot A made of one order: its bid, whether it won it, and the points it took. */
const takeOf = (round) => ({ bid: round.bids[0], verdict: round.verdicts[0], won: round.winner === 0, points: round.winner === 0 ? round.profit : 0 });

/** Versions X and Y of a bot against the same opponents on the same seeds, and every order that came out differently. */
function compareVersions(botX, botY, opponents, seeds) {
  const duels = opponents.flatMap((opponent) => seeds.map((seed) => {
    const x = runDuel(botX, opponent, seed);
    const y = runDuel(botY, opponent, seed);
    const changes = [];
    for (let game = 0; game < 2; game += 1) {
      for (let i = 0; i < RULES.orders; i += 1) {
        const before = takeOf(roundByBot(x, game, i));
        const after = takeOf(roundByBot(y, game, i));
        if (before.won !== after.won || before.points !== after.points) changes.push({ game, order: x.orders[i], before, after, delta: after.points - before.points });
      }
    }
    return { opponent, seed, x, y, results: [resultFor(x), resultFor(y)], delta: y.total[0] - x.total[0], changes };
  }));
  const tally = (which) => {
    const sum = { wins: 0, draws: 0, losses: 0, points: 0, average: 0 };
    for (const duel of duels) {
      sum[{ win: 'wins', draw: 'draws', loss: 'losses' }[duel.results[which]]] += 1;
      sum.average += duel[which === 0 ? 'x' : 'y'].total[0] / duels.length;
    }
    sum.points = sum.wins * 3 + sum.draws;
    return sum;
  };
  return { duels, x: tally(0), y: tally(1), changedOrders: duels.reduce((sum, duel) => sum + duel.changes.length, 0) };
}
