// Arena: pick two bots and a seed, and watch the duel order by order.

/** A van with 24 cargo slots. Bot B's faces left, so the two meet over the order. */
function vanSvg(who, loads, fresh) {
  const cols = 6;
  const cell = 36;
  const flip = (x, width) => (who === 0 ? x : 312 - x - width);
  const units = loads.flatMap(({ number, size }) => Array(size).fill(number));
  const slots = Array.from({ length: RULES.capacity }, (_, i) => {
    const x = flip(9 + (i % cols) * cell, cell - 3);
    const y = 9 + (3 - Math.floor(i / cols)) * 38;
    const number = units[i];
    if (number === undefined) return `<rect class="slot" x="${x}" y="${y}" width="${cell - 3}" height="35" rx="2"/>`;
    return `<g class="${number === fresh ? 'load fresh' : 'load'}"><rect x="${x}" y="${y}" width="${cell - 3}" height="35" rx="2"/><text x="${x + (cell - 3) / 2}" y="${y + 23.5}">${number}</text></g>`;
  });
  const cab = who === 0 ? 'M232 52h42l30 48v64h-72z' : 'M80 52H38L8 100v64h72z';
  const glass = who === 0 ? 'M242 63h27l21 35h-48z' : 'M70 63H43L22 98h48z';
  return `<svg class="van" viewBox="0 0 312 188" role="img" aria-label="${units.length} of ${RULES.capacity} units loaded">
    <rect class="body" x="${flip(2, 226)}" y="2" width="226" height="162" rx="5"/><path class="body" d="${cab}"/><path class="glass" d="${glass}"/>
    ${[52, 262].map((x) => `<circle class="tyre" cx="${flip(x, 0)}" cy="166" r="20"/><circle class="hub" cx="${flip(x, 0)}" cy="166" r="7"/>`).join('')}
    ${slots.join('')}</svg>`;
}

/** The orders a bot has loaded so far in the game on show. */
function loadsOf(duel, view, who) {
  return Array.from({ length: view.at + (view.sealed ? 0 : 1) }, (_, i) => roundByBot(duel, view.game, i))
    .filter((round) => round.winner === who)
    .map((round) => round.order);
}

function dockPanel(duel, view, who) {
  const bot = duel.bots[who];
  const idea = findBot(bot.id)?.idea ?? 'From an imported log';
  const first = view.round.priority === who;
  const won = !view.sealed && view.round.winner === who;
  const fresh = won ? view.round.order.number : null;
  return `<section class="dock ${'ab'[who]}${won ? ' won' : ''}" aria-label="Bot ${'AB'[who]}">
    <header><div><h2>${botLabel(bot)}</h2><p>${esc(idea)}</p></div>
      <p class="points"><b>${view.total[who]}</b>${won ? `<em>${signed(view.round.profit)}</em>` : ''}<span>duel points</span></p></header>
    ${vanSvg(who, loadsOf(duel, view, who), fresh)}
    <dl><div><dt>Units left of ${RULES.capacity}</dt><dd>${won ? `${view.round.before[who]} \u2192 ` : ''}${view.capacity[who]}</dd></div>
      <div><dt>${view.game === 0 ? 'Game 1' : 'Game 1 + game 2'}</dt><dd>${view.game === 0 ? '' : `${view.earlier[who]} + `}${view.gameScore[who]}</dd></div>
      <div><dt>Seat ${first ? 1 : 2}</dt><dd class="word">${first ? 'wins ties' : 'loses ties'}</dd></div></dl>
  </section>`;
}

/** The valid bids of an order on one line, from just above cost to the ceiling. A void bid sits faded at the end it broke. */
function bidScale(view) {
  const { order, bids, verdicts } = view.round;
  const cost = order.size * RULES.unitCost;
  if (order.ceiling <= cost) return '<div class="scale shut" aria-hidden="true"><span>No bid can be valid: the ceiling is not above cost</span></div>';
  const x = (price) => (Math.max(0, Math.min(1, (price - cost) / (order.ceiling - cost))) * 100).toFixed(1);
  const pins = view.sealed ? '' : [0, 1].filter((who) => bids[who] !== null).map((who) =>
    `<i class="pin ${'ab'[who]}${verdicts[who] === 'ok' ? '' : ' void'}" style="left:${x(bids[who])}%"></i>`).join('');
  return `<div class="scale" aria-hidden="true"><span>cost ${order.size} \u00d7 ${RULES.unitCost} = <b>${cost}</b></span><div class="line">${pins}</div><span>ceiling <b>${order.ceiling}</b></span></div>`;
}

const TICKET_WORDS = { pass: 'no bid', 'not-integer': 'void: not a whole number', 'not-above-cost': 'void: not above cost', 'over-ceiling': 'void: over the ceiling', 'no-capacity': 'void: no room for it' };

function bidTicket(view, who, names) {
  const { bids, verdicts, winner, tie, profit } = view.round;
  const base = `ticket ${'ab'[who]}`;
  if (view.sealed) return `<div class="${base} closed"><span>${esc(names[who])}</span><b>Sealed</b></div>`;
  const word = winner === who ? `wins ${signed(profit)}` : verdicts[who] === 'ok' ? (tie ? 'valid, but seat 2' : 'valid, but higher') : TICKET_WORDS[verdicts[who]];
  return `<div class="${base}${winner === who ? ' win' : ''}"><span>${esc(names[who])}</span><b>${bids[who] === null ? 'Pass' : bids[who]}</b><em>${word}</em></div>`;
}

function orderCard(duel, view) {
  const { order } = view.round;
  const names = duelNames(duel);
  const story = view.sealed ? { lead: 'Both bots have bid in secret.', rest: 'The lower bid will win the order.' } : narrateRound(view.round, names);
  return `<section class="order" aria-label="Order on offer">
    <header><h2>Order ${order.number}<small> of ${RULES.orders}</small></h2><p>Game ${view.game + 1} of 2</p></header>
    <div class="facts"><p>${cratesOf(order.size)}Size <b>${order.size}</b></p><p>Pays up to <b>${order.ceiling}</b></p></div>
    ${bidScale(view)}
    <div class="tickets">${bidTicket(view, 0, names)}${bidTicket(view, 1, names)}</div>
    <p class="story"><b>${esc(story.lead)}</b> ${esc(story.rest)}</p>
  </section>`;
}

/** What each bot made of the whole duel: the scores, and how it got them. */
function resultCard(duel) {
  const names = duelNames(duel);
  const wins = [0, 1].map((who) => [0, 1].reduce((sum, game) => sum + duel.orders.filter((_, i) => roundByBot(duel, game, i).winner === who).length, 0));
  const each = duel.total.map((points, who) => (wins[who] === 0 ? '0' : (points / wins[who]).toFixed(1)));
  const games = duel.games.map((game) => [0, 1].map((who) => game.score[game.seats.indexOf(who)]));
  const rows = [['Game 1', ...games[0]], ['Game 2, seats swapped', ...games[1]], ['Orders won', ...wins], ['Points per order', ...each]];
  const title = duel.winner === null ? 'A draw' : `${names[duel.winner]} wins`;
  return `<section class="order over" aria-label="Result">
    <header><h2>Duel over</h2><p>${RULES.orders} orders, twice</p></header>
    <p class="final"><b class="${duel.winner === null ? '' : 'ab'[duel.winner]}">${esc(title)}</b><span>${duel.winner === 1 ? `${duel.total[1]} to ${duel.total[0]}` : duel.total.join(' to ')}</span></p>
    <table><thead><tr><td></td><th scope="col">${esc(names[0])}</th><th scope="col">${esc(names[1])}</th></tr></thead>
      <tbody>${rows.map(([label, a, b]) => `<tr><th scope="row">${label}</th><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table>
  </section>`;
}

/** Who has space left, in words: the thing that decides the late orders. */
function spaceLeft(names, capacity) {
  const full = capacity.map((units) => units === 0);
  if (full[0] && full[1]) return ' Both are full.';
  if (!full[0] && !full[1]) return '';
  const who = full[0] ? 0 : 1;
  return ` ${names[who]} is full, ${names[1 - who]} has ${capacity[1 - who]} left.`;
}

function duelStatus(duel) {
  const { total, capacity, at, sealed } = currentView();
  const names = duelNames(duel);
  const lead = total[0] === total[1] ? null : total[0] > total[1] ? 0 : 1;
  if (show.over) return duel.winner === null ? `Duel over: a draw at ${total[0]} points each` : `Duel over: ${names[duel.winner]} wins ${total[duel.winner]} to ${total[1 - duel.winner]}`;
  if (show.step === 0) return `${RULES.orders} orders, then again with seats swapped`;
  const score = `Step ${show.step} of ${LAST_STEP}. ${lead === null ? `Level at ${total[0]}.` : `${names[lead]} leads ${total[lead]} to ${total[1 - lead]}.`}`;
  if (show.step === RULES.orders && !sealed) return `Half-time: ${score} Seats swap next.`;
  return at === RULES.orders - 1 && !sealed ? score : score + spaceLeft(names, capacity);
}

/** The whole rule book in one line, drawn from the numbers the engine uses. */
const RULES_LINE = `<ul class="rules" aria-label="Rules"><li><b>${RULES.orders} orders, twice</b>, seats swapped</li><li><b>${RULES.capacity} units</b> per game</li><li><b>Cost ${RULES.unitCost}</b> a unit</li>
  <li><b>Bid above cost</b>, up to the ceiling</li><li><b>Lowest valid bid wins</b></li><li><b>Seat 1</b> wins ties</li></ul>`;

function renderArena(root) {
  const { duel } = show;
  root.innerHTML = `<form class="setup" id="setup">
      ${botSelect('bot-a', 'Bot A', duel.bots[0].id)}${botSelect('bot-b', 'Bot B', duel.bots[1].id)}
      ${seedInput('seed', 'Seed', duel.seed)}
      <button class="main">Start duel</button><button type="button" id="roll">New seed</button>
      <p class="stamp"><span>Seed <b>${duel.seed}</b></span><span>Log hash <b>${duel.hash}</b></span></p>
    </form>
    ${RULES_LINE}
    <div class="stage"></div>
    ${timeline(duel)}
    <footer class="controls">${transport()}<p class="status"></p><a class="button" id="to-replay" href="#replay">Open in Replay</a><button id="export">Export JSON</button></footer>`;
  const start = (seed) => {
    openDuel(runDuel(findBot($('#bot-a').value), findBot($('#bot-b').value), seed));
    renderArena(root);
    togglePlay();
  };
  $('#setup').onsubmit = (event) => { event.preventDefault(); start($('#seed').value); $('#setup .main').focus(); };
  $('#export').onclick = () => downloadText(logFileName(duel), exportDuelLog(duel));
  $('#roll').onclick = () => { start(1 + Math.floor(Math.random() * 99999)); $('#roll').focus(); };
  show.onStep = () => {
    const view = currentView();
    $('.stage', root).innerHTML = dockPanel(duel, view, 0) + (show.over ? resultCard(duel) : orderCard(duel, view)) + dockPanel(duel, view, 1);
    $('.status', root).textContent = duelStatus(duel);
    if (!show.playing) announce(show.step === LAST_STEP ? duelStatus(duel) : `Order ${view.at + 1}, game ${view.game + 1}. ${$('.story', root).textContent}`);
    syncTimeline();
    syncTransport();
    syncAddress('arena');
  };
  show.onStep();
}
