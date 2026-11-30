import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const matrix = JSON.parse(await readFile(new URL('Qualitaetsmatrix.json', import.meta.url), 'utf8'));
const originalAreas = {
  ARC: 10, CODE: 8, DB: 13, SRC: 8, FACH: 14, SEC: 16, PERF: 8, UI: 8, OPS: 7, QA: 5, FUT: 3,
};
const historicProductIds = ['dashboard', 'addon', 'windows', 'macos'];
const programProducts = {
  frontend: 'Dashboard-Frontend und PWA',
  backend: 'Dashboard-Backend und Dateninfrastruktur',
  windows: 'Windows Bridge',
  macos: 'macOS Bridge',
  addon: 'WoW-Forever-Add-on als gemeinsame Schnittstelle',
};
const format = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const heading = '| ID | Originalkriterium | Soll | 26.11. | Ist | Beitrag / 100 | Nachgewiesener Stand | Offene Lücke | Zuständig und nächster Nachweis | Evidenz |';
const separator = '| --- | --- | ---: | ---: | ---: | ---: | --- | --- | --- | --- |';

function link(label, url) {
  return `[${label}](${url})`;
}

function row(cells) {
  return '| ' + cells.map((cell) => String(cell).replaceAll('|', '\\|').replaceAll('\n', ' ')).join(' | ') + ' |';
}

function table(header, cells) {
  return [row(header), row(header.map(() => '---')), ...cells.map(row)].join('\n');
}

function points(value) {
  return format.format(value);
}

function evidenceLinks(ids, prefix = '') {
  return ids.map((id) => link(id, `${prefix}#beleg-${id.toLowerCase()}`)).join(' · ');
}

function productAssessment(criterion, id) {
  const entry = criterion.products[id];
  if (entry === 'inherit') {
    return { points: criterion.points, assessment: criterion.demonstrated };
  }
  return entry;
}

function validate(matrix) {
  assert.equal(matrix.schemaVersion, 1);
  assert.equal(matrix.target, 95);
  assert.equal(matrix.maxCriterionPoints, 20);
  assert.deepEqual(matrix.pointSteps, [0, 5, 10, 15, 20]);
  assert.match(matrix.auditedBaselineCommit, /^[a-f0-9]{40}$/);
  assert.match(matrix.auditedCandidateCommit, /^[a-f0-9]{40}$/);
  assert.deepEqual(Object.fromEntries(matrix.areas.map(({ id, weight }) => [id, weight])), originalAreas);
  assert.equal(matrix.areas.length, 11);
  assert.equal(matrix.criteria.length, 55);
  assert.deepEqual(Object.keys(matrix.products), Object.hasOwn(matrix.products, 'dashboard')
    ? historicProductIds
    : Object.keys(programProducts));
  const criterionIds = new Set();
  const validPoints = new Set(matrix.pointSteps);
  for (const area of matrix.areas) {
    const criteria = matrix.criteria.filter((criterion) => criterion.area === area.id);
    assert.deepEqual(criteria.map(({ id }) => id), Array.from({ length: 5 }, (_, index) => area.id + '0' + (index + 1)));
    for (const criterion of criteria) {
      assert.ok(!criterionIds.has(criterion.id));
      criterionIds.add(criterion.id);
      assert.ok(validPoints.has(criterion.originalPoints) && validPoints.has(criterion.points), criterion.id);
      assert.ok(['title', 'demonstrated', 'gap', 'owner', 'next'].every((field) => criterion[field]?.trim()), criterion.id);
      assert.ok(criterion.evidence.length > 0 && criterion.evidence.every((id) => matrix.evidence[id]), criterion.id);
      assert.deepEqual(Object.keys(criterion.products), Object.keys(matrix.products), criterion.id);
      for (const id of Object.keys(matrix.products)) {
        const product = productAssessment(criterion, id);
        assert.ok(product.assessment?.trim(), `${criterion.id}/${id} needs an applicability reason`);
        assert.ok(product.points === null || validPoints.has(product.points), `${criterion.id}/${id}`);
        if (product.evidence) {
          assert.ok(product.evidence.length > 0 && product.evidence.every((key) => matrix.evidence[key]), `${criterion.id}/${id} evidence`);
        }
      }
    }
  }
  for (const [id, proof] of Object.entries(matrix.evidence)) {
    assert.match(proof.commit, /^[a-f0-9]{40}$/, id);
    assert.ok(proof.links.length && proof.links.every((url) => /^https:\/\//.test(url)));
    assert.ok(proof.environment.trim() && proof.detail.trim());
    for (const artifact of proof.artifacts ?? []) {
      assert.match(artifact.sha256, /^[a-f0-9]{64}$/, artifact.name);
    }
  }
}

function totals(matrix) {
  const sections = matrix.areas.map((area) => {
    const criteria = matrix.criteria.filter((criterion) => criterion.area === area.id);
    const original = criteria.reduce((sum, criterion) => sum + criterion.originalPoints, 0);
    const current = criteria.reduce((sum, criterion) => sum + criterion.points, 0);
    return { ...area, criteria, original, current, originalWeighted: original * area.weight, weighted: current * area.weight };
  });
  const original = sections.reduce((sum, area) => sum + area.originalWeighted, 0);
  assert.equal(original, 5970, 'Originalgewichtung und Bewertungsbasis ergeben 59,70');
  return { sections, original, current: sections.reduce((sum, area) => sum + area.weighted, 0) };
}

function productTotals(product, source = matrix, original = false) {
  let earned = 0;
  let max = 0;
  let applicable = 0;
  for (const criterion of source.criteria) {
    const assessment = productAssessment(criterion, product);
    if (assessment.points !== null) {
      const weight = originalAreas[criterion.area];
      applicable += 1;
      earned += (original ? criterion.originalPoints : assessment.points) * weight;
      max += source.maxCriterionPoints * weight;
    }
  }
  assert.ok(max > 0);
  return { applicable, earned, max, score: earned * 100 / max };
}

function evidenceSections(evidence) {
  return Object.entries(evidence).flatMap(([id, proof]) => [
    '',
    `### Beleg ${id}`,
    '',
    `**${proof.title}.** \`${proof.commit}\`. ${proof.environment}. ${proof.detail} ${[
      ...proof.links.map((url, index) => link('Quelle ' + (index + 1), url)),
      ...(proof.localLinks ?? []).map(({ name, path }) => link(name, path)),
    ].join(' · ')}`,
    ...(proof.artifacts?.length ? ['', table(['Artefakt', 'Art', 'SHA-256'], proof.artifacts.map((artifact) => [
      artifact.path ? link(artifact.name, artifact.path) : artifact.name, artifact.kind, `\`${artifact.sha256}\``,
    ]))] : []),
  ]);
}

async function checkBundledArtifacts(evidence) {
  for (const { artifacts = [] } of Object.values(evidence)) {
    for (const { path, sha256 } of artifacts) {
      if (!path) continue;
      assert.match(path, /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/);
      const bytes = await readFile(new URL(path, import.meta.url));
      assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, path);
    }
  }
}

function overallMarkdown(total, source = matrix, productsFile = 'Produktteilmatrizen.md') {
  const targets = total.sections
    .flatMap((section) => section.criteria.map((criterion) => ({
      ...criterion, loss: (source.maxCriterionPoints - criterion.points) * section.weight,
    })))
    .filter((criterion) => criterion.loss > 0)
    .sort((a, b) => b.loss - a.loss);
  return [
    '<!-- Generiert aus Qualitaetsmatrix.json durch qualitaetsmatrix.mjs. -->',
    '# Neuberechnung der ursprünglichen Auditmatrix',
    '',
    `**${points(total.original / 100)} → ${points(total.current / 100)} von 100.** Bewerteter Commit \`${source.auditedCandidateCommit}\` am ${source.scoreAsOf}. ${source.assessment}`,
    '',
    `Das Originalaudit bewertet \`${source.auditedBaselineCommit}\`. Die elf Gewichte und fünf Sollkriterien je Bereich bleiben unverändert. Die Originalskala misst nachgewiesene Abdeckung in Schritten von 0, 5, 10, 15 und 20 Punkten. N/E bezeichnet fehlenden Nachweis. Offene Teilfragen erhalten keinen Annahmebonus. P0/P1, fehlende sicherheitskritische Betriebsnachweise und inkompatible Schnittstellen blockieren den jeweiligen Freigabeschritt unabhängig von der Punktzahl. ${link('Originalmethodik', source.originalMethod)} · ${link('Auftrag', source.issue)}`,
    '',
    'Jeder Bereich addiert seine fünf Einzelwerte. Ein Einzelwert multipliziert mit dem unveränderten Bereichsgewicht und geteilt durch 100 ergibt seinen Beitrag zur Gesamtwertung. Die Produktmatrizen rechnen dieselben Gewichte anteilig nur auf anwendbare Kriterien. Ihre Werte fließen nicht zusätzlich in die 55 Gesamtkriterien ein. ' + link('Produktteilmatrizen', productsFile),
    '',
    table(['Bereich', 'Gewicht', 'Original', 'Ist', 'Originalbeitrag', 'Ist-Beitrag', 'Offen bis zum Soll'], total.sections.map((section) => [
      section.title, section.weight + ' %', section.original, section.current,
      points(section.originalWeighted / 100), points(section.weighted / 100), points(section.weight - section.weighted / 100),
    ])),
    '',
    '## Größte belegte Punktlücken',
    '',
    'Die Tabelle ordnet die nach Gewicht größten Abstände zum Soll. Sie ist unabhängig von der Priorität eines bestätigten Freigabeblockers.',
    '',
    table(['Kriterium', 'Offen bis zum Soll', 'Verantwortung', 'Nächster Nachweis'], targets.slice(0, 9).map((criterion) => [
      criterion.id + ' ' + criterion.title, points(criterion.loss / 100), criterion.owner, criterion.next,
    ])),
    '',
    '## Bewertung der 55 Kriterien',
    ...total.sections.flatMap((section) => [
      '',
      `### ${section.title} (${section.weight} %)`,
      '',
      heading,
      separator,
      ...section.criteria.map((criterion) => row([
        criterion.id, criterion.title, source.maxCriterionPoints, criterion.originalPoints, criterion.points,
        points(criterion.points * section.weight / 100), criterion.demonstrated, criterion.gap,
        criterion.owner + '. ' + criterion.next, evidenceLinks(criterion.evidence),
      ])),
    ]),
    '',
    '## Belegregister',
    '',
    'Die Belegart und die Prüfumgebung begrenzen die Reichweite jedes Nachweises. Gehashte lokale Entwicklungsberichte und veröffentlichte CI-Container sind jeweils als solche ausgewiesen.',
    ...evidenceSections(source.evidence),
    '',
    '## Reproduktion',
    '',
    'Die JSON-Datei enthält alle Regeln, Bewertungssätze und Evidenzreferenzen. Der Rechner prüft die elf Originalgewichte, die 55 Kriterien, die 59,70 Punkte des Originals und die vollständige Zuordnung zu den vier Produkten.',
    '',
    '```sh',
    'node docs/audits/2026-11-28-professionalisierung/qualitaetsmatrix.mjs --check',
    'node docs/audits/2026-11-28-professionalisierung/qualitaetsmatrix.mjs --write',
    '```',
    '',
    'Der optionale Chromium-Warmtest nutzt ein getrennt installiertes Playwright und ein lokales, leeres Testprofil. Der angegebene exakte Git-Checkout muss sauber sein. Gemessen wird die Zeit für die Bedienung der fünf Hauptansichten als Folge. Messwerte schwanken mit der Hostlast.',
    '',
    '```sh',
    'DALTON_PLAYWRIGHT_MODULE=/pfad/playwright/index.mjs node docs/audits/2026-11-28-professionalisierung/browser-warmtest.mjs /pfad/exakter-checkout "$(git -C /pfad/exakter-checkout rev-parse HEAD)"',
    '```',
    '',
  ].join('\n');
}

function productMarkdown(source = matrix, matrixFile = 'Qualitaetsmatrix.md', programBaseline = null) {
  const entries = Object.entries(source.products).filter(([id]) => !programBaseline || id !== 'addon');
  return [
    '<!-- Generiert aus Qualitaetsmatrix.json durch qualitaetsmatrix.mjs. -->',
    '# Teilmatrizen der vier Dalton-Produkte',
    '',
    `Prüfstand \`${source.auditedCandidateCommit}\`. Ziel je Produkt ${source.target} Punkte. Die Produkte übernehmen die fünf Originalkriterien pro Bereich, soweit der Produktumfang betroffen ist. „N/A“ bedeutet begründet fachlich nicht anwendbar und entfernt nur für dieses Produkt den zugehörigen Gewichtungsanteil aus dem Nenner. Ein anwendbares Kriterium mit 0 Punkten bleibt im Nenner. In der ${link('Gesamtmatrix', matrixFile)} zählt jede Schnittstelle einmal.`,
    '',
    'Die Produktwertung ist die Summe aus Ist-Punkten mal Bereichsgewicht geteilt durch die Summe aus Soll-Punkten mal Bereichsgewicht der anwendbaren Kriterien, multipliziert mit 100. Ein Tabellenbeitrag ist der so normalisierte Anteil eines einzelnen Kriteriums. Zur Addition verwendet der Rechner ungerundete Anteile.',
    '',
    ...(programBaseline ? [
      'Die Spalte „Original rechnerisch“ wendet die festgelegte Produktabgrenzung auf die globalen Einzelwerte des ursprünglichen Audits an. Der ursprüngliche Bericht weist keine getrennten Werte für Frontend und Backend aus. Die erste getrennte Bewertung verwendet die Evidenz des unabhängigen Audits zu `381049f`. Die Gesamtwertung bleibt von der Produktabgrenzung unabhängig. [Produktabgrenzung](Produktabgrenzung.json) · [Unabhängige Abnahme](Abschlussabnahme-381049f.md)',
      '',
      table(['Produkt', 'Anwendbar / 55', 'Original rechnerisch / 100', 'Bewertung 381049f / 100', 'Bewertung Kandidat / 100', 'Abstand zum Ziel'], entries.map(([id, label]) => {
        const current = productTotals(id, source);
        return [label, current.applicable, points(productTotals(id, programBaseline, true).score),
          points(productTotals(id, programBaseline).score), points(current.score), points(Math.max(0, source.target - current.score))];
      })),
      '',
      `**Gemeinsame Schnittstelle.** Das WoW-Forever-Add-on behält seine eigene Nachweissicht mit ${points(productTotals('addon', source).score)} von 100 Punkten. Lua-Erfassung, SavedVariables, Relay, die Übermittlung durch die Bridge und die fachliche Wirkung in der Anzeige werden im Gesamtverband geprüft. Der Schnittstellenwert fließt ausschließlich über die einschlägigen Kriterien in die Gesamtwertung ein. [Nachweise zur Schnittstelle](${matrixFile}#belegregister)`,
    ] : [table(['Produkt', 'Anwendbar / 55', 'Punkte / 100'], entries.map(([id, label]) => {
      const total = productTotals(id, source);
      return [label, total.applicable, points(total.score)];
    }))]),
    ...entries.flatMap(([id, label]) => {
      const total = productTotals(id, source);
      return [
        '',
        `## ${label} · ${points(total.score)} / 100`,
        '',
        table(['ID', 'Originalkriterium', 'Gewicht im Original', 'Ist / 20', 'Produktbeitrag', 'Anwendung und Evidenzgrenze', 'Nachweis'], source.criteria.map((criterion) => {
          const assessment = productAssessment(criterion, id);
          const weight = originalAreas[criterion.area];
          const applicable = assessment.points !== null;
          return [
            criterion.id, criterion.title, points(weight / 5) + ' %',
            applicable ? assessment.points : 'N/A',
            applicable ? points(assessment.points * weight * 100 / total.max) : 'N/A',
            assessment.assessment, applicable ? evidenceLinks(assessment.evidence ?? criterion.evidence, matrixFile) : '',
          ];
        })),
      ];
    }),
    '',
  ].join('\n');
}

async function loadFollowUp(filename = 'Qualitaetsfortschritt.json') {
  try {
    return JSON.parse(await readFile(new URL(filename, import.meta.url), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function mergeFollowUp(followUp, previous = matrix) {
  assert.equal(followUp.previousCandidateCommit, previous.auditedCandidateCommit);
  assert.notEqual(followUp.candidateCommit, previous.auditedCandidateCommit);
  assert.ok(followUp.assessment.trim() && followUp.scoreAsOf.trim());
  const newEvidence = Object.keys(followUp.evidence);
  assert.ok(newEvidence.length > 0 && newEvidence.every((id) => !previous.evidence[id]));
  assert.ok(newEvidence.every((id) => followUp.evidence[id].commit === followUp.candidateCommit));
  const changedIds = Object.keys(followUp.criteria);
  assert.ok(changedIds.length > 0 && changedIds.every((id) => previous.criteria.some((criterion) => criterion.id === id)));
  const criteria = previous.criteria.map((criterion) => {
    const update = followUp.criteria[criterion.id];
    if (!update) return criterion;
    const allowed = ['points', 'demonstrated', 'gap', 'owner', 'next', 'products', 'evidence'];
    assert.ok(Object.keys(update).every((key) => allowed.includes(key)), criterion.id);
    assert.ok(update.evidence.some((id) => newEvidence.includes(id)), `${criterion.id} benötigt neuen Beleg`);
    if (Object.hasOwn(previous.products, 'frontend')) {
      for (const [id, assessment] of Object.entries(update.products ?? {})) {
        const prior = productAssessment(criterion, id);
        assert.ok(prior && assessment && typeof assessment === 'object', `${criterion.id}/${id} Produktangabe`);
        assert.equal(assessment.points === null, prior.points === null, `${criterion.id}/${id} Produktumfang bleibt vergleichbar`);
        assert.ok(assessment.evidence?.some((key) => newEvidence.includes(key)), `${criterion.id}/${id} benötigt neuen Produktbeleg`);
      }
    }
    return { ...criterion, ...update, products: { ...criterion.products, ...update.products } };
  });
  const merged = {
    ...previous,
    auditedCandidateCommit: followUp.candidateCommit,
    scoreAsOf: followUp.scoreAsOf,
    assessment: followUp.assessment,
    criteria,
    evidence: { ...previous.evidence, ...followUp.evidence },
  };
  validate(merged);
  return merged;
}

function splitDashboardProducts(review, boundaries) {
  assert.equal(boundaries.baselineCommit, review.auditedCandidateCommit);
  assert.deepEqual(Object.keys(boundaries.criteria), review.criteria.map(({ id }) => id));
  const criteria = review.criteria.map((criterion) => {
    const scope = boundaries.criteria[criterion.id];
    assert.deepEqual(Object.keys(scope), ['frontend', 'backend']);
    const products = Object.fromEntries(Object.keys(programProducts).map((id) => {
      if (!Object.hasOwn(scope, id)) {
        const assessment = productAssessment(criterion, id);
        return [id, { ...assessment, evidence: assessment.evidence ?? criterion.evidence }];
      }
      const value = scope[id];
      if (typeof value === 'object') {
        assert.ok(value.scope.trim());
        return [id, { points: value.points, assessment: `${value.scope} ${value.assessment}`, evidence: value.evidence ?? criterion.evidence }];
      }
      assert.ok(value.trim());
      if (value.startsWith('- ')) {
        return [id, { points: null, assessment: value.slice(2) }];
      }
      return [id, { points: productAssessment(criterion, 'dashboard').points, assessment: value, evidence: criterion.evidence }];
    }));
    return { ...criterion, products };
  });
  const reviewForProgram = { ...review, products: programProducts, criteria };
  validate(reviewForProgram);
  assert.equal(totals(reviewForProgram).current, totals(review).current, 'Gesamtnote bleibt von der Produktabgrenzung unabhängig');
  return reviewForProgram;
}

function programDeltaMarkdown(from, to, review) {
  const matrixFile = 'Qualitaetsmatrix-Produktprogramm.md';
  const currentScore = totals(to).current / 100;
  return [
    '<!-- Generiert aus der Kandidatenbewertung durch qualitaetsmatrix.mjs. -->',
    '# Qualitätsänderungen des Produktprogramms',
    '',
    `Unabhängiger Ausgangsstand \`${from.auditedCandidateCommit}\`. Bewerteter Kandidat \`${to.auditedCandidateCommit}\`. **${points(totals(from).current / 100)} → ${points(currentScore)} Punkte** nach den 55 Originalkriterien. Abstand zum Zielwert ${to.target} beträgt ${points(Math.max(0, to.target - currentScore))} Punkte. ${to.assessment} [Gesamtmatrix](${matrixFile}) · [Produktteilmatrizen](Produktteilmatrizen-Produktprogramm.md)`,
    '',
    table(['Kriterium', 'Ausgang / 20', 'Kandidat / 20', 'Gewichteter Beitrag', 'Begründung und offene Grenze', 'Belege'], from.criteria.flatMap((criterion, index) => {
      if (!Object.hasOwn(review.criteria, criterion.id)) return [];
      const current = to.criteria[index];
      return [[
        `${criterion.id} ${criterion.title}`, criterion.points, current.points,
        points((current.points - criterion.points) * originalAreas[criterion.area] / 100),
        `${current.demonstrated} ${current.gap}`, evidenceLinks(current.evidence, matrixFile),
      ]];
    })),
    '',
    table(['Produkt', 'Kriterium', 'Ausgang / 20', 'Kandidat / 20', 'Begründung', 'Belege'], from.criteria.flatMap((criterion, index) =>
      Object.keys(review.criteria[criterion.id]?.products ?? {}).map((id) => {
        const prior = productAssessment(criterion, id);
        const current = productAssessment(to.criteria[index], id);
        return [programProducts[id], criterion.id, prior.points ?? 'N/A', current.points ?? 'N/A', current.assessment, evidenceLinks(current.evidence, matrixFile)];
      }))),
    '',
  ].join('\n');
}

function followUpMarkdown(previousTotal, followUp, merged) {
  const newTotal = totals(merged);
  const newEvidenceLinks = (evidence) => evidence.map((id) => evidenceLinks([id], followUp.evidence[id] ? '' : 'Qualitaetsmatrix.md')).join(' · ');
  return [
    '<!-- Generiert aus Qualitaetsfortschritt.json und Qualitaetsmatrix.json durch qualitaetsmatrix.mjs. -->',
    '# Bewertungsfortschritt zu Issue #121',
    '',
    `**${points(previousTotal.original / 100)} → ${points(previousTotal.current / 100)} → ${points(newTotal.current / 100)} von 100.** Prüfstand am ${followUp.scoreAsOf} ist der exakte Commit \`${followUp.candidateCommit}\`. ${followUp.assessment}`,
    '',
    `Der Vergleich verwendet dieselben 55 Originalkriterien und Gewichte. Änderungen sind unten mit exakten Nachweisen aufgeführt. Für alle übrigen Kriterien gelten die bereits dokumentierten Ergebnisse und Evidenzgrenzen zu \`${matrix.auditedCandidateCommit}\`. Gatter für P0/P1, Betriebsnachweise und Schnittstellen bleiben unabhängig vom Score. [Vollständige Ausgangsbewertung](Qualitaetsmatrix.md) · [Vier Ausgangsteilmatrizen](Produktteilmatrizen.md)`,
    '',
    table(['Bereich', 'Gewicht', 'Ausgang', 'Neuer Stand', 'Gewichteter Beitrag', 'Gewichtete Änderung'], newTotal.sections.map((area, index) => {
      const original = previousTotal.sections[index];
      return [area.title, area.weight + ' %', original.current, area.current, points(area.weighted / 100), points((area.weighted - original.weighted) / 100)];
    })),
    '',
    table(['Produkt', 'Anwendbare Kriterien', 'Ausgang / 100', 'Neuer Stand / 100'], Object.entries(merged.products).map(([id, label]) => {
      const total = productTotals(id, merged);
      return [label, total.applicable, points(productTotals(id).score), points(total.score)];
    })),
    '',
    '## Aktualisierte Kriterien',
    '',
    table(['ID', 'Kriterium', 'Ausgang / 20', 'Neuer Stand / 20', 'Änderung / 100', 'Nachgewiesen', 'Offen', 'Zuständig und nächster Nachweis', 'Evidenz'], merged.criteria.filter((criterion) => followUp.criteria[criterion.id]).map((criterion) => {
      const previous = matrix.criteria.find(({ id }) => id === criterion.id);
      return [
        criterion.id, criterion.title, previous.points, criterion.points, points((criterion.points - previous.points) * originalAreas[criterion.area] / 100),
        criterion.demonstrated, criterion.gap, criterion.owner + '. ' + criterion.next, newEvidenceLinks(criterion.evidence),
      ];
    })),
    '',
    '## Aktualisierte Produktbewertungen',
    '',
    table(['Produkt', 'ID', 'Ausgang / 20', 'Neuer Stand / 20', 'Anwendung', 'Evidenz'], Object.entries(merged.products).flatMap(([id, label]) => merged.criteria
      .filter((criterion) => followUp.criteria[criterion.id])
      .map((criterion) => {
        const previous = matrix.criteria.find((item) => item.id === criterion.id);
        const oldAssessment = productAssessment(previous, id);
        const assessment = productAssessment(criterion, id);
        return [label, criterion.id, oldAssessment.points ?? 'N/A', assessment.points ?? 'N/A', assessment.assessment, assessment.points === null ? '' : newEvidenceLinks(criterion.evidence)];
      }))),
    '',
    '## Neue Nachweise',
    ...evidenceSections(followUp.evidence),
    '',
  ].join('\n');
}

validate(matrix);
const total = totals(matrix);
const followUp = await loadFollowUp();
const merged = followUp ? mergeFollowUp(followUp) : null;
const finalReview = await loadFollowUp('Qualitaetsabschluss-381049f.json');
const finalMatrix = finalReview ? mergeFollowUp(finalReview, merged ?? matrix) : null;
const programScope = await loadFollowUp('Produktabgrenzung.json');
const programBaseline = finalMatrix && programScope ? splitDashboardProducts(finalMatrix, programScope) : null;
const candidateReview = await loadFollowUp('Kandidatenbewertung.json');
assert.ok(!candidateReview || programBaseline, 'Kandidatenbewertung benötigt die unabhängige Ausgangsmatrix und Produktabgrenzung');
const candidateMatrix = candidateReview ? mergeFollowUp(candidateReview, programBaseline) : programBaseline;
const iteration = await loadFollowUp('Weiterentwicklung.json');
assert.ok(!iteration || candidateMatrix, 'Weiterentwicklung benötigt die bewertete Produktmatrix');
const programMatrix = iteration ? mergeFollowUp(iteration, candidateMatrix) : candidateMatrix;
await checkBundledArtifacts((programMatrix ?? finalMatrix ?? merged ?? matrix).evidence);
const files = {
  'Qualitaetsmatrix.md': overallMarkdown(total),
  'Produktteilmatrizen.md': productMarkdown(),
};
if (followUp) files['Qualitaetsfortschritt.md'] = followUpMarkdown(total, followUp, merged);
if (finalMatrix) {
  const matrixFile = 'Qualitaetsmatrix-Abnahme-381049f.md';
  const productsFile = 'Produktteilmatrizen-Abnahme-381049f.md';
  files[matrixFile] = overallMarkdown(totals(finalMatrix), finalMatrix, productsFile);
  files[productsFile] = productMarkdown(finalMatrix, matrixFile);
}
if (programMatrix) {
  const matrixFile = 'Qualitaetsmatrix-Produktprogramm.md';
  const productsFile = 'Produktteilmatrizen-Produktprogramm.md';
  files[matrixFile] = overallMarkdown(totals(programMatrix), programMatrix, productsFile);
  files[productsFile] = productMarkdown(programMatrix, matrixFile, programBaseline);
  if (candidateReview) {
    files['Kandidatenvergleich.md'] = programDeltaMarkdown(programBaseline, candidateMatrix, candidateReview);
  }
  if (iteration) files['Weiterentwicklungsvergleich.md'] = programDeltaMarkdown(candidateMatrix, programMatrix, iteration);
}
const [argument] = process.argv.slice(2);
if (argument === '--write') {
  await Promise.all(Object.entries(files).map(([name, contents]) => writeFile(new URL(name, import.meta.url), contents)));
} else if (argument === '--check') {
  for (const [name, contents] of Object.entries(files)) {
    assert.equal(await readFile(new URL(name, import.meta.url), 'utf8'), contents, `${name} aus der JSON-Matrix neu generieren`);
  }
} else {
  assert.equal(argument, undefined, 'Optionen: --check, --write');
}
console.log(JSON.stringify({
  baseline: total.original / 100,
  candidate: total.current / 100,
  products: Object.fromEntries(Object.keys(matrix.products).map((id) => [id, productTotals(id)])),
  ...(merged ? {
    followUp: {
      commit: merged.auditedCandidateCommit,
      score: totals(merged).current / 100,
      products: Object.fromEntries(Object.keys(merged.products).map((id) => [id, productTotals(id, merged)])),
    },
  } : {}),
  ...(finalMatrix ? {
    finalReview: {
      commit: finalMatrix.auditedCandidateCommit,
      score: totals(finalMatrix).current / 100,
      products: Object.fromEntries(Object.keys(finalMatrix.products).map((id) => [id, productTotals(id, finalMatrix)])),
    },
  } : {}),
  ...(programMatrix ? {
    productProgram: {
      commit: programMatrix.auditedCandidateCommit,
      score: totals(programMatrix).current / 100,
      originalCalculated: Object.fromEntries(Object.keys(programProducts).map((id) => [id, productTotals(id, programBaseline, true)])),
      baseline381049f: Object.fromEntries(Object.keys(programProducts).map((id) => [id, productTotals(id, programBaseline)])),
      products: Object.fromEntries(Object.keys(programProducts).map((id) => [id, productTotals(id, programMatrix)])),
    },
  } : {}),
}, null, 2));
