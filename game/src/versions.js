// Versions: two versions of a bot, the same three opponents, the same seeds, and every order that changed.

const versionSetup = { x: 'Marge@v1', y: 'Marge@v2', opponents: ['Sprint@v2', 'Feder@v1', 'Geduld@v1'], seed: 1, count: 8, picked: null };

const RESULT_WORDS = { win: 'Won', draw: 'Drew', loss: 'Lost' };
const RESULT_RANK = { loss: 0, draw: 1, win: 2 };

function versionCard(bot, tally, word) {
  return `<div><p>Version ${word}</p><h2>${botLabel(bot)}</h2><p class="record"><b>${tally.wins}</b> won <b>${tally.draws}</b> drawn <b>${tally.losses}</b> lost</p><p>${tally.average.toFixed(1)} points a duel</p></div>`;
}

/** The comparison as one sentence. */
function gainInWords(botX, botY, { x, y }) {
  const [oldName, newName] = botX.name === botY.name ? [botX.version, botY.version] : [`${botX.name} ${botX.version}`, `${botY.name} ${botY.version}`];
  return x.wins === y.wins ? `Both versions win ${plural(x.wins, 'duel')}` : `${newName} wins ${plural(y.wins, 'duel')}, ${oldName} wins ${x.wins}`;
}

function changeRows(duel) {
  const take = ({ bid, verdict, won, points }) => `<td>${bid === null ? 'pass' : bid}</td><td class="${won ? 'got' : 'faint'}">${won ? `won ${signed(points)}` : verdict === 'ok' ? 'too high' : verdict === 'pass' ? 'no bid' : 'void'}</td>`;
  return duel.changes.map((change) => {
    const step = change.game * RULES.orders + change.order.number;
    const link = duelLink('replay', { a: versionSetup.y, b: duel.opponent.id, seed: duel.seed, step });
    return `<tr><th scope="row"><a href="${esc(link)}" aria-label="Replay game ${change.game + 1}, order ${change.order.number}">G${change.game + 1} #${change.order.number}</a></th><td>${change.order.size} / ${change.order.ceiling}</td>${take(change.before)}${take(change.after)}<td class="${change.delta > 0 ? 'gain' : change.delta < 0 ? 'drop' : ''}">${signed(change.delta)}</td></tr>`;
  }).join('');
}

function renderVersions(root) {
  const setup = versionSetup;
  const botX = findBot(setup.x);
  const botY = findBot(setup.y);
  const opponents = setup.opponents.map(findBot);
  const seeds = seedRange(setup.seed, setup.count);
  const result = compareVersions(botX, botY, opponents, seeds);
  const gain = result.y.points - result.x.points;
  const flips = result.duels.filter((duel) => duel.results[0] !== duel.results[1]);
  const picked = result.duels[setup.picked] ?? flips.find((duel) => Math.sign(RESULT_RANK[duel.results[1]] - RESULT_RANK[duel.results[0]]) === Math.sign(gain)) ?? flips[0] ?? result.duels[0];
  const grid = opponents.map((opponent, o) => `<tr><th scope="row">${botLabel(opponent)}</th>${seeds.map((seed, s) => {
    const at = o * seeds.length + s;
    const duel = result.duels[at];
    const [x, y] = duel.results;
    const way = RESULT_RANK[y] - RESULT_RANK[x];
    const letter = { win: 'W', draw: 'D', loss: 'L' };
    const tip = `Seed ${seed}: ${botX.version} ${RESULT_WORDS[x].toLowerCase()}, ${botY.version} ${RESULT_WORDS[y].toLowerCase()}, ${signed(duel.delta)} points, ${plural(duel.changes.length, 'order')} changed`;
    return `<td><button class="${way > 0 ? 'gain' : way < 0 ? 'drop' : ''}" data-pick="${at}" aria-pressed="${duel === picked}" data-tip="${esc(tip)}" aria-label="${esc(opponent.name)}, ${esc(tip)}">${way === 0 ? letter[y] : `${letter[x]}\u2192${letter[y]}`}</button></td>`;
  }).join('')}</tr>`);
  const headline = gain === 0 ? 'Same league points' : `${signed(gain)} league points`;
  root.innerHTML = `<form class="setup" id="setup">
      ${botSelect('ver-x', 'Version X', setup.x)}${botSelect('ver-y', 'Version Y', setup.y)}
      ${setup.opponents.map((id, i) => botSelect(`opp-${i}`, `Opponent ${i + 1}`, id)).join('')}
      ${seedInput('seed', 'First seed', setup.seed)}${countSelect('count', 'Seeds', [1, 4, 8, 12], setup.count)}<button class="main">Compare</button></form>
    <section class="versus">${versionCard(botX, result.x, 'X')}
      <div class="gap ${gain > 0 ? 'gain' : gain < 0 ? 'drop' : ''}"><b>${headline}</b><p>${esc(gainInWords(botX, botY, result))}</p><p>${plural(flips.length, 'duel')} of ${result.duels.length} flipped, ${plural(result.changedOrders, 'order')} changed</p></div>
      ${versionCard(botY, result.y, 'Y')}</section>
    <div class="diff">
      <section><h2>Results, X \u2192 Y</h2><table class="flips"><thead><tr><th scope="col">Seed</th>${seeds.map((seed) => `<th scope="col">${seed}</th>`).join('')}</tr></thead><tbody>${grid.join('')}</tbody></table>
        <p class="note">W won, D drew, L lost. A coloured cell is a duel whose result changed.</p>
        <div class="sources">${[botX, botY].map((bot) => `<div><h3>${botLabel(bot)}</h3><pre tabindex="0">${esc(sourceOf(bot))}</pre></div>`).join('')}</div></section>
      <section class="changes"><h2>Orders that changed: ${esc(picked.opponent.name)}, seed ${picked.seed}</h2>
        <p>${botX.version} ${picked.x.total.join(' to ')}, ${botY.version} ${picked.y.total.join(' to ')}</p>
        <div class="scroll" tabindex="0" aria-label="Changed orders"><table><thead><tr><th scope="col">Order</th><th scope="col">Size / ceil.</th><th scope="colgroup" colspan="2">X ${esc(botX.version)}</th><th scope="colgroup" colspan="2">Y ${esc(botY.version)}</th><th scope="col">Diff</th></tr></thead>
        <tbody>${changeRows(picked) || '<tr><td colspan="7">Both versions took the same orders at the same price.</td></tr>'}</tbody></table></div></section>
    </div>`;
  $('#setup').onsubmit = (event) => {
    event.preventDefault();
    Object.assign(setup, { x: $('#ver-x').value, y: $('#ver-y').value, opponents: [0, 1, 2].map((i) => $(`#opp-${i}`).value), seed: normalizeSeed($('#seed').value), count: Number($('#count').value), picked: null });
    renderVersions(root);
    $('#setup .main').focus();
  };
  $('.flips', root).onclick = (event) => {
    const button = event.target.closest('[data-pick]');
    if (!button) return;
    setup.picked = Number(button.dataset.pick);
    renderVersions(root);
    $(`[data-pick="${setup.picked}"]`).focus();
  };
}

/** A bot's own code, without the indentation it has in its file. */
function sourceOf(bot) {
  const lines = (bot.source ?? bot.bid.toString()).split('\n');
  const indent = Math.min(...lines.slice(1).filter((line) => line.trim() !== '').map((line) => line.search(/\S/)), 99);
  return [lines[0], ...lines.slice(1).map((line) => line.slice(indent))].join('\n');
}
