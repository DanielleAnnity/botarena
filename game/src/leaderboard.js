// Leaderboard: a round-robin of every league bot, plus any bot added on the Developer page.

const leagueSetup = { seed: 1, count: 20 };

function standingRow(row, place, most) {
  return `<tr><td class="rank">${place}</td><th scope="row">${botLabel(row.bot)}<span>${esc(row.bot.idea)}</span></th>
    <td>${row.wins}</td><td>${row.draws}</td><td>${row.losses}</td><td>${row.average.toFixed(0)}</td>
    <td class="pts"><b>${row.points}</b><i style="width:${(row.points / most) * 100}%"></i></td></tr>`;
}

/** One cell of the matrix: how often `row` beat `rival`, and a link to the duel of the pair it did worst in. */
function pairCell(row, rival, pair, count) {
  if (pair === null) return '<td class="self"></td>';
  const share = (pair.wins + pair.draws / 2) / count;
  const shade = Math.round(Math.abs(share - 0.5) * 2 * 100);
  const tip = `${row.bot.name} against ${rival.bot.name}: ${plural(pair.wins, 'win')}, ${plural(pair.draws, 'draw')}, ${pair.losses} lost`;
  const worst = pair.seeds.reduce((low, duel) => (duel.total[0] - duel.total[1] < low.total[0] - low.total[1] ? duel : low));
  const link = duelLink('replay', { a: row.bot.id, b: rival.bot.id, seed: worst.seed, step: 0 });
  return `<td><a href="${esc(link)}" class="${share >= 0.5 ? 'up' : 'down'}${shade > 55 ? ' deep' : ''}" style="--mix:${shade}%" data-tip="${esc(tip)}. Opens seed ${worst.seed}." aria-label="${esc(tip)}">${pair.wins}</a></td>`;
}

function renderLeaderboard(root) {
  const bots = leagueBots();
  const seeds = seedRange(leagueSetup.seed, leagueSetup.count);
  const { rows, pairs } = runLeague(bots, seeds);
  const most = rows[0].points || 1;
  const grid = pairs.map((line, i) => `<tr><th scope="row">${esc(rows[i].bot.name)}</th>${line.map((pair, j) => pairCell(rows[i], rows[j], pair, seeds.length)).join('')}</tr>`);
  root.innerHTML = `<form class="setup" id="setup"><h1>Leaderboard</h1>
      ${seedInput('seed', 'First seed', leagueSetup.seed)}${countSelect('count', 'Seeds per pair', [1, 5, 10, 20, 50, 100], leagueSetup.count)}<button class="main">Run league</button>
      <p class="result">${plural((bots.length * (bots.length - 1) / 2) * seeds.length, 'duel')}, both seat orders. Win 3, draw 1.</p></form>
    <div class="league">
      <section><table class="standings"><thead><tr><th></th><th scope="col">Bot</th><th scope="col">Won</th><th scope="col">Drew</th><th scope="col">Lost</th><th scope="col" data-tip="Average points per duel, both games together">Avg</th><th scope="col">Points</th></tr></thead>
        <tbody>${rows.map((row, i) => standingRow(row, i + 1, most)).join('')}</tbody></table></section>
      <section><h2>Wins of ${seeds.length} against each rival</h2>
        <table class="matrix"><thead><tr><th></th>${rows.map((row) => `<th scope="col"><span>${esc(row.bot.name)}</span></th>`).join('')}</tr></thead><tbody>${grid.join('')}</tbody></table>
        <p class="note">Pick a cell to replay that bot's worst duel.</p></section>
    </div>
    <section class="invite"><h2>Add your bot</h2><code>bid({ size, cost, ceiling, capacity }) \u2192 bid or null</code><a class="button" href="#developer">Write a bot</a></section>`;
  $('#setup').onsubmit = (event) => {
    event.preventDefault();
    leagueSetup.seed = normalizeSeed($('#seed').value);
    leagueSetup.count = Number($('#count').value);
    renderLeaderboard(root);
    $('#setup .main').focus();
  };
}
