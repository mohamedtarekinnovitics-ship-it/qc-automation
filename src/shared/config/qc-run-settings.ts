// Placeholder pending te-st-03 (Test Environments & Run Configuration).
// Layers config/qc.json with config/qc.<QC_TARGET_ENV>.json and the gitignored
// config/qc.local.json override, and validates the result before any test runs.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';

const settingsSchema = z.object({
  gatewayBaseUrl: z.string(),
  services: z.record(z.string(), z.string()),
});

export type QcRunSettings = z.infer<typeof settingsSchema> & {
  platformTesting: Record<string, unknown>;
};

function readJson(path: string): Record<string, unknown> {
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf-8')) : {};
}

export function loadAndValidate(): QcRunSettings {
  const targetEnv = process.env.QC_TARGET_ENV ?? 'dev';
  const base = readJson(join(__dirname, '../../../config/qc.json'));
  const envLayer = readJson(join(__dirname, `../../../config/qc.${targetEnv}.json`));
  const localLayer = readJson(join(__dirname, '../../../config/qc.local.json'));

  const merged = { ...base, ...envLayer, ...localLayer };
  const parsed = settingsSchema.parse(merged);

  return { ...parsed, platformTesting: {} };
}
