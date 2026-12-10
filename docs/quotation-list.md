# Mini CRM — Quotation List, Search & Filtering (Task 21)

## 1. Baseline and scope

Baseline: `855260766bc9f1b6cfcbe55a9f8ffb8a5190af1e` (Task 20 merged into main). Task 21 migrates the quotation list from fixture filtering/slicing to the shared asynchronous mock quotation service. The existing design, six-row page size, quotation table, navigation, status labels, customer directory and filter controls are preserved. No new dependency, CSS, route or production HTTP endpoint is introduced. The existing `QuotationTable` still calculates displayed totals with the same raw item arithmetic; Task 25 finalizes monetary precision and total presentation.

## 2. Files and responsibilities

| File | Responsibility |
| --- | --- |
| `quotation-contracts.ts` | Optional mock-only `sortOrder` query parameter |
| `mock-quotation-service.ts` | Validate sort order; sort matching records before pagination |
| `quotation-list-query.ts` | Draft/committed search, typed filters, sorting, pagination reducer and DTO mapping |
| `quotation-list-loader.ts` | Service reader, safe errors, ignore late callbacks after cleanup |
| `useQuotations.ts` | Request identity, loading/result state, retry counter, empty preview |
| `QuotationsPage.tsx` | Existing toolbar and table; service-backed results and UI states |
| `src/preview/PreviewScreen.tsx` | Pass shared customer directory and explicit empty preview flag instead of quotation fixtures to list |
| `tests/quotation-list.test.mjs` | Ten focused new tests |

The quotation files above are in `frontend/src/features/quotations/`, except where another path is stated. The existing generic-in-practice `scheduleSearchCommit` and `getPageRecovery` from `customer-list-query.ts` are reused without changing customer code. A future shared utility extraction can remove the cross-feature import when multiple consumers need these helpers.

## 3. Query behavior

Default query: `{ search: '', status: undefined, customerId: undefined, sortOrder: 'newest', page: 1, pageSize: 6 }`. Search uses the service's trimmed case-insensitive quotation-reference matching. An empty status or customer selection maps to undefined. All customers, including archived ones, are valid historical filters. Status/customer/sort changes and committed search changes return to page one. Page changes preserve other controls; invalid page numbers are ignored by the reducer. The existing 300 ms debounce cleans up previous timers; only the current trimmed search is committed. During pending search the hook does not issue a read for the obsolete query and renders loading rather than stale rows.

The service validates optional `sortOrder` (`newest` or `oldest`; default `newest`) and sorts the complete filtered result before paging. Both directions use ascending ID for equal timestamps. Invalid sort order returns `ApiError(400)`. This is a provisional mock-only OD-08 extension; the proposed HTTP query in `api-contracts.md` is unchanged. No unrelated service mutation rules are changed.

## 4. Loading and recovery

The hook memoizes a request using the current actor, primitive query fields, preview/enable flags and retry attempt. Only the result associated with the current request is displayed. Cleanup prevents callbacks from obsolete requests, not the underlying operation itself; a future HTTP implementation can additionally use AbortController. Missing/disabled actors map to a safe Turkish login message; 403 has a fixed authorization message; other failures use a generic message. Retry increments the attempt and repeats the current query. Empty filtered results are successful. An invalid out-of-range response page offers a return to the last valid page using the existing customer-list helper. `forceEmpty` returns a zero-record success without reading quotations. Existing route-level preview loading/error behavior and customer directory loading/error handling remain unchanged.

## 5. Automated verification

Run from `frontend/` with the existing dependencies and intended Node 24 LTS:

```powershell
node --test tests/quotation-list.test.mjs
npm test
npm run format
npm run format:check
npm run lint
npm run build
npm run dev
```

Expected new tests: 10; full target: 110 (100 previous + 10 new).

| ID | Coverage | Preparation |
| --- | --- | --- |
| QL-01 | Initial six-row query and default ordering | Pass |
| QL-02 | Current trimmed search commit, stale commit and page reset | Pass |
| QL-03 | Filter/sort page reset, cleared filters and invalid pages | Pass |
| QL-04 | Global ordering before pagination and invalid sort rejection | Pass |
| QL-05 | Stable ID tie-break in both sort directions | Pass |
| QL-06 | Loader forwards actor/query and preserves service metadata | Pass |
| QL-07 | Empty success and out-of-range recovery | Pass |
| QL-08 | Safe failure mapping and subsequent retry | Pass |
| QL-09 | Obsolete successful result suppressed | Pass |
| QL-10 | Late failure ignored after cleanup | Pass |

Preparation results (Node 22.16.0, `--experimental-strip-types`): 10/10 new tests passed in 239.008064 ms; combined regression excluding six existing Zod tests, 104/104 passed in 741.499186 ms; zero failed, cancelled, skipped or todo among executed tests. Strict non-React TypeScript check with compiler 5.8.3 passed for new query/loader, contracts, service and imported dependencies. No React hook/component compilation, browser, ESLint, full production build or CI is claimed. The isolated test tree uses previous delivery/test copies; not all older source/test files are byte-identical to current Git blobs. The original contracts/service/PreviewScreen were reconstructed from earlier delivery copies and inspected against current retrieved source; formatting may differ. Three existing documentation files were verified against exact baseline Git blob hashes before updating. Full local verification is required.

## 6. Manual acceptance checklist (developer-reported pass)

| ID | Scenario | Expected | Result |
| --- | --- | --- | --- |
| QL-M01 | Open list as Admin and Sales | 36 original quotations; six per page; correct references, customer names and amounts | Pass |
| QL-M02 | Navigate to page 2; type reference rapidly and clear search | Latest query wins; page resets; matching record or normal full list | Pass |
| QL-M03 | Combine status and customer filters, including archived customers; clear selections | Correct intersection and count; archived customer history remains visible | Pass |
| QL-M04 | Change order on a later page, navigate next/previous | Page resets to one; global oldest/newest order across pages | Pass |
| QL-M05 | Search a nonexistent reference; open available loading/error/empty preview scenarios | Clear empty/loading/error states, recovery where applicable; no unrelated mutation | Pass |
| QL-M06 | Open a quote/detail/draft and return; inspect responsive layout and console | Original navigation, table and other screens remain intact | Pass |

The normal mock service resolves quickly. Preview error verifies the existing route-level error screen, not an actual failed quotation-list request. The latter is covered at loader level; browser failure injection remains future work.

### Local verification results — Task 21

**Status:** Static code review approved; local verification passed; final documentation commit pending repository review.

**Report date:** 10 December 2026.

**Reviewed implementation:** `4739d19755c3d47013175aa9e150534e97c5212a` on `feature/quotation-list`, based on `855260766bc9f1b6cfcbe55a9f8ffb8a5190af1e`. The branch is one commit ahead and zero behind main. The eight intended source/test files are present in the comparison. No unrelated files, dependency changes, CSS changes or CI check runs were recorded. The service includes the intended sorting change and non-functional formatting/structural cleanup; existing mutation rules remain unchanged in the reviewed source. All ten named tests are present in the committed test file.

**Environment:** Windows PowerShell, `C:\Users\Farhan\Documents\GitHub\mini-crm\frontend`, Vite 8.3.8. Exact Node/browser versions and tested local SHA were not printed. The first supplied terminal output ended at ESLint; the developer subsequently supplied successful lint, production build and development startup output. The quality checks were executed after the reported test run. The committed code and reported local results have been reviewed, but exact working-tree equivalence was not independently established.

Task 21 local verification: 110/110 automated tests passed via `npm test` (terminal evidence), including all 100 previous tests and 10 new quotation list tests. All 4/4 standard quality checks passed, and the development server started successfully. All 6/6 manual acceptance checks passed as confirmed by the developer. No independent browser execution, CI result or exact tested local SHA is claimed. Final documentation repository review is pending. The existing non-blocking Vite chunk-size warning remains.

| Suite | Passed | Failed |
| --- | ---: | ---: |
| Customer service | 24 | 0 |
| Customer list loader | 8 | 0 |
| Customer query | 12 | 0 |
| Customer directory | 4 | 0 |
| Zod schema | 6 | 0 |
| Customer details | 10 | 0 |
| Customer form | 9 | 0 |
| Customer archive | 9 | 0 |
| Customer lifecycle | 2 | 0 |
| Quotation service | 16 | 0 |
| Quotation list | 10 | 0 |
| Total | 110 | 0 |

Targeted run: 10/10 passed in 199.9465 ms. Full run: 110/110 passed in 1549.4057 ms. Both runs reported zero failed, cancelled, skipped or todo tests. All six Zod tests excluded from the preparation run passed locally.

| ID | Test coverage | Targeted duration (ms) | Full-run duration (ms) | Result |
| --- | --- | ---: | ---: | --- |
| QL-01 | Initial query | 1.5933 | 3.795 | Pass |
| QL-02 | Search commit and page reset | 0.2659 | 0.8266 | Pass |
| QL-03 | Filter/order reset | 0.1838 | 0.5262 | Pass |
| QL-04 | Global sorting | 1.2711 | 2.1389 | Pass |
| QL-05 | Deterministic ID tie-break | 15.239 | 31.5225 | Pass |
| QL-06 | Loader actor/query forwarding | 0.548 | 1.061 | Pass |
| QL-07 | Empty success and page recovery | 0.2503 | 0.5663 | Pass |
| QL-08 | Safe errors and subsequent successful request | 0.4195 | 0.9897 | Pass |
| QL-09 | Stale success suppression | 3.241 | 6.1533 | Pass |
| QL-10 | Late failure cleanup | 0.7704 | 0.9916 | Pass |

| Command | Result |
| --- | --- |
| `npm run format` | Pass |
| `npm run format:check` | Pass; all matched files use Prettier code style |
| `npm run lint` | Pass; no errors reported in follow-up output |
| `npm run build` | Pass; existing chunk-size warning |
| `npm run dev` | Started successfully |

| Build metric | Reported result |
| --- | ---: |
| Vite | 8.3.8 |
| Transformed modules | 2416 |
| Build duration | 3.32 s |
| HTML (gzip) | 0.47 kB (0.30 kB) |
| CSS (gzip) | 43.69 kB (9.64 kB) |
| JavaScript (gzip) | 572.83 kB (183.52 kB) |
| Dev startup | 954 ms |

Development URL: `http://localhost:5173/`. The JavaScript bundle grew by 6.43 kB (approximately 1.14%) compared with Task 20. CSS size is unchanged. Build and startup durations are local observations, not controlled performance benchmarks. The existing >500 kB warning is deferred to performance refinement rather than hidden by increasing the threshold. Prettier also reported rewriting existing seed, fixture and quotation service test files; those paths are unchanged in the reviewed committed diff. Inspect `git status` before staging unrelated changes.

**Manual acceptance:** All six QL-M01–QL-M06 scenarios passed according to developer confirmation. The preview error/loading screens are not evidence of a real failed quotation request or its in-page retry. Automated loader tests exercise safe errors and stale result suppression, not the React DOM or browser. The hook logically suppresses obsolete results; it does not abort the underlying request. No independent UI failure injection or CI execution is claimed. The table still computes amounts from item data; final monetary rules are Task 25 scope. The `sortOrder` parameter remains a mock-only OD-08 proposal. Details, customer history, dashboard and editors still use the quotation preview snapshot; migrate them before enabling quotation writes. No mandatory source change was identified in the reviewed scope. No remote modifications were made by the reviewer.

## 7. Integration boundary and next stage

Task 21 migrates only the list reader. The fixture seed remains unchanged and quotation details, customer quotation history, dashboard, and editors still read the same previous snapshot. No UI quotation write should be enabled until remaining functional readers migrate in Task 22. Task 23 connects draft creation. Monetary precision, durable storage, real HTTP, server authorization and concurrency remain future work.
