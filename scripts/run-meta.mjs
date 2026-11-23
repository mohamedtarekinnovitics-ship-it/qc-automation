// scripts/run-meta.mjs: writes the --list JSON for tc-map.spec.ts, then runs the meta project
// (te-st-01 rule 01-07). Exits with the meta run's exit code.
import { mkdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const TEST_LIST_FILE = 'reports/test-list.json';

function run(args, env) {
  return spawnSync('npx', args, { stdio: 'inherit', shell: true, env });
}

mkdirSync('reports', { recursive: true });

// Remove any stale list from a previous run so a failed listing below can never leave an old
// reports/test-list.json behind for tc-map.spec.ts to validate against (false pass).
rmSync(TEST_LIST_FILE, { force: true });

const listResult = run(['playwright', 'test', '--list', '--reporter=json'], {
  ...process.env,
  PLAYWRIGHT_JSON_OUTPUT_NAME: TEST_LIST_FILE,
});

if (listResult.error || listResult.status !== 0) {
  console.error(`run-meta: listing tests failed (status ${listResult.status ?? 'unknown'}); not running meta.`);
  process.exit(listResult.status && listResult.status !== 0 ? listResult.status : 1);
}

const metaResult = run(['playwright', 'test', '--project=meta'], process.env);

process.exit(metaResult.status ?? 1);
