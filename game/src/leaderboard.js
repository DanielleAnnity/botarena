// Leaderboard: a round-robin of every league bot, plus any bot added on the Developer page.

const leagueSetup = { seed: 1, count: 20 };

function renderLeaderboard(root) {
  const bots = leagueBots();
  const seeds = seedRange(leagueSetup.seed, leagueSetup.count);
  const { rows, pairs } = runLeague(bots, seeds);
  const most = rows[0].points || 1;
  const standings = rows.map((row, i) => `<tr><td class="rank">${i + 1}</td><th scope="row">${botLabel(row.bot)}<span>${esc(row.bot.idea)}</span></th>
    <td>${row.wins}</td><td>${row.draws}</td><td>${row.losses}</td><td>${row.average.toFixed(1)}</td>
    <td class="pts"><b>${row.points}</b><i style="width:${(row.points / most) * 100}%"></i></td></tr>`);
  const grid = pairs.map((line, i) => `<tr><th scope="row">${esc(rows[i].bot.name)}</th>${line.map((pair, j) => {
    if (pair === null) return '<td class="self"></td>';
    const share = (pair.wins + pair.draws / 2) / seeds.length;
    const shade = Math.round(Math.abs(share - 0.5) * 2 * 100);
    const tip = `${rows[i].bot.name} against ${rows[j].bot.name}: ${plural(pair.wins, 'win')}, ${plural(pair.draws, 'draw')}, ${plural(pair.losses, 'loss').replace('losss', 'losses')}`;
    // Open the duel this row's bot most wants to study: its heaviest loss, or its narrowest win.
    const worst = pair.seeds.reduce((low, duel) => (duel.total[0] - duel.total[1] < low.total[0] - low.total[1] ? duel : low));
    const link = duelLink('replay', { a: rows[i].bot.id, b: rows[j].bot.id, seed: worst.seed, step: 0 });
    return `<td><a href="${esc(link)}" class="${share >= 0.5 ? 'up' : 'down'}${shade > 55 ? ' deep' : ''}" style="--mix:${shade}%" data-tip="${esc(tip)}. Opens seed ${worst.seed}." aria-label="${esc(tip)}">${pair.wins}</a></td>`;
  }).join('')}</tr>`);
  root.innerHTML = `<form class="setup" id="setup"><h1>Leaderboard</h1>
      ${seedInput('seed', 'First seed', leagueSetup.seed)}${countSelect('count', 'Seeds per pair', [1, 5, 10, 20, 50, 100], leagueSetup.count)}<button class="main">Run league</button>
      <p class="result">${plural((bots.length * (bots.length - 1) / 2) * seeds.length, 'duel')}, each played in both seat orders</p></form>
    <div class="league">
      <section><table class="standings"><thead><tr><th></th><th scope="col">Bot</th><th scope="col">Won</th><th scope="col">Drawn</th><th scope="col">Lost</th><th scope="col">Avg score</th><th scope="col">Points</th></tr></thead><tbody>${standings.join('')}</tbody></table>
        <p class="note">3 points a win, 1 a draw. Average score is per duel, both games together.</p></section>
      <section><h2>Wins against each rival, of ${seeds.length}</h2>
        <table class="matrix"><thead><tr><th></th>${rows.map((row) => `<th scope="col"><span>${esc(row.bot.name)}</span></th>`).join('')}</tr></thead><tbody>${grid.join('')}</tbody></table>
        <p class="note">Read along the row. Pick a cell to replay that bot's worst duel of the pair.</p></section>
    </div>`;
  $('#setup').onsubmit = (event) => {
    event.preventDefault();
    leagueSetup.seed = normalizeSeed($('#seed').value);
    leagueSetup.count = Number($('#count').value);
    renderLeaderboard(root);
    $('#setup .main').focus();
  };
}
