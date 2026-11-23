// src/shared/config/global-setup.ts: te-st-03's run stamp. Runs once before any test,
// fills in QC_RUN_ID / QC_SEED when the pipeline hasn't already set them, and logs the
// run once so every test's output can be tied back to one run.
import { loadAndValidate } from './qc-run-settings';

function randomRunId(): string {
  let id = '';
  while (id.length < 5) {
    id += Math.random().toString(36).slice(2);
  }
  return id.slice(0, 5);
}

async function globalSetup(): Promise<void> {
  process.env.QC_RUN_ID ??= randomRunId();
  process.env.QC_SEED ??= String(Date.now() % 2 ** 31);

  const settings = loadAndValidate();
  console.log(`run ${process.env.QC_RUN_ID} seed ${process.env.QC_SEED} env ${settings.targetEnv}`);
}

export default globalSetup;
