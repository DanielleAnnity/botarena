// The built-in bots. Each version is one pure function bid(state) that returns a whole number, or null to pass.
// See bot-interface.js for what `state` holds. A family's last version is the one that plays in the leaderboard.

const BOT_FAMILIES = [
  {
    name: 'Sprint',
    idea: 'Bids low to win volume',
    versions: {
      v1: function bid({ cost, size, ceiling, capacity }) {
        if (size > capacity) return null;
        // Take everything, one point of margin per unit.
        return cost + size <= ceiling ? cost + size : null;
      },
      v2: function bid({ cost, size, ceiling, capacity }) {
        if (size > capacity) return null;
        // Still first through the door, but not for thin orders.
        const margin = ceiling - cost;
        if (margin < size * 2) return null;
        return cost + Math.ceil(margin * 0.45);
      },
    },
  },
  {
    name: 'Marge',
    idea: 'Holds out for margin',
    versions: {
      v1: function bid({ cost, size, ceiling, capacity }) {
        if (size > capacity) return null;
        // Ask for the full ceiling, or nothing.
        return ceiling - cost >= size * 4 ? ceiling : null;
      },
      v2: function bid({ cost, size, ceiling, capacity }) {
        if (size > capacity) return null;
        // Leave a little on the table so rivals are undercut.
        const margin = ceiling - cost;
        if (margin < size * 4) return null;
        return cost + Math.ceil(margin * 0.8);
      },
    },
  },
  {
    name: 'Taktik',
    idea: 'Adapts to capacity and time',
    versions: {
      v1: function bid({ cost, size, ceiling, capacity, ordersLeft }) {
        if (size > capacity) return null;
        // The fuller the van for the time left, the cheaper a unit is sold.
        const unitsPerOrder = capacity / (ordersLeft + 1);
        const floor = Math.max(1, 6 - unitsPerOrder * 3);
        if (ceiling - cost < size * floor) return null;
        return cost + Math.ceil((ceiling - cost) * 0.6);
      },
      v2: function bid({ cost, size, ceiling, capacity, ordersLeft }) {
        if (size > capacity) return null;
        // A unit costs more while capacity is scarce, and bids sit lower to undercut v1.
        const unitsPerOrder = capacity / (ordersLeft + 1);
        const unitPrice = Math.max(1, 7 - unitsPerOrder * 3);
        const margin = ceiling - cost;
        if (margin < size * unitPrice) return null;
        return cost + Math.ceil(Math.max(size * unitPrice, margin * 0.5));
      },
    },
  },
  {
    name: 'Zufall-fix',
    idea: 'Seeded pseudo-random bids',
    versions: {
      v1: function bid({ cost, size, ceiling, random, capacity }) {
        if (size > capacity) return null;
        // `random` comes from the duel seed, so the same duel always rolls the same bids.
        if (ceiling <= cost) return null;
        return cost + 1 + Math.floor(random * (ceiling - cost));
      },
    },
  },
  {
    name: 'Feder',
    idea: 'Only light parcels, 1 or 2 units',
    versions: {
      v1: function bid({ cost, size, ceiling, capacity }) {
        if (size > capacity) return null;
        if (size > 2) return null;
        return cost + Math.ceil((ceiling - cost) * 0.7);
      },
    },
  },
  {
    name: 'Geduld',
    idea: 'Waits, then takes the late orders',
    versions: {
      v1: function bid({ order, cost, size, ceiling, capacity, ordersLeft }) {
        if (size > capacity) return null;
        // Early on only bargains; later whatever still fills the van.
        const margin = ceiling - cost;
        const wanted = order <= 12 ? 9 : capacity > ordersLeft ? 1.5 : 4;
        if (margin < size * wanted) return null;
        return cost + Math.ceil(margin * (order <= 12 ? 0.75 : 0.9));
      },
    },
  },
];

const botId = (name, version) => `${name}@${version}`;

/** Every version of every built-in bot, ready to duel. */
const BUILT_IN_BOTS = BOT_FAMILIES.flatMap(({ name, idea, versions }) =>
  Object.entries(versions).map(([version, bid]) => ({ id: botId(name, version), name, version, idea, bid, builtIn: true })));

/** The league field: the newest version of each family. */
const LEAGUE_BOTS = BOT_FAMILIES.map(({ name, versions }) =>
  BUILT_IN_BOTS.find((bot) => bot.id === botId(name, Object.keys(versions).at(-1))));
