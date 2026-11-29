import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, promises as fs, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const release = JSON.parse(readFileSync(new URL('../docs/releases/products.json', import.meta.url), 'utf8'));

export function releaseTarget(product, variant) {
  const isProduct = Object.hasOwn(release.products, product);
  const entry = isProduct ? release.products[product] : Object.hasOwn(release.tools, product) ? release.tools[product] : null;
  if (!entry) throw new Error('Unbekanntes Produkt: ' + product);
  const deployment = product === 'dashboard' && variant === 'deployment';
  if (!deployment && !Object.hasOwn(entry.packages, variant)) throw new Error('Unbekannte Paketvariante: ' + variant);
  const version = entry.version ?? release.contracts[entry.versionFrom];
  const name = (deployment ? 'DaltonDashboard-Web' : entry.packages[variant]) + '-' + version;
  const contracts = Object.fromEntries(entry.contracts.map(name => [name, release.contracts[name]]));
  return { name, version, product, variant, deployment, contracts };
}

export async function writeReleaseEvidence(target, directory) {
  const { name, version, product, variant, deployment, contracts } = target;
  const checkout = execFileSync('git', ['rev-parse', '--verify', 'HEAD'], {cwd: root, encoding: 'utf8'}).trim();
  const sourceDirty = Boolean(execFileSync('git', ['status', '--porcelain=v1', '--untracked-files=no'], {cwd: root, encoding: 'utf8'}));
  const commit = sourceDirty ? null : checkout;
  const expected = process.env.DALTON_RELEASE_EXPECTED_COMMIT;
  if (expected && expected !== commit) throw new Error('Paketquelle entspricht nicht dem angeforderten, unveränderten Commit');
  const artifact = deployment ? null : `${name}.zip`;
  let sha256 = null;
  let bytes = null;
  if (artifact) {
    const path = resolve(directory, artifact);
    const hash = createHash('sha256');
    bytes = 0;
    for await (const chunk of createReadStream(path)) {
      bytes += chunk.length;
      hash.update(chunk);
    }
    sha256 = hash.digest('hex');
    if (!bytes) throw new Error('Leeres Paket: ' + artifact);
  }
  const evidence = { schemaVersion: 1, product, version, variant, commit, sourceDirty, contracts, artifact, sha256, bytes };
  const report = resolve(directory, `${name}.evidence.json`);
  await fs.writeFile(report, JSON.stringify(evidence, null, 2) + '\n');
  return {report, evidence};
}

async function main([command, product, variant, directory, ...extra]) {
  if (extra.length || !variant || !['name', 'evidence'].includes(command) || (command === 'name' ? directory : !directory)) {
    throw new Error('Aufruf: product-release.mjs name <Produkt> <Variante> | evidence <Produkt> <Variante> <Verzeichnis>');
  }
  const target = releaseTarget(product, variant);
  const result = command === 'name' ? target.name : (await writeReleaseEvidence(target, directory)).report;
  console.log(result);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv.slice(2)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
