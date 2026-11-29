import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { extname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [oldCommit, newCommit, engine = 'chromium'] = process.argv.slice(2);
const playwrightPath = process.env.DALTON_PLAYWRIGHT_MODULE;
assert.ok(playwrightPath, 'DALTON_PLAYWRIGHT_MODULE must point to the pinned Playwright module');
assert.ok(['chromium', 'webkit'].includes(engine), 'Use chromium for Android or webkit for iPhone');
const playwright = await import(pathToFileURL(resolve(playwrightPath)).href);
const profile = { chromium: 'Pixel 7', webkit: 'iPhone 13' }[engine];

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

function release(commit) {
  assert.match(commit, /^[0-9a-f]{40}$/);
  const tracked = new Map();
  function asset(path) {
    const filename = path === '/' ? 'index.html' : path.split('?')[0].slice(1);
    assert.match(filename, /^[\w.-]+$/);
    if (!tracked.has(filename)) {
      tracked.set(filename, execFileSync('git', ['show', `${commit}:${filename}`]));
    }
    return tracked.get(filename);
  }

  const worker = asset('/sw.js').toString();
  const cache = worker.match(/^const CACHE="([^"]+)";/m)?.[1];
  const assets = JSON.parse(worker.match(/^const ASSETS=(\[.+\]);$/m)?.[1]);
  const appPath = asset('/').toString().match(/<script[^>]+src="(\/app\.js\?v=[^"]+)"/)?.[1];
  assert.ok(cache && appPath && assets.includes(appPath));
  return { commit, cache, assets, appPath, asset };
}

const earlier = release(oldCommit);
const candidate = release(newCommit);
assert.notEqual(candidate.cache, earlier.cache);
assert.notEqual(candidate.appPath, earlier.appPath);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};
let current = earlier;
let unavailableAsset = null;
let offline = false;

const server = createServer((request, response) => {
  if (offline) return request.socket.destroy();
  const url = new URL(request.url, 'http://127.0.0.1');
  const path = url.pathname + url.search;
  const send = (status, type, body) => {
    response.writeHead(status, { 'Cache-Control': 'no-store', 'Content-Type': type });
    response.end(body);
  };
  if (path === '/abnahme-pwa') return send(200, types['.html'], '<!doctype html><title>PWA-Abnahme</title>');
  if (url.pathname === '/api/data-version') return send(200, 'application/json', '{"synthetic":true}');
  if (path === unavailableAsset) return send(503, 'text/plain', 'Synthetic asset outage');
  if (path !== '/sw.js' && !current.assets.includes(path)) return send(404, 'text/plain', 'Not a fixture');
  send(200, types[path === '/' ? '.html' : extname(url.pathname)], current.asset(path));
});
await new Promise((ready, fail) => {
  server.once('error', fail);
  server.listen(0, '127.0.0.1', ready);
});
const origin = `http://127.0.0.1:${server.address().port}`;

async function activeCache(page, expected) {
  await page.waitForFunction(async ({ cache, appPath }) => {
    if (!navigator.serviceWorker.controller) return false;
    const keys = await caches.keys();
    if (!keys.includes(cache)) return false;
    return Boolean(await (await caches.open(cache)).match(appPath));
  }, { cache: expected.cache, appPath: expected.appPath });
}

async function confirmOffline(page, expected) {
  const payload = await page.evaluate(async appPath => {
    async function text(path) {
      try { return await (await fetch(path)).text(); }
      catch (error) { throw new Error(`Offline asset ${path}: ${error.message}`); }
    }
    const [html, app] = await Promise.all([text('/'), text(appPath)]);
    const apiOffline = await fetch('/api/data-version').then(response => !response.ok, () => true);
    return { html, app, apiOffline, continuity: localStorage.getItem('pwa-audit') };
  }, expected.appPath);
  assert.equal(sha256(payload.html), sha256(expected.asset('/')));
  assert.equal(sha256(payload.app), sha256(expected.asset(expected.appPath)));
  assert.equal(payload.apiOffline, true);
  assert.equal(payload.continuity, 'synthetic-checkpoint');
}

let browser;
try {
  browser = await playwright[engine].launch({ headless: true });
  const context = await browser.newContext({ ...playwright.devices[profile], serviceWorkers: 'allow' });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  const page = await context.newPage();
  await page.goto(`${origin}/abnahme-pwa`);
  await page.evaluate(async () => {
    localStorage.setItem('pwa-audit', 'synthetic-checkpoint');
    await caches.open('unrelated-pwa-audit');
    await navigator.serviceWorker.register('/sw.js');
  });
  await activeCache(page, earlier);
  assert.deepEqual(await page.evaluate(() => fetch('/api/data-version').then(response => response.json())), { synthetic: true });

  current = candidate;
  unavailableAsset = candidate.appPath;
  const failedInstallState = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    const installing = new Promise((ready, fail) => {
      const timeout = setTimeout(() => fail(Error('No terminal worker state after the synthetic asset error')), 15000);
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        const checkState = () => {
          if (!['activated', 'redundant'].includes(worker.state)) return;
          clearTimeout(timeout);
          ready(worker.state);
        };
        worker.addEventListener('statechange', checkState);
        checkState();
      }, { once: true });
    });
    await registration.update();
    return installing;
  });
  assert.equal(failedInstallState, 'redundant');
  offline = true;
  await confirmOffline(page, earlier);

  unavailableAsset = null;
  offline = false;
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
  await activeCache(page, candidate);
  await page.waitForFunction(async ({ cache, appPath }) => {
    const keys = await caches.keys();
    if (!keys.includes(cache) || !keys.includes('unrelated-pwa-audit') || keys.length !== 2) return false;
    return Boolean(await (await caches.open(cache)).match(appPath));
  }, { cache: candidate.cache, appPath: candidate.appPath });
  assert.deepEqual(await page.evaluate(() => fetch('/api/data-version').then(response => response.json())), { synthetic: true });
  const cachedPaths = await page.evaluate(async name => {
    const requests = await (await caches.open(name)).keys();
    return requests.map(request => new URL(request.url).pathname + new URL(request.url).search);
  }, candidate.cache);
  assert.deepEqual(cachedPaths.slice().sort(), candidate.assets.slice().sort());
  assert.ok(cachedPaths.every(path => !path.startsWith('/api/') && !path.startsWith('/data/')));

  await page.close();
  offline = true;
  const reopened = await context.newPage();
  const navigation = await reopened.goto(origin);
  assert.equal(navigation.ok(), true);
  await activeCache(reopened, candidate);
  await confirmOffline(reopened, candidate);
  console.log(JSON.stringify({
    engine, browserVersion: browser.version(), platform: process.platform, profile, oldCommit, newCommit,
    oldCache: earlier.cache, newCache: candidate.cache, oldShellSurvivedFailedUpdate: true,
    newShellPassedOfflineReopen: true, oldCacheRemoved: true, unrelatedCachePreserved: true,
    syntheticApiNotCached: true, exactShellAndAppBytesVerified: true, cachedStaticAssets: cachedPaths.length,
  }));
} finally {
  await browser?.close();
  await new Promise(ready => server.close(ready));
}
