// scripts/run-meta.mjs: writes the --list JSON for tc-map.spec.ts, then runs the meta project
// (te-st-01 rule 01-07). Exits with the meta run's exit code.
import { mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

mkdirSync('reports', { recursive: true });

spawnSync('npx', ['playwright', 'test', '--list', '--reporter=json'], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: 'reports/test-list.json' },
});

const metaResult = spawnSync('npx', ['playwright', 'test', '--project=meta'], {
  stdio: 'inherit',
  shell: true,
  env: process.env,
});

process.exit(metaResult.status ?? 1);
