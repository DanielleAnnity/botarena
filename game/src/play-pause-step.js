// What the screens share: the duel on show, the playhead, and small pieces of markup.

const DEFAULT_DUEL = { a: 'Sprint@v2', b: 'Taktik@v2', seed: 12 };
const LAST_STEP = RULES.orders * 2;
/** Milliseconds an order stays on show while playing. Slow leaves time to read the commentary. */
const SPEEDS = { Slow: 3800, Normal: 1900, Fast: 800, Turbo: 320 };

/** `step` counts settled orders, 0 to 60. `sealed` shows the next order with both bids still closed; `over` shows the result. */
const show = { duel: null, imported: false, step: 0, sealed: true, over: false, playing: false, autoplay: false, speed: 'Normal', timer: 0, onStep: null };
const customBots = [];

const allBots = () => [...BUILT_IN_BOTS, ...customBots];
const leagueBots = () => [...LEAGUE_BOTS, ...customBots];
const findBot = (id) => allBots().find((bot) => bot.id === id);

const $ = (selector, root = document) => root.querySelector(selector);
const esc = (value) => String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `\u2212${-n}` : '0');
const botLabel = (bot) => `${esc(bot.name)} <small>${esc(bot.version)}</small>`;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const announce = (text) => { $('#live').textContent = text; };

/** Two bots of the same family need their version to be told apart in a sentence. */
function duelNames(duel) {
  const [a, b] = duel.bots;
  if (a.name !== b.name) return [a.name, b.name];
  if (a.version !== b.version) return [`${a.name} ${a.version}`, `${b.name} ${b.version}`];
  return [`${a.name} (A)`, `${b.name} (B)`];
}

function botSelect(id, label, selected, bots = allBots()) {
  const options = bots.map((bot) => `<option value="${esc(bot.id)}"${bot.id === selected ? ' selected' : ''}>${esc(bot.name)} ${esc(bot.version)}</option>`);
  return `<label class="field" for="${id}">${label}<select id="${id}">${options.join('')}</select></label>`;
}

const seedInput = (id, label, value) =>
  `<label class="field seed" for="${id}">${label}<input id="${id}" type="number" min="0" max="4294967295" step="1" value="${value}"></label>`;

const countSelect = (id, label, counts, selected) =>
  `<label class="field" for="${id}">${label}<select id="${id}">${counts.map((n) => `<option${n === selected ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;

// ---- the playhead ----

function openDuel(duel, { step = 0, imported = false } = {}) {
  stopPlay();
  Object.assign(show, { duel, imported, step, sealed: step === 0, over: step >= LAST_STEP });
}

function stopPlay() {
  clearTimeout(show.timer);
  show.playing = false;
}

function goTo(step) {
  stopPlay();
  show.step = Math.max(0, Math.min(LAST_STEP, step));
  show.sealed = show.step === 0;
  show.over = show.step >= LAST_STEP;
  show.onStep?.();
}

function togglePlay() {
  if (show.playing) {
    stopPlay();
    show.sealed = show.step === 0;
    show.onStep?.();
    return;
  }
  if (show.step >= LAST_STEP) show.step = 0;
  show.playing = true;
  playNext();
}

/** One order takes two beats: both envelopes closed, then both open. */
function playNext() {
  const beat = SPEEDS[show.speed];
  show.sealed = true;
  show.over = false;
  show.onStep?.();
  show.timer = setTimeout(() => {
    show.step += 1;
    show.sealed = false;
    show.onStep?.();
    show.timer = setTimeout(show.step >= LAST_STEP ? () => goTo(LAST_STEP) : playNext, beat * 0.7);
  }, beat * 0.3);
}

/** The order on show, seen from bot A and bot B, with the duel points so far. */
function currentView() {
  const { duel, step, sealed } = show;
  const index = sealed ? Math.min(step, LAST_STEP - 1) : step - 1;
  const game = Math.floor(index / RULES.orders);
  const at = index % RULES.orders;
  const round = roundByBot(duel, game, at);
  const gameScore = sealed ? (at === 0 ? [0, 0] : roundByBot(duel, game, at - 1).score) : round.score;
  const earlier = game === 0 ? [0, 0] : roundByBot(duel, 0, RULES.orders - 1).score;
  return { index, game, at, round, sealed, gameScore, earlier, total: gameScore.map((points, who) => points + earlier[who]), capacity: sealed ? round.before : round.after };
}

function transport() {
  return `<div class="transport" role="group" aria-label="Playback">
    <button data-go="start" aria-label="To the start" data-tip="To the start (Home)">${icon('start')}</button>
    <button data-go="back" aria-label="Step back" data-tip="Step back (Left)">${icon('back')}</button>
    <button data-go="play" class="play" aria-label="Play">${icon('play')}<span>Play</span></button>
    <button data-go="next" aria-label="Step forward" data-tip="Step forward (Right)">${icon('next')}</button>
    <button data-go="end" aria-label="To the end" data-tip="To the end (End)">${icon('end')}</button>
    <label class="speed">Speed <select id="speed">${Object.keys(SPEEDS).map((s) => `<option${s === show.speed ? ' selected' : ''}>${s}</option>`).join('')}</select></label>
  </div>`;
}

function icon(name) {
  const paths = { start: 'M3 3h2v10H3zM13 3v10L6 8z', back: 'M11 3v10L4 8z', play: 'M4 2.5v11L13 8z', pause: 'M4 3h3v10H4zM9 3h3v10H9z', next: 'M5 3v10l7-5z', end: 'M11 3h2v10h-2zM3 3v10l7-5z' };
  return `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}

function syncTransport() {
  const play = $('[data-go="play"]');
  if (!play) return;
  const word = show.playing ? 'Pause' : show.step >= LAST_STEP ? 'Play again' : 'Play';
  if (play.getAttribute('aria-label') !== word) {
    play.setAttribute('aria-label', word);
    play.innerHTML = `${icon(show.playing ? 'pause' : 'play')}<span>${word}</span>`;
  }
  $('[data-go="back"]').disabled = $('[data-go="start"]').disabled = show.step === 0;
  $('[data-go="next"]').disabled = $('[data-go="end"]').disabled = show.step >= LAST_STEP;
}

function moveBy(where) {
  const moves = { start: () => goTo(0), back: () => goTo(show.step - 1), next: () => goTo(show.step + 1), end: () => goTo(LAST_STEP), play: togglePlay };
  moves[where]?.();
}

const cratesOf = (size) => `<span class="crates">${Array.from({ length: RULES.maxSize }, (_, i) => `<i${i < size ? ' class="on"' : ''}></i>`).join('')}</span>`;

/** All 60 orders of a duel in one strip: bot A's points go up, bot B's go down, a dot is an order nobody took. */
function timeline(duel) {
  const names = duelNames(duel);
  const best = Math.max(1, ...duel.games.flatMap((game) => game.rounds.map((round) => round.profit)));
  const halves = [0, 1].map((game) => {
    const cells = duel.orders.map((order, i) => {
      const round = roundByBot(duel, game, i);
      const text = round.winner === null ? 'nobody' : `${names[round.winner]} ${signed(round.profit)}`;
      const bar = round.winner === null ? '<i class="none"></i>' : `<i class="${'ab'[round.winner]}" style="height:${(8 + 40 * (round.profit / best)).toFixed(1)}%"></i>`;
      return `<button tabindex="-1" data-step="${game * RULES.orders + i + 1}" data-number="${order.number}" data-tip="Game ${game + 1}, order ${order.number}: ${esc(text)}" aria-label="Game ${game + 1}, order ${order.number}">${bar}</button>`;
    });
    const seat1 = names[duel.games[game].seats[0]];
    return `<div class="half"><p><b>Game ${game + 1}</b> ${esc(seat1)} in seat 1</p><div class="cells">${cells.join('')}</div></div>`;
  });
  return `<div class="timeline" role="group" aria-label="All orders of the duel">${halves.join('')}</div>`;
}

function syncTimeline() {
  const { index } = currentView();
  for (const cell of document.querySelectorAll('.timeline [data-step]')) {
    const step = Number(cell.dataset.step);
    cell.classList.toggle('done', step <= show.step);
    if (step === index + 1) cell.setAttribute('aria-current', 'step');
    else cell.removeAttribute('aria-current');
  }
}

// ---- links: #screen?a=..&b=..&seed=..&step=.. ----

function duelLink(screen, { a, b, seed, step }) {
  return `#${screen}?${new URLSearchParams({ a, b, seed, step })}`;
}

/** Keep the address in step with the duel, so a reload or a shared link shows the same order. */
function syncAddress(screen) {
  const { duel, step, imported } = show;
  const link = imported ? `#${screen}` : duelLink(screen, { a: duel.bots[0].id, b: duel.bots[1].id, seed: duel.seed, step });
  try {
    history.replaceState(null, '', link);
  } catch {
    // Some browsers refuse this for a page opened from disk; the app works without it.
  }
}

function downloadText(fileName, text) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

const logFileName = (duel) => `botarena-${duel.bots.map((bot) => bot.id.replace(/[^\w.-]+/g, '-')).join('-vs-')}-seed${duel.seed}-${duel.hash}.json`;
