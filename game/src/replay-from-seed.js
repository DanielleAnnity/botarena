// Replay: reopen any duel from its seed, step through every order and read why it was won or lost.

const CHART = { width: 700, height: 154, left: 42, right: 176, top: 12, bottom: 46 };
const chartX = (step) => CHART.left + (step / LAST_STEP) * (CHART.width - CHART.left - CHART.right);

/** Duel points of both bots over all 60 orders, as step lines named at their ends, over a strip that shows who took each order. */
function scoreChart(duel) {
  const { width, height, top, bottom } = CHART;
  const names = duelNames(duel);
  const half = roundByBot(duel, 0, RULES.orders - 1).score;
  const scores = [0, 1].flatMap((game) => duel.orders.map((_, i) => roundByBot(duel, game, i).score.map((points, who) => points + game * half[who])));
  const last = scores.at(-1);
  const ceiling = Math.ceil(Math.max(...last, 1) / 40) * 40;
  const floor = height - bottom;
  const y = (points) => floor - (points / ceiling) * (floor - top);
  const line = (who) => scores.reduce((path, score, i) => `${path}H${chartX(i + 1).toFixed(1)}V${y(score[who]).toFixed(1)}`, `M${chartX(0)} ${y(0)}`);
  // Two names closer than a line of text are pushed apart, the leader on top.
  const middle = (y(last[0]) + y(last[1])) / 2;
  const near = Math.abs(y(last[0]) - y(last[1])) < 26;
  const labelY = (who) => (near ? middle + (last[who] > last[1 - who] || (last[0] === last[1] && who === 0) ? -13 : 13) : y(last[who]));
  const label = (who) => `<rect class="${'ab'[who]}" x="${chartX(LAST_STEP) + 8}" y="${labelY(who) - 8}" width="14" height="16" rx="2"/><text class="end" x="${chartX(LAST_STEP) + 28}" y="${labelY(who) + 9}">${last[who]} ${esc(names[who].length > 11 ? `${names[who].slice(0, 10)}\u2026` : names[who])}</text>`;
  const ticks = [0, ceiling / 2, ceiling].map((v) => `<path class="grid" d="M${CHART.left} ${y(v)}H${chartX(LAST_STEP)}"/><text class="tick" x="${CHART.left - 6}" y="${y(v) + 5}">${v}</text>`).join('');
  const strip = scores.map((_, i) => {
    const { winner } = roundByBot(duel, Math.floor(i / RULES.orders), i % RULES.orders);
    return `<rect class="${winner === null ? 'none' : 'ab'[winner]}" x="${(chartX(i) + 0.75).toFixed(1)}" y="${floor + 6}" width="${(chartX(1) - chartX(0) - 1.5).toFixed(1)}" height="18" rx="1.5"/>`;
  }).join('');
  const hits = scores.map((score, i) => `<rect class="hit" data-step="${i + 1}" data-tip="Game ${i < RULES.orders ? 1 : 2}, order ${(i % RULES.orders) + 1}: ${esc(names.map((name, who) => `${name} ${score[who]}`).join(', '))}" x="${chartX(i + 0.5).toFixed(1)}" y="${top}" width="${(chartX(1) - chartX(0)).toFixed(1)}" height="${floor - top + 26}"/>`).join('');
  return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Duel points: ${esc(names[0])} ends on ${last[0]}, ${esc(names[1])} on ${last[1]}">
    ${ticks}<path class="swap" d="M${chartX(RULES.orders)} ${top - 8}V${floor}"/>
    <text class="tick mid" x="${chartX(RULES.orders / 2)}" y="${height - 6}">Game 1</text><text class="tick mid" x="${chartX(RULES.orders * 1.5)}" y="${height - 6}">Game 2, seats swapped</text>
    <path class="cursor" d="M0 ${top - 8}V${floor + 28}"/>${strip}<path class="line b" d="${line(1)}"/><path class="line a" d="${line(0)}"/>${label(0)}${label(1)}${hits}</svg>`;
}

function orderRows(duel, game) {
  const cell = (round, who) => {
    const mark = round.winner === who ? 'win' : round.verdicts[who] === 'ok' ? '' : 'faint';
    const text = round.bids[who] === null ? 'pass' : round.verdicts[who] === 'ok' ? round.bids[who] : `${round.bids[who]} void`;
    return `<td class="${mark} ${'ab'[who]}">${text}</td>`;
  };
  const earlier = game === 0 ? [0, 0] : roundByBot(duel, 0, RULES.orders - 1).score;
  return duel.orders.map((order, i) => {
    const round = roundByBot(duel, game, i);
    return `<tr data-step="${game * RULES.orders + i + 1}"><th scope="row">${order.number}</th><td>${order.size} / ${order.ceiling}</td>${cell(round, 0)}${cell(round, 1)}<td>${round.winner === null ? '\u2013' : signed(round.profit)}</td><td class="sum">${round.score.map((points, who) => points + earlier[who]).join('\u2013')}</td></tr>`;
  }).join('');
}

function whyPanel(duel, view) {
  const names = duelNames(duel);
  const { round } = view;
  const { headline, sides, missed } = explainRound(round, names);
  const cost = round.order.size * RULES.unitCost;
  const rows = [0, 1].map((who) => `<div class="${'ab'[who]}${!view.sealed && round.winner === who ? ' win' : ''}"><h3>${esc(names[who])}</h3>${view.sealed || round.bids[who] !== null ? `<b>${view.sealed ? '?' : round.bids[who]}</b>` : '<b class="word">Pass</b>'}
    <p>${view.sealed ? 'Bid still sealed.' : esc(sides[who])}<br><small>Units left ${round.before[who]}${view.sealed || round.after[who] === round.before[who] ? '' : ` \u2192 ${round.after[who]}`}</small></p></div>`);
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
    return again === duel.hash ? { ok: true, text: 'Re-run: same hash' } : { ok: false, text: `Re-run gives ${again}: not the bots of this log` };
  }
  return { ok: true, text: 'Imported: same hash' };
}

function renderReplay(root) {
  const { duel } = show;
  const names = duelNames(duel);
  const proof = proofOf(duel);
  root.innerHTML = `<form class="setup" id="setup">
      ${botSelect('bot-a', 'Bot A', duel.bots[0].id)}${botSelect('bot-b', 'Bot B', duel.bots[1].id)}
      ${seedInput('seed', 'Seed', duel.seed)}<button class="main">Open replay</button>
      <p class="result"></p>
    </form>
    <section class="identity" aria-label="Duel identity"><p>Seed <b>${duel.seed}</b></p><p>Log hash <b>${duel.hash}</b></p>
      <p class="proof ${proof.ok ? 'ok' : 'bad'}">${proof.ok ? '\u2713' : '!'} ${proof.text}</p>
      <div class="files"><button id="export">Export JSON</button><label class="button file">Import JSON<input id="import" type="file" accept=".json,application/json"></label></div></section>
    <div class="review">
      <section class="why"></section>
      <section class="race" aria-label="Duel points">${scoreChart(duel)}</section>
      <section class="list" tabindex="0" aria-label="All orders"><table><thead><tr><th scope="col">#</th><th scope="col">Size / ceil.</th><th scope="col"><i class="a"></i>${esc(names[0])}</th><th scope="col"><i class="b"></i>${esc(names[1])}</th><th scope="col">Pts</th><th scope="col">Score</th></tr></thead>
        ${[0, 1].map((game) => `<tbody><tr class="split"><th colspan="6">Game ${game + 1}: ${esc(names[duel.games[game].seats[0]])} in seat 1</th></tr>${orderRows(duel, game)}</tbody>`).join('')}</table></section>
    </div>
    <footer class="controls">${transport()}
      <div class="losses" role="group" aria-label="Next loss">Next loss ${[0, 1].map((who) => `<button data-loss="${who}" aria-label="Next loss of ${esc(names[who])}">${esc(names[who])}</button>`).join('')}</div>
      <p class="count" data-tip="Left and Right step, Space plays"></p></footer>`;
  $('.result', root).textContent = duel.winner === null ? `Final: a draw, ${duel.total[0]} points each` : `Final: ${names[duel.winner]} won ${duel.total[duel.winner]} to ${duel.total[1 - duel.winner]}`;
  $('#setup').onsubmit = (event) => {
    event.preventDefault();
    openDuel(runDuel(findBot($('#bot-a').value), findBot($('#bot-b').value), $('#seed').value));
    renderReplay(root);
    $('#setup .main').focus();
  };
  $('#export').onclick = () => downloadText(logFileName(duel), exportDuelLog(duel));
  $('#import').onchange = async (event) => {
    const [file] = event.target.files;
    if (!file) return;
    try {
      openDuel(importDuelLog(await file.text()), { imported: true });
      renderReplay(root);
    } catch (error) {
      const line = $('.proof', root);
      line.className = 'proof bad';
      line.textContent = `Not imported: ${error.message}`;
      announce(line.textContent);
    }
  };
  for (const button of root.querySelectorAll('[data-loss]')) {
    button.onclick = () => { const step = nextLoss(duel, Number(button.dataset.loss), show.step); if (step !== null) goTo(step); };
  }
  show.onStep = () => {
    const view = currentView();
    $('.why', root).innerHTML = whyPanel(duel, view);
    for (const row of root.querySelectorAll('.list tr[data-step]')) row.classList.toggle('now', Number(row.dataset.step) === view.index + 1);
    // Keep the current row in the lower half of the list, with a whole row under the header.
    const list = $('.list', root);
    const aim = $('.list .now', root).offsetTop - list.clientHeight * 0.55;
    const head = $('.list thead', root).offsetHeight;
    list.scrollTop = ([...list.querySelectorAll('tbody tr')].find((row) => row.offsetTop - head >= aim)?.offsetTop ?? 0) - head;
    $('.count', root).textContent = `Step ${show.step} of ${LAST_STEP}`;
    $('.cursor', root).style.transform = `translateX(${chartX(view.index + 0.5)}px)`;
    for (const button of root.querySelectorAll('[data-loss]')) button.disabled = nextLoss(duel, Number(button.dataset.loss), show.step) === null;
    if (!show.playing) announce(`Order ${view.at + 1}, game ${view.game + 1}. ${$('.why .verdict', root).textContent}`);
    syncTransport();
    syncAddress('replay');
  };
  show.onStep();
}
