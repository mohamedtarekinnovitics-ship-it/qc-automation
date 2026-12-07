// tests/notification/_checks/admin-v1-contract-drift.check.spec.ts (te-st-07 #07-05, #07-09): the
// dev admin-v1 spec is re-fetched and diffed against the committed snapshot on every run. A
// documented change regenerates the clients and Zod schemas and merges via PR; an undocumented
// change is a contract-layer defect, never a schema widened by hand to make the test pass
// (te-st-07/anti-patterns#1). No session is needed: the spec document is served without auth on
// every console host (design §3).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';
import { loadAndValidate, consoleFor } from '../../../src/shared/config/qc-run-settings';
import { hashSpec, normalizeSpec } from '../support/openapi-spec-normalize';
import { listPathKeys, listSchemaNames } from '../support/openapi-spec-diff';

const SNAPSHOT_PATH = join(__dirname, '../../../generated/openapi/admin-v1.yaml');
const HASH_PATH = `${SNAPSHOT_PATH}.sha256`;

test('[local] contract: the dev admin-v1 spec matches the committed snapshot', async ({ request }, testInfo) => {
  const settings = loadAndValidate();
  const { baseUrl } = consoleFor(settings, 'primary');

  const response = await request.get(`${baseUrl}${settings.openApiPath}`);
  expect(response.status(), 'fetching the published spec').toBe(200);
  const fetchedRaw = await response.text();

  const committedRaw = readFileSync(SNAPSHOT_PATH, 'utf-8');
  const committedHash = readFileSync(HASH_PATH, 'utf-8').trim();
  const fetchedHash = hashSpec(fetchedRaw);

  if (fetchedHash !== committedHash) {
    const committedNormalized = normalizeSpec(committedRaw);
    const fetchedNormalized = normalizeSpec(fetchedRaw);
    const committedPaths = listPathKeys(committedNormalized);
    const fetchedPaths = listPathKeys(fetchedNormalized);
    const committedSchemas = listSchemaNames(committedNormalized);
    const fetchedSchemas = listSchemaNames(fetchedNormalized);

    const addedPaths = [...fetchedPaths].filter((p) => !committedPaths.has(p)).sort();
    const removedPaths = [...committedPaths].filter((p) => !fetchedPaths.has(p)).sort();
    const changedSchemas = [
      ...new Set([
        ...[...fetchedSchemas].filter((s) => !committedSchemas.has(s)),
        ...[...committedSchemas].filter((s) => !fetchedSchemas.has(s)),
      ]),
    ].sort();

    await testInfo.attach('spec-drift.json', {
      body: JSON.stringify({ addedPaths, removedPaths, changedSchemas }, null, 2),
      contentType: 'application/json',
    });
  }

  expect(
    fetchedHash,
    'the dev admin-v1.yaml spec has drifted from the committed snapshot (see the spec-drift.json attachment): ' +
      're-download it with npm run gen:notification\'s input, regenerate, and either merge a documented change or file a contract-layer defect',
  ).toBe(committedHash);
});
