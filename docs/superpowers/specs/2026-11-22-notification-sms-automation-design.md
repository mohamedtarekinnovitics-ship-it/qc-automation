# Notification SMS Automation: Design

**Date:** 2026-11-22
**Author:** Mohamed Tarek (QC), drafted with Claude
**Status:** Draft for approval
**Repo:** `qc-automation` (Playwright Test, TypeScript)
**Azure DevOps:** project `Core-Services`, area `Core-Services\NTF`

---

## 1. Intent

Automate the Notification service's **SMS scope** in `qc-automation`, on the **API and web layers in parallel**.

This is the first service automated in the repo, so it also builds the shared groundwork every later Core-Services
service will reuse: run settings, test accounts, sign-in, the platform-testing toolkit, fixtures and generated clients.
All of these are placeholders today.

**Why SMS first:** it is the most built-out Notification area. Stories 9336 (author the SMS template) and 14257 (live
part count) are *Ready For Testing*, and the Gateway Swagger now carries typed Notification responses (task 23537,
closed 2026-11-19).

## 2. Goals, non-goals, anti-goals

**Goals**
- A working, standards-following groundwork that the API and web lanes share.
- Phase 1: automate the SMS **Template Editor** slice on both layers (the scope is in section 8).
- Each automated test maps 1:1 to an Azure DevOps test case by its exact title, and passes the `meta` tc-map check.
- Tests run in parallel against dev without colliding with each other or with people using dev.

**Non-goals (for now)**
- `Pending ||` test cases (not built, or waiting on a contract or event schema): about 60 SMS cases.
- SMS Handoff, Part Count at send time, Seeding: there is no contract or SMS gateway sandbox.
- Pipelines and CI wiring (te-st-03 variable groups, smoke-after-deploy). This design only keeps them possible.
- Other channels (Email, Push, In-App, WhatsApp) and other services.
- gRPC.

**Anti-goals: failure even if the tests technically work**
- **Breaking dev for others.** A test that changes shared state (channel sharing, Default/Failover, system templates,
  inherited items) and leaves it changed.
- **Leaking credentials.** A password or storage state in git, a report, a trace or a log.
- **Untraceable tests.** A test whose name isn't a test-case title, which makes the results useless as evidence.
- **Brittle tests that pass by being loose.** Hand-cast JSON, asserting `responseMessage` text, raw JSON navigation.

## 3. What we learned about the system (verified 2026-11-22)

| Fact | Detail |
|---|---|
| Console hosts | platform `https://admin-console.dev-innovitics.com` · tenant A `https://tenant-a-admin.dev-innovitics.com` · tenant B `https://tenant-b-admin.dev-innovitics.com` |
| Same host for API and web | Each host serves the SPA *and* `/api/admin/v1/*`. The web sign-in page is `/login`. |
| Contract | `/openapi/admin-v1.yaml` (OpenAPI 3.0.3, ~1.5 MB). It is the same document on every host, except for `servers`. It has 206 Notification routes, including every SMS route the test cases name. |
| Auth model | **A cookie-BFF session, not a bearer token.** Signing in at `/login` sets an HttpOnly, host-bound cookie (`__Host-admin-console` / `__Host-tenant-admin-console`). Bearer tokens are refused (empty `400`). |
| CSRF | The spec says **writes** need `X-CSRF: 1` and the host's own `Origin` (otherwise empty `403`). **Observed live:** `GET /bff/user` also answers `401` without `X-CSRF: 1` and `200` with it. *Our call:* the session sends `X-CSRF: 1` + `Origin` on **every** request, and the setup probe always sends them, so a `401` there means "no session", never "missing header". |
| Sign-in method | Password only. `/connect/authorize` lists `methods: [Password]`, and there is no MFA on these accounts. |
| Envelope | `BaseResponse`: `responseCode` mirrors the HTTP status, a refusal carries `responseData.code`, `responseMessage` is localized per `Accept-Language`, `validationList` holds field errors on `400`. Gateway refusals (`401/403/429/502/504`) have empty bodies. Every response carries `X-Correlation-Id`. |
| Accounts | `identity-admin@innovitics.com` (platform), `admin@tenant-a.dev-innovitics.com`, `admin@tenant-b.dev-innovitics.com`. All three sign in, and `sms-template-placeholders/catalogue` and `sms-templates/list` return `200`. |
| **Request schemas** | **Every SMS request body is untyped** in the Gateway spec (`type: object` plus a note naming the Core.Notification command, e.g. `CreateSmsTemplateCommand`). Responses are typed. `QueryOptions` exists as a component but nothing references it. |
| No template delete | SMS templates can be created, drafted, published, retired and replaced, but there is **no DELETE**. Routing rules: `DELETE /sms-routing-rules/{id}` (permanent). Provider instances: `DELETE /sms-provider-instances/{id}` works **only on a disabled instance**, so they are disabled first, then deleted. |

## 4. Constraints

- **Brain standards apply** (te-st-01 … te-st-34). Where this design departs from them, section 7 lists it.
- **One run targets one environment**: `dev`, via `QC_TARGET_ENV` (te-st-03). Production is unreachable by construction.
- **Data policy, decided:** *own data only.* A test changes only what it created. Cases that need shared state are
  tagged `@shared-state` and excluded from the regular runs until there is an isolated QC tenant or a quiet time slot.
- **Secrets:** passwords never go in any file in the repo, gitignored or not (te-st-32 #32-05, anti-pattern 2). Locally
  they come from environment variables; in CI from the `Qc-Dev` variable group (later).
- **Names:** test name = the Azure DevOps test-case title, verbatim (te-st-06 #06-01, te-st-01 #01-07).
- **Exact pinned versions** and `npm ci` (te-st-01 #01-06). New dependencies are pinned the same way.

## 5. Approaches considered

| | Approach | Trade-off | |
|---|---|---|---|
| A | API first, web later | Cheapest and most stable, and it builds the clients the web lane reuses. Nothing on screen is covered yet. | |
| B | Web first | Covers the most cases, since most SMS cases are screen-level. Slower and more fragile, and it needs page objects and sign-in before any test runs. | |
| **C** | **API and web in parallel** | Most coverage soonest per feature. Both halves of the groundwork are needed up front, so the first result arrives later. | **Picked by Mohamed** |

**How C is kept affordable:** both lanes share **one sign-in** (one storage state per account) and **one data
layer** (builders over the generated API clients). Web tests arrange their data through the API, and only the journey
under test goes through the screen (te-st-34 #34-05).

## 6. Design

### 6.1 Folder layout (te-st-01, te-st-09, te-st-31)

```
config/
  qc.json                      # base: shared, non-secret
  qc.dev.json                  # dev: console hosts, tenants by purpose, OpenAPI path
src/
  platform-testing/            # te-st-04 SDK (@qc/platform-testing)
    index.ts                   # public surface
    session.ts                 # console session: storage state -> APIRequestContext (+X-CSRF, Origin)
    api-result.ts              # ApiResult<T>, Envelope<T> (be-lib-33 fields only)
    assertions.ts              # expect.extend: toBeSuccess, toBeCatalogueError, toHaveValidationError
    error-catalogue.ts         # Notification error codes -> expected HTTP status
    correlation.ts             # auto fixture: X-Correlation-Id evidence on failure
    builder.ts                 # Builder<T> base
    clients.ts                 # binds orval clients to a session
    test.ts                    # SDK test object (worker/test fixtures)
  shared/
    config/qc-run-settings.ts  # te-st-03: layered + strict Zod, consoles, tenants, password env vars
    config/global-setup.ts     # run metadata (env, runId, seed, ...)
    test-users/catalogue.ts    # te-st-32: (tenant purpose, role, purpose) -> account; no passwords
    data/synthetic.ts          # faker, seeded per worker; qc-{runId} keys
    fixtures/shared-test.ts    # te-st-34: settings, accounts, sessions, cleanup registry
generated/
  notification/                # orval output: client + strict Zod (committed, never hand-edited)
  openapi/admin-v1.yaml        # committed spec snapshot + hash (te-st-07 #07-09)
tests/
  notification/                # project notification-api (and the .web.spec.ts files below)
    support/                   # notification-fixtures.ts (service fixture file, binds Notification
                                # clients), sms-templates-api.ts, sms-template-builder.ts,
                                # sms-template-request-schemas.ts, pinned-dev-enums.ts,
                                # openapi-spec-diff.ts, openapi-spec-normalize.ts
    _checks/                   # infra/proof checks, not ADO test cases: admin-v1-contract-drift,
                                # dev-enum-values, console-session-reads-placeholder-catalogue,
                                # sms-template-arrange-cleanup (*.check.spec.ts)
    ntf-001-accepting-a-send/
    ntf-002-providers-routing/
    ntf-003-templates/
      sms/                     # real test cases: <ado-feature-slug>.api.spec.ts / .web.spec.ts
                                # (e.g. sms-template-editor.api.spec.ts, sms-template-editor.web.spec.ts)
    ntf-004-scheduling-rules/
    ntf-005-delivery-record/
    ntf-006-live-notifications/
  web-e2e/
    auth.setup.ts              # signs in each catalogue account -> .auth/{tenant}.{role}.json
    web-test.ts                # persona option -> baseURL + storageState
    pages/notification/sms/    # SmsTemplatesListPage, SmsTemplateEditorPage, ...
    pages/components/          # DataGrid, ConfirmDialog, Toast, LanguageTabs, ...
    support/
  meta/tc-map.spec.ts
tc-map.json                    # refreshed from ADO: id + title of every automated case
```

A web spec lives beside its API sibling under `tests/notification/<epic>/<area>/`; `playwright.config.ts`
routes each to its lane (`notification-api` vs. the `web-e2e-*` projects) by the `.api.spec.ts` /
`.web.spec.ts` suffix, not by directory (`tests/web-e2e` stays the home for `auth.setup.ts`, `web-test.ts`
and page objects).

### 6.2 Settings (te-st-03)

`config/qc.dev.json` gets (non-secret):

```jsonc
{
  "openApiPath": "/openapi/admin-v1.yaml",
  "consoles": {
    "platform": { "baseUrl": "https://admin-console.dev-innovitics.com" },
    "tenants": [
      { "slug": "tenant-a", "purpose": "primary",          "baseUrl": "https://tenant-a-admin.dev-innovitics.com" },
      { "slug": "tenant-b", "purpose": "isolationPartner", "baseUrl": "https://tenant-b-admin.dev-innovitics.com" }
    ]
  }
}
```

- The strict Zod schema validates this when the config loads, together with the **password environment variables**
  each catalogue account needs. Missing values fail the run in one message that names every missing key.
- Passwords: `QC_PWD_PLATFORM_ADMIN`, `QC_PWD_TENANT_A_ADMIN`, `QC_PWD_TENANT_B_ADMIN` (te-st-32's proposed
  `QC_PWD_<KEY>` shape). Locally, Mohamed sets these as Windows user environment variables or through a secret store.
  They are never put in a file in the repo.
- `gatewayBaseUrl` is replaced by `consoles`. On this platform the console host *is* the gateway, and which host you
  call decides the tenant.
- Tests select a tenant **by purpose** (`primary`, `isolationPartner`), never by slug.

### 6.3 Accounts (te-st-32)

`src/shared/test-users/catalogue.ts` lists three entries: `(platform, admin, primary)`,
`(primary, admin, primary)`, `(isolationPartner, admin, primary)`. Each entry has its email, its persona line, the name
of its password environment variable, and `mfa: false`. The file holds no passwords.

### 6.4 Sign-in and sessions: one model for both lanes (te-st-11, adapted te-st-04)

1. **Setup project `auth-setup`** (`tests/web-e2e/auth.setup.ts`) signs each catalogue account in **once per run**:
   it opens `/login`, fills `email` and `password`, and waits for the session cookie.
2. A **probe** (te-st-11 #11-09): `GET /bff/user` with `X-CSRF: 1` must return `200` for the expected account. If
   not, setup stops with one clear message.
3. It saves the session to **`.auth/{tenant}.{role}.json`** (gitignored; never attached or published; local copies
   expire after one day).
4. **Web lane:** the spec declares `test.use({ persona: { tenant: 'primary', role: 'admin' } })`, and `web-test.ts`
   derives `baseURL` and `storageState` from it.
5. **API lane:** the SDK's `session.ts` builds an `APIRequestContext` from the **same storage state**, with
   `baseURL` set to the console host and `extraHTTPHeaders: { 'X-CSRF': '1', Origin: <host> }`. Generated clients are
   bound to that context. Sessions are created per worker and are immutable.
6. Both the API project and the web projects **depend on `auth-setup`**.

The setup project is a sign-in step, not an auth test. Real auth journeys (lockout, MFA…) are out of scope.

### 6.5 Generated clients and the request-schema gap (te-st-07)

- **orval** generates clients and **strict Zod response schemas** from the committed snapshot
  `generated/openapi/admin-v1.yaml`, filtered to the Notification tags. Strictness is on (`strictResponses`).
- The `_checks/admin-v1-contract-drift.check.spec.ts` drift test re-downloads the spec from dev, compares its hash
  with the committed one, and shows the diff.
- **Gap:** all SMS request bodies are `type: object`. Interim plan:
  - Hand-written **request** Zod schemas go in `tests/notification/support/sms-template-request-schemas.ts`, one per command, taken from
    the Core.Notification command shapes (from its own Swagger or source) and confirmed against dev. Each one carries
    a comment: `// interim: Gateway spec request untyped, see ADO <task>`.
  - *Our call (source):* QC has no confirmed access to Core.Notification's own Swagger or source. If it can't be
    reached, each schema is derived from the command name, the test case steps and the documented validation
    responses, then checked against dev. The comment then says `derived, not from contract`. Only fields we actually
    send get a schema, which keeps the guessing small.
  - Builders type their output with these schemas, so a wrong field fails at build time, not at random.
  - **A backend task is raised** (as for 23537) asking the Gateway spec to type the Notification request bodies. When
    that lands, the hand-written schemas are deleted and orval's generated ones are used instead.

### 6.6 platform-testing SDK (te-st-04, v0.2 contract with one adaptation)

What's implemented is the te-st-04 surface the SMS tests need, and no more:
- `ApiResult<T>`: `httpStatus`, `envelope`, `data` (parsed with the generated Zod schema), `correlationId`.
- Matchers: `toBeSuccess` (the HTTP status must equal `responseCode`; `responseCode` 0 fails),
  `toBeCatalogueError(code)` (matches `responseData.code` and its expected HTTP status; an unknown code fails fast),
  `toHaveValidationError(field, code?)`.
- Error catalogue: the Notification codes the SMS cases name (e.g. `SmsProviderInstanceFieldsInvalid`, stale-save
  `409`, …), filled in from the spec's documented responses.
- The correlation fixture runs automatically and attaches `X-Correlation-Id` evidence to a failed test.
- **Adaptation:** te-st-04's `AuthTokenProvider` (bearer, token cache) is replaced by **`ConsoleSession`**
  (storage state + CSRF/Origin headers), because this gateway refuses bearer tokens. Tenant selection still happens
  only through who is signed in (the host + session); there is no tenant header (te-st-04 #04-06 holds).
- Gateway refusals with empty bodies (`401/403/429/502/504`) are asserted through a `toBeGatewayRefusal(status)`
  matcher, because there is no envelope to read.

### 6.7 Test data and cleanup (te-st-02)

- **Builders** (`SmsTemplateBuilder`, later `SmsRoutingRuleBuilder` and `SmsProviderInstanceBuilder`) are valid by
  default and have `with*` mutators.
- **Unique keys:** every template key and name carries `qc-{runId}-{guid8}`, e.g. `qc.r7f3a.k9x2…`. The template key
  must fit the key format rules; the builder enforces this.
- **Faker** is seeded per worker from the run seed, which is stamped into the run metadata.
- **Cleanup layer 1** (a fixture, run after `use()`, in reverse order):
  - routing rules → `DELETE`
  - provider instances → `disable`, then `DELETE`
  - templates → **retire every published version**, because templates can't be deleted
- **Cleanup layer 2** (janitor, later): a `[local]` script that retires or deletes `qc-`-marked data older than 72 h.
  Templates will still pile up as retired `qc-` rows, which is an accepted cost. If list or paging tests ever suffer
  from it, they filter by the run's own prefix.
- Read-only shared data (the placeholder catalogue, system templates) is only read, never changed.

### 6.8 Tags and projects (te-st-01 #01-05, #01-10)

- Cadence: `@regression` on everything at first. `@smoke` goes on 2–3 quick happy paths (create template, save
  draft, list).
- Facets: `@api`, `@web`, `@tenant-isolation`, `@error-paths`, **`@shared-state`**.
- Projects:
  - `auth-setup`
  - `notification-api` (`tests/notification`, depends on `auth-setup`)
  - the existing `web-e2e-*` projects (`dependencies: ['auth-setup']`)
  - `smoke`, `quarantine`, `meta`
- **`@shared-state` is excluded** from `notification-api`, `web-e2e-*` and `smoke` via `grepInvert`. Running those
  cases needs a later, explicit opt-in project.
- Phase 1 runs the web lane in **Chromium only**. Firefox and WebKit are already in the config and get switched on
  once the suite is stable.

### 6.9 Naming and traceability (te-st-06 #06-01, te-st-22)

- Each test (or the describe holding a row table) is titled with the **exact ADO title**,
  e.g. `SMS Template Editor || [API] Validate CreateSmsTemplate creates an own-level template with its first draft`.
- The group before `||` becomes the `describe`/folder.
- `tc-map.json` is refreshed from ADO (id + title) for every case being automated. The `meta` project enforces it.
- A test with no case starts with `[local]` and gives a reason.
- Associating automated tests with test points (te-st-22 #22-04) is a later step, not part of phase 1.

### 6.10 Web lane (te-st-09, te-st-10, te-st-34)

- Page objects hold only locators and actions, with no `expect` inside. Navigation methods return the next page object.
- Components: `LanguageTabs` (EN/AR), `ConfirmDialog`, `Toast`, `DataGrid`, `StatusToggle`.
- Locators prefer role and label. If the SPA lacks stable roles, we ask FE for `data-testid` (listed as a dependency,
  not a blocker).
- Arrange through the API (builders), act through the page, assert web-first.
- Arabic (RTL) message cases run with an Arabic locale context (`Accept-Language: ar` + the app's language switch). They
  assert the visible message against the copy in the test case's expected result. This is the one place where message
  text is the subject.

## 7. Departures from Brain standards (to report back to the Brain owners)

| Standard | Says | What we do | Why |
|---|---|---|---|
| te-st-04 (#04-07, AuthTokenProvider) | Bearer tokens, cached per principal | Cookie-BFF `ConsoleSession` from storage state | The gateway refuses bearer tokens on `/api/admin/v1/*` |
| te-st-03 #03-05 | `gatewayBaseUrl` + `portalBaseUrlTemplate` | `consoles.platform` + `consoles.tenants[]` with per-host `baseUrl` | Each console is its own host; the host decides the tenant |
| te-st-02 #02-03, te-st-32 #32-09 | Tests run only in provisioned **QC** tenants | Run in shared dev `tenant-a` / `tenant-b`, own data only, `@shared-state` excluded | No QC tenant exists yet; option A decided |
| te-st-32 #32-03/04 | `qc.<role>.<purpose>@…` accounts created by a script | Existing hand-made admin accounts | No provisioning script yet; replace when one exists |
| te-st-07 #07-03 | Request/response types generated, never hand-written | Hand-written **request** schemas, interim | Gateway spec request bodies untyped; backend task raised |
| te-st-02 #02-06 | Teardown deletes what the test created | Templates are **retired**, not deleted (rules and instances are deleted) | No delete route for SMS templates |

## 8. Phases

**Phase 0: groundwork** (both lanes)
Settings, catalogue, `auth-setup` + probe, SDK (session, ApiResult, matchers, correlation, builder base), orval config
and generated Notification client, contract drift check, shared fixtures, `web-test.ts` persona, the first page objects
and components. Done when one `[local]` API check and one `[local]` web check run green against dev, and `tsc` and
`meta` pass.

**Phase 1: SMS Template Editor slice**
- *API:*
  - `SMS Template Editor || [API] …`: create, save draft, publish, no-draft refusal, stale `If-Match` → 409, name
    required / 100-char boundary, undeclared placeholder, over-one-part warning, missing Arabic text blocks publish,
    placeholder catalogue, inherited template save refused, replace system template
  - `SMS Template Model || [API] …`: the non-Pending ones
  - `SMS Template Versioning || [API] …`
  - `SMS Template Publish and Retire || [API] …`
- *Web:* the **Ready** `SMS Template Editor || …` cases (save as draft, Cancel discards, language switch keeps work,
  name ≤ 100, text required per language before publishing, saving again updates the same draft, platform edits a
  system template, over-one-part warning on save). Then the remaining non-Pending editor cases.

**Phase 2:** SMS Template Inheritance & Catalogue (API + web). Some of these are `@shared-state`.
**Phase 3:** SMS Routing Rules (API + web). Default/Failover-touching cases are `@shared-state`.
**Phase 4:** Provider Instance Setup/Lifecycle (SMS), Parked Items (SMS).

Each phase starts by re-reading its test cases' steps in ADO, because titles alone aren't the spec.

*Our calls on phases:*
- A phase is **done** when all its non-`@shared-state` cases pass. Its `@shared-state` cases are written and tagged,
  but they stay excluded until the isolated tenant exists; they don't hold the phase open.
- The account catalogue starts admin-only and **grows per phase**, when a re-read case needs another role or a
  dedicated or worker-pool account (te-st-32 #32-02/#32-08).
- The existing `web-e2e-setup` project is **renamed `auth-setup`**, because the API lane depends on it too. Every
  `dependencies` array is updated in the same change; the tc-map exemption (`*-setup`) still covers it.
- **Risk to check first in phase 0:** reusing a browser storage state with `__Host-` cookies in a
  `request.newContext()`. If the API context doesn't send the cookie, the session is read from the state file and
  sent as an explicit `Cookie` header instead.
- Arabic cases set **both** the context locale (`ar`, for the first load) **and** the in-app language switch, which is
  what the signed-in app actually reads.

## 9. Decisions after review (Mohamed, 2026-11-22)

- **TC 22375:** Mohamed rewords the title and steps in ADO to match the contract (no session → `401`; a Bearer token →
  empty `400`). It is automated under the new title once ADO is updated.
- **Brain contract changes (te-st-03, te-st-04):** build to this design's shape now. Section 7 goes to the Brain owners
  as a proposed amendment, in parallel. If they ask for a different shape, we adjust then.
- **Password:** keep the current password for now. It is read only from the `QC_PWD_*` environment variables and never
  written to a file. Rotate it when provisioned QC accounts exist.

## 10. Known issues to raise

1. **TC 22375** `SMS Template Editor || [API] Validate a request without a Bearer token is refused with 401`. Under
   the contract, *no session* gives `401` and *a Bearer token* gives empty `400`. The title and steps need rewording
   before automation.
2. **Gateway spec request bodies untyped** for all Notification commands. Raise a backend task.
3. **te-st-04 / te-st-03 don't fit the cookie-BFF console model.** Report this to the Brain owners with section 7.
4. **No QC tenant or provisioned QC accounts on dev.** Ask the dev/Identity owners; this is what unblocks the
   `@shared-state` cases.
5. **The shared password (value deliberately not recorded)** was shared in chat; rotate it once automation accounts exist.

## 11. Left to the builder

- Exact orval configuration (tag filter, output mode, Zod strict flags), as long as the output is strict and committed.
- Internal SDK file split and helper names beyond the te-st-04 public surface.
- Page-object locator choices, following te-st-10.
- Which 2–3 cases get `@smoke`.
- How the drift check's diff is presented.
