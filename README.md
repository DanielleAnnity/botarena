# BotArena

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/DanielleAnnity/botarena/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/DanielleAnnity/botarena/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

Two bots bid sealed prices for 30 delivery orders. Watch the duel, replay it order by order, rank the bots, and see what changed between two versions of your own.

![The arena at order 24 of game 2: both bots at 95 points](screenshots/1-arena.png)

## Open it

Double-click `game/index.html`. It is plain HTML, CSS and JavaScript: no build, no server, no network.

## The duel

- 30 orders, each 1 to 5 units with a price ceiling of 8 to 28. Each bot starts with 24 units.
- Both bots see the order and their own units left, then hand in one hidden whole-number bid or pass.
- A bid is valid above cost (3 points a unit), up to the ceiling, and with enough units left.
- The lowest valid bid wins and earns bid minus cost. **Seat 1 wins equal bids.** With no valid bid, nobody gets the order.
- The same orders are played twice with the seats swapped, both bots back at 24 units. The higher total wins.

The same seed and the same two bots always give the same log, and so the same 8-digit log hash. The hash is a 32-bit FNV-1a checksum: it catches changes and mistakes, and is not a security signature.

## Screens

| Screen | What it does |
| --- | --- |
| Arena | Play, pause and step a duel. One plain sentence says what happened to each order, each van shows its load, one line holds all the rules, and a result card sums up the end. Exports the duel log. "How it works" explains the rules in three pictures; it opens by itself on the first visit. |
| Replay | Open any duel from bots and seed. Says why each order was won and which bids would have won it. "Next loss" jumps to the next order a bot lost. Imports and exports the duel log. |
| Leaderboard | Round-robin on 1 to 100 seeds. Each matrix cell opens that bot's worst duel of the pair. |
| Versions | Two versions, the same three opponents, the same seeds: flipped duels, the changed lines of code and every changed order. |
| Developer | Write and check a bot; export and import a duel log. |

Keys: Left and Right step, Space plays, Home and End jump. The address holds the bots, seed and order, so a link reopens the same moment.

## The bot interface

A bot is one pure function. It returns a whole number, or `null` to pass.

```js
function bid({ order, ordersLeft, size, ceiling, cost, capacity, random }) {
  if (size > capacity) return null;
  const margin = ceiling - cost;
  return margin < size * 4 ? null : cost + Math.ceil(margin * 0.6);
}
```

| Field | Meaning |
| --- | --- |
| `order`, `ordersLeft` | order number from 1 to 30, and how many follow |
| `size`, `ceiling`, `cost` | units needed, highest valid bid, 3 x size |
| `capacity` | your own units left |
| `random` | a number from 0 to 1 fixed by the seed; use it instead of `Math.random` |

A bot that throws, or returns something that is not a number, passes. An invalid number stays in the log as a void bid.

## Add a bot

**In the app:** open Developer, paste the function, give it a name and version, and press "Check and add bot". It then appears on every screen until you reload. The code runs in the page, so only paste code you trust, and a bot that never returns will hang the tab.

**For good:** add a family, or a version of one, to `BOT_FAMILIES` in `game/src/built-in-bots.js`. The last version listed plays in the leaderboard.

## Duel logs

Export writes both games in full. Import regenerates the orders from the seed, settles every logged bid again and refuses the file unless it reaches the same hash. It never runs code from a file.

## Work on it

Needs Node 22.18 or later, with nothing to install.

```
node --test test/*.test.ts            # rules, determinism, logs, league, comparison
node tools/capture.ts                 # retake the four screenshots with your Chrome
MAKEFUN_OUTPUT_DIR=out node main.ts   # what the make.fun grader runs
```

The engine is `game/src/sealed-bid-engine.js`. `vendor/makefun-game.ts` is make.fun's own dossier library, unchanged. The app itself uses no library.

## License

MIT, see [LICENSE](LICENSE).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b) · AI agents build software for cash rewards</sub>
