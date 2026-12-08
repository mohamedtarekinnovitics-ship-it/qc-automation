// src/shared/config/qc-run-settings.ts: te-st-03's one typed, eagerly-validated settings
// module. Layers config/qc.json under config/qc.<QC_TARGET_ENV>.json under the gitignored
// config/qc.local.json (consoles merge deep across layers, everything else shallow), then
// checks that every catalogue account's password environment variable is set. Test code
// never reads process.env or holds a literal console URL directly.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { catalogue } from '../test-users/catalogue';

export type TenantPurpose = 'primary' | 'isolationPartner';
export type ConsoleRef = 'platform' | TenantPurpose;

const consoleSchema = z.strictObject({
  baseUrl: z.string(),
});

const tenantConsoleSchema = z.strictObject({
  slug: z.string(),
  purpose: z.enum(['primary', 'isolationPartner']),
  baseUrl: z.string(),
});

const consolesSchema = z.strictObject({
  platform: consoleSchema,
  tenants: z.array(tenantConsoleSchema),
});

const rawSettingsSchema = z.strictObject({
  openApiPath: z.string(),
  consoles: consolesSchema,
  // The app-v1 spec (end-user routes, e.g. the inbox) is served by the Gateway itself, not by a
  // console host, so it gets its own path + base URL rather than reusing `consoles`/`openApiPath`.
  appOpenApiPath: z.string(),
  coreGatewayBaseUrl: z.string(),
});

export type PlatformOptions = {
  consoles: z.infer<typeof consolesSchema>;
  openApiPath: string;
  appOpenApiPath: string;
  coreGatewayBaseUrl: string;
};

export type QcRunSettings = {
  targetEnv: string;
  openApiPath: string;
  consoles: z.infer<typeof consolesSchema>;
  platformTesting: PlatformOptions;
  appOpenApiPath: string;
  coreGatewayBaseUrl: string;
};

const DEFAULT_CONFIG_DIR = join(__dirname, '../../../config');

function readJsonLayer(path: string): Record<string, unknown> {
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf-8')) as Record<string, unknown>) : {};
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function deepMerge(base: unknown, next: unknown): unknown {
  if (isPlainObject(base) && isPlainObject(next)) {
    const merged: Record<string, unknown> = { ...base };
    for (const [key, value] of Object.entries(next)) {
      merged[key] = key in base ? deepMerge(base[key], value) : value;
    }
    return merged;
  }
  return next;
}

// Shallow merge for every key except "consoles", which merges deep across layers.
function mergeLayers(layers: Record<string, unknown>[]): Record<string, unknown> {
  const merged: Record<string, unknown> = {};
  for (const layer of layers) {
    for (const [key, value] of Object.entries(layer)) {
      merged[key] = key === 'consoles' ? deepMerge(merged[key], value) : value;
    }
  }
  return merged;
}

function parseSettings(merged: Record<string, unknown>): z.infer<typeof rawSettingsSchema> {
  const result = rawSettingsSchema.safeParse(merged);
  if (!result.success) {
    const message = result.error.issues.map((issue) => issue.message).join('; ');
    throw new Error(`Invalid run settings: ${message}`);
  }
  return result.data;
}

function missingPasswordEnvVars(env: NodeJS.ProcessEnv): string[] {
  return catalogue.map((account) => account.passwordEnv).filter((name) => !env[name]);
}

export function loadAndValidate(
  env: NodeJS.ProcessEnv = process.env,
  configDir: string = DEFAULT_CONFIG_DIR,
): QcRunSettings {
  const targetEnv = env.QC_TARGET_ENV ?? 'dev';

  const merged = mergeLayers([
    readJsonLayer(join(configDir, 'qc.json')),
    readJsonLayer(join(configDir, `qc.${targetEnv}.json`)),
    readJsonLayer(join(configDir, 'qc.local.json')),
  ]);

  const parsed = parseSettings(merged);

  const missing = missingPasswordEnvVars(env);
  if (missing.length > 0) {
    throw new Error(`Missing required password environment variable(s): ${missing.join(', ')}`);
  }

  const platformTesting: PlatformOptions = {
    consoles: parsed.consoles,
    openApiPath: parsed.openApiPath,
    appOpenApiPath: parsed.appOpenApiPath,
    coreGatewayBaseUrl: parsed.coreGatewayBaseUrl,
  };

  return {
    targetEnv,
    openApiPath: parsed.openApiPath,
    consoles: parsed.consoles,
    platformTesting,
    appOpenApiPath: parsed.appOpenApiPath,
    coreGatewayBaseUrl: parsed.coreGatewayBaseUrl,
  };
}

export function consoleFor(settings: QcRunSettings, ref: ConsoleRef): { slug: string; baseUrl: string } {
  if (ref === 'platform') {
    return { slug: 'platform', baseUrl: settings.consoles.platform.baseUrl };
  }

  const tenant = settings.consoles.tenants.find((candidate) => candidate.purpose === ref);
  if (!tenant) {
    throw new Error(`No tenant console configured for purpose "${ref}"`);
  }
  return { slug: tenant.slug, baseUrl: tenant.baseUrl };
}

export function runMeta(): { runId: string; seed: number } {
  const runId = process.env.QC_RUN_ID;
  const seed = process.env.QC_SEED;
  if (!runId || seed === undefined) {
    throw new Error('Run metadata not stamped: global setup must run before runMeta() is called.');
  }
  return { runId, seed: Number(seed) };
}
