# Notification SMS: Phase 0 + Phase 1 (Template Editor) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the shared groundwork (settings, accounts, sign-in, SDK, generated schemas, fixtures, page objects), then automate the SMS Template Editor slice on the API and web layers against dev.

**Architecture:** One `auth-setup` project signs each console account in through the SPA and saves a storage state. The web lane uses those states as they are. The API lane builds a `ConsoleSession` (an `APIRequestContext` from the same state, plus `X-CSRF: 1` and `Origin`). Both lanes arrange data through one typed `SmsTemplatesApi` and builders, and clean up what they create. Responses are parsed with orval-generated strict Zod schemas. Requests use interim hand-written schemas, because the Gateway spec leaves them untyped.

**Tech Stack:** Playwright Test 1.65.1, TypeScript 7.0.2, Node 24, zod 4.6.7, orval 8.49.0, @faker-js/faker 10.6.0 (all already pinned in `package.json`).

**Spec:** `docs/superpowers/specs/2026-11-22-notification-sms-automation-design.md`

**Scope of this plan:** Phase 0 in full. Phase 1 covers the 13 `SMS Template Editor || [API]` cases (TC 22375 waits for its ADO reword) and the 9 **Ready** `SMS Template Editor ||` web cases. The rest of Phase 1 is planned separately once this lands, after re-reading those cases in ADO (spec §8): `SMS Template Model`, `Versioning` and `Publish and Retire` [API], and the non-Ready editor web cases.

## Global Constraints

- Target: `dev` only, selected by `QC_TARGET_ENV` (default `dev`).
- Passwords come only from the env vars `QC_PWD_PLATFORM_ADMIN`, `QC_PWD_TENANT_A_ADMIN` and `QC_PWD_TENANT_B_ADMIN`. They never go in any file, gitignored or not, and never in a log, trace, attachment or commit.
- Storage states go in `.auth/{slug}.{role}.json` (gitignored). They are never attached to a report.
- Every request sends `X-CSRF: 1` and `Origin: <the console host>`.
- Test name = the exact ADO test-case title. A test with no case starts with `[local]`. Every automated case is added to `tc-map.json` with its id and title.
- Own data only: a test changes only what it created. Anything that changes shared state is tagged `@shared-state` and excluded from `notification-api`, `web-e2e-*` and `smoke` through `grepInvert`.
- Every created key or name carries `qc-{runId}-{guid8}` (keys use the dot form, see Task 7).
- Never assert `responseMessage` text. Assert the status, `responseData.code` and `validationList[].fieldName`/`errorCode`. On the web, visible copy is asserted only where noted ("wording to be confirmed against Figma" means a loose `toContainText` on the variable part, never the full sentence).
- Retries 0. The web lane runs Chromium only (`web-e2e-firefox` and `web-e2e-webkit` run only when `QC_ALL_BROWSERS=1`).
- New dependencies are pinned exactly (`save-exact`). No new dependency is expected in this plan.
- Commit on branch `feature/notification-sms-automation`; each commit message ends with the `Co-Authored-By` line from the session.

## Review Focus

1. **Expired or revoked session**: a state file from an earlier run, or a session the server dropped. Setup must sign in fresh every run, and an API call with no session must fail with "gateway refused 401 for persona X". It must not fail with a Zod or JSON error on an empty body. Pinned in Task 4 (`toApiResult` on an empty 401) and Task 3 (the setup always overwrites).
2. **Missing password env vars**: one error that names *every* missing `QC_PWD_*`, raised before any browser starts. Pinned in Task 2.
3. **Non-JSON responses**: an HTML 502 from the gateway, or the SPA's `index.html` for a wrong path, must give an `ApiResult` with `envelope: null` and the content type in the failure message, never a crash. Pinned in Task 4.
4. **Cleanup that fails**: a template that is only a draft can't be retired, and a retire can be refused. Cleanup must never throw over the test's own failure, must still run the remaining actions, and must record each failure as an annotation. Pinned in Task 7.
5. **Key collisions** across parallel workers and repeated runs: generated keys must be unique and must match the key format. Pinned in Task 7 (10 000 keys unique, all match the regex).

---

## File map

| File | Responsibility |
|---|---|
| `config/qc.json`, `config/qc.dev.json` | Non-secret settings layers (spec §6.2) |
| `src/shared/config/qc-run-settings.ts` | Layered load + strict Zod + password env check |
| `src/shared/config/global-setup.ts` | Stamps `QC_RUN_ID`, `QC_SEED` into `process.env` |
| `src/shared/test-users/catalogue.ts` | 3 admin accounts, no passwords |
| `src/platform-testing/api-result.ts` | `RawResponse`, `Envelope`, `ApiResult<T>`, `toApiResult` |
| `src/platform-testing/error-catalogue.ts` | Notification error code → HTTP status |
| `src/platform-testing/assertions.ts` | `expect.extend` matchers |
| `src/platform-testing/session.ts` | `ConsoleSession`, `SessionPool` |
| `src/platform-testing/correlation.ts` | Correlation-id evidence collector |
| `src/platform-testing/builder.ts` | `Builder<T>` base |
| `src/platform-testing/test.ts`, `index.ts` | SDK fixtures and public surface |
| `src/shared/data/synthetic.ts` | Seeded faker, `qcKey`, `qcName` |
| `src/shared/fixtures/cleanup.ts` | `CleanupRegistry` |
| `src/shared/fixtures/shared-test.ts` | Shared test object |
| `generated/openapi/admin-v1.yaml` (+ `.sha256`) | Committed spec snapshot |
| `orval.config.ts`, `generated/notification/*` | Strict Zod response schemas |
| `tests/notification/_checks/admin-v1-contract-drift.check.spec.ts` | Spec drift check |
| `tests/notification/support/sms-template-request-schemas.ts` | Interim request schemas |
| `tests/notification/support/pinned-dev-enums.ts` | Language and placeholder-type values seen on dev |
| `tests/notification/support/sms-templates-api.ts` | `SmsTemplatesApi` (typed routes over a session) |
| `tests/notification/support/sms-template-builder.ts` | `SmsTemplateBuilder` |
| `tests/notification/support/notification-fixtures.ts` | Notification fixtures (`smsTemplates`, `arrange`) |
| `tests/notification/_checks/console-session-reads-placeholder-catalogue.check.spec.ts`, `sms-template-arrange-cleanup.check.spec.ts` | API checks |
| `tests/notification/ntf-003-templates/sms/*.api.spec.ts` | API test cases |
| `tests/web-e2e/auth.setup.ts`, `web-test.ts` | Sign-in step, persona fixture |
| `tests/web-e2e/pages/components/*.ts` | `LanguageTabs`, `ConfirmDialog`, `Toast` |
| `tests/web-e2e/pages/notification/sms/*.ts` | `SmsTemplatesListPage`, `SmsTemplateEditorPage` |
| `tests/notification/ntf-003-templates/sms/*.web.spec.ts` | Web specs |
| `tests/unit/*.spec.ts` | `[local]` unit tests of SDK and shared code (project `unit`) |
| `scripts/run-meta.mjs` | Writes the `--list` JSON, then runs the `meta` project |

---

## Phase 0: Groundwork

### Task 1: Baseline, toolchain and project wiring

**Files:**
- Modify: `playwright.config.ts`, `package.json` (scripts only)
- Create: `scripts/run-meta.mjs`, `tests/unit/smoke-of-unit.spec.ts`

**Interfaces:**
- Produces: projects `auth-setup`, `unit`, `notification-api` (`services = ['notification']`), and `web-e2e-*` with `dependencies: ['auth-setup']`; npm scripts `typecheck`, `test`, `test:unit`, `meta`, `gen:notification` (body filled in Task 6).

- [ ] **Step 1: Commit the existing scaffold untouched** so later diffs are reviewable: `git add -A && git commit -m "chore: import existing qc-automation scaffold"`. First check with `git status` that no `.auth/`, `config/qc.local.json` or report folder is staged.
- [ ] **Step 2: Install the Chromium build** that Playwright 1.65.1 needs: `npx playwright install chromium`. Expected: it ends with "chromium … downloaded".
- [ ] **Step 3: Rewire `playwright.config.ts`:**
  - rename `web-e2e-setup` → `auth-setup` (`testDir: 'tests/web-e2e'`, `testMatch: /auth\.setup\.ts/`) and `signIn = ['auth-setup']`
  - `services = ['notification']`; API projects also get `dependencies: signIn`
  - `const excluded = /@quarantined|@shared-state/` replaces `quarantined` in every `grepInvert` except the `quarantine` project's own `grep`
  - `web-e2e-firefox` and `web-e2e-webkit` are included only when `process.env.QC_ALL_BROWSERS === '1'`
  - add `{ name: 'unit', testDir: 'tests/unit' }` (no dependencies)
  - `retries: 0`
- [ ] **Step 4: Write `tests/unit/smoke-of-unit.spec.ts`:** `test('[local] unit project runs', () => expect(1 + 1).toBe(2))`.
- [ ] **Step 5: Write `scripts/run-meta.mjs`.** It runs `npx playwright test --list --reporter=json` with `PLAYWRIGHT_JSON_OUTPUT_NAME=reports/test-list.json` (creating `reports/` first), then `npx playwright test --project=meta`, and exits with the second run's code. Add the scripts `"test:unit": "playwright test --project=unit"` and `"meta": "node scripts/run-meta.mjs"`.
- [ ] **Step 6: Verify:** `npm run typecheck` gives no errors; `npm run test:unit` gives 1 passed; `npm run meta` gives 1 passed.
- [ ] **Step 7: Commit:** `git commit -am "build: wire auth-setup, unit and notification-api projects"` (add new files).

### Task 2: Run settings and run metadata (te-st-03)

**Files:**
- Modify: `config/qc.json`, `config/qc.dev.json`, `src/shared/config/qc-run-settings.ts`, `src/shared/config/global-setup.ts`
- Test: `tests/unit/qc-run-settings.spec.ts`

**Interfaces:**
- Produces:
  - `type TenantPurpose = 'primary' | 'isolationPartner'`
  - `type ConsoleRef = 'platform' | TenantPurpose`
  - `type QcRunSettings = { targetEnv: string; openApiPath: string; consoles: { platform: { baseUrl: string }; tenants: { slug: string; purpose: TenantPurpose; baseUrl: string }[] }; platformTesting: PlatformOptions }`
  - `function loadAndValidate(env?: NodeJS.ProcessEnv, configDir?: string): QcRunSettings`
  - `function consoleFor(settings: QcRunSettings, ref: ConsoleRef): { slug: string; baseUrl: string }` (the platform slug is `'platform'`)
  - `function runMeta(): { runId: string; seed: number }`: reads `QC_RUN_ID`/`QC_SEED`, which the global setup stamps.
  - `PlatformOptions = { consoles: QcRunSettings['consoles']; openApiPath: string }` (exported from `@qc/platform-testing` in Task 5; define the type here and re-export it there).

- [ ] **Step 1: Write the failing tests** in `tests/unit/qc-run-settings.spec.ts`, using a temp config dir written by the test:
  - `[local] settings: dev layer resolves platform and both tenants by purpose`: `consoleFor(s,'primary').baseUrl === 'https://tenant-a-admin.dev-innovitics.com'`, `consoleFor(s,'isolationPartner').slug === 'tenant-b'`, `consoleFor(s,'platform').baseUrl === 'https://admin-console.dev-innovitics.com'`.
  - `[local] settings: an unknown key is refused (strict)`: adding `"gatewayBaseUrl": ""` to the base layer makes it throw a message containing `gatewayBaseUrl`.
  - `[local] settings: every missing password env var is named in one error`: with an env holding none of them, it throws once, and the message contains all three of `QC_PWD_PLATFORM_ADMIN`, `QC_PWD_TENANT_A_ADMIN` and `QC_PWD_TENANT_B_ADMIN`.
  - `[local] settings: the error never contains a password value`: with two env vars set to `'s3cr3t-x'` and one missing, the message does not contain `s3cr3t-x`.
  - `[local] run meta: runId is 5 lowercase base36 chars and seed is an integer`.
- [ ] **Step 2: Run** `npx playwright test --project=unit qc-run-settings`. Expected: FAIL (`consoleFor` not exported).
- [ ] **Step 3: Implement.**
  - Write `config/qc.json` as `{}`.
  - Write `config/qc.dev.json` exactly as in spec §6.2.
  - Settings: the schema is `z.strictObject`. The layers merge deep for `consoles` and shallow otherwise. The password check iterates the catalogue's `passwordEnv` names. Import them from `src/shared/test-users/catalogue.ts`, created here with the 3 entries from Task 3's Interfaces; Task 3 then only adds the setup.
  - Global setup: `QC_RUN_ID ??=` 5 random base36 chars; `QC_SEED ??=` `Date.now() % 2**31`. Log `run <id> seed <seed> env <env>` once.
- [ ] **Step 4: Run** the unit tests. Expected: 5 passed. Then `npm run typecheck`: clean.
- [ ] **Step 5: Commit:** `feat(config): layered strict run settings with console hosts and password env check`.

### Task 3: Account catalogue and `auth-setup` sign-in (te-st-32, te-st-11)

**Files:**
- Modify: `src/shared/test-users/catalogue.ts`, `src/shared/test-users/index.ts`, `tests/web-e2e/auth.setup.ts`

**Interfaces:**
- Produces:
  - `type Persona = { tenant: ConsoleRef; role: 'admin' }`
  - `type CatalogueEntry = Persona & { purpose: 'primary'; email: string; personaLine: string; passwordEnv: string; mfa: false }`
  - `const catalogue: readonly CatalogueEntry[]`, with these entries:
    - `platform`: `identity-admin@innovitics.com`, `QC_PWD_PLATFORM_ADMIN`
    - `primary`: `admin@tenant-a.dev-innovitics.com`, `QC_PWD_TENANT_A_ADMIN`
    - `isolationPartner`: `admin@tenant-b.dev-innovitics.com`, `QC_PWD_TENANT_B_ADMIN`
  - `function accountFor(p: Persona): CatalogueEntry` (throws, naming the persona, when it's absent)
  - `function storageStatePath(settings: QcRunSettings, p: Persona): string` returns `.auth/{slug}.{role}.json`

- [ ] **Step 1: Write `auth.setup.ts`.** It has one `setup('[local] sign in <slug>.<role>', …)` per catalogue entry, built in a loop. Each one:
  - opens `${baseUrl}/login`
  - fills `email` and `password` (password from `process.env[passwordEnv]`, never logged)
  - submits, then waits until the URL is off `/login`
  - probes with `page.request.get('/bff/user', { headers: { 'X-CSRF': '1' } })`: it must be `200` with a body that contains the email (case-insensitive); otherwise it throws `sign-in probe failed for <slug>.<role>: <status>`
  - saves `context.storageState({ path })`, always overwriting

  The setup uses a fresh browser context with no `storageState`.
- [ ] **Step 2: Run against dev.** Mohamed sets the three `QC_PWD_*` vars first. Run `npx playwright test --project=auth-setup`. Expected: 3 passed, and `.auth/platform.admin.json`, `.auth/tenant-a.admin.json` and `.auth/tenant-b.admin.json` exist. Check `git status`: no `.auth` file appears.
- [ ] **Step 3: Verify the failure path:** set `QC_PWD_TENANT_B_ADMIN=wrong` for one run. Expected: only `tenant-b` fails, with the probe message, and the password doesn't appear in the output or in the `test-results/` trace's action titles (`fill` shows the selector, not the value; check once by opening the trace).
- [ ] **Step 4: Commit:** `feat(auth): catalogue accounts and auth-setup sign-in with /bff/user probe`.

### Task 4: ApiResult, error catalogue and matchers (te-st-04)

**Files:**
- Create: `src/platform-testing/api-result.ts`, `src/platform-testing/error-catalogue.ts`, `src/platform-testing/assertions.ts`
- Test: `tests/unit/api-result.spec.ts`, `tests/unit/assertions.spec.ts`

**Interfaces:**
- Produces:
  - `type RawResponse = { status: number; headers: Record<string, string>; bodyText: string }`
  - `type FailedEnvelopeData = { id?: string; success: false; category: 0|1|2|3|4; code: string | null; message?: string | null }`
  - `type Envelope = { responseCode: number; isSuccess: boolean; validationList: { fieldName: string | null; errorCode: string | null; validationMessage: string | null; page: string | null }[] | null; responseData: unknown }` (other `BaseResponse` fields are allowed)
  - `type ApiResult<T> = { httpStatus: number; envelope: Envelope | null; data: T | null; failure: FailedEnvelopeData | null; correlationId: string | null; contentType: string | null; parseError: string | null; persona?: string; route?: string }`
  - `function toApiResult<T>(raw: RawResponse, dataSchema: z.ZodType<T>, ctx?: { persona?: string; route?: string }): ApiResult<T>`. On 2xx, `data` is parsed from `responseData` with `dataSchema`. A parse failure sets `parseError` and doesn't throw. On a non-2xx answer with a JSON envelope, `failure` is `responseData` when it has `success === false`. An empty or non-JSON body gives `envelope: null`.
  - `const errorCatalogue: Record<string, { httpStatus: number; category: number }>`, seeded with `PlatformOnly: 403/3`, `SmsProviderInstanceNotFound: 404/2`, `SmsProviderInstanceAlreadyDisabled: 409/4`. Phase 1 tasks add the SMS template codes.
  - Matchers on `ApiResult`, registered through `export const expect = baseExpect.extend({...})`:
    - `toBeSuccess()`: needs a 2xx `httpStatus`, `envelope.responseCode === httpStatus`, a non-zero `responseCode`, and `parseError === null`.
    - `toBeCatalogueError(code)`: an unknown code fails immediately, naming the catalogue; otherwise `failure.code === code` and `httpStatus === catalogue[code].httpStatus`.
    - `toHaveValidationError(field, errorCode?)`: some `validationList` entry whose `fieldName`, compared case-insensitively, equals `field` or starts with `field + '['` or `field + '.'`; plus `errorCode` equality when given.
    - `toBeGatewayRefusal(status)`: `httpStatus === status && envelope === null`.
  - Every failure message includes `httpStatus`, `persona`, `route`, `correlationId`, `contentType` and the first 300 chars of the body when there is no envelope. The cookie and header values are never included.

- [ ] **Step 1: Write the failing tests** with hand-built `RawResponse`s:
  - `[local] ApiResult: a 200 envelope parses responseData with the schema`
  - `[local] ApiResult: an extra field under responseData sets parseError and toBeSuccess fails` (use `z.strictObject({ id: z.string() })`)
  - `[local] ApiResult: an empty-body 401 gives envelope null and toBeGatewayRefusal(401) passes`
  - `[local] ApiResult: an HTML 502 gives envelope null, keeps the content type, and toBeSuccess fails with a message containing "text/html"`
  - `[local] matchers: toBeCatalogueError passes on code and status, fails on a status mismatch, fails fast on an unknown code`
  - `[local] matchers: toHaveValidationError matches "Names" and "names[0].name" for field "names", and checks errorCode when given`
  - `[local] matchers: toBeSuccess fails when responseCode is 0`
- [ ] **Step 2: Run** `npx playwright test --project=unit api-result assertions`. Expected: FAIL (modules missing).
- [ ] **Step 3: Implement** the three files to the interfaces above.
- [ ] **Step 4: Run** the unit tests. Expected: all pass.
- [ ] **Step 5: Commit:** `feat(sdk): ApiResult, error catalogue and envelope matchers`.

### Task 5: ConsoleSession, SDK fixtures and the Phase 0 API check

**Files:**
- Create: `src/platform-testing/session.ts`, `src/platform-testing/correlation.ts`, `src/platform-testing/builder.ts`, `src/platform-testing/test.ts`
- Modify: `src/platform-testing/index.ts`
- Test: `tests/notification/_checks/console-session-reads-placeholder-catalogue.check.spec.ts`, `sms-template-arrange-cleanup.check.spec.ts` (`[local]`)

**Interfaces:**
- Consumes: `storageStatePath`, `consoleFor`, `toApiResult`, `RawResponse`.
- Produces:
  - `type ConsoleSession = { persona: Persona; baseUrl: string; request: APIRequestContext; call(method: 'GET'|'POST'|'PUT'|'PATCH'|'DELETE', path: string, init?: { data?: unknown; headers?: Record<string,string> }): Promise<RawResponse & { correlationId: string | null }> }`
  - `class SessionPool { constructor(playwright: PlaywrightWorkerArgs['playwright'], settings: QcRunSettings); for(p: Persona): Promise<ConsoleSession>; dispose(): Promise<void> }`. It is worker-scoped and caches one session per persona.
  - `newContext({ baseURL, storageState, extraHTTPHeaders: { 'X-CSRF': '1', Origin: baseUrl } })`.
  - **Fallback** (spec §8 risk), behind `const SEND_COOKIE_EXPLICITLY` in `session.ts`, used only if Step 3 shows the cookie isn't sent: read the `__Host-*` cookie from the state file and add it as a `Cookie` header.
  - `class CorrelationLog { record(entry: { method: string; path: string; status: number; correlationId: string | null }): void; entries(): readonly {...}[] }`
  - `abstract class Builder<T> { protected abstract defaults(): T; build(): T }`, with `with*` mutators on subclasses
  - `test` (from `test.ts`):
    - worker fixtures `platformOptions` (option), `settings`, `sessions: SessionPool`
    - test fixture `correlation: CorrelationLog`, which is **auto**: after `use`, if `testInfo.status !== testInfo.expectedStatus`, it attaches `correlation-ids.json` (method, path, status, id only)
  - `index.ts` re-exports `test`, `expect` (extended), `ApiResult`, `toApiResult`, `ConsoleSession`, `SessionPool`, `Builder`, `errorCatalogue`, `PlatformWorkerFixtures`, `PlatformOptions`.

- [ ] **Step 1: Write the check:** `[local] notification-api: the tenant-a admin session reads the SMS placeholder catalogue`. It gets `sessions.for({ tenant: 'primary', role: 'admin' })`, calls `GET /api/admin/v1/notifications/sms-template-placeholders/catalogue`, and checks `expect(toApiResult(raw, z.array(z.unknown()))).toBeSuccess()`.
- [ ] **Step 2: Run** `npx playwright test --project=notification-api session-check`. Expected: FAIL (`sessions` fixture missing).
- [ ] **Step 3: Implement** `session.ts`, `correlation.ts`, `builder.ts`, `test.ts` and `index.ts`. `ConsoleSession.call` records into the test's `CorrelationLog` when one is bound.
- [ ] **Step 4: Run** the check again. Expected: PASS. **If it fails with a 401**, the `__Host-` cookie isn't being sent by `request.newContext`. Turn on `SEND_COOKIE_EXPLICITLY`, re-run, and note the outcome in the commit message.
- [ ] **Step 5: Commit:** `feat(sdk): ConsoleSession over shared storage state, correlation evidence, SDK fixtures`.

### Task 6: Spec snapshot, strict Zod schemas and the drift check (te-st-07)

**Files:**
- Create: `generated/openapi/admin-v1.yaml`, `generated/openapi/admin-v1.yaml.sha256`, `orval.config.ts`, `generated/notification/` (orval output), `tests/notification/_checks/admin-v1-contract-drift.check.spec.ts`, `tests/unit/generated-schemas.spec.ts`, `tests/unit/fixtures/sms-template-detail.json`
- Modify: `package.json` (`gen:notification`)

**Interfaces:**
- Produces:
  - Zod schemas named by orval from operationIds, in `generated/notification/notification.zod.ts`. Later tasks import the `responseData` schemas for these operations:
    - `adminNotificationsSmsTemplatePlaceholdersCatalogueGet`
    - `adminNotificationsSmsTemplatesListPost`
    - `adminNotificationsSmsTemplatesIdGet`
    - `adminNotificationsSmsTemplatesPost`
    - `adminNotificationsSmsTemplatesIdDraftPut`
    - `adminNotificationsSmsTemplatesIdPublishPatch`
    - `adminNotificationsSmsTemplatesIdRetirePatch`
    - `adminNotificationsSmsTemplatesIdReplaceSystemPost`
    - `adminNotificationsSmsTemplatesIdVersionsListPost`
  - Each response schema's `responseData` part is reachable as `<op>Response.shape.responseData` or an equivalent named export. Task 8's `SmsTemplatesApi` owns that mapping, so the tests never touch generated names.
- *Our call (record it in the commit message):* orval generates **Zod schemas only** (`client: 'zod'`), not a fetch client. The request bodies are untyped, so a generated client would add only paths over the schemas, and a fetch client would have to be bent around `APIRequestContext` through a mutator. The typed routes live in `SmsTemplatesApi` (Task 8). Revisit when the backend types the requests.

- [ ] **Step 1: Snapshot the spec:** download `https://tenant-a-admin.dev-innovitics.com/openapi/admin-v1.yaml` to `generated/openapi/admin-v1.yaml` (no auth needed), write its SHA-256 to the `.sha256` file, and commit both as-is.
- [ ] **Step 2: Capture a fixture:** save one real `GET /sms-templates/{id}` body from dev, through the tenant-a session, to `tests/unit/fixtures/sms-template-detail.json` (template data only, no cookies or headers).
- [ ] **Step 3: Write the failing tests** (`tests/unit/generated-schemas.spec.ts`):
  - `[local] generated: the SMS template detail schema parses a real dev response`
  - `[local] generated: the SMS template detail schema rejects an unknown key under responseData (strict)`
- [ ] **Step 4: Configure orval:**
  - `input.target` is the snapshot
  - `input.filters.tags` is `[/^Notifications: /]`
  - output `client: 'zod'`, `target: 'generated/notification/notification.zod.ts'`
  - `override.zod.strict.response: true`, `override.zod.generate: { param: true, query: true, header: false, body: false, response: true }`
  - script `"gen:notification": "orval --config orval.config.ts"`

  Run it.
- [ ] **Step 5: Run** the unit tests. Expected: PASS. **If the strict intersection fails on the real response** (orval renders `allOf` as `strictObject(BaseResponse).and(strictObject({responseData}))`, and each side rejects the other's keys), post-process nothing by hand. Change the config so that `BaseResponse` is merged, not intersected (orval's `override.zod` `allOf` handling, or strict on components only), regenerate, and re-run until both tests pass.
- [ ] **Step 6: Write the drift check** `tests/notification/_checks/admin-v1-contract-drift.check.spec.ts` (`[local] contract: the dev admin-v1 spec matches the committed snapshot`):
  - fetch the spec from `consoleFor(settings,'primary').baseUrl + settings.openApiPath`
  - normalise it by dropping the `servers:` block, then hash it
  - compare with the committed hash (the hash is computed with the same normalisation; regenerate the `.sha256` that way in Step 1)
  - on a mismatch, attach a list of the added and removed `paths` keys and of the changed `components.schemas` names

  Run it. Expected: PASS.
- [ ] **Step 7: Commit:** `feat(contract): committed admin-v1 snapshot, strict Zod response schemas, drift check`.

### Task 7: Synthetic data, cleanup registry, shared fixtures (te-st-02, te-st-34)

**Files:**
- Create: `src/shared/data/synthetic.ts`, `src/shared/fixtures/cleanup.ts`, `src/shared/fixtures/shared-test.ts`
- Test: `tests/unit/synthetic.spec.ts`, `tests/unit/cleanup.spec.ts`

**Interfaces:**
- Consumes: `runMeta()`, the SDK `test`.
- Produces:
  - `function qcKey(runId: string): string` returns `qc.{runId}.{guid8}`, where `guid8` is 8 lowercase base36 chars. It must match `/^qc\.[a-z0-9]{5}\.[a-z0-9]{8}$/`.
  - `function qcName(runId: string, label: string): string` returns `qc-{runId}-{guid8} {label}`.
  - `function syntheticFor(seed: number, workerIndex: number): Faker`, seeded with `seed + workerIndex`.
  - `class CleanupRegistry { add(label: string, action: () => Promise<void>): void; runAll(testInfo: TestInfo): Promise<void> }`. It runs in reverse order. Each failure is caught and added to `testInfo.annotations` as `{ type: 'cleanup-failed', description: '<label>: <message>' }`, and it never throws.
  - `shared-test.ts` exports `test` with:
    - worker fixture `runMeta`
    - test fixtures `cleanup: CleanupRegistry` (calls `runAll` after `use`), `synthetic: Faker`, `qc: { key(): string; name(label: string): string }`

- [ ] **Step 1: Write the failing tests:**
  - `[local] synthetic: 10000 qcKeys are unique and all match the key format`
  - `[local] synthetic: qcName starts with qc-{runId}- and is at most 40 chars for a 10-char label`
  - `[local] synthetic: the same seed and worker give the same faker sequence`
  - `[local] cleanup: actions run in reverse order`
  - `[local] cleanup: a failing action is annotated, does not throw, and later actions still run`
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement** to the interfaces above.
- [ ] **Step 4: Run** them. Expected: PASS. Then run `npm run typecheck`.
- [ ] **Step 5: Commit:** `feat(shared): qc-keyed synthetic data, cleanup registry, shared fixtures`.

### Task 8: `SmsTemplatesApi`, interim request schemas and dev enum values

**Files:**
- Create: `tests/notification/support/sms-templates-api.ts`, `tests/notification/support/sms-template-request-schemas.ts`, `tests/notification/support/pinned-dev-enums.ts`, `tests/notification/_checks/dev-enum-values.check.spec.ts` (`[local]`)

**Interfaces:**
- Consumes: `ConsoleSession`, `toApiResult`, the generated schemas.
- Produces:
  - In `requests.ts` (every schema `z.strictObject`; file header: `// interim: Gateway spec request bodies untyped (type: object). Derived, not from contract: from the command name, ADO test steps and dev validation answers. Delete when the backend types them.`):
    - `LocalizedName = { language: number; name: string }`
    - `Token = { name: string; type: number; isRequired: boolean }`
    - `Text = { language: number; text: string }`
    - `CreateSmsTemplateRequest = { key: string; names: LocalizedName[]; tokens: Token[]; texts: Text[]; isPriority: boolean; isTargeted: boolean; changeNote?: string; supportedLanguages?: number[]; defaultLanguage?: number }`
    - `SaveSmsTemplateDraftRequest = { id: string; version: string; names: LocalizedName[]; tokens: Token[]; texts: Text[]; isPriority: boolean; isTargeted: boolean; changeNote?: string }`
    - `RetireSmsTemplateVersionRequest = { id: string; versionNumber: number }`. The field name is confirmed in Step 2.
    - `ReplaceSystemSmsTemplateRequest = { id: string; names: LocalizedName[]; tokens: Token[]; texts: Text[] }`
    - `QueryOptions = { pageNumber: number; pageSize: number }`
  - `enums.ts`: `Language = { English: <n>, Arabic: <n> } as const` and `PlaceholderType = { Name: <n>, Reference: <n>, … } as const`, with values seen on dev and the comment `// observed on dev <date> via enums.spec.ts`.
  - `class SmsTemplatesApi`, with `constructor(session: ConsoleSession)`. Each method validates its request with the schema before sending and returns an `ApiResult` without throwing:
    - `catalogue(): Promise<ApiResult<PlaceholderGroup[]>>`
    - `list(q: QueryOptions): Promise<ApiResult<PagedSmsTemplates>>`
    - `get(id: string): Promise<ApiResult<SmsTemplateDetail>>`
    - `create(body: CreateSmsTemplateRequest): Promise<ApiResult<SmsTemplateCreationResult>>`
    - `saveDraft(id: string, body: SaveSmsTemplateDraftRequest, ifMatch?: string): Promise<ApiResult<SmsTemplateDraftSaveResult>>`
    - `publish(id: string, ifMatch?: string): Promise<ApiResult<UpdateResult>>`
    - `retire(id: string, body: RetireSmsTemplateVersionRequest): Promise<ApiResult<UpdateResult>>`
    - `replaceSystem(id: string, body: ReplaceSystemSmsTemplateRequest): Promise<ApiResult<SmsTemplateCreationResult>>`
    - `versions(id: string, q: QueryOptions): Promise<ApiResult<PagedVersions>>`

    The result types are `z.infer` of the generated `responseData` schemas.
  - `function draftFrom(detail: SmsTemplateDetail): SaveSmsTemplateDraftRequest` builds the next save body from a read: it takes `version`, `names`, the tokens and texts of the version whose `number === draftVersion ?? currentVersion`, and the flags.

- [ ] **Step 1: Write `enums.spec.ts`** (`[local] contract: language and placeholder type values seen on dev`). With the tenant-a session it:
  - reads the catalogue and lists every placeholder's `name → type`
  - lists templates (`pageNumber: 1, pageSize: 20`) and gets one with two `supportedLanguages`, recording its `names[].language` and `texts[].language`
  - attaches what it found

  Run it, read the attachment, and pin the values in `enums.ts`. Then change the spec to *assert* those pinned values, so drift fails loudly.
- [ ] **Step 2: Confirm the retire field name.** Send `retire(id, {})` (bypassing the schema, test-only) on a template created for the check. Read `validationList[].fieldName`, then fix `RetireSmsTemplateVersionRequest` to match. Note it in the file comment.
- [ ] **Step 3: Implement `SmsTemplatesApi`** over `session.call` with the gateway paths from the snapshot (`/api/admin/v1/notifications/sms-templates…`). `If-Match` is sent only when given.
- [ ] **Step 4: Verify:** run `npm run typecheck` (clean) and `npx playwright test --project=notification-api enums` (PASS).
- [ ] **Step 5: Commit:** `feat(notification): typed SmsTemplatesApi, interim request schemas, pinned dev enums`.

### Task 9: `SmsTemplateBuilder` and the Notification fixtures

**Files:**
- Create: `tests/notification/support/sms-template-builder.ts`, `tests/notification/support/notification-fixtures.ts`
- Test: `tests/unit/sms-template-builder.spec.ts`

**Interfaces:**
- Consumes: `Builder<T>`, `qcKey`/`qcName`, `Language`, `PlaceholderType`, `SmsTemplatesApi`, `CleanupRegistry`.
- Produces:
  - `class SmsTemplateBuilder extends Builder<CreateSmsTemplateRequest>`, with `constructor(runId: string)`. Its defaults:
    - `key` = `qcKey(runId)`
    - names: EN `qcName(runId,'sms')`, AR `qcName(runId,'رسالة')`
    - `supportedLanguages` = [EN, AR], `defaultLanguage` = EN
    - tokens: `[{ name: 'Name', type: PlaceholderType.Name, isRequired: true }]`
    - texts: EN `'Hello {Name}'`, AR `'مرحبا {Name}'`
    - `isPriority: false`, `isTargeted: false`, `changeNote: 'qc automation'`

    Its mutators: `withName(lang, name)`, `withText(lang, text)`, `withoutText(lang)`, `withTokens(tokens)`, `englishOnly()`.
  - `notification-fixtures.ts` exports `test` (extends shared-test) and `expect`. It has:
    - option `persona: Persona`, default `{ tenant: 'primary', role: 'admin' }`
    - `smsTemplates: SmsTemplatesApi` for the persona
    - `apiAs(p: Persona): Promise<SmsTemplatesApi>`
    - `arrange: { draftTemplate(b?: SmsTemplateBuilder): Promise<SmsTemplateDetail>; publishedTemplate(b?: SmsTemplateBuilder): Promise<SmsTemplateDetail>; builder(): SmsTemplateBuilder; track(id: string, key: string): void }` (`track` registers the same cleanup for a template a test created itself)

    `arrange` calls `create` (+ `get`, + `publish` with the read `version`), asserts each step with `toBeSuccess()`, and registers cleanup. Cleanup reads the template and retires every version whose status is published. A template that is only a draft gets no cleanup action and an annotation `{ type: 'cleanup-skipped', description: 'draft-only template <key>: no delete route' }`.
  - *Our call:* `arrange` never sets `isInheritable` or touches other templates, so nothing it makes reaches other tenants.

- [ ] **Step 1: Write the failing unit tests:**
  - `[local] builder: the default SMS template is valid against CreateSmsTemplateRequest`
  - `[local] builder: the default key matches the qc key format`
  - `[local] builder: englishOnly drops the Arabic name and text and supportedLanguages is [EN]`
  - `[local] builder: every text placeholder is declared in tokens` (scan `{X}` in the texts)
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement** the builder and `notification-fixtures.ts`.
- [ ] **Step 4: Run** the unit tests (PASS). Then add a temporary `[local] arrange: a published template is created and retired in cleanup` to `session-check.spec.ts`. Run it against dev. Expected: PASS, and the annotations show no `cleanup-failed`. Keep this check.
- [ ] **Step 5: Commit:** `feat(notification): SmsTemplateBuilder and arrange fixtures with retire-based cleanup`.

### Task 10: Web lane groundwork and the Phase 0 web check

**Files:**
- Modify: `tests/web-e2e/web-test.ts`
- Create:
  - `tests/web-e2e/pages/components/language-tabs.ts`, `confirm-dialog.ts`, `toast.ts`
  - `tests/web-e2e/pages/notification/sms/sms-templates-list-page.ts`, `sms-template-editor-page.ts`
  - `tests/notification/ntf-003-templates/sms/web-check.web.spec.ts` (`[local]`) — the `.web.spec.ts` suffix is what routes it to the web-e2e lane (playwright.config.ts), not its directory

**Interfaces:**
- Consumes: `storageStatePath`, `consoleFor`, `SmsTemplatesApi`, `arrange` (shared through the same fixture chain; `web-test.ts` extends `notification-fixtures.ts`'s fixtures, so web specs arrange through the API).
- Produces:
  - `web-test.ts` exports `test` and `expect`. The option `persona` defaults to `{ tenant: 'platform', role: 'admin' }`, because the web cases are written for the platform level. It overrides `baseURL` and `storageState` from the persona, and `smsTemplates` and `arrange` use the same persona.
  - `LanguageTabs`: `select(lang: 'English' | 'Arabic'): Promise<void>`, `selected(): Locator`
  - `ConfirmDialog`: `root: Locator`, `keepEditing()`, `discard()`, `saveAsDraft()`
  - `Toast`: `root: Locator`
  - `SmsTemplatesListPage`: `goto(): Promise<this>`, `openTemplate(name: string): Promise<SmsTemplateEditorPage>`
  - `SmsTemplateEditorPage` has:
    - `open(id: string, name: string): Promise<this>`: by deep link if the SPA has one, otherwise through the list
    - locators: `nameInput: Locator`, `messageInput: Locator`, `preview: Locator`, `partsWarning: Locator`, `formError: Locator`, `languageTabs: LanguageTabs`
    - actions: `saveAsDraft(): Promise<void>`, `publish(): Promise<void>`, `cancel(): Promise<ConfirmDialog>`
  - Page objects hold no `expect` (te-st-09).

- [ ] **Step 1: Map the SPA.** Open the platform console with `npx playwright codegen https://admin-console.dev-innovitics.com --load-storage=.auth/platform.admin.json` and walk Notifications › SMS › Templates › a template, then Create template. Record:
  - the editor route, and whether a deep link by id exists
  - role and label locators for each element above
  - which elements lack a stable role or label

  Elements with no stable locator go in a short list for FE (`data-testid` request) in the commit message; they don't block the task.
- [ ] **Step 2: Write the web check:** `[local] web: the platform admin opens an arranged SMS template in the editor`. It arranges a draft through `arrange.draftTemplate()`, opens it, and checks `await expect(editor.nameInput).toHaveValue(<the EN name>)`.
- [ ] **Step 3: Run** `npx playwright test --project=web-e2e-chromium web-check`. Expected: FAIL (page objects missing).
- [ ] **Step 4: Implement** `web-test.ts`, the components and the two pages, with locators from Step 1, by role or label first.
- [ ] **Step 5: Run** the web check. Expected: PASS.
- [ ] **Step 6: Phase 0 gate.** Run `npm run typecheck`, `npm run test:unit`, `npx playwright test --project=notification-api --project=web-e2e-chromium` and `npm run meta`. All must be green. Commit: `feat(web): persona fixture, SMS editor page objects, Phase 0 web check`.

---

## Phase 1: SMS Template Editor

Every spec in this phase:
- imports `test`/`expect` from `notification-fixtures.ts` (API) or `web-test.ts` (web)
- tags `{ tag: ['@regression', '@api' | '@web', ...] }`
- uses the exact title shown here
- adds `{ id, title }` to `tc-map.json` in the same commit

**Recording error codes the ADO cases mark "Unresolved":** the first run asserts the status and the `validationList` field the case names. Read the actual `errorCode` (or `failure.code`) from the result, then pin it **in the same task**:
- for a validation answer, add it to the matcher call (`toHaveValidationError('names', '<code>')`)
- for a business refusal, add it to `errorCatalogue` and assert with `toBeCatalogueError('<code>')`

Then add the observed codes as a comment on the ADO case through the Brain (`devops_add_work_item_comment`, as Mohamed), so the case's "Unresolved" note can be closed.

### Task 11: Template Editor [API], happy paths

**Files:** `tests/notification/ntf-003-templates/sms/sms-template-editor.api.spec.ts`, `tc-map.json`

- [ ] **Step 1: Write the tests** inside `test.describe('SMS Template Editor', …)`. Each test title is the full ADO title:
  - **22363** `SMS Template Editor || [API] Validate CreateSmsTemplate creates an own-level template with its first draft` (`@smoke`): create from the builder, then `toBeSuccess()`, `data.success === true`, and `data.id` is a uuid. Call `arrange.track(id, key)` straight after. `get(id)` shows `draftVersion !== null` and `isInherited === false`.
  - **22364** `… [API] Validate SaveSmsTemplateDraft saves the draft in place and does not publish` (`@smoke`): start from `arrange.publishedTemplate()`. Save a draft, read it, then save again from `draftFrom` with a changed EN text. Read again: `currentVersion` is unchanged, `draftVersion` is the same number as before the second save, and the draft's EN text equals the new text.
  - **22365** `… [API] Validate PublishSmsTemplate makes the draft the next current version`: start from a published template. Read it, save a draft, read it, publish with the new `version`, read it again. `currentVersion === before + 1`, `versions` has an entry with that number, and `draftVersion === null`.
  - **22373** `… [API] Validate the placeholder catalogue offers only Name, Date, Time, Phone, Reference, Amount and Link`: the set of `name`s across groups equals exactly `{Name, Date, Time, Phone, Reference, Amount, Link}`, and every placeholder has non-null `name`, `type`, `label` and `editorLength`.
- [ ] **Step 2: Run** `npx playwright test --project=notification-api sms-template-editor.api`. Expected: 4 passed. A failure here is a product finding or a schema problem: investigate it with superpowers:systematic-debugging, and don't loosen the assertion.
- [ ] **Step 3: Commit** with the 4 tc-map entries: `test(sms): Template Editor API happy paths`.

### Task 12: Template Editor [API], refusals

**Files:** the same spec file, `src/platform-testing/error-catalogue.ts`, `tc-map.json`

- [ ] **Step 1: Write the tests** (tag `@error-paths`). Each one starts from its own arranged template:
  - **22366** `… [API] Validate publishing with no draft is refused`: publish once (draft becomes current), read, then publish again with the fresh `version`. Expect a 400 or a 409, then pin the code. Afterwards, `currentVersion` is unchanged.
  - **18691** `… [API] Validate a draft save with an out-of-date If-Match token is refused with 409 and nothing changes`: read (token T1), save draft text A (200), then save text B with T1. Expect a 409 and pin the code with `toBeCatalogueError`. Reading again shows the draft text is still A.
  - **22368** `… [API] Validate a missing default-language name is refused`: save with `names` holding only the AR entry. Expect 400 and `toHaveValidationError('names', <pinned>)`.
  - **22369** `… [API] Validate a name over 100 characters is refused, and exactly 100 characters is accepted`: an EN name of `'x'.repeat(101)` gets 400 with `names` named, and `version` is unchanged afterwards. Then `'x'.repeat(100)` with the same token gets 200. *Our call:* the boundary names are not `qc-`-prefixed. The template's key is, which keeps it traceable.
  - **22367** `… [API] Validate an undeclared placeholder in the text is refused and named`: `tokens: []` with EN text `'Hello {Name}, your code is ready.'`. Expect 400, and some `validationList` entry's `fieldName` or `validationMessage` refers to `Name`. Assert on `fieldName`/`errorCode` once they are pinned. Until then, the "names it" check reads `validationMessage` for the token `Name` only, because that token is the variable part the case asks for.
  - **22372** `… [API] Validate a text longer than one part returns a warning and the draft is saved`: EN text `'A'.repeat(161)`. Expect 200 with `warnings.length === 1`, and that warning's `code`, `field` and `message` all non-null; pin the `code`. Reading again shows the draft's EN text equals the 161 chars.
  - **22370** `… [API] Validate draftLanguagesMissingText lists Arabic when only English text is saved, and publishing is refused`: save with EN text only. Reading again shows `draftLanguagesMissingText` contains `Language.Arabic`. Publishing then gets 400 with a validation entry; pin it.
- [ ] **Step 2: Run** them. Pin each code observed (see the Phase 1 preamble), then re-run. Expected: 7 passed.
- [ ] **Step 3: Comment the codes** on the ADO cases 22366, 18691, 22368, 22369, 22367, 22372 and 22370.
- [ ] **Step 4: Commit:** `test(sms): Template Editor API refusals; pin Notification error codes`.

### Task 13: Template Editor [API], inherited and system templates

**Files:** the same spec file, `tc-map.json`

- [ ] **Step 1: Write the tests:**
  - **22371** `… [API] Validate saving an inherited template is refused` (`@error-paths`), as the tenant-a admin:
    - Find a template with `isInherited === true` by listing up to 5 pages of 50. If there is none, `test.skip(true, 'no inherited SMS template on tenant-a')`. Skipping is explicit and shows in the report.
    - Read it, then save with changed EN text.
    - Expect non-2xx and `failure?.success === false` or a validation entry. Pin the status and code.
    - Reading again shows `version` and the texts unchanged.
  - **22374** `… [API] Validate a tenant replaces an inherited system template with its own copy`, tagged **`@shared-state`**: it changes which template tenant-a effectively uses, and the copy can't be deleted. Find an inherited template with `isSystem === true`, then call `replaceSystem` with its `mandatoryTokens` as required tokens. Check:
    - `toBeSuccess()`
    - `data.id !== systemId`
    - reading the new id shows `isInherited === false` and `mandatoryTokens` holding the same names
- [ ] **Step 2: Run** `npx playwright test --project=notification-api -g "inherited"`. Expected: 22371 passes (or is skipped with the reason), and 22374 is **not run** because the project excludes it. Run 22374 once by hand only if Mohamed approves, with a project override (`--grep-invert "@quarantined"`); otherwise leave it written and excluded (spec §8).
- [ ] **Step 3: Commit:** `test(sms): Template Editor API inherited and system template cases`.

### Task 14: Template Editor web, editing journeys

**Files:** `tests/notification/ntf-003-templates/sms/sms-template-editor.web.spec.ts`, `tc-map.json`

Every test uses the platform persona (the default), arranges through `arrange`, acts through the page, and cross-checks through `smsTemplates`.

- [ ] **Step 1: Write the tests** (`@web`):
  - **14827** `SMS Template Editor || Validate Save as draft does not publish` (`@smoke`): start from a published template, noting `currentVersion` as `v`. Open it, change the message, save as draft. `Toast.root` is visible, and the API read shows `currentVersion === v` and `draftVersion !== null`.
  - **18561** `SMS Template Editor || Validate saving again updates the same single draft`: start from a published template. Change the message to A and save, then to B and save. The API read shows a single `draftVersion`, the same number after both saves, and the draft text is B. The number of published entries in `versions` is the same as before the saves.
  - **14828** `SMS Template Editor || Validate Cancel discards changes`: save a draft with "Version A" through the UI. Type "Version B", cancel, and discard in the dialog. Reopen: `messageInput` has the value "Version A". The API shows the draft text is "Version A".
  - **14819** `SMS Template Editor || Validate switching languages keeps unsaved work`: type unsaved EN text, select Arabic, then select English. `messageInput` has the typed EN text.
  - **14818** `SMS Template Editor || Validate the language selector swaps the editor and the preview`: write EN text, select Arabic, and write a different AR text. `messageInput` and `preview` contain the AR text and do not contain the EN text. **If the SPA has no preview element** (spec: preview "not built" in other cases), stop and report to Mohamed rather than drop the preview assertion.
- [ ] **Step 2: Run** `npx playwright test --project=web-e2e-chromium sms-template-editor.web`. Expected: 5 passed.
- [ ] **Step 3: Commit:** `test(sms): Template Editor web editing journeys`.

### Task 15: Template Editor web, validation and system template

**Files:** the same web spec file, `tc-map.json`

- [ ] **Step 1: Write the tests** (`@web @error-paths` for the refusals):
  - **18558** `SMS Template Editor || Validate the template name has at most 100 characters`: a 100-char name saved as draft is accepted; the API's EN `names` entry equals it. Then a 101-char name gives a visible `formError`, and the API name is still the 100-char one.
  - **18557** `SMS Template Editor || Validate the SMS text is required in each language before publishing`: start from a builder with `englishOnly()` texts but both languages supported. Save as draft (accepted), then publish. `formError` (or `Toast.root`) is visible and contains `Arabic`, and the API shows `currentVersion` unchanged.
  - **18556** `SMS Template Editor || Validate a text longer than one part warns on save and the draft is still saved`: type 161 `A`s and save as draft. `partsWarning` is visible and contains `2`. Reopen: `messageInput` has the 161 chars.
  - **18562** `SMS Template Editor || Validate the platform can edit a system template's text`, tagged **`@shared-state`**: it saves a draft on a shared system template. Open the first platform template with `isSystem === true`, change the text, and save as draft. The toast is visible, and the API's draft text equals the change. It is excluded from regular runs.
- [ ] **Step 2: Run** them. Expected: 3 passed (18562 excluded).
- [ ] **Step 3: Commit:** `test(sms): Template Editor web validation and system template cases`.

### Task 16: Phase 1 close-out

- [ ] **Step 1: Full run:** `npm run typecheck && npm run test:unit && npx playwright test --project=notification-api --project=web-e2e-chromium && npm run meta`. Expected: all green, with only 22374 and 18562 excluded (and 22371 skipped, with its reason, if dev has no inherited template).
- [ ] **Step 2: Check traceability:** `tc-map.json` holds exactly the 22 automated case ids and titles (13 API + 9 web; 22374 and 18562 count, because they are written), and its `refreshed` date is updated.
- [ ] **Step 3: Leak check:**
  - `git grep -nIi -e "$env:QC_PWD_TENANT_A_ADMIN" -e "__Host-" -e "QC_PWD_.*=" -- . ':!docs'` finds no secret values. The cookie *name* may appear in `session.ts` comments.
  - `git status` shows no `.auth/`, `reports/` or `test-results/`.
- [ ] **Step 4: Report** to Mohamed:
  - pass/fail per case
  - the error codes pinned
  - the FE `data-testid` list
  - whether the `__Host-` cookie fallback was needed
  - the follow-up plan scope (rest of Phase 1)
- [ ] **Step 5: Commit:** `chore(sms): Phase 1 Template Editor slice complete; tc-map refreshed`.

---

## Phase 1 results (closed 2026-12-13)

Full run on dev: 26 passed, 5 skipped, 0 failed (notification-api + web-e2e-chromium). `tc-map.json` holds the 22 case ids.

**Skipped, by design:**
- 22368, 22370: `test.fixme`, product bugs (dev answers 200 where the cases expect 400).
- 22371: dev has no inherited SMS template (platform or tenant-a).
- `[local] 18558` refusal-message check: `test.fixme`; the name field has `maxlength=100`, so the message never shows.
- `dev-enum-values` retire-field probe: runs only with `QC_PROBES=1`.

**Excluded (`@shared-state`):** 22374, 18562. Dev has no system SMS template either.

**Pinned codes:** 22366 `SmsTemplateNoDraft` (409), 18691 `ConcurrencyConflict` (409), 22369 `names[0].name` + `PredicateValidator` (400), 22372 warning `TextOverOnePart`. 22367 has no code: 400 with the token named only in `responseMessage`.

**Web findings:** the toast is an Ant notification with `role="status"`. The name and message fields now have accessible names (role locators, locator debt cleared). The Preview card and `.ant-form-item-explain-error` still have no testid. The publish refusal for a missing language shows only on that language's tab (`role="alert"`), with no feedback on the other tab.

**Contract:** admin-v1 gained SMS template `DELETE` and bulk routes (2026-12-13). Cleanup still retires; switching it to delete is a follow-up.

**Follow-up scope:** the rest of Phase 1 (`SMS Template Model`, `Versioning`, `Publish and Retire` [API], non-Ready editor web cases), and TC 22375 after its reword.
