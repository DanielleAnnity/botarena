import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arena } from './load-engine.ts';

const { runDuel, roundByBot, narrateRound, BUILT_IN_BOTS } = arena;

test('the commentary names the winner and does the sum the engine did', () => {
  const wild = { id: 'Wild@v1', name: 'Wild', version: 'v1', bid: ({ order, cost, ceiling }: Record<string, number>) => [cost, ceiling! + 1, cost! + 1, cost! + 0.5][order! % 4] };
  const leads = new Set<string>();
  for (const a of [...BUILT_IN_BOTS, wild]) for (const b of BUILT_IN_BOTS) {
    const duel = runDuel(a, b, 12);
    for (let game = 0; game < 2; game += 1) for (let i = 0; i < 30; i += 1) {
      const round = roundByBot(duel, game, i);
      const { lead, rest } = narrateRound(round, ['Ada', 'Bob']);
      leads.add(lead.replace(/\d+(\.\d+)?/g, '#').replace(/Ada|Bob/g, 'X'));
      if (round.winner === null) {
        assert.match(lead, /^Nobody/);
        assert.doesNotMatch(rest, /earns/);
        continue;
      }
      assert.ok(`${lead} ${rest}`.includes(['Ada', 'Bob'][round.winner]!));
      const [, bid, cost, points] = rest.match(/earns (\d+) \u2212 (\d+) cost = (\d+) points?\.$/)!.map(Number);
      assert.equal(bid, round.bids[round.winner]);
      assert.equal(cost, round.order.size * 3);
      assert.equal(points, round.profit);
      assert.equal(bid! - cost!, points);
      if (round.tie) assert.match(lead, /seat 1 wins ties/);
    }
  }
  assert.ok(leads.size >= 6, [...leads].join('\n'));
});
