# Mini CRM — Customer List Integration

## 1. Purpose

Task 13 connects the existing CustomersPage to the shared asynchronous CustomerService implemented in Task 12. The design, routes, authentication provider and customer record model are reused. The baseline is main commit `0dc2eec0ab550c08b521438c0fc5aac56d3f986a`.

Related requirements: FR-02, FR-03, FR-04, NFR-02, NFR-03, NFR-05 and NFR-06. This is a mock frontend list integration, not production API completion.

## 2. Architecture

| File | Responsibility |
| --- | --- |
| `customer-list-loader.ts` | Start a request, map results and errors, ignore results after cleanup |
| `useCustomers.ts` | Read the current mock actor; manage request identity, loading state and retry |
| `CustomersPage.tsx` | Bind the existing query controls, table and pagination to service results |
| `preview/PreviewScreen.tsx` | Connect the customer route to CustomersPage and preserve preview scenarios |
| `tests/customer-list-loader.test.mjs` | Eight independent request lifecycle tests |

The page calls the hook with a CustomerListQuery. The hook uses the existing useAuth and shared customerService. The loader accepts a reader implementing getCustomers; it does not access fixtures. The table renders returned items without filtering or slicing them again. No new service instance is created in a component.

## 3. Query and request lifecycle

The existing search, archival filter, date sort and pagination controls are forwarded to the service. The list keeps six records per page to preserve the existing interface; the service's default of 20 is unchanged. Search, filter and sort changes reset the requested page to one. An omitted archival filter includes both active and archived records. The provisional sortOrder query is mock-only (OD-08).

Each request is identified by the actor, query, empty-preview flag and retry attempt. The hook derives loading when no completed result matches the current request. Effect cleanup marks the previous request inactive; its eventual success or error is ignored. Request identity also prevents an old result from being rendered for a new query. Retrying starts a new request with the same query. No artificial network delay is introduced. This is logical cancellation only, not HTTP abortion.

The service owns filtering, ordering, pagination and response metadata. An out-of-range page with matching records displays a first-page recovery action. Zero matches display the existing empty state and zero count. Debouncing, refined query state management and boundary tests are planned for Task 14; basic query forwarding is implemented here to avoid double filtering or fetching all customers.

## 4. UI states and preview compatibility

| State | Behavior |
| --- | --- |
| Loading | Existing skeleton, with accessible status label |
| Success | Existing table renders returned records and pagination metadata |
| Empty | Existing Empty component; filtered searches use the no-match message |
| Error | Safe Turkish message and a retry button; no stale table shown |
| Forced loading/error | Existing PreviewScreen behavior is preserved |
| Forced empty | Successful empty result without calling or mutating the store |

The current service resolves quickly; a normal loading state may not be visible long enough to observe. Forced preview scenarios demonstrate the visual states but do not inject an actual service rejection. Loader tests cover service rejection separately.

## 5. Integration and security boundaries

Both active mock roles can read the list. Route guards and the auth context remain unchanged. The mock service checks the supplied actor, but the future backend must establish identity and enforce access independently. Known mock authentication/authorization error messages may be displayed; unexpected error details are replaced with a generic message. No tokens, HTTP requests, backend authorization or database persistence are added.

Only the list uses the shared runtime customer service in Task 13. Customer detail, edit, creation, dashboard and quotation-dependent views still use existing preview data or interactions. No UI mutation is enabled. Before enabling writes, integrate all affected readers with the shared runtime source or suitable refresh logic. Business data is lost on full reload.

## 6. Verification

From `frontend/` with Node.js 24 LTS:

```bash
node --test tests/customer-service.test.mjs tests/customer-list-loader.test.mjs
npm run format
npm run format:check
npm run lint
npm run build
npm run dev
```

For Node.js 22.12–22.17, add `--experimental-strip-types` to the Node test command. Type stripping is not type checking.

### Preparation checks

- 8/8 new loader tests passed in Node.js 22.16.0 with type stripping. The 24 previously supplied service tests also passed in the same isolated run (32/32 total); those previous tests were recovered from the Task 12 delivery archive, not the exact post-format test blob on main.
- Isolated strict TypeScript 5.8.3 check of the service, loader and hook passed with minimal React and useAuth type declarations; this is not a check against the installed React types or a full project build.
- At preparation time, full-project and browser checks were pending. The subsequent developer-reported results are documented below. No CI or independent browser results were available at review time.

### Local verification results

**Status:** Completed — all reported local checks passed.

**Report date:** 8 December 2026.

**Reviewed implementation commit:** `d850e5a632b69a448ed3363340750b06f972b6fc` (`feature/customer-list-binding`), based on `main` commit `0dc2eec0ab550c08b521438c0fc5aac56d3f986a`.

**Tested revision:** Task 13 implementation as reported by the developer. The exact locally tested SHA was not included in the terminal output and was not independently confirmed.

**Environment:** Windows PowerShell, `D:\GitHub\mini-crm\frontend`; Vite 8.3.8. Node.js v24.18.0 was reported during Task 12; the Node version was not reprinted in the supplied Task 13 output. Browser version and exact execution timestamp were not supplied.

**Evidence:** Developer-supplied terminal output for all 32 automated tests, formatting, linting, TypeScript compilation, production build and development server startup; developer confirmation that all 13 browser regression checks passed. The reviewer inspected the implementation commit and found five changed source/test files and zero CI check runs. The reviewer did not independently execute the full application or browser tests.

| Check | Command | Result | Evidence |
| --- | --- | --- | --- |
| Service and loader tests | `node --test tests/customer-service.test.mjs tests/customer-list-loader.test.mjs` | Pass | 32/32 passed; 24 service and 8 loader tests |
| Formatting | `npm run format` | Pass | Prettier completed; some files were reformatted |
| Formatting verification | `npm run format:check` | Pass | All matched files use Prettier code style |
| ESLint | `npm run lint` | Pass | No errors reported in supplied output |
| TypeScript and Vite build | `npm run build` | Pass | 2305 modules transformed; build completed in 922 ms |
| Development server startup | `npm run dev` | Pass | Ready in 394 ms |

The formatting output included files outside the Task 13 implementation. The reviewed commit changes only the five intended source/test files; the exact local working tree is not established by the terminal output. Review local diffs before staging any additional files.

#### Node Test Runner summary

| Metric | Reported value |
| --- | ---: |
| Tests | 32 |
| Passed | 32 |
| Failed | 0 |
| Cancelled | 0 |
| Skipped | 0 |
| Todo | 0 |
| Suites | 0 |
| Total duration (ms) | 142.1269 |

| ID | Loader test | Result | Duration (ms) |
| --- | --- | --- | ---: |
| LL-01 | loader delivers service-backed page and metadata for both roles | Pass | 3.874 |
| LL-02 | empty query result is success, not an error | Pass | 1.2691 |
| LL-03 | missing actor produces an authentication error | Pass | 0.6904 |
| LL-04 | invalid list query produces a safe error | Pass | 0.4635 |
| LL-05 | unexpected failure does not expose raw error details | Pass | 0.6618 |
| LL-06 | cleanup ignores a late successful request when a newer request completes | Pass | 0.4628 |
| LL-07 | cleanup ignores a late rejected request after unmount | Pass | 0.3881 |
| LL-08 | a new request can succeed after an earlier failure | Pass | 0.4564 |

The 24 existing customer service tests also passed in the same run. Their individual test definitions and prior verification are documented in [Customer Service Foundation](./customer-service.md#verification-results). The loader tests exercise the request lifecycle independently of React; they are not an automated DOM or hook integration test suite.

#### Build and development server evidence

| Metric | Reported result |
| --- | --- |
| Vite version | 8.3.8 |
| Transformed modules | 2305 |
| Production build duration | 922 ms |
| HTML output | 0.47 kB (gzip: 0.30 kB) |
| CSS output | 43.64 kB (gzip: 9.62 kB) |
| JavaScript output | 441.62 kB (gzip: 142.55 kB) |
| Development server startup | Ready in 394 ms |
| Local development URL | `http://localhost:5173/` |

These are local build/startup measurements, not a production performance benchmark.

### Browser regression checklist

The developer confirmed that all 13 checks below passed. Individual browser logs, recordings, and screenshots were not supplied. These are developer-reported results, not independent reviewer execution.

| ID | Check | Expected behavior | Result |
| --- | --- | --- | --- |
| CL-01 | Admin list | 12 records, six rows on first page | Pass |
| CL-02 | Sales list | Same accessible records | Pass |
| CL-03 | Pagination | Page two contains six different records | Pass |
| CL-04 | Search | Atlas and IŞIK produce matching records | Pass |
| CL-05 | Filters | Active: 10; archived: 2; all: 12 | Pass |
| CL-06 | Sorting | Newest/oldest order; reset page to one | Pass |
| CL-07 | Combined query and no match | Correct results; empty is not an error | Pass |
| CL-08 | Rapid query changes | Final displayed data matches latest query | Pass |
| CL-09 | Preview loading/empty/error | Existing scenarios remain usable; retry from forced error returns normal | Pass |
| CL-10 | Route links | Details, edit and new customer routes still open | Pass |
| CL-11 | Leave/reenter and refresh | List reloads; current mock session is restored | Pass |
| CL-12 | Other views | Dashboard and quotation customer relationships unchanged | Pass |
| CL-13 | Responsive layout and console | Existing behavior, no new application errors | Pass |

A normal-service rejection and obsolete response are covered by loader tests, not the forced preview alone. No independent UI test suite is added in this task.

### Final verification summary

- Customer service and list loader tests: 32/32 passed (terminal evidence).
- Standard quality checks: 4/4 passed (terminal evidence).
- Development server startup: successful (terminal evidence).
- Browser regression: 13/13 passed (developer-reported).
- Open runtime issues: none reported.
- No CI or independent full-project/browser execution during this review; exact tested local SHA not confirmed.
- Merge readiness: local verification requirements reported satisfied; documentation must be committed and reviewed before merge.

The verification is limited to mock list integration. Customer writes, other fixture-backed views, production authentication, backend authorization, persistent data and real HTTP integration remain outside Task 13.

## 7. Next stage

Task 14 improves the service-backed query controls with debouncing, query-state management, page-boundary recovery and focused tests. Do not duplicate the list filtering logic. Tasks 15–18 enable mutations and related data reads only after addressing the transitional fixture boundaries.


## 8. Query controls refinement — Task 14

### Scope

Task 14 builds on the approved Task 13 implementation at commit `16d54bd5806d409e1604fd092ebedea14141d727`. Task 13 was merged into main at commit `ccbd745f4e063c3e72239a74877bb534b622de3f`, the baseline of the reviewed Task 14 branch. No service, API contract, preview router, authentication, shared UI component or dependency changes are required. The service remains authoritative for filtering, sorting, pagination and result metadata; the list continues to request six records per page. Task 13 verification above remains historical and unchanged.

### Implementation

| File | Responsibility |
| --- | --- |
| `frontend/src/features/customers/customer-list-query.ts` | Typed query controls and reducer, query conversion, search debounce timer, page recovery |
| `frontend/src/features/customers/useCustomers.ts` | Existing async request lifecycle with optional enabled flag |
| `frontend/src/features/customers/CustomersPage.tsx` | Existing table and controls, reducer dispatch, debounce cleanup, reset button and recovery action |
| `frontend/tests/customer-list-query.test.mjs` | Twelve focused query-control, debounce and service-integration tests |

The reducer separates the raw search input from the committed trimmed search. A meaningful search change waits 300 ms after the last meaningful input change; cleanup cancels the previous timer. Stale commit actions whose trimmed value no longer matches the draft are ignored. Whitespace-only changes that preserve the trimmed query do not trigger a search. When committed search changes, the requested page resets to one. Reverting to the current committed value before the timer expires does not change the page.

The page passes `enabled = !searchPending` to the existing hook. While a search is pending, no new service request starts, previous effects are cleaned up, and stale results are not rendered. A committed search, current filter, sort order and page are sent together after the timer. Filter and sort changes reset the page to one; with no pending search, they take effect immediately. During pending search, the latest filter and sort are applied with the committed search. The forced empty preview takes precedence and never calls the service.

The archive filter is typed as `all | active | archived`, mapped to `undefined | false | true` respectively. The sort order remains `newest | oldest`. `Temizle` restores the default empty search, all statuses, newest-first order and page one, cancelling any obsolete pending search. The reducer rejects invalid page numbers (non-positive, non-integer or unsafe).

A response with a page beyond the available range shows an explicit recovery button to the last valid page (or page one if zero pages exist). The page is not automatically changed by an effect. A valid empty page remains a successful zero-record response; the normal shared pagination is retained. Recovery uses the existing response metadata, not a second local calculation of matching records. The mock-only sort query, default API page size and provisional decisions from Task 12 are unchanged.

### Verification instructions

From `frontend/`:

```bash
node --test tests/customer-service.test.mjs tests/customer-list-loader.test.mjs tests/customer-list-query.test.mjs
npm run format
npm run format:check
npm run lint
npm run build
npm run dev
```

The target is 44 tests (24 service, 8 loader, 12 query). Node 24 LTS is the intended local runtime. Node 22.12–22.17 requires `--experimental-strip-types` for the test command. The debounce tests use the built-in Node test runner's mock timers; an experimental API warning may appear on Node 22.16 and is not a test failure.

### Preparation verification

| Check | Result |
| --- | --- |
| New query tests | 12/12 passed, Node 22.16.0 with type stripping |
| Combined isolated tests | 44/44 passed, 0 failed, 0 cancelled, 0 skipped, 0 todo; 318.155615 ms |
| Isolated strict TypeScript check | Passed with TypeScript 5.8.3 for the query helper, loader, service and model dependencies (not the React files or full project) |
| Existing regression test sources | Task 12 and 13 delivery archives used; their blobs differ from the later committed formatted test blobs. Run the full suite on the merged local repository. |
| Full-project formatting, ESLint, build and browser checks | Pending at preparation time; subsequent local results are recorded below. |

The customer contract, service and seed recovered from the delivery archive matched the reviewed Git blob hashes. The model types used for the isolated compilation also matched the reviewed blobs. No independent full React application run, CI run, or browser verification was performed.

### Local verification results — Task 14

**Status:** Completed — all reported local checks passed.

**Report date:** 8 December 2026.

**Reviewed implementation:** `b365139f111ffe102cc53b74c2ecd568bd16ef7c` on `feature/customer-list-query`, based on merged Task 13 main commit `ccbd745f4e063c3e72239a74877bb534b622de3f`.

**Tested revision:** Task 14 implementation as reported by the developer. The exact local tested SHA was not printed and has not been independently confirmed.

**Environment:** Windows PowerShell, `D:\GitHub\mini-crm\frontend`, Vite 8.3.8. Node.js v24.18.0 was reported in Task 12; the Node version was not reprinted in the Task 14 output. Browser version and exact execution time were not supplied.

**Evidence:** Developer-supplied terminal output for all 44 automated tests and the quality checks, plus confirmation that all nine manual regression checks passed. Static repository review confirmed the four intended source/test files changed relative to main, with zero CI check runs at the reviewed commit. The reviewer did not independently run the full application or browser tests.

| Check | Command | Result | Evidence |
| --- | --- | --- | --- |
| Combined customer tests | `node --test tests/customer-service.test.mjs tests/customer-list-loader.test.mjs tests/customer-list-query.test.mjs` | Pass | 44/44 passed; 162.8321 ms |
| Prettier formatting | `npm run format` | Pass | Prettier completed |
| Prettier verification | `npm run format:check` | Pass | All matched files use Prettier code style |
| ESLint | `npm run lint` | Pass | No errors reported in supplied output |
| TypeScript and Vite build | `npm run build` | Pass | 2306 modules transformed; 629 ms |
| Development server startup | `npm run dev` | Pass | Ready in 486 ms |

The format command reported rewriting some previously existing files as well. Only the four intended Task 14 source/test files are present in the reviewed implementation diff; exact local working-tree equivalence cannot be established from the terminal output. Review local diffs before staging unrelated changes.

#### Automated test results

| Suite | Passed | Failed |
| --- | ---: | ---: |
| Customer service (Task 12) | 24 | 0 |
| Customer list loader (Task 13) | 8 | 0 |
| Customer query (Task 14) | 12 | 0 |
| Total | 44 | 0 |

Node reported zero cancelled, skipped and todo tests, and zero suites (top-level tests). Total duration: 162.8321 ms. All 32 previously existing tests also passed.

| ID | Query test | Result | Duration (ms) |
| --- | --- | --- | ---: |
| QT-01 | initial controls map to the existing service query | Pass | 1.6561 |
| QT-02 | typing changes only draft search until the query is committed | Pass | 0.2468 |
| QT-03 | stale search commit cannot overwrite a newer draft | Pass | 0.1301 |
| QT-04 | whitespace-only edits do not create a new committed search | Pass | 0.1282 |
| QT-05 | typed archive filters map to API booleans and reset the page | Pass | 0.6947 |
| QT-06 | sort change resets the page and preserves the selected filter | Pass | 0.1303 |
| QT-07 | page changes reject invalid numbers and preserve the query | Pass | 0.1431 |
| QT-08 | reset restores defaults and ignores an obsolete search commit | Pass | 0.128 |
| QT-09 | debounce waits 300 ms and cancellation suppresses the previous timer | Pass | 0.7465 |
| QT-10 | cleanup prevents a pending debounce from committing after unmount or reset | Pass | 0.2309 |
| QT-11 | page recovery returns the last valid page, including an empty result | Pass | 0.1502 |
| QT-12 | service-backed filter on page two returns the archived records on page one | Pass | 0.4777 |

#### Build and development server evidence

| Metric | Reported result |
| --- | --- |
| Vite | 8.3.8 |
| Transformed modules | 2306 |
| Production build duration | 629 ms |
| HTML | 0.47 kB (gzip: 0.30 kB) |
| CSS | 43.64 kB (gzip: 9.62 kB) |
| JavaScript | 442.81 kB (gzip: 143.01 kB) |
| Development server startup | 486 ms |
| Development URL | `http://localhost:5173/` |

These local build and startup measurements are not production performance measurements.

#### Manual regression checks

All nine checks were reported as passed by the developer. Individual browser logs or recordings were not supplied. The timer and page recovery unit tests do not constitute automated React DOM integration tests.

| ID | Manual check | Expected result | Result |
| --- | --- | --- | --- |
| CQ-01 | Search rapidly for Atlas | Only latest committed search is displayed; no stale results during typing | Pass |
| CQ-02 | Change search on page two | Search commits after 300 ms and returns to page one | Pass |
| CQ-03 | Filter on page two | Active 10, archived 2, all 12; page resets | Pass |
| CQ-04 | Sort oldest/newest with filter | Correct order, filter retained, page one | Pass |
| CQ-05 | Change filter during pending search | Final request uses the latest filter and committed search | Pass |
| CQ-06 | Click Temizle during pending search | All defaults restored; old timer does not overwrite | Pass |
| CQ-07 | No-match search and pagination | Empty success, no error, disabled pagination on empty first page | Pass |
| CQ-08 | Both roles and existing routes | Customer list, details, edit, new customer links still work | Pass |
| CQ-09 | Preview and responsive checks | Loading, empty and error previews work; no new console errors or unintended mobile overflow | Pass |

#### Final verification summary

- Automated tests: 44/44 passed (terminal evidence).
- Standard quality checks: 4/4 passed (terminal evidence).
- Development server startup: successful (terminal evidence).
- Manual regression: 9/9 passed (developer-reported).
- Open runtime issues: none reported.
- Independent full-project/browser execution and CI results: unavailable during review; exact local tested SHA unconfirmed.
- Merge readiness: local verification requirements reported satisfied; documentation commit and final review remain separate.

The out-of-range response recovery is covered by the helper's unit test. The current fixed seed dataset and disabled pagination controls make this path difficult to trigger in normal UI use; do not mutate production code just to demonstrate it. A targeted integration test can be added when mutations and changing datasets are enabled.

### Next stage

Task 15 introduces functional customer creation and Zod validation. Before enabling mutations, address the transitional fixture reads in dependent screens so new or changed records are consistently visible. Task 14 does not enable writes or establish real backend authorization, persistence or HTTP behavior.

## 9. Customer creation integration — Task 15

The Task 14 list and query behavior is retained without modification. Normal creation writes to the shared customer service; returning to the list remounts the existing service-backed reader. Customer-dependent routes use a fresh directory read, so newly created records are available in details, dashboard and quotation selection. See [Customer Creation & Validation](./customer-creation.md). Task 14 verification above remains historical and unchanged.

Task 15 local verification: 54/54 automated tests passed before the submit-handler fix (terminal evidence), all 4/4 standard quality checks passed after the fix (terminal evidence), development server startup succeeded, and 10/10 manual regression checks passed as reported by the developer. The fixed commit has not yet been verified on GitHub. The non-blocking Vite chunk-size warning remains. See [Task 15 verification](./customer-creation.md#local-verification-results).
