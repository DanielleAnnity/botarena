// Versions: two versions of a bot, the same three opponents, the same seeds, and every order that changed.

const versionSetup = { x: 'Marge@v1', y: 'Marge@v2', opponents: ['Sprint@v2', 'Feder@v1', 'Geduld@v1'], seed: 1, count: 8, picked: null };

const RESULT_WORDS = { win: 'won', draw: 'drew', loss: 'lost' };
const RESULT_LETTERS = { win: 'W', draw: 'D', loss: 'L' };
const RESULT_RANK = { loss: 0, draw: 1, win: 2 };

function versionCard(bot, tally) {
  return `<div><h2>${botLabel(bot)}</h2><p class="record"><b>${tally.wins}</b> won</p><p>${tally.draws} drawn, ${tally.losses} lost, ${tally.average.toFixed(0)} points a duel</p></div>`;
}

/** How many duels version X (0) or Y (1) won against one opponent. */
const winsAgainst = (result, opponent, which) => result.duels.filter((duel) => duel.opponent === opponent && duel.results[which] === 'win').length;

/** One duel of the grid: Y's result, coloured when it differs from X's. */
function flipCell(duel, at, [botX, botY], picked) {
  const [x, y] = duel.results;
  const way = RESULT_RANK[y] - RESULT_RANK[x];
  const tip = `Seed ${duel.seed}: ${botX.version} ${RESULT_WORDS[x]}, ${botY.version} ${RESULT_WORDS[y]}, ${signed(duel.delta)} points, ${plural(duel.changes.length, 'order')} changed`;
  return `<td><button class="${way > 0 ? 'gain' : way < 0 ? 'drop' : ''}" data-pick="${at}" aria-pressed="${duel === picked}" data-tip="${esc(tip)}" aria-label="${esc(duel.opponent.name)}, ${esc(tip)}">${RESULT_LETTERS[y]}</button></td>`;
}

function changeRows(duel) {
  const take = ({ bid, verdict, won, points }) => `<td>${bid === null ? '' : bid}</td><td class="${won ? 'got' : 'faint'}">${won ? signed(points) : verdict === 'ok' ? 'lost' : verdict === 'pass' ? 'pass' : 'void'}</td>`;
  return duel.changes.map((change) => {
    const { size, ceiling, number } = change.order;
    const link = duelLink('replay', { a: versionSetup.y, b: duel.opponent.id, seed: duel.seed, step: change.game * RULES.orders + number });
    return `<tr data-tip="Size ${size}, cost ${size * RULES.unitCost}, ceiling ${ceiling}"><th scope="row"><a href="${esc(link)}" aria-label="Replay game ${change.game + 1}, order ${number}">G${change.game + 1} #${number}</a></th>${take(change.before)}${take(change.after)}<td class="${change.delta > 0 ? 'gain' : change.delta < 0 ? 'drop' : ''}">${signed(change.delta)}</td></tr>`;
  }).join('');
}

/** A bot's own code, line by line, without the indentation it has in its file. */
function sourceLines(bot) {
  const lines = (bot.source ?? bot.bid.toString()).split('\n');
  const indent = Math.min(...lines.slice(1).filter((line) => line.trim() !== '').map((line) => line.search(/\S/)), 99);
  return [lines[0], ...lines.slice(1).map((line) => line.slice(indent))];
}

function codeDiff(botX, botY) {
  return diffLines(sourceLines(botX), sourceLines(botY)).map(({ sign, line }) => `<span class="${{ '+': 'added', '-': 'removed', ' ': 'same' }[sign]}">${sign} ${esc(line)}</span>`).join('');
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
  const grid = opponents.map((opponent, o) => `<tr><th scope="row">${botLabel(opponent)}</th>${seeds.map((_, s) => flipCell(result.duels[o * seeds.length + s], o * seeds.length + s, [botX, botY], picked)).join('')}<td class="tally">${winsAgainst(result, opponent, 0)} \u2192 ${winsAgainst(result, opponent, 1)}</td></tr>`);
  const [oldName, newName] = botX.name === botY.name ? [botX.version, botY.version] : [botX.name, botY.name];
  root.innerHTML = `<form class="setup" id="setup">
      ${botSelect('ver-x', 'Version X', setup.x)}${botSelect('ver-y', 'Version Y', setup.y)}
      ${setup.opponents.map((id, i) => botSelect(`opp-${i}`, `Opponent ${i + 1}`, id)).join('')}
      ${seedInput('seed', 'First seed', setup.seed)}${countSelect('count', 'Seeds', [1, 4, 8, 12], setup.count)}<button class="main">Compare</button></form>
    <section class="versus">${versionCard(botX, result.x)}
      <div class="gap ${gain > 0 ? 'gain' : gain < 0 ? 'drop' : ''}"><p class="record"><b>${signed(gain)}</b> league points</p><p>${flips.length} of ${result.duels.length} duels flipped, ${plural(result.changedOrders, 'order')} changed</p></div>
      ${versionCard(botY, result.y)}</section>
    <div class="diff">
      <section><table class="flips"><thead><tr><th scope="col">Seed</th>${seeds.map((seed) => `<th scope="col">${seed}</th>`).join('')}<th scope="col">Wins</th></tr></thead><tbody>${grid.join('')}</tbody></table>
        <p class="note">${esc(newName)} on the same seeds. Green: better than ${esc(oldName)}. Red: worse.</p>
        <h2>Code, ${esc(oldName)} to ${esc(newName)}</h2><pre class="patch" tabindex="0">${codeDiff(botX, botY)}</pre></section>
      <section class="changes"><h2>Changed orders: ${esc(picked.opponent.name)}, seed ${picked.seed}</h2>
        <div class="scroll" tabindex="0" aria-label="Changed orders"><table><thead><tr><th scope="col">Order</th><th scope="colgroup" colspan="2">${esc(oldName)}: ${picked.x.total.join('\u2013')}</th><th scope="colgroup" colspan="2">${esc(newName)}: ${picked.y.total.join('\u2013')}</th><th scope="col">Diff</th></tr></thead>
        <tbody>${changeRows(picked) || '<tr><td colspan="6">Both versions took the same orders at the same price.</td></tr>'}</tbody></table></div></section>
    </div>`;
  // Open the code at its first changed line; the unchanged lines above it are a scroll away.
  const patch = $('.patch', root);
  const first = $('.added, .removed', patch);
  if (first) new ResizeObserver(() => { patch.scrollTop = first.offsetTop - patch.offsetTop - patch.clientTop; }).observe(patch);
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
