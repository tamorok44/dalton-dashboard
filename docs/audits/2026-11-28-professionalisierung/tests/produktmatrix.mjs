import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { closeSync, openSync, readFileSync } from 'node:fs';
import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const baseCommit = '381049f7eb189bddf5057a8d085bde32b1232889';
const syntheticCommit = 'a'.repeat(40);
const sourceFiles = [
  'qualitaetsmatrix.mjs', 'Qualitaetsmatrix.json', 'Qualitaetsfortschritt.json',
  'Qualitaetsabschluss-381049f.json', 'Produktabgrenzung.json', 'Nachweis-381049f.json',
  'Nachweis-3df3e6f.json', 'Browser-Warmtest-0608cf5.json', 'Browser-Warmtest-591c2a1.json',
  'browser-warmtest.mjs',
];

test('Produktabgrenzung und exakte Kandidatenbelege erhalten den Vergleich', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'dalton-produktmatrix-'));
  const output = join(cwd, 'matrix-test-output.log');
  const evaluate = (...args) => {
    const file = openSync(output, 'w');
    try {
      const result = spawnSync(process.execPath, ['qualitaetsmatrix.mjs', ...args], {
        cwd,
        stdio: ['ignore', file, file],
      });
      const report = readFileSync(output, 'utf8');
      assert.ifError(result.error);
      assert.equal(result.status, 0, report);
      return JSON.parse(report);
    } finally {
      closeSync(file);
    }
  };
  const findings = {
    previousCandidateCommit: baseCommit,
    candidateCommit: syntheticCommit,
    scoreAsOf: '2026-11-29',
    assessment: 'Synthetischer Rechentest.',
    evidence: {
      SAMPLE: {
        title: 'Belegfixture',
        commit: syntheticCommit,
        environment: 'Temporäre lokale Testdateien',
        detail: 'Prüft die Rechen- und Evidenzgrenzen der Matrix.',
        links: ['https://example.invalid/rechenprobe'],
      },
    },
    criteria: {
      CODE03: {
        points: 15,
        demonstrated: 'Synthetisch angehobener globaler Punktwert.',
        gap: 'Synthetische offene Grenze.',
        evidence: ['SAMPLE'],
        products: {
          backend: {
            points: 15,
            assessment: 'Der neue Teilbeleg betrifft das Backend.',
            evidence: ['SAMPLE'],
          },
        },
      },
    },
  };
  const candidateFile = join(cwd, 'Kandidatenbewertung.json');
  const save = (input) => writeFile(candidateFile, JSON.stringify(input));
  try {
    await Promise.all(sourceFiles.map((name) => copyFile(new URL(`../${name}`, import.meta.url), join(cwd, name))));
    const baseline = evaluate();
    assert.equal(baseline.baseline, 59.7);
    assert.equal(baseline.finalReview.score, 72.65);
    assert.equal(baseline.productProgram.score, baseline.finalReview.score);
    assert.deepEqual(Object.keys(baseline.productProgram.products), ['frontend', 'backend', 'windows', 'macos', 'addon']);
    assert.notEqual(baseline.productProgram.products.frontend.applicable, baseline.productProgram.products.backend.applicable);

    await save(findings);
    const result = evaluate('--write').productProgram;
    const baselineProducts = baseline.productProgram.products;
    assert.equal(result.score, 73.05);
    assert.deepEqual(result.products.frontend, baselineProducts.frontend);
    assert.deepEqual(result.products.windows, baselineProducts.windows);
    assert.equal(result.products.backend.earned, baselineProducts.backend.earned + 40);
    const productReport = await readFile(join(cwd, 'Produktteilmatrizen-Produktprogramm.md'), 'utf8');
    const [frontend, backend] = productReport.split(/^## /m).slice(1);
    assert.doesNotMatch(frontend, /\[SAMPLE\]/);
    assert.match(backend, /\[SAMPLE\]/);
    assert.match(await readFile(join(cwd, 'Kandidatenvergleich.md'), 'utf8'), /\| CODE03 Fehlerpfade \| 10 \| 15 \| 0,40 \|/);
    evaluate('--check');

    const wrongEvidence = structuredClone(findings);
    wrongEvidence.evidence.SAMPLE.commit = baseCommit;
    await save(wrongEvidence);
    assert.throws(evaluate, /AssertionError/);

    const missingProductEvidence = structuredClone(findings);
    delete missingProductEvidence.criteria.CODE03.products.backend.evidence;
    await save(missingProductEvidence);
    assert.throws(evaluate, /CODE03\/backend benötigt neuen Produktbeleg/);

    const changedApplicability = structuredClone(findings);
    changedApplicability.criteria.CODE03.products.backend.points = null;
    await save(changedApplicability);
    assert.throws(evaluate, /CODE03\/backend Produktumfang bleibt vergleichbar/);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});
