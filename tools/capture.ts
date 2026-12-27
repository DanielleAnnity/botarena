// Takes the four screenshots from the running app: Chrome opens game/index.html from disk at a link that names the
// duel and the order, and saves what it renders. Nothing is staged. Set CHROME to your browser if it is not found.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = join(import.meta.dirname, '..');
const chrome = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((path) => path !== undefined && existsSync(path));
if (chrome === undefined) throw new Error('Chrome was not found: set CHROME to its path');

const duel = 'a=Sprint%40v2&b=Taktik%40v2&seed=786';
const shots: Record<string, string> = {
  '1-arena.png': `#arena?${duel}&step=54`,
  '2-replay.png': `#replay?${duel}&step=53`,
  '3-leaderboard.png': '#leaderboard',
  '4-versions.png': '#versions',
};

mkdirSync(join(root, 'screenshots'), { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'botarena-'));
try {
  for (const [name, link] of Object.entries(shots)) {
    execFileSync(chrome, ['--headless', '--disable-gpu', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${profile}`, '--force-device-scale-factor=1', '--window-size=1280,800', '--virtual-time-budget=2000', `--screenshot=${join(root, 'screenshots', name)}`, pathToFileURL(join(root, 'game', 'index.html')).href + link], { stdio: 'ignore', timeout: 30_000 });
    console.log(`screenshots/${name}`);
  }
} finally {
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
