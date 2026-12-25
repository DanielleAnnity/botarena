// The line diff that the Versions page shows for two versions of a bot.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arena } from './load-engine.ts';

const { diffLines, BUILT_IN_BOTS } = arena;
type Row = { sign: string; line: string };
const side = (rows: Row[], skip: string) => rows.filter((row) => row.sign !== skip).map((row) => row.line);

test('a line diff rebuilds both texts and marks only what changed', () => {
  assert.deepEqual(diffLines(['a', 'b', 'c'], ['a', 'x', 'c']).map((row: Row) => row.sign + row.line), [' a', '-b', '+x', ' c']);
  assert.deepEqual(diffLines([], ['a']), [{ sign: '+', line: 'a' }]);
  assert.deepEqual(diffLines(['a'], []), [{ sign: '-', line: 'a' }]);
  const sources = BUILT_IN_BOTS.map((bot: { bid: Function }) => bot.bid.toString().split('\n'));
  for (const before of sources) {
    for (const after of sources) {
      const rows = diffLines(before, after);
      assert.deepEqual(side(rows, '+'), before);
      assert.deepEqual(side(rows, '-'), after);
      if (before === after) assert.ok(rows.every((row: Row) => row.sign === ' '));
    }
  }
});
