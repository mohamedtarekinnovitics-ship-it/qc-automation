// tests/meta/tc-map.spec.ts: every test name maps to a test case (ADR-010, te-st-01 rule 01-07)
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import tcMap from '../../tc-map.json';

const testCases = tcMap.testCases as { id: number; title: string }[];

// Written by the CI step just before: npx playwright test --list --reporter=json (nothing runs)
const listFile = process.env.PLAYWRIGHT_JSON_OUTPUT_NAME ?? 'reports/test-list.json';

type Spec = { title: string; tags: string[]; tests: { projectName: string }[] };
type Suite = { title: string; specs?: Spec[]; suites?: Suite[] };

const knownTitles = new Set(testCases.map((testCase) => testCase.title));
const knownIds = new Set(testCases.map((testCase) => testCase.id));
const exempt = (project: string) => project === 'meta' || project.endsWith('-setup');

function unmapped(suite: Suite, describes: string[]): string[] {
  const failures: string[] = [];
  for (const spec of suite.specs ?? []) {
    if (spec.tests.every((t) => exempt(t.projectName))) continue; // setup and meta projects
    const titles = [spec.title, ...describes];
    const tcIds = spec.tags.flatMap((tag) => /^@?tc:(\d+)$/.exec(tag)?.[1] ?? []).map(Number);
    const mapped = tcIds.length > 0
      ? tcIds.every((id) => knownIds.has(id)) // playwright-bdd: the @tc:<id> tag, not the title
      : titles.some((title) => knownTitles.has(title) || title.startsWith('[local]'));
    if (!mapped) failures.push([...describes, spec.title].join(' > '));
  }
  for (const child of suite.suites ?? []) failures.push(...unmapped(child, [...describes, child.title]));
  return failures;
}

test('every test name maps to a tc-map.json test case or starts with [local]', { tag: ['@regression'] }, () => {
  const report = JSON.parse(readFileSync(listFile, 'utf-8')) as { suites: Suite[] };
  const failures = report.suites.flatMap((file) => unmapped(file, [])); // file suites are not describes
  expect(failures, 'tests whose name maps to no Azure DevOps test case').toEqual([]);
});
