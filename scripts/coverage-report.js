// scripts/coverage-report.js — counts mapped ADO cases by result from a Playwright JSON report.
// Usage: node scripts/coverage-report.js <report.json>
// Phase 2 = the cases listed in scripts/tc-cases/phase2-*.json; Phase 1 = the rest of tc-map.json.
// A mapped case that is not in the report was not run (the default run excludes @shared-state).
'use strict';
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');

const reportPath = process.argv[2];
if (!reportPath) {
  console.error('Usage: node scripts/coverage-report.js <report.json>');
  process.exit(2);
}

const root = join(__dirname, '..');
const tcMap = JSON.parse(readFileSync(join(root, 'tc-map.json'), 'utf-8')).testCases;
const phase2Ids = new Set();
for (const f of readdirSync(join(__dirname, 'tc-cases')).filter((n) => n.startsWith('phase2-'))) {
  for (const c of JSON.parse(readFileSync(join(__dirname, 'tc-cases', f), 'utf-8'))) phase2Ids.add(c.id);
}

// title -> worst outcome across projects: failed > fixme > skipped > passed
const rank = { failed: 3, fixme: 2, skipped: 1, passed: 0 };
const outcome = new Map();
function walk(suite) {
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests ?? []) {
      const statuses = (t.results ?? []).map((r) => r.status);
      const isFixme = (t.annotations ?? []).some((a) => a.type === 'fixme');
      let o = 'passed';
      if (statuses.some((s) => s === 'failed' || s === 'timedOut' || s === 'interrupted')) o = 'failed';
      else if (isFixme) o = 'fixme';
      else if (t.status === 'skipped' || statuses.every((s) => s === 'skipped')) o = 'skipped';
      const prev = outcome.get(spec.title);
      if (!prev || rank[o] > rank[prev]) outcome.set(spec.title, o);
    }
  }
  for (const s of suite.suites ?? []) walk(s);
}
// The config prints a "run <id> seed …" line to stdout before the JSON; skip anything before it.
const rawReport = readFileSync(reportPath, 'utf-8');
const report = JSON.parse(rawReport.slice(rawReport.indexOf('{')));
for (const s of report.suites ?? []) walk(s);

const groups = { 'Phase 1': [], 'Phase 2': [] };
for (const c of tcMap) groups[phase2Ids.has(c.id) ? 'Phase 2' : 'Phase 1'].push(c);

for (const [name, cases] of Object.entries(groups)) {
  const counts = { passed: 0, fixme: 0, skipped: 0, failed: 0, 'not run': 0 };
  const notRun = [];
  const failed = [];
  for (const c of cases) {
    const o = outcome.get(c.title) ?? 'not run';
    counts[o] += 1;
    if (o === 'not run') notRun.push(c.id);
    if (o === 'failed') failed.push(c.id);
  }
  console.log(`${name}: ${cases.length} mapped — ` + Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', '));
  if (failed.length) console.log(`  failed: ${failed.join(', ')}`);
  if (notRun.length) console.log(`  not run: ${notRun.join(', ')}`);
}
console.log(`Total mapped: ${tcMap.length}`);
const allFailed = [...outcome].filter(([, o]) => o === 'failed').map(([t]) => t);
if (allFailed.length) console.log(`All failed tests (mapped or [local]):\n  ${allFailed.join('\n  ')}`);
