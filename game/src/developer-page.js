// Developer page: write a bot against the interface and add it; export and import a full duel log.

const draft = { name: 'MyBot', version: 'v1', source: BOT_INTERFACE, message: null };

const RULE_WORDS = { 'not-integer': 'not a whole number', 'not-above-cost': 'not above cost', 'over-ceiling': 'over the ceiling', 'no-capacity': 'without the capacity' };

/** Compile, check on every league bot, then make the bot available on all screens. */
function addDraftBot() {
  const bot = compileBot(draft.name, draft.version, draft.source);
  if (BUILT_IN_BOTS.some((other) => other.id === bot.id)) throw new Error(`${bot.name} ${bot.version} is a built-in bot. Pick another name or version.`);
  const report = checkBot(bot);
  const same = customBots.findIndex((other) => other.id === bot.id);
  if (same === -1) customBots.push(bot);
  else customBots[same] = bot;
  const wins = report.duels.filter((duel) => duel.winner === 0);
  const beaten = wins.length === 0 ? 'It beat none of the league bots on seed 42.' : `On seed 42 it beat ${wins.map((duel) => duel.bots[1].name).join(', ')}.`;
  const broken = Object.entries(report.brokenRules).map(([rule, list]) => `${plural(list.length, 'bid')} ${RULE_WORDS[rule]} (first: ${list[0].rival}, game ${list[0].game + 1}, order ${list[0].order})`);
  const threw = report.threw === null ? '' : ` It threw at ${report.threw}, which counts as a pass.`;
  return { ok: broken.length === 0 && report.threw === null, text: `${bot.name} ${bot.version} is added and can be picked on every screen. ${beaten}${broken.length === 0 ? ' Every bid was legal.' : ` Void bids: ${broken.join('; ')}.`}${threw}` };
}

function renderDeveloper(root) {
  const { duel } = show;
  const log = exportDuelLog(duel);
  root.innerHTML = `<div class="workshop">
      <section><h1>Write a bot</h1>
        <p>A bot is one function. It gets the visible state of an order and returns a whole-number bid, or <code>null</code> to pass. It never sees the rival's bid, the rival's capacity or the seed. Keep it pure: same state, same bid.</p>
        <form id="bot-form"><label class="unseen" for="source">Bot code</label><textarea id="source" class="code" spellcheck="false">${esc(draft.source)}</textarea>
          <div class="row"><label class="field" for="bot-name">Name<input id="bot-name" maxlength="16" value="${esc(draft.name)}"></label>
          <label class="field short" for="bot-version">Version<input id="bot-version" maxlength="8" value="${esc(draft.version)}"></label>
          <button class="main">Check and add bot</button></div></form>
        <p class="message ${draft.message === null ? '' : draft.message.ok ? 'ok' : 'bad'}" id="bot-message" role="status">${esc(draft.message?.text ?? 'The check plays every league bot twice and compares the logs. Added bots last until you reload.')}</p>
      </section>
      <section><h1>Duel log</h1>
        <p>${duel.bots.map((bot) => `${esc(bot.name)} ${esc(bot.version)}`).join(' against ')}, seed ${duel.seed}, log hash <b class="hash">${duel.hash}</b></p>
        <label class="unseen" for="log">Duel log as JSON</label><textarea id="log" class="code" spellcheck="false">${esc(log)}</textarea>
        <div class="row"><button id="save" class="main">Export JSON file</button><button id="load">Import the text above</button>
          <label class="button file">Import a file<input id="file" type="file" accept=".json,application/json"></label></div>
        <p class="message" id="log-message" role="status">An import replays every bid through the engine and must reach the hash in the file. Code is never read from a log.</p>
      </section></div>`;
  const say = (id, { ok, text }) => { const line = $(id); line.className = `message ${ok ? 'ok' : 'bad'}`; line.textContent = text; };
  $('#source').oninput = (event) => { draft.source = event.target.value; };
  $('#bot-name').oninput = (event) => { draft.name = event.target.value; };
  $('#bot-version').oninput = (event) => { draft.version = event.target.value; };
  $('#bot-form').onsubmit = (event) => {
    event.preventDefault();
    try {
      draft.message = addDraftBot();
    } catch (error) {
      draft.message = { ok: false, text: error.message };
    }
    say('#bot-message', draft.message);
  };
  $('#save').onclick = () => downloadText(logFileName(duel), log);
  const read = (text) => {
    try {
      openDuel(importDuelLog(text), { imported: true });
      location.hash = '#replay';
    } catch (error) {
      say('#log-message', { ok: false, text: error.message });
    }
  };
  $('#load').onclick = () => read($('#log').value);
  $('#file').onchange = async (event) => { const file = event.target.files[0]; if (file) read(await file.text()); };
}
