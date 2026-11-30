import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(process.argv[2] ?? process.cwd());
const modulePath = process.env.DALTON_PLAYWRIGHT_MODULE;
assert.ok(modulePath, 'DALTON_PLAYWRIGHT_MODULE auf das installierte Playwright index.mjs setzen');
const { chromium } = await import(pathToFileURL(resolve(modulePath)).href);
const { buildWorkshopCatalog, publicWorkshopCatalog } = await import(pathToFileURL(resolve(root, 'scripts/workshop-core.mjs')));
const { buildLocationPlanner } = await import(pathToFileURL(resolve(root, 'scripts/location-planner.mjs')));
const commit = process.argv[3];
assert.match(commit ?? '', /^[a-f0-9]{40}$/, 'Den exakten Stand des angegebenen Checkouts übergeben');
const classes = [11, 8, 3, 2];
const types = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json',
};
const widths = [320, 390, 520, 740, 1440];
const views = [
  ['compare', '#compareView'], ['workshop', '#workshopView'], ['planner', '#plannerView'],
  ['talentPlanner', '#talentPlannerView'], ['characters', '#charactersView'],
];
const calls = new Map();
let size = 4;

function fixture(count) {
  const generatedAt = '2026-11-28T17:00:00.000Z';
  return {
    generatedAt,
    characters: Array.from({ length: count }, (_, index) => ({
      slug: 'audit-character-' + index,
      name: 'Prüfcharakter ' + index,
      player: 'Testspieler ' + index,
      classId: classes[index % classes.length],
      level: 10 + index,
      blizzardCharacterId: 900000 + index,
      url: 'https://example.invalid/character-' + index,
      stats: { Rüstung: 100 + index },
      statsDetails: [],
      statsByEnum: { ARMOR: 100 + index },
      equipment: [],
      professions: [],
      statsVerified: true,
      talentDetailsVerified: false,
      scrapedAt: generatedAt,
      scrapeOk: true,
    })),
  };
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const pathname = url.pathname;
  calls.set(pathname, (calls.get(pathname) ?? 0) + 1);
  const json = (value, status = 200) => res.writeHead(status, { 'Content-Type': types['.json'] }).end(JSON.stringify(value));
  try {
    const roster = fixture(size);
    const version = { version: 'synthetic-v1' };
    if (pathname === '/api/characters') {
      const view = url.searchParams.get('view');
      if (view === 'talent-planner') return json({ ok: true, profiles: [], specializations: [], specializationAdvice: [] });
      if (view) return json({ classes: {}, stale: true });
      return json({ data: roster, dataVersion: version });
    }
    if (pathname === '/api/data-version') return json(version);
    if (pathname === '/api/workshop') return json({ ...publicWorkshopCatalog(buildWorkshopCatalog(roster)), recipeCatalog: { connected: false } });
    if (pathname === '/api/location-planner') {
      return json(buildLocationPlanner(roster, { recipes: [], professions: [] }, {
        characterSlug: url.searchParams.get('character') ?? undefined,
        knownLocations: [{ name: 'Testregion' }],
        location: url.searchParams.get('location'),
      }));
    }
    if (pathname === '/data/characters.json') return json(roster);
    if (pathname.startsWith('/api/')) return json({ error: 'Fixture ohne route' }, 404);
    const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    assert.ok(file.startsWith(root + sep));
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }).end(data);
  } catch {
    res.writeHead(404).end();
  }
});

const browser = await chromium.launch({
  executablePath: process.env.DALTON_AUDIT_CHROMIUM || '/usr/bin/chromium',
  headless: true,
  args: ['--disable-background-networking', '--no-pings'],
});
const rows = [];
try {
  await new Promise((ok, error) => {
    server.once('error', error);
    server.listen(0, '127.0.0.1', ok);
  });
  const origin = 'http://127.0.0.1:' + server.address().port;
  for (size of [4, 16]) {
    const context = await browser.newContext({ viewport: { width: 520, height: 850 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    await context.route('**/*', (route) => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.goto(origin, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction((count) => document.querySelectorAll('#cards article').length === count, size);
    const initial = await page.evaluate(() => ({
      documentNodes: document.querySelectorAll('*').length,
      cardNodes: document.querySelectorAll('#cards *').length,
      loadMs: Math.round(performance.now()),
    }));
    const activate = async ([view, selector]) => {
      await page.locator(`[data-view-link="${view}"]`).click();
      await page.locator(selector).waitFor({ state: 'visible' });
    };
    const overflowChecks = [];
    for (const [view, selector] of views) {
      await activate([view, selector]);
      if (view === 'compare') {
        await page.locator('[data-compare-character]').nth(0).check();
        await page.locator('[data-compare-character]').nth(1).check();
        await page.locator('.compare-table').waitFor({ state: 'visible' });
      }
      if (view === 'workshop') await page.locator('#workshopSearch').waitFor();
      if (view === 'talentPlanner') await page.locator('#talentPlannerCharacter').waitFor();
      for (const width of widths) {
        await page.setViewportSize({ width, height: 850 });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        overflowChecks.push({ view, width, overflow });
      }
    }
    await page.setViewportSize({ width: 520, height: 850 });
    const warmMs = [];
    for (let repeat = 0; repeat < 9; repeat++) {
      const start = performance.now();
      for (const view of views) await activate(view);
      warmMs.push(Math.round(performance.now() - start));
    }
    rows.push({ size, initial, warmMs, overflowChecks, errors });
    await context.close();
  }
  const report = { commit, fixture: 'synthetic roster; Chromium CPU 4x; loopback only', browserVersion: browser.version(), rows, requests: Object.fromEntries(calls) };
  console.log(JSON.stringify(report, null, 2));
  assert.ok(rows.every((value) => value.errors.length === 0 && value.overflowChecks.every((check) => check.overflow <= 0)));
} finally {
  await browser.close();
  server.close();
}
