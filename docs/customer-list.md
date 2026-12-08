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
