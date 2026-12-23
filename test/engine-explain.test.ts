import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arena } from './load-engine.ts';

const { runDuel, roundByBot, explainRound, settleOrder, BUILT_IN_BOTS } = arena;

test('what the explanation says would have won really would have won', () => {
  let checked = 0;
  for (const a of BUILT_IN_BOTS) for (const b of BUILT_IN_BOTS) for (const seed of [3, 10]) {
    const duel = runDuel(a, b, seed);
    for (let g = 0; g < 2; g += 1) for (let i = 0; i < 30; i += 1) {
      const r = roundByBot(duel, g, i);
      const { missed } = explainRound(r, ['A', 'B']);
      if (r.winner === null) { assert.equal(missed, null); continue; }
      const loser = 1 - r.winner;
      const wins = (bid: number) => {
        const seats = duel.games[g].seats;
        const bids = seats.map((who: number) => (who === loser ? bid : r.bids[who]));
        const won = settleOrder(r.order, bids, seats.map((who: number) => r.before[who])).winner;
        return won !== null && seats[won] === loser;
      };
      const winning = Array.from({ length: 40 }, (_, bid) => bid).filter(wins);
      const said = missed.match(/from (\d+) to (\d+)/) ?? missed.match(/bid of (\d+)/);
      if (said === null) assert.deepEqual(winning, [], missed);
      else {
        assert.equal(winning[0], Number(said[1]));
        assert.equal(winning.at(-1), Number(said[2] ?? said[1]));
        checked += 1;
      }
    }
  }
  assert.ok(checked > 500);
});
