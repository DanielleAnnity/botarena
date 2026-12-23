// Replay: reopen any duel from its seed, step through every order and read why it was won or lost.

/** Both bots' points over the 30 orders of one game, as step lines. */
function scoreChart(duel, game, ceiling) {
  const [width, height, left, top] = [300, 138, 26, 8];
  const x = (order) => left + (order / RULES.orders) * (width - left - 30);
  const y = (points) => top + (1 - points / ceiling) * (height - top - 18);
  const scores = duel.orders.map((_, i) => roundByBot(duel, game, i).score);
  const line = (who) => scores.reduce((path, score, i) => `${path}H${x(i + 1).toFixed(1)}V${y(score[who]).toFixed(1)}`, `M${x(0)} ${y(0)}`);
  const last = scores.at(-1);
  const near = Math.abs(y(last[0]) - y(last[1])) < 11;
  const labelY = (who) => y(last[who]) + 4 + (near ? (last[who] > last[1 - who] || (last[0] === last[1] && who === 0) ? -5 : 6) : 0);
  const ticks = [0, ceiling / 2, ceiling].map((v) => `<path class="grid" d="M${left} ${y(v)}H${x(30)}"/><text class="tick" x="${left - 5}" y="${y(v) + 3.5}">${v}</text>`).join('');
  const hits = scores.map((score, i) => `<rect class="hit" data-step="${game * RULES.orders + i + 1}" data-tip="Order ${i + 1}: ${esc(duelNames(duel).map((name, who) => `${name} ${score[who]}`).join(', '))}" x="${x(i + 0.5).toFixed(1)}" y="${top}" width="${((width - left - 30) / 30).toFixed(1)}" height="${height - top - 18}"/>`).join('');
  return `<figure><figcaption>Game ${game + 1}</figcaption><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Game ${game + 1} ended ${last[0]} to ${last[1]}">
    ${ticks}<text class="tick mid" x="${x(1)}" y="${height - 4}">1</text><text class="tick mid" x="${x(15)}" y="${height - 4}">order 15</text><text class="tick mid" x="${x(30)}" y="${height - 4}">30</text>
    <path class="cursor" data-game="${game}" d="M0 ${top}V${height - 18}"/>
    <path class="line b" d="${line(1)}"/><path class="line a" d="${line(0)}"/>
    <text class="end" x="${x(30) + 5}" y="${labelY(0)}">${last[0]}</text><text class="end" x="${x(30) + 5}" y="${labelY(1)}">${last[1]}</text>${hits}</svg></figure>`;
}

function orderRows(duel, game) {
  const cell = (round, who) => {
    const mark = round.winner === who ? 'win' : round.verdicts[who] === 'ok' ? '' : 'faint';
    const text = round.bids[who] === null ? 'pass' : round.verdicts[who] === 'ok' ? round.bids[who] : `${round.bids[who]} void`;
    return `<td class="${mark} ${'ab'[who]}">${text}</td>`;
  };
  return duel.orders.map((order, i) => {
    const round = roundByBot(duel, game, i);
    return `<tr data-step="${game * RULES.orders + i + 1}"><th scope="row">${order.number}</th><td>${order.size}</td><td>${order.ceiling}</td>${cell(round, 0)}${cell(round, 1)}<td>${round.winner === null ? '\u2013' : signed(round.profit)}</td></tr>`;
  }).join('');
}

function whyPanel(duel, view) {
  const names = duelNames(duel);
  const { round } = view;
  const { headline, sides, missed } = explainRound(round, names);
  const cost = round.order.size * RULES.unitCost;
  const rows = [0, 1].map((who) => `<div class="${'ab'[who]}${!view.sealed && round.winner === who ? ' win' : ''}"><h3>${esc(names[who])}</h3><b>${view.sealed ? '?' : round.bids[who] ?? 'Pass'}</b>
    <p>${view.sealed ? 'Bid still sealed.' : esc(sides[who])}<br><small>Units left ${round.before[who]}${view.sealed || round.after[who] === round.before[who] ? '' : ` \u2192 ${round.after[who]}`}. Duel points ${view.total[who]}.</small></p></div>`);
  return `<header><h2>Order ${round.order.number}<small> of ${RULES.orders}, game ${view.game + 1}</small></h2><p>Size ${round.order.size}, cost ${cost}, ceiling ${round.order.ceiling}</p></header>
    <p class="verdict">${view.sealed ? 'Step forward to open the bids' : esc(headline)}</p>
    <div class="sides">${rows.join('')}</div>
    <p class="missed">${view.sealed || missed === null ? '&nbsp;' : esc(missed)}</p>`;
}

/** The next order after the playhead that `who` did not get while the other bot did. */
function nextLoss(duel, who, from) {
  for (let step = from; step < LAST_STEP; step += 1) {
    if (roundByBot(duel, Math.floor(step / RULES.orders), step % RULES.orders).winner === 1 - who) return step + 1;
  }
  return null;
}

/** Run the duel again from its seed and compare hashes. An imported log was already settled again by the engine. */
function proofOf(duel) {
  const [a, b] = duel.bots.map((bot) => findBot(bot.id));
  if (a && b) {
    const again = runDuel(a, b, duel.seed).hash;
    return again === duel.hash ? { ok: true, text: 'Re-run from seed: same hash' } : { ok: false, text: `Re-run gives ${again}: not the bots of this log` };
  }
  return { ok: true, text: 'Imported log: bids replay to this hash' };
}

function renderReplay(root) {
  const { duel } = show;
  const names = duelNames(duel);
  const proof = proofOf(duel);
  const highest = Math.max(...duel.games.flatMap((game) => game.score), 1);
  const ceiling = Math.ceil(highest / 20) * 20;
  root.innerHTML = `<form class="setup" id="setup">
      ${botSelect('bot-a', 'Bot A', duel.bots[0].id)}${botSelect('bot-b', 'Bot B', duel.bots[1].id)}
      ${seedInput('seed', 'Seed', duel.seed)}<button class="main">Open replay</button>
      <p class="result"></p>
    </form>
    <section class="identity" aria-label="Duel identity"><p>Seed <b>${duel.seed}</b></p><p>Log hash <b>${duel.hash}</b></p>
      <p class="proof ${proof.ok ? 'ok' : 'bad'}">${proof.ok ? '\u2713' : '!'} ${proof.text}</p></section>
    <div class="review">
      <section class="why"></section>
      <section class="race"><header><h2>Points per game</h2><p class="legend"><i class="a"></i>${esc(names[0])}<i class="b"></i>${esc(names[1])}</p></header>
        <div class="pair">${scoreChart(duel, 0, ceiling)}${scoreChart(duel, 1, ceiling)}</div></section>
      <section class="list" tabindex="0" aria-label="All orders"><table><thead><tr><th scope="col">#</th><th scope="col">Size</th><th scope="col">Ceil.</th><th scope="col"><i class="a"></i>${esc(names[0])}</th><th scope="col"><i class="b"></i>${esc(names[1])}</th><th scope="col">Pts</th></tr></thead>
        ${[0, 1].map((game) => `<tbody><tr class="split"><th colspan="6">Game ${game + 1}: ${esc(names[duel.games[game].seats[0]])} in seat 1</th></tr>${orderRows(duel, game)}</tbody>`).join('')}</table></section>
    </div>
    <footer class="controls">${transport()}
      <button class="loss" data-loss="0">Next loss: ${esc(names[0])}</button><button class="loss" data-loss="1">Next loss: ${esc(names[1])}</button>
      <button id="export">Export JSON</button></footer>`;
  $('.result', root).textContent = duel.winner === null ? `Draw, ${duel.total[0]} points each` : `${names[duel.winner]} won ${duel.total[duel.winner]} to ${duel.total[1 - duel.winner]}`;
  $('#setup').onsubmit = (event) => {
    event.preventDefault();
    openDuel(runDuel(findBot($('#bot-a').value), findBot($('#bot-b').value), $('#seed').value));
    renderReplay(root);
    $('#setup .main').focus();
  };
  $('#export').onclick = () => downloadText(logFileName(duel), exportDuelLog(duel));
  for (const button of root.querySelectorAll('[data-loss]')) {
    button.onclick = () => { const step = nextLoss(duel, Number(button.dataset.loss), show.step); if (step !== null) goTo(step); };
  }
  show.onStep = () => {
    const view = currentView();
    $('.why', root).innerHTML = whyPanel(duel, view);
    for (const row of root.querySelectorAll('.list tr[data-step]')) row.classList.toggle('now', Number(row.dataset.step) === view.index + 1);
    const list = $('.list', root);
    const now = $('.list .now', root);
    list.scrollTop = now.offsetTop - list.clientHeight / 2;
    for (const cursor of root.querySelectorAll('.cursor')) {
      const here = Number(cursor.dataset.game) === view.game;
      cursor.style.display = here ? '' : 'none';
      cursor.style.transform = `translateX(${26 + ((view.at + 1) / RULES.orders) * 244}px)`;
    }
    for (const button of root.querySelectorAll('[data-loss]')) button.disabled = nextLoss(duel, Number(button.dataset.loss), show.step) === null;
    if (!show.playing) announce(`Order ${view.at + 1}, game ${view.game + 1}. ${$('.why .verdict', root).textContent}`);
    syncTransport();
    syncAddress('replay');
  };
  show.onStep();
}
