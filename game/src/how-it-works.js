// "How it works": three pictures that explain a duel. The numbers come from a real duel, not from a script.

const INTRO_SEEN = 'botarena-intro-seen';

/** The first order of a duel that both bots bid on, at different prices: the plainest example there is. */
function exampleRound(duel) {
  for (let i = 0; i < RULES.orders; i += 1) {
    const round = roundByBot(duel, 0, i);
    if (round.verdicts.every((verdict) => verdict === 'ok') && !round.tie) return round;
  }
  return null;
}

function introMarkup() {
  const duel = runDuel(findBot(DEFAULT_DUEL.a), findBot(DEFAULT_DUEL.b), DEFAULT_DUEL.seed);
  const names = duelNames(duel);
  const round = exampleRound(duel);
  const { order, bids, winner, profit } = round;
  const cost = order.size * RULES.unitCost;
  const demand = duel.orders.reduce((sum, { size }) => sum + size, 0);
  const lastView = { game: 0, at: RULES.orders - 1, sealed: false };
  const view = { round, sealed: false };
  return `<header><h1>Two bots fight over delivery orders. You watch.</h1><button id="intro-close" aria-label="Close">\u2715</button></header>
    <ol>
      <li><div class="pic label"><p>Size <b>${order.size}</b>${cratesOf(order.size)}</p><p>Pays up to <b>${order.ceiling}</b></p></div>
        <h2>1. An order comes in</h2>
        <p>It fills ${order.size} of the ${RULES.capacity} units in a van. Every unit costs ${RULES.unitCost} points to carry, so this order costs ${cost}.</p></li>
      <li><div class="pic tickets">${bidTicket(view, 0, names)}${bidTicket(view, 1, names)}</div>
        <h2>2. The lower bid wins</h2>
        <p>Both bots bid in secret. ${esc(names[winner])} asks for less, so it gets the order and earns ${bids[winner]}\u00a0\u2212\u00a0${cost}\u00a0=\u00a0${profit}\u00a0points.</p></li>
      <li><div class="pic a">${vanSvg(0, loadsOf(duel, lastView, 0), null)}</div>
        <h2>3. Space runs out</h2>
        <p>These ${RULES.orders} orders need ${demand} units, but a van holds ${RULES.capacity}. Bid low and it fills up for little. Bid high and the rival takes the order.</p></li>
    </ol>
    <footer><p>Then the same ${RULES.orders} orders are played again with the seats swapped, because seat 1 wins equal bids. The most points over both games wins.</p>
      <button class="main" id="intro-watch">Watch a duel</button></footer>`;
}

function openIntro() {
  if (show.playing) goTo(show.step);
  const dialog = $('#intro');
  dialog.innerHTML = introMarkup();
  $('#intro-close').onclick = () => dialog.close();
  $('#intro-watch').onclick = () => {
    dialog.close();
    show.speed = 'Slow';
    show.autoplay = true;
    const { duel, imported } = show;
    const link = duelLink('arena', { ...(imported ? DEFAULT_DUEL : { a: duel.bots[0].id, b: duel.bots[1].id, seed: duel.seed }), step: 0 });
    if (location.hash === link) route();
    else location.hash = link;
  };
  dialog.showModal();
  $('#intro-watch').focus({ preventScroll: true });
  dialog.scrollTop = 0;
  try {
    localStorage.setItem(INTRO_SEEN, '1');
  } catch {
    // Without storage the introduction opens on every visit.
  }
}

/** First visit to the arena only: never over another screen, or a link that points at a particular order. */
function wantsIntro() {
  if (!['', '#', '#arena'].includes(location.hash)) return false;
  try {
    return localStorage.getItem(INTRO_SEEN) === null;
  } catch {
    return true;
  }
}
