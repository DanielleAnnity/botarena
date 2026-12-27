// The bot interface: a bot is a JavaScript function that gets the visible state and returns a bid or null.

const BOT_INTERFACE = `function bid(state) {
  // state.order       1 to 30
  // state.ordersLeft  orders still to come
  // state.size        units needed, 1 to 5
  // state.ceiling     highest valid bid
  // state.cost        3 x size: bid above it
  // state.capacity    your units left, of 24
  // state.random      0..1, fixed by the seed
  if (state.capacity < state.size) return null; // pass
  const margin = state.ceiling - state.cost;
  if (margin < state.size * 4) return null;
  return state.cost + Math.ceil(margin * 0.6);
}`;

/** Compile bot source typed by the developer. Only ever called on their own click, never on an imported log. */
function compileBot(name, version, source) {
  const cleanName = name.trim();
  const cleanVersion = version.trim();
  if (!/^[\w .-]{1,16}$/.test(cleanName)) throw new Error('Name the bot with 1 to 16 letters, digits, spaces, dots or dashes.');
  if (!/^[\w.-]{1,8}$/.test(cleanVersion)) throw new Error('Give a version such as v1 (up to 8 letters, digits, dots or dashes).');
  let bid;
  try {
    bid = new Function(`"use strict"; ${source}\n;return typeof bid === 'function' ? bid : null;`)();
  } catch (error) {
    throw new Error(`The code does not run: ${error.message}`);
  }
  if (bid === null) throw new Error('The code must define a function called bid.');
  return { id: botId(cleanName, cleanVersion), name: cleanName, version: cleanVersion, idea: 'Your bot', bid, source, builtIn: false };
}

/**
 * Play a new bot against every league bot, each duel twice. Reports its results and the bids that broke a rule;
 * throws when the two runs differ, because a bot that is not deterministic cannot be replayed.
 */
function checkBot(bot, seed = 42) {
  const report = { duels: [], brokenRules: {}, threw: null };
  const watched = {
    ...bot,
    bid(state) {
      try {
        return bot.bid(state);
      } catch (error) {
        report.threw ??= `order ${state.order}: ${error?.message ?? error}`;
        throw error;
      }
    },
  };
  for (const rival of LEAGUE_BOTS) {
    const duel = runDuel(watched, rival, seed);
    if (runDuel(watched, rival, seed).hash !== duel.hash) throw new Error('Two runs of the same duel differ. Use state.random, not Math.random or the clock, and keep nothing between calls.');
    report.duels.push(duel);
    for (const [g, game] of duel.games.entries()) {
      for (const round of game.rounds) {
        const verdict = round.verdicts[game.seats.indexOf(0)];
        if (verdict !== 'ok' && verdict !== 'pass') (report.brokenRules[verdict] ??= []).push({ rival: rival.id, game: g, order: round.order.number });
      }
    }
  }
  return report;
}
