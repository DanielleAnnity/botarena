// Routing, keyboard and tooltips.

const SCREENS = { arena: renderArena, replay: renderReplay, leaderboard: renderLeaderboard, versions: renderVersions, developer: renderDeveloper };

/** #screen?a=..&b=..&seed=..&step=.. -- without a duel in the link, the one already open stays. */
function route() {
  const [name, query = ''] = location.hash.slice(1).split('?');
  const screen = Object.hasOwn(SCREENS, name) ? name : 'arena';
  const params = new URLSearchParams(query);
  stopPlay();
  show.onStep = null;
  if (params.has('seed') || show.duel === null) {
    const a = findBot(params.get('a')) ?? findBot(DEFAULT_DUEL.a);
    const b = findBot(params.get('b')) ?? findBot(DEFAULT_DUEL.b);
    const step = Math.max(0, Math.min(LAST_STEP, Math.trunc(Number(params.get('step'))) || 0));
    openDuel(runDuel(a, b, params.get('seed') ?? DEFAULT_DUEL.seed), { step });
  } else if (!show.sealed || show.step === 0) show.sealed = show.step === 0;
  else show.sealed = false;
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === `#${screen}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.title = `${screen[0].toUpperCase()}${screen.slice(1)} \u00b7 BotArena`;
  const root = $('#screen');
  root.className = `on-${screen}`;
  hideTip();
  SCREENS[screen](root);
  scrollTo(0, 0);
  if (show.autoplay) togglePlay();
  show.autoplay = false;
}

document.addEventListener('click', (event) => {
  const go = event.target.closest('[data-go]');
  if (go) moveBy(go.dataset.go);
  const cell = event.target.closest('[data-step]');
  if (cell && show.onStep) goTo(Number(cell.dataset.step));
});

document.addEventListener('change', (event) => {
  if (event.target.id === 'speed') show.speed = event.target.value;
});

document.addEventListener('keydown', (event) => {
  if (!show.onStep || event.ctrlKey || event.altKey || event.metaKey || event.target.closest('input, select, textarea, dialog')) return;
  const go = { ArrowLeft: 'back', ArrowRight: 'next', Home: 'start', End: 'end' }[event.key] ?? (event.key === ' ' && !event.target.closest('button, a') ? 'play' : null);
  if (go === null) return;
  event.preventDefault();
  moveBy(go);
});

function hideTip() {
  $('#tip').hidden = true;
}

function showTip(event) {
  const target = event.target.closest?.('[data-tip]');
  const tip = $('#tip');
  if (!target) return hideTip();
  tip.textContent = target.dataset.tip;
  tip.hidden = false;
  const box = target.getBoundingClientRect();
  const left = Math.max(6, Math.min(innerWidth - tip.offsetWidth - 6, box.left + box.width / 2 - tip.offsetWidth / 2));
  const above = box.top - tip.offsetHeight - 8;
  tip.style.left = `${left}px`;
  tip.style.top = `${above < 4 ? box.bottom + 8 : above}px`;
}

document.addEventListener('mouseover', showTip);
document.addEventListener('focusin', showTip);
document.addEventListener('focusout', hideTip);
addEventListener('hashchange', route);
addEventListener('resize', () => show.onStep?.());
$('#how').onclick = openIntro;
const firstVisit = wantsIntro();
route();
if (firstVisit) openIntro();
