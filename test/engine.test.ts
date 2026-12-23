// node --test test/
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arena } from './load-engine.ts';

const { RULES, makeOrders, settleOrder, judgeBid, runDuel, roundByBot, exportDuelLog, importDuelLog, BUILT_IN_BOTS, LEAGUE_BOTS, BOT_INTERFACE, compileBot, checkBot, seedRange, runLeague, compareVersions } = arena;
const bot = (id: string) => BUILT_IN_BOTS.find((b: { id: string }) => b.id === id);
const order = (size: number, ceiling: number) => ({ number: 1, size, ceiling });

test('orders stay inside the brief: 30 of them, 1 to 5 units, ceiling 8 to 28', () => {
  const sizes = new Set<number>();
  const ceilings = new Set<number>();
  for (let seed = 0; seed < 300; seed += 1) {
    const orders = makeOrders(seed);
    assert.equal(orders.length, 30);
    for (const o of orders) { sizes.add(o.size); ceilings.add(o.ceiling); }
  }
  assert.deepEqual([...sizes].sort((a, b) => a - b), [1, 2, 3, 4, 5]);
  assert.equal(Math.min(...ceilings), 8);
  assert.equal(Math.max(...ceilings), 28);
  assert.equal(ceilings.size, 21);
});

test('a bid must be whole, above cost, within the ceiling and within capacity', () => {
  const o = order(3, 20);
  assert.equal(judgeBid(9, o, 24), 'not-above-cost');
  assert.equal(judgeBid(10, o, 24), 'ok');
  assert.equal(judgeBid(20, o, 24), 'ok');
  assert.equal(judgeBid(21, o, 24), 'over-ceiling');
  assert.equal(judgeBid(12.5, o, 24), 'not-integer');
  assert.equal(judgeBid(12, o, 2), 'no-capacity');
  assert.equal(judgeBid(12, o, 3), 'ok');
  assert.equal(judgeBid(null, o, 24), 'pass');
});

test('lowest valid bid wins, seat 1 takes ties, an order without a valid bid goes to nobody', () => {
  const o = order(3, 20);
  assert.equal(settleOrder(o, [15, 14], [24, 24]).winner, 1);
  assert.equal(settleOrder(o, [15, 14], [24, 24]).profit, 5);
  const tie = settleOrder(o, [14, 14], [24, 24]);
  assert.equal(tie.winner, 0);
  assert.equal(tie.tie, true);
  assert.equal(settleOrder(o, [15, 8], [24, 24]).winner, 0, 'an invalid low bid does not win');
  assert.equal(settleOrder(o, [null, 25], [24, 24]).winner, null);
  assert.equal(settleOrder(o, [null, 25], [24, 24]).profit, 0);
});

test('every duel adds up, order by order, for all pairs of built-in bots', () => {
  for (const a of BUILT_IN_BOTS) for (const b of BUILT_IN_BOTS) for (const seed of [1, 42, 4294967295]) {
    const duel = runDuel(a, b, seed);
    const total = [0, 0];
    assert.deepEqual(duel.games.map((g: { seats: number[] }) => g.seats), [[0, 1], [1, 0]]);
    for (let g = 0; g < 2; g += 1) {
      const capacity = [RULES.capacity, RULES.capacity];
      for (let i = 0; i < 30; i += 1) {
        const r = roundByBot(duel, g, i);
        assert.deepEqual(r.before, capacity);
        if (r.winner !== null) {
          capacity[r.winner] -= r.order.size;
          total[r.winner] += r.bids[r.winner] - 3 * r.order.size;
        }
        assert.deepEqual(r.after, capacity);
        assert.ok(Math.min(...capacity) >= 0);
      }
    }
    assert.deepEqual(duel.total, total);
    assert.equal(duel.winner, total[0] === total[1] ? null : total[0] > total[1] ? 0 : 1);
  }
});

test('same seed and bots give the same log; another seed gives another; a bot draws with itself', () => {
  for (const a of LEAGUE_BOTS) {
    assert.equal(exportDuelLog(runDuel(a, bot('Zufall-fix@v1'), 7)), exportDuelLog(runDuel(a, bot('Zufall-fix@v1'), 7)));
    assert.notEqual(runDuel(a, bot('Sprint@v2'), 7).hash, runDuel(a, bot('Sprint@v2'), 8).hash);
    assert.equal(runDuel(a, a, 7).winner, null);
  }
});

test('swapping the two bots mirrors the result', () => {
  for (const seed of seedRange(1, 20)) {
    const ab = runDuel(bot('Sprint@v2'), bot('Feder@v1'), seed);
    const ba = runDuel(bot('Feder@v1'), bot('Sprint@v2'), seed);
    assert.deepEqual(ab.total, [...ba.total].reverse());
  }
});

test('an exported log imports to the same duel; a changed one is refused', () => {
  const duel = runDuel(bot('Sprint@v2'), bot('Taktik@v2'), 42);
  const text = exportDuelLog(duel);
  assert.deepEqual(importDuelLog(text), duel);
  const edited = JSON.parse(text);
  const i = edited.games[0].rounds.findIndex((r: { winner: number | null }) => r.winner !== null);
  edited.games[0].rounds[i].bids = [null, null];
  assert.throws(() => importDuelLog(JSON.stringify(edited)), /was changed/);
  assert.throws(() => importDuelLog(JSON.stringify({ ...JSON.parse(text), seed: 43 })), /different order/);
  for (const bad of ['', 'null', '[]', '{}', '{"format":"botarena-duel-log/1"}', '{"format":"botarena-duel-log/1","seed":1,"bots":[null,null]}', '{"format":"botarena-duel-log/1","seed":1,"bots":[{"id":"a","name":"a","version":"1"},{"id":"b","name":"b","version":"1"}],"games":[null,null]}']) {
    assert.throws(() => importDuelLog(bad), (e: Error) => !(e instanceof TypeError), bad);
  }
});

test('a bot that breaks the rules or throws still leaves a log that round-trips', () => {
  const wild = { id: 'Wild@v1', name: 'Wild', version: 'v1', bid: ({ order }: { order: number }) => [NaN, 1.5, -0, 999, undefined, 'x', Infinity, 0][order % 8] };
  const broken = { id: 'Broken@v1', name: 'Broken', version: 'v1', bid() { throw new Error('no'); } };
  for (const odd of [wild, broken]) {
    const duel = runDuel(odd, bot('Marge@v2'), 5);
    assert.equal(duel.total[0], 0);
    assert.equal(importDuelLog(exportDuelLog(duel)).hash, duel.hash);
  }
});

test('league points are 3 a win and 1 a draw, and every pair meets once per seed', () => {
  const seeds = seedRange(1, 4);
  const { rows, pairs } = runLeague(LEAGUE_BOTS, seeds);
  const sum = (key: string) => rows.reduce((s: number, r: Record<string, number>) => s + r[key]!, 0);
  assert.equal(sum('wins'), sum('losses'));
  assert.equal(sum('played'), LEAGUE_BOTS.length * (LEAGUE_BOTS.length - 1) * seeds.length);
  for (const r of rows) {
    assert.equal(r.points, r.wins * 3 + r.draws);
    assert.equal(r.wins + r.draws + r.losses, r.played);
  }
  pairs.forEach((line: ({ wins: number } | null)[], i: number) => assert.equal(line.reduce((s, p) => s + (p?.wins ?? 0), 0), rows[i].wins));
});

test('the version comparison lists exactly the orders whose points differ', () => {
  const result = compareVersions(bot('Marge@v1'), bot('Marge@v2'), ['Sprint@v2', 'Taktik@v2', 'Feder@v1'].map(bot), seedRange(1, 8));
  assert.equal(result.duels.length, 24);
  for (const duel of result.duels) assert.equal(duel.changes.reduce((s: number, c: { delta: number }) => s + c.delta, 0), duel.delta);
  const same = compareVersions(bot('Marge@v1'), bot('Marge@v1'), [bot('Sprint@v2')], [1]);
  assert.equal(same.changedOrders, 0);
});

test('the documented bot interface compiles, plays legally and is checked for determinism', () => {
  const mine = compileBot('Mine', 'v1', BOT_INTERFACE);
  const report = checkBot(mine);
  assert.equal(report.duels.length, LEAGUE_BOTS.length);
  assert.deepEqual(report.brokenRules, {});
  assert.throws(() => checkBot(compileBot('Dice', 'v1', 'function bid(s) { return s.cost + 1 + Math.floor(Math.random() * 4); }')), /differ/);
  assert.throws(() => compileBot('Bad', 'v1', 'function bid( {'), /does not run/);
  assert.throws(() => compileBot('Bad', 'v1', 'const x = 1;'), /called bid/);
  assert.throws(() => compileBot('<b>', 'v1', BOT_INTERFACE), /Name the bot/);
});

test('no built-in bot ever hands in a void bid', () => {
  for (const a of BUILT_IN_BOTS) for (const seed of seedRange(1, 40)) {
    for (const game of runDuel(a, bot('Sprint@v2'), seed).games) for (const round of game.rounds) {
      for (const verdict of round.verdicts) assert.match(verdict, /^(ok|pass)$/);
    }
  }
});
