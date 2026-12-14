// Automated playtest with the locally installed Chrome (puppeteer-core, no download).
// Usage: node tools/playtest.mjs <scenario> [outDir]
// Needs the dev server running (npm run dev). Screenshots go to .tmp/.
// Scenarios live in tools/scenarios/<name>.mjs and export `run(t)`.

import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const scenario = process.argv[2] ?? 'world';
const outDir = process.argv[3] ?? '.tmp';
const URL = process.env.DR_URL ?? 'http://localhost:5173/';

const CHROME_PATHS = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
];
const executablePath = CHROME_PATHS.find((p) => fs.existsSync(p));
fs.mkdirSync(outDir, { recursive: true });

const browser = await puppeteer.launch({
  executablePath,
  headless: 'new',
  userDataDir: path.resolve(outDir, 'chrome-profile'),
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,720'],
  defaultViewport: { width: 1280, height: 720 },
});

const problems = [];
const page = await browser.newPage();
page.on('console', (msg) => {
  const type = msg.type();
  if (type === 'error' || type === 'warning') problems.push(`[console.${type}] ${msg.text()}`);
});
page.on('pageerror', (error) => problems.push(`[pageerror] ${error.message}`));

const t = {
  page,
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  eval: (fn, ...args) => page.evaluate(fn, ...args),
  async shot(name) {
    const file = path.join(outDir, `${scenario}-${name}.png`);
    await page.screenshot({ path: file });
    console.log(`screenshot: ${file}`);
  },
  async hold(key, ms) {
    await page.keyboard.down(key);
    await t.sleep(ms);
    await page.keyboard.up(key);
  },
  async press(key) {
    await page.keyboard.press(key);
    await t.sleep(120);
  },
  check(label, ok, detail = '') {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  (${detail})` : ''}`);
    if (!ok) problems.push(`[check] ${label} ${detail}`);
  },
};

try {
  // Start every scenario without a save from an earlier run (reloads inside a scenario keep it).
  await page.evaluateOnNewDocument(() => {
    if (!sessionStorage.getItem('dr.playtest')) {
      localStorage.clear();
      sessionStorage.setItem('dr.playtest', '1');
    }
  });
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__dr !== undefined, { timeout: 30000 });
  await t.sleep(1500);
  const { run } = await import(`./scenarios/${scenario}.mjs`);
  await run(t);
} catch (error) {
  problems.push(`[runner] ${error.stack ?? error}`);
} finally {
  await browser.close();
}

// Ignore noise from the software renderer itself.
const relevant = problems.filter((p) => !/GPU stall|GroupMarkerNotSet|swiftshader|WebGL-/i.test(p));
console.log(relevant.length ? `\n${relevant.length} problem(s):\n${relevant.join('\n')}` : '\nNo console errors.');
process.exit(relevant.length ? 1 : 0);
