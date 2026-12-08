// tests/unit/qc-run-settings.spec.ts: unit coverage for te-st-03's layered run settings.
// Each test passes its own env object and a temp config dir, never the real process.env
// (the real QC_PWD_* vars are set on dev machines and must never be read or printed here).
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';
import { consoleFor, loadAndValidate, runMeta } from '../../src/shared/config/qc-run-settings';

const DEV_LAYER = {
  openApiPath: '/openapi/admin-v1.yaml',
  appOpenApiPath: '/openapi/app-v1.yaml',
  coreGatewayBaseUrl: 'https://core-gateway-dev.dev-innovitics.com',
  consoles: {
    platform: { baseUrl: 'https://admin-console.dev-innovitics.com' },
    tenants: [
      { slug: 'tenant-a', purpose: 'primary', baseUrl: 'https://tenant-a-admin.dev-innovitics.com' },
      { slug: 'tenant-b', purpose: 'isolationPartner', baseUrl: 'https://tenant-b-admin.dev-innovitics.com' },
    ],
  },
};

const FULL_PASSWORD_ENV = {
  QC_PWD_PLATFORM_ADMIN: 'unit-test-placeholder-1',
  QC_PWD_TENANT_A_ADMIN: 'unit-test-placeholder-2',
  QC_PWD_TENANT_B_ADMIN: 'unit-test-placeholder-3',
} as NodeJS.ProcessEnv;

function makeConfigDir(baseLayer: Record<string, unknown> = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'qc-run-settings-'));
  writeFileSync(join(dir, 'qc.json'), JSON.stringify(baseLayer));
  writeFileSync(join(dir, 'qc.dev.json'), JSON.stringify(DEV_LAYER));
  return dir;
}

test('[local] settings: dev layer resolves platform and both tenants by purpose', () => {
  const settings = loadAndValidate(FULL_PASSWORD_ENV, makeConfigDir());

  expect(consoleFor(settings, 'primary').baseUrl).toBe('https://tenant-a-admin.dev-innovitics.com');
  expect(consoleFor(settings, 'isolationPartner').slug).toBe('tenant-b');
  expect(consoleFor(settings, 'platform').baseUrl).toBe('https://admin-console.dev-innovitics.com');
});

test('[local] settings: an unknown key is refused (strict)', () => {
  const dir = makeConfigDir({ gatewayBaseUrl: '' });

  expect(() => loadAndValidate(FULL_PASSWORD_ENV, dir)).toThrow(/gatewayBaseUrl/);
});

test('[local] settings: every missing password env var is named in one error', () => {
  const dir = makeConfigDir();

  expect(() => loadAndValidate({} as NodeJS.ProcessEnv, dir)).toThrow(
    /QC_PWD_PLATFORM_ADMIN[\s\S]*QC_PWD_TENANT_A_ADMIN[\s\S]*QC_PWD_TENANT_B_ADMIN/,
  );
});

test('[local] settings: the error never contains a password value', () => {
  const dir = makeConfigDir();
  const env = {
    QC_PWD_PLATFORM_ADMIN: 's3cr3t-x',
    QC_PWD_TENANT_A_ADMIN: 's3cr3t-x',
    // QC_PWD_TENANT_B_ADMIN intentionally missing
  } as NodeJS.ProcessEnv;

  let message = '';
  try {
    loadAndValidate(env, dir);
  } catch (error) {
    message = (error as Error).message;
  }

  expect(message).not.toBe('');
  expect(message).not.toContain('s3cr3t-x');
});

test('[local] run meta: runId is 5 lowercase base36 chars and seed is an integer', () => {
  const meta = runMeta();

  expect(meta.runId).toMatch(/^[0-9a-z]{5}$/);
  expect(Number.isInteger(meta.seed)).toBe(true);
});
