import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildSafeAddonSyncPayload, normalizeAddonSyncPayload, SAVED_VARIABLES_SCHEMA_VERSION } from './addon-sync.mjs';
import { buildDataVersion } from './data-version.mjs';
import { releaseTarget, writeReleaseEvidence } from './product-release.mjs';
import { parseLuaSavedVariable } from './savedvariables-parser.mjs';
import { CORE_COMPACT_KEY, PREVIEW_COMPACT_KEY } from './version-metadata.mjs';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const { schemaVersion, contracts, products, interfaces, deployments, tools } = JSON.parse(await read('docs/releases/products.json'));
assert.equal(schemaVersion, 2);
assert.deepEqual(Object.keys(products).sort(), ['bridge-macos', 'bridge-windows', 'dashboard-backend', 'dashboard-frontend']);
assert.deepEqual(Object.keys(interfaces), ['addon']);
assert.deepEqual(Object.keys(deployments), ['dashboard']);
assert.deepEqual(Object.keys(tools), ['sync-companion']);

const semver = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
const packageNames = new Set();
for (const [product, entry] of Object.entries({...products, ...interfaces})) {
  assert.match(entry.version, semver);
  assert.equal(entry.tagPrefix, product + '/v');
  assert.ok(entry.contracts.length > 0);
  assert.equal(entry.contracts.length, new Set(entry.contracts).size);
  for (const contract of entry.contracts) assert.ok(Object.hasOwn(contracts, contract), 'Unbekannter Vertrag für ' + product);
  const variants = entry.deployment ? ['deployment'] : Object.keys(entry.packages);
  for (const variant of variants) {
    const { name, version } = releaseTarget(product, variant);
    assert.match(name, /^[A-Za-z0-9.-]+$/);
    assert.ok(!packageNames.has(name), 'Paketname muss eindeutig sein: ' + name);
    packageNames.add(name);
    assert.equal(version, entry.version);
  }
}
assert.equal(releaseTarget('sync-companion', 'node').version, contracts.bridgeCore);
assert.match(contracts.bridgeCore, semver);
const deploymentTarget = releaseTarget('dashboard', 'deployment');
assert.match(deploymentTarget.name, /^DaltonDashboard-Web-/);
assert.match(deploymentTarget.version, semver);
assert.deepEqual(deploymentTarget.productVersions, {
  'dashboard-frontend': products['dashboard-frontend'].version,
  'dashboard-backend': products['dashboard-backend'].version,
});
const frontendTarget = releaseTarget('dashboard-frontend', 'deployment');
const backendTarget = releaseTarget('dashboard-backend', 'deployment');
assert.equal(frontendTarget.contracts.publicData, backendTarget.contracts.publicData);
assert.deepEqual(deploymentTarget.contracts, {...frontendTarget.contracts, ...backendTarget.contracts});
assert.throws(() => releaseTarget('constructor', 'player'), /Unbekanntes Produkt/);
assert.throws(() => releaseTarget('bridge-windows', 'curseforge'), /Unbekannte Paketvariante/);
assert.throws(() => releaseTarget('dashboard-frontend', 'operator'), /Unbekannte Paketvariante/);

const toc = await read('addons/DaltonDashboard/DaltonDashboard.toc');
assert.equal(toc.match(/^## Version:\s*(\S+)$/m)?.[1], interfaces.addon.version);
const luaCore = await read('addons/DaltonDashboard/Core.lua');
assert.equal(Number(luaCore.match(/ns\.SCHEMA_VERSION\s*=\s*(\d+)/)?.[1]), contracts.savedVariables);
assert.equal(SAVED_VARIABLES_SCHEMA_VERSION, contracts.savedVariables);
const relay = await read('addons/DaltonDashboard/Modules/Relay.lua');
assert.equal(Number(relay.match(/local PROTOCOL_VERSION\s*=\s*(\d+)/)?.[1]), contracts.relay);
for (const key of [CORE_COMPACT_KEY, PREVIEW_COMPACT_KEY]) assert.match(key, new RegExp(':v' + contracts.characterStorage + ':'));
assert.equal(buildDataVersion().version.split('|', 1)[0], 'data-v' + contracts.publicData);

const saved = await read('scripts/fixtures/bridge-savedvariables.lua');
const payload = buildSafeAddonSyncPayload(parseLuaSavedVariable(saved));
assert.equal(payload.schemaVersion, contracts.syncPayload);
assert.deepEqual(normalizeAddonSyncPayload(payload), payload);
assert.deepEqual(normalizeAddonSyncPayload({...payload, schemaVersion: String(contracts.syncPayload)}), payload);
for (const schemaVersion of [contracts.syncPayload + 1, [contracts.syncPayload], true, undefined]) {
  assert.throws(() => normalizeAddonSyncPayload({...payload, schemaVersion}), /Nicht unterstützte Addon-Sync-Version/);
}
assert.deepEqual(normalizeAddonSyncPayload({...payload, sections: {...payload.sections, schemaVersion: 99, meta: {addonVersion: 'unknown'}}}), payload);
const legacy = parseLuaSavedVariable(saved);
delete legacy.schemaVersion;
assert.deepEqual(buildSafeAddonSyncPayload(legacy), payload);
for (const schemaVersion of [2, 0, '1', null]) {
  assert.throws(() => buildSafeAddonSyncPayload({...legacy, schemaVersion}), /Nicht unterstützte SavedVariables-Version/);
}

const scratch = await mkdtemp(join(tmpdir(), 'dalton-release-'));
const expected = process.env.DALTON_RELEASE_EXPECTED_COMMIT;
try {
  delete process.env.DALTON_RELEASE_EXPECTED_COMMIT;
  const target = releaseTarget('bridge-windows', 'player');
  await assert.rejects(writeReleaseEvidence(target, scratch), {code:'ENOENT'});
  const artifact = target.name + '.zip';
  const fixture = Buffer.from('synthetische Paketbytes');
  await writeFile(join(scratch, artifact), fixture);
  const {report, evidence} = await writeReleaseEvidence(target, scratch);
  assert.deepEqual(JSON.parse(await readFile(report)), evidence);
  assert.equal(evidence.schemaVersion, 2);
  assert.equal(evidence.artifact, artifact);
  assert.equal(evidence.sha256, createHash('sha256').update(fixture).digest('hex'));
  assert.equal(evidence.bytes, fixture.length);
  const web = await writeReleaseEvidence(deploymentTarget, scratch);
  const frontend = await writeReleaseEvidence(frontendTarget, scratch);
  const backend = await writeReleaseEvidence(backendTarget, scratch);
  assert.equal(web.evidence.artifact, null);
  assert.equal(web.evidence.sha256, null);
  assert.equal(web.evidence.commit, evidence.commit);
  assert.deepEqual(web.evidence.productVersions, deploymentTarget.productVersions);
  assert.equal(frontend.evidence.commit, backend.evidence.commit);
  assert.notEqual(frontend.report, backend.report);
  assert.equal(frontend.evidence.product, 'dashboard-frontend');
  assert.equal(backend.evidence.product, 'dashboard-backend');
  if (evidence.sourceDirty) assert.equal(evidence.commit, null);
  else assert.equal(evidence.commit, execFileSync('git', ['rev-parse', 'HEAD'], {encoding:'utf8'}).trim());
  process.env.DALTON_RELEASE_EXPECTED_COMMIT = '0'.repeat(40);
  await assert.rejects(writeReleaseEvidence(target, scratch), /unveränderten Commit/);

  const globalSaved = `DaltonDashboardDB = { schemaVersion = 1, relayInbox = {
    legacy = { charDb = { character = { name = "Chucky Dalton", classID = 11, level = 10 } } },
    future = { charDb = { schemaVersion = 2, character = { name = "Dolly Dalton", classID = 8, level = 13 } } }
  } }`;
  const futureLocal = saved.replace('["schemaVersion"] = 1', '["schemaVersion"] = 2');
  const futureGlobal = globalSaved.replace('DaltonDashboardDB = { schemaVersion = 1', 'DaltonDashboardDB = { schemaVersion = 2');
  const input = join(scratch, 'DaltonDashboard.lua');
  const help = spawnSync(process.execPath, ['scripts/dalton-sync-client.mjs', '--help'], {encoding:'utf8', timeout:2000});
  assert.equal(help.status, 0, help.stderr);
  assert.equal(help.stdout.split('\n', 1)[0], 'Dalton Dashboard Sync Companion ' + contracts.bridgeCore);
  async function dryRun(source) {
    await writeFile(input, source);
    const env = {...process.env, HOME:scratch, USERPROFILE:scratch, LOCALAPPDATA:scratch, XDG_CONFIG_HOME:scratch, DALTON_WOW_ROOT:scratch};
    return spawnSync(process.execPath, ['scripts/dalton-sync-client.mjs', '--dry-run', '--file', input], {encoding:'utf8', env, timeout:2000});
  }
  let bridge = await dryRun(futureLocal + '\n' + globalSaved);
  assert.equal(bridge.status, 0, bridge.stderr);
  assert.match(bridge.stdout, /relay:chucky dalton/);
  assert.doesNotMatch(bridge.stdout, /local:|relay:dolly dalton/);
  assert.match(bridge.stderr, /Nicht unterstützte SavedVariables-Version/);
  bridge = await dryRun(saved + '\n' + futureGlobal);
  assert.equal(bridge.status, 0, bridge.stderr);
  assert.match(bridge.stdout, /local:cole dalton/);
  assert.doesNotMatch(bridge.stdout, /relay:/);
  bridge = await dryRun(futureLocal + '\n' + futureGlobal);
  assert.equal(bridge.status, 1, bridge.stderr);
  assert.match(bridge.stderr, /Nicht unterstützte SavedVariables-Version/);
  assert.doesNotMatch(bridge.stdout, /"dryRun": true/);
} finally {
  if (expected === undefined) delete process.env.DALTON_RELEASE_EXPECTED_COMMIT;
  else process.env.DALTON_RELEASE_EXPECTED_COMMIT = expected;
  await rm(scratch, {recursive:true, force:true});
}

console.log('Produktversionen, gespeicherte Datenverträge und reproduzierbare Paketidentität: OK');
