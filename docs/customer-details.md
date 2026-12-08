# Mini CRM — Customer Details & Quotation History (Task 16)

## 1. Scope

Baseline: merged Task 15 main commit `23c6cfd7b34aae81db8ad7d61b1727d7ab2eff15`. Task 16 replaces directory-wide customer reads on the details and edit-preview routes with the existing `getCustomerById` operation. The original Turkish layout, route guards, creation form, shared store, and quotation table remain in place. No new dependency, service method, API contract, mutation, real HTTP request or database persistence is introduced.

## 2. Implementation

| File | Responsibility |
| --- | --- |
| `frontend/src/features/customers/customer-details.ts` | Start a single-record request, classify results, ignore obsolete outcomes, select quotation history |
| `frontend/src/features/customers/useCustomerDetails.ts` | Request identity, loading/idle state, effect cleanup, retry |
| `frontend/src/features/customers/CustomerDetailsPage.tsx` | Reuse the existing tabs and render the extracted history selector result |
| `frontend/src/preview/PreviewScreen.tsx` | Enable direct detail reads only for customer and editCustomer routes; preserve other routes |
| `frontend/tests/customer-details.test.mjs` | Ten detail-loader and history tests |

`PreviewScreen` obtains the route ID with `useParams`. Both the directory and detail hooks are called unconditionally, but each is enabled only for the appropriate route. Forced loading/error previews bypass the real reads. The customer list retains its existing paginated hook; dashboard and quotation-dependent routes retain the shared directory. The detail and edit-preview routes no longer fetch all customer pages. Both active mock roles can read active and archived records. The service remains authoritative for mock access checks. The current keyed route remount behavior refreshes the detail after navigation, including create-to-detail and future edit-to-detail flows.

The request identity includes actor, ID, enabled flag and retry attempt. While waiting for the current result, the existing skeleton is rendered. Cleanup ignores old successes and rejections; it does not abort an HTTP request. Retry starts a new request for the same ID. In React Strict Mode development, effects may be replayed; a logical request uses one get-by-ID operation, not a full directory fetch.

| State | UI behavior |
| --- | --- |
| Idle | Detail hook is disabled on unrelated routes |
| Loading | Existing accessible skeleton |
| Success | Existing CustomerDetail or edit preview receives the returned customer |
| Missing | Absent ID, mock malformed-ID 400, or missing-record 404 redirects to existing `/404` route |
| Error | Other failures, including mock 401/403, render existing generic error screen with retry |

The 400-to-missing mapping is specific to malformed resource identifiers in the mock detail service, not a general HTTP status conversion. The shared generic error screen currently labels errors 500; it is not a claim that the actual service returned 500. A real HTTP client will need explicit session-expiration and access-denied handling. No raw exception messages are shown by the detail loader.

## 3. Quotation history

The pure selector filters quotation fixtures by the returned customer's canonical ID and sorts the new filtered array by creation time descending, then ID ascending when timestamps match. It does not reorder the source array. Every quotation status is retained. The existing tabs, count, quotation links and empty view remain. New customers have zero quotations; archived customers retain their past quotations. The existing New Quote action is hidden for archived customers and the builder's existing archived-customer guard remains. Only administrators see the archive preview for active customers. Edit and archive actions do not mutate records in this task.

The quotation records themselves remain fixtures pending the quotation module; the history is not an HTTP endpoint or persistent audit trail. The selector assumes the existing ISO date fields. A future service-backed history endpoint should filter and paginate server-side. Current mock business data resets on full reload.

## 4. Verification

From `frontend/` after installing the previously committed dependencies (`npm ci` if needed):

```bash
node --test tests/customer-service.test.mjs tests/customer-list-loader.test.mjs tests/customer-list-query.test.mjs tests/customer-directory.test.mjs tests/customer-schema.test.mjs tests/customer-details.test.mjs
npm run format
npm run format:check
npm run lint
npm run build
npm run dev
```

Target: 64 tests (54 previous, 10 new). Node 24 LTS is the intended local environment. Node 22.12–22.17 needs `--experimental-strip-types`. No new dependency is required.

### Preparation results

- 10/10 new tests passed in an isolated Node 22.16.0 run with type stripping.
- Combined isolated run: 58/58 passed (24 service, 8 loader, 12 query, 4 directory, 10 details); 0 failed, cancelled, skipped or todo; 406.307442 ms.
- Strict TypeScript 5.8.3 check passed for the new detail/history module and existing service/model dependencies.
- The six existing Zod tests were not executed in the isolated environment because the previously required Zod dependency was unavailable. They had passed in the developer's Task 15 local run. The old tests in this isolated run were recovered from previous delivery archives, not all exact post-format Git blobs.
- Full React build, ESLint, formatter, independent DOM/browser execution, local combined regression and CI verification are not established. The full local target remains 64 tests.
- The original CustomerDetailsPage and all three updated existing documentation files matched the reviewed Git blob hashes. PreviewScreen was reconstructed from the retrieved GitHub file content; its original reconstructed bytes did not match the advertised blob hash. The intended edits are confined to reader selection and detail rendering; inspect the local diff before committing.

| ID | New test | Preparation result |
| --- | --- | --- |
| DT-01 | Direct reader calls only getCustomerById with actor and ID | Pass |
| DT-02 | Both roles read active and archived records | Pass |
| DT-03 | Newly created customer is accessible with empty history | Pass |
| DT-04 | Absent, malformed and unknown identifiers map to missing | Pass |
| DT-05 | Auth, forbidden and unexpected failures remain errors | Pass |
| DT-06 | New request succeeds after failure | Pass |
| DT-07 | Late success ignored after cleanup | Pass |
| DT-08 | Late rejection ignored after cleanup | Pass |
| DT-09 | History isolates customer, retains all statuses, orders deterministically without reordering source | Pass |
| DT-10 | Archived history remains; unknown customer history empty | Pass |

### Local browser checklist (developer-reported pass)

| ID | Check | Expected result | Result |
| --- | --- | --- | --- |
| CD-01 | Existing customer details from list and direct URL | Correct contact fields and status for both roles | Pass |
| CD-02 | History tab | Correct matching records, count, newest-first order and quotation links | Pass |
| CD-03 | Create a customer then open details and edit preview | New record resolves; history empty; edit remains non-mutating | Pass |
| CD-04 | Malformed ID and valid nonexistent UUID on detail/edit URLs | Existing 404 screen; no crash | Pass |
| CD-05 | Archived record | History retained, New Quote hidden, archive preview not offered | Pass |
| CD-06 | Admin vs sales, navigate rapidly and return | Archive preview restricted; correct record; no stale details | Pass |
| CD-07 | Dashboard, quotations, new quote selection, existing preview scenarios | Prior behavior and shared current records preserved | Pass |
| CD-08 | Responsive and console | Existing layout; no new console errors | Pass |

The fixed mock service normally resolves immediately. Loader tests cover failure, retry and stale outcomes; no actual UI failure-injection or React DOM test is claimed. Local test, lint, build and developer-reported manual results are recorded below; final repository verification remains required. The Task 15 bundle-size warning is existing technical debt, not addressed here.

### Local verification results — Task 16

**Status:** Code review passed; reported automated and quality checks passed; 8/8 developer-reported manual regression checks passed.

**Report date:** 8 December 2026.

**Reviewed implementation:** `943c6f66ae99e70a6b3528bd60f2e417e3b66060` on `feature/customer-details`, based on merged Task 15 main commit `23c6cfd7b34aae81db8ad7d61b1727d7ab2eff15`.

**Environment:** Windows PowerShell, `D:\GitHub\mini-crm\frontend`, Vite 8.3.8. Node version, browser version and exact tested local SHA were not printed. The developer supplied terminal output; the reviewer inspected the five source/test files in the committed diff. All nine changed files are within the intended Task 16 scope. No CI check runs were recorded. The reviewer did not independently run the full application or browser tests.

| Suite | Passed | Failed |
| --- | ---: | ---: |
| Customer service | 24 | 0 |
| Customer list loader | 8 | 0 |
| Customer query | 12 | 0 |
| Customer directory | 4 | 0 |
| Zod schema | 6 | 0 |
| Customer details/history | 10 | 0 |
| Total | 64 | 0 |

Total duration: 338.9883 ms. Zero cancelled, skipped or todo tests; zero suites (top-level tests). All 54 prior tests, including the six Zod tests unavailable during preparation, passed locally.

| ID | New test (terminal output) | Result | Duration (ms) |
| --- | --- | --- | ---: |
| DT-01 | detail reader calls only getCustomerById with the requested actor and ID | Pass | 2.4552 |
| DT-02 | both active roles can read an existing customer including archived records | Pass | 1.5904 |
| DT-03 | new customer can be read directly and starts with empty quotation history | Pass | 3.6233 |
| DT-04 | missing, malformed and unknown identifiers map to missing state | Pass | 0.3229 |
| DT-05 | authentication and unexpected service failures remain errors, not missing records | Pass | 0.3418 |
| DT-06 | a new detail request can succeed after a failed request | Pass | 0.2497 |
| DT-07 | cleanup ignores an obsolete successful result after a newer request | Pass | 4.986 |
| DT-08 | cleanup ignores a late rejection after leaving the detail page | Pass | 0.7101 |
| DT-09 | history includes only matching customer quotations, all statuses and deterministic newest-first order | Pass | 16.0977 |
| DT-10 | archived customer retains history and unknown customer has empty history | Pass | 0.3289 |

| Check | Command | Result |
| --- | --- | --- |
| Formatting | `npm run format` | Pass |
| Formatting verification | `npm run format:check` | Pass; all matched files use Prettier code style |
| Lint | `npm run lint` | Pass; no errors reported |
| TypeScript and production build | `npm run build` | Pass with existing chunk-size warning |
| Development server | `npm run dev` | Started successfully |

| Build metric | Reported result |
| --- | ---: |
| Vite version | 8.3.8 |
| Transformed modules | 2409 |
| Build duration | 661 ms |
| HTML (gzip) | 0.47 kB (0.30 kB) |
| CSS (gzip) | 43.69 kB (9.64 kB) |
| JavaScript (gzip) | 565.34 kB (181.08 kB) |
| Dev startup | 452 ms |

Development URL: `http://localhost:5173/`. The existing minified JavaScript chunk exceeds 500 kB; build succeeded. Code splitting remains deferred to performance refinement. These are local build metrics, not production performance benchmarks.

Prettier reported rewriting some existing files locally. The committed comparison against main contains only the intended nine files; exact local working-tree equivalence is unconfirmed. Review `git status` before staging unrelated changes.

**Manual verification:** The developer subsequently confirmed that all eight manual regression checks passed on 8 December 2026 (CD-01 through CD-08). This is a developer-reported result, not independent browser evidence; no individual screenshots, recordings, React DOM tests or browser failure-injection test were supplied. Loader and selector tests alone do not establish actual navigation or visual fidelity.

**Final review gate:** commit the final documentation and verify the new commit. The eight manual checks are confirmed by the developer. No additional source changes were identified in the static review. The mock store, quotation fixtures, and provisional authorization rules remain unchanged; real HTTP, backend authorization and persistent storage are not established.

## 5. Next stage

Task 17 activates the edit form using the existing schema, direct customer read and `updateCustomer` service method. Task 18 activates administrator archive with history preservation. Task 19 tests the complete module. Real backend authentication, authorization, durable persistence and quotation integration remain future work.

## 6. Subsequent integration — Task 17

Task 16 was approved at `99d059c35ec403d8e7903b9f4411d2d249a48155` and merged into main at `ec7a7186eb05f2da4f0c2aa4691893999966764d`. Task 17 consumes the existing direct customer read without changing the loader or route adapter; the edit route now mounts the unified functional form with the returned values. Returning after a successful update reloads the same ID from the shared store. Quotation relationships and archived state are preserved. Archive remains preview-only. See [Edit Customer & Form State Management](./customer-editing.md). Task 17 local verification: 73/73 automated tests passed (terminal evidence), 4/4 standard quality checks passed, and development server startup succeeded. All 10/10 manual regression checks passed as confirmed by the developer on 8 December 2026. The existing non-blocking Vite chunk-size warning remains. No independent browser execution is claimed. See [Task 17 verification](./customer-editing.md#local-verification-results--task-17).

## 7. Subsequent integration — Task 18

Task 18 activates administrator-only customer archival on the existing detail page. The existing Modal, archiveCustomer operation, and shared store are reused. The detail component displays a route-local archived snapshot only after service success; subsequent navigation rereads the authoritative mock service. Record identity, contact fields, creation time, quotation relationships and total customer count remain unchanged. The existing archive filter and new-quotation selection guard consume updated data. No restoration, deletion, audit write, real HTTP or persistent storage is introduced. See [Customer Archive Workflow](./customer-archive.md). Task 18 local verification: 82/82 automated tests passed (terminal evidence), 4/4 standard quality checks passed, and development server startup succeeded. All 9/9 manual regression checks passed as confirmed by the developer. No independent browser execution is claimed. The existing non-blocking Vite chunk-size warning remains. See [Task 18 verification](./customer-archive.md#local-verification-results--task-18).
