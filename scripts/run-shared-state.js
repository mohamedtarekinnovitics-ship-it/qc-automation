// scripts/run-shared-state.js: one-off run of @shared-state tests, approved by Mohamed.
// Usage: node scripts/run-shared-state.js <playwright args...>
// Sets QC_INCLUDE_SHARED_STATE=1 for this child process only; the default in code stays off.
const { spawnSync } = require('node:child_process');

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('Give the Playwright args (projects and -g filter). Refusing to run every shared-state test blindly.');
  process.exit(2);
}
// No shell: a -g filter with "|" must reach Playwright unchanged.
const cli = require.resolve('@playwright/test/cli');
const result = spawnSync(process.execPath, [cli, 'test', ...args], {
  stdio: 'inherit',
  env: { ...process.env, QC_INCLUDE_SHARED_STATE: '1' },
});
process.exit(result.status ?? 1);
