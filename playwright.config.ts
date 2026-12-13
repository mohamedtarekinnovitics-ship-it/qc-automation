// playwright.config.ts: the only Playwright config in the repo (te-st-01)
import { defineConfig, devices, type Project } from '@playwright/test';
import type { PlatformWorkerFixtures } from '@qc/platform-testing';
import { loadAndValidate } from './src/shared/config/qc-run-settings';

// te-st-03: validates the settings and refuses a disallowed suite or target before any test runs
const settings = loadAndValidate();

// Add one entry per Core-Services microservice once its API tests start (te-st-01 rule 01-02).
const services: readonly string[] = ['notification'];
const grpcServices: readonly string[] = [];
const quarantined = /@quarantined/;
// @shared-state tests change data other people use on dev. They are excluded unless a run opts in
// on purpose with QC_INCLUDE_SHARED_STATE=1 (default: excluded). Use it only for a one-off run
// Mohamed has approved, together with -g to select the tests.
const includeSharedState = process.env.QC_INCLUDE_SHARED_STATE === '1';
const excluded = includeSharedState ? /@quarantined/ : /@quarantined|@shared-state/;

const signIn = ['auth-setup']; // te-st-11: the storage states exist before any web test starts

const apiProjects: Project[] = services.map((service) => ({
  name: `${service}-api`,
  testDir: `tests/${service}`,
  // a web-channel spec may live alongside its API sibling under the same epic/feature folder
  // (e.g. ntf-003-templates/sms/*.web.spec.ts); the api/web suffix, not the directory, is what
  // routes each spec to its lane.
  testIgnore: ['**/grpc/**', '**/*.web.spec.ts'],
  grepInvert: excluded,
  dependencies: signIn,
}));

const grpcProjects: Project[] = grpcServices.map((service) => ({
  name: `${service}-grpc`,
  testDir: `tests/${service}/grpc`,
  grepInvert: excluded,
}));

const allBrowsers = process.env.QC_ALL_BROWSERS === '1';

const webProjects: Project[] = [
  { name: 'web-e2e-chromium', use: { ...devices['Desktop Chrome'] } },
  ...(allBrowsers ? [{ name: 'web-e2e-firefox', use: { ...devices['Desktop Firefox'] } }] : []),
  ...(allBrowsers ? [{ name: 'web-e2e-webkit', use: { ...devices['Desktop Safari'] } }] : []),
  // te-st-13: only the @responsive journeys re-run at tablet and phone widths
  { name: 'web-e2e-tablet', grep: /@responsive/, use: { ...devices['Desktop Chrome'], viewport: { width: 768, height: 1024 } } },
  { name: 'web-e2e-mobile', grep: /@responsive/, use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 } } },
].map((project) => ({
  ...project,
  // testDir is the common root so a web-channel spec can live under a service's own test tree
  // (e.g. tests/notification/ntf-003-templates/sms/*.web.spec.ts) instead of a separate tree that
  // mirrors it; the .web.spec.ts suffix is what makes a spec this lane's, not its directory.
  testDir: 'tests',
  testMatch: ['web-e2e/**/*.spec.ts', ...services.map((service) => `${service}/**/*.web.spec.ts`)],
  grepInvert: excluded,
  dependencies: signIn,
}));

export default defineConfig<{}, Pick<PlatformWorkerFixtures, 'platformOptions'>>({
  globalSetup: './src/shared/config/global-setup.ts', // te-st-03: stamps the run metadata
  fullyParallel: true,
  workers: '50%',
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [
    ['list'],
    ['junit', { outputFile: 'reports/junit.xml' }],
    ['allure-playwright', { resultsDir: 'allure-results' }],
  ],
  use: {
    platformOptions: settings.platformTesting, // te-st-04: bound from the validated settings
    // te-st-33 rule 33-05: the recording settings, set once here
    trace: 'retain-on-failure', // traces are secrets: pipeline artifacts only (te-st-33)
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [
    // te-st-11: signs each (tenant, role) pair in once; exempt from the tc-map check (rule 01-07)
    // trace: 'off' — Playwright's trace records a fill action's title as `Fill "<value>"`, which would put
    // the real password in test-results; this project's own thrown error is the diagnostic instead.
    { name: 'auth-setup', testDir: 'tests/web-e2e', testMatch: /auth\.setup\.ts/, use: { trace: 'off' } },
    ...apiProjects,
    ...grpcProjects,
    ...webProjects,
    {
      name: 'smoke',
      testDir: 'tests',
      grep: /@smoke/,
      grepInvert: excluded,
      dependencies: signIn,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'quarantine', // the --grep @quarantined run, report-only
      testDir: 'tests',
      grep: quarantined,
      dependencies: signIn,
      use: { ...devices['Desktop Chrome'] },
    },
    // rule 01-07: the name check; reads the --list output, launches no browser
    { name: 'meta', testDir: 'tests/meta' },
    { name: 'unit', testDir: 'tests/unit' },
  ],
});
