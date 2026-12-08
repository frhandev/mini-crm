# Mini CRM — Customer Archive Workflow (Task 18)

## 1. Scope and baseline

Task 17 was approved at `162bcd85a34793fdd31b41f4f648d24f1c8d42d6` and merged into main at `ddc18f66cce69f4b5f12abc4c1c409e1690e4fb0`. Task 18 reuses the existing mock archive operation, shared Modal, authentication context, history selector and route readers. No new dependency, route, CSS, shared component, DTO or service implementation is required.

Archive is a logical lifecycle change (`isArchived: true`), not physical deletion. Only an active administrator may perform it. Active sales and admin accounts may still read archived records and provisionally edit them without restoring the record (OD-04). Idempotent repeated archival is the existing provisional OD-09 behavior. No permanent deletion or restore action is introduced.

## 2. Implementation

| File | Responsibility |
| --- | --- |
| `frontend/src/features/customers/customer-archive.ts` | UI eligibility, call existing archive operation, produce successful route-local snapshot, safe errors |
| `frontend/src/features/customers/CustomerDetailsPage.tsx` | Confirmation, pending state, duplicate-write guard, error/retry, success notice and immediate archived UI |
| `frontend/tests/customer-archive.test.mjs` | Nine archive helper and shared-service integration tests |

The detail page still receives a loaded customer from the direct reader (Task 16). It obtains the current actor from `useAuth`. The existing admin prop and active-admin eligibility must both be true, and the customer must not already be archived, to expose and invoke the action. The underlying mock service remains authoritative for its own checks; hiding a button is not backend authorization.

The confirmation action calls the existing `archiveCustomer(actor, id)` returning Promise<void>. Only after successful resolution does the helper produce a new snapshot with `isArchived: true`; the original object is not mutated. The detail page uses that snapshot for its status, actions and history. The local success snapshot assumes the current mock service contract changes only the archive flag; it is not a second writable store or an independently fetched server representation. The existing keyed route remount refreshes from the shared service on navigation. Future real HTTP integration should revalidate/refetch authoritative detail data and handle concurrency.

| State | Behavior |
| --- | --- |
| Ready | Active admin can open the confirmation dialog |
| Cancel | Close without a write |
| Pending | Disable confirm/cancel buttons; synchronous ref lock blocks duplicate confirmation and close callbacks |
| Failure | Keep dialog open; clear lock; display safe Turkish error; retry possible |
| Success | Close dialog; display archived badge and success notice; hide Archive and New Quote actions; retain history and Edit |

The existing shared Modal is unchanged. Its close icon, Escape and outside-click close requests are ignored while pending, although the close icon is not visually disabled. The mock operation normally resolves immediately. The lock remains held after success until the route unmounts. Browser navigation/reload is not globally blocked, and no request cancellation or server-side idempotency key is added. There is no automatic navigation after asynchronous success.

## 3. Integration and policy

The customer list and directory use the same service. Archiving one active seeded customer changes active count 10 to 9, archived count 2 to 3 and total count remains 12. Quotation history is selected by the unchanged customer ID. The existing Dashboard counts all customers and shows the active count separately. The existing New Quote builder filters archived customers from new selections and the new-quotation route rejects an archived preselection by redirecting to the unselected builder. Existing quotation details continue resolving the archived customer. The existing draft-edit builder may retain the associated archived customer; editing/sending pre-existing drafts for archived customers is unresolved under OD-04. Quotation writes are still previews, so no real quotation creation restriction is enforced by a quotation backend yet.

The existing contract specifies `PATCH /api/customers/{id}/archive` for administrators, success `204 No Content`, errors 400/401/403/404/500. This task does not issue HTTP requests. The service continues checking the actor and ID; known errors map to fixed Turkish messages and unexpected errors use a generic message. Existing quote and activity fixtures are unchanged; no audit event is generated. Data resets on full reload.

## 4. Verification

Run from `frontend/` with existing dependencies installed:

```bash
node --test tests/customer-service.test.mjs tests/customer-list-loader.test.mjs tests/customer-list-query.test.mjs tests/customer-directory.test.mjs tests/customer-schema.test.mjs tests/customer-details.test.mjs tests/customer-form.test.mjs tests/customer-archive.test.mjs
npm run format
npm run format:check
npm run lint
npm run build
npm run dev
```

Target: 82 automated tests (73 previous + 9 new). Node 24 LTS is intended; Node 22.12–22.17 requires `--experimental-strip-types`.

### Preparation results

- Node 22.16.0 with experimental type stripping: 76/76 tests passed, zero failed, cancelled, skipped or todo; 923.180775 ms. Includes all nine new tests and 67 previous non-Zod tests.
- Strict TypeScript 5.8.3 check passed for the archive helper and associated non-React modules. No React component check is claimed.
- Six existing Zod tests were not run in the isolated environment because the installed frontend dependencies were unavailable; they passed in the developer's Task 17 local run.
- Service, contract, seed, directory, Customer, Quote and pagination types used in isolated testing match the reviewed baseline Git blob hashes. Existing regression tests, form helper, detail module, ApiError and Member type used in isolated testing are not exact baseline blobs; full local regression is still required.
- Four existing documentation files matched baseline Git blob hashes before editing. At preparation time, full-project lint, formatting, compilation, browser checks, CI and exact locally tested SHA were pending; see the local verification below. No remote changes were made.

| ID | Test | Preparation result |
| --- | --- | --- |
| AR-01 | Eligibility for active administrators only | Pass |
| AR-02 | Wait for service success; correct actor/ID and independent snapshot | Pass |
| AR-03 | Preserve identity, fields, timestamp and total count | Pass |
| AR-04 | Active/archived filters and shared directory | Pass |
| AR-05 | Preserve quotation history and archived state on edit | Pass |
| AR-06 | Deny sales, missing and disabled actors | Pass |
| AR-07 | Malformed/missing IDs fail without mutation | Pass |
| AR-08 | Idempotency and retry after failure | Pass |
| AR-09 | Safe error mapping | Pass |

### Manual regression checklist (developer-reported pass)

| ID | Check | Expected result | Result |
| --- | --- | --- | --- |
| CA-01 | Admin opens active record; cancel dialog, Escape or close | No mutation; active state retained | Pass |
| CA-02 | Confirm archive as admin; rapid repeat click | Success notice, archived badge, no repeat write, Archive/New Quote hidden | Pass |
| CA-03 | Open history after archive and follow quotation links | Same quotation count, IDs, details and relationship | Pass |
| CA-04 | Customer list All/Active/Archived and search | Archived record retained, excluded only from active filter | Pass |
| CA-05 | Dashboard and new quotation picker; direct archived customerId query | Total count unchanged, active count reduced; archived customer not selectable for new quotation | Pass |
| CA-06 | Login as sales, open active and archived records | No archive action; details and history still available | Pass |
| CA-07 | Edit archived customer, return to detail | Archive flag preserved, edit succeeds per provisional policy | Pass |
| CA-08 | Create then archive, navigate and reload | Same record in runtime; full reload restores seed | Pass |
| CA-09 | Mobile/desktop, keyboard and console | Existing design retained; no new application errors | Pass |

The helper tests exercise service failures, delayed success and retry; they do not establish actual component-level duplicate submission, pending dismissal or browser failure/retry behavior. A controlled failing service test double and React DOM/browser tests remain useful later; do not mutate live mock service code solely to simulate failure. Existing bundle-size warning is deferred to performance refinement.

### Local verification results — Task 18

**Status:** Static code review and reported local verification passed; final documentation commit pending repository review.

**Report date:** 8 December 2026.

**Reviewed implementation:** `cc8072b87e91c484f3a16561d648db6486ac7fe9` on `feature/customer-archive`, based on merged Task 17 main commit `ddc18f66cce69f4b5f12abc4c1c409e1690e4fb0`. The branch is one commit ahead and zero behind main. Only the three intended source/test files differ from main; five documentation files are prepared for the final commit. No CI check runs were recorded.

**Environment:** Windows PowerShell, `D:\GitHub\mini-crm\frontend`, Vite 8.3.8. Node and browser versions and exact locally tested SHA were not printed. Results are based on the developer's terminal output and manual confirmation plus static review of the three committed source/test files.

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
| Total | 82 | 0 |

Total duration: 376.6346 ms. Zero failed, cancelled, skipped or todo tests; zero suites (top-level tests). All 73 previous tests, including the six Zod tests unavailable during preparation, passed locally.

| ID | New test (terminal output) | Result | Duration (ms) |
| --- | --- | --- | ---: |
| AR-01 | archive action is available only to active admins for active customers | Pass | 1.9163 |
| AR-02 | archive awaits the service with the actor and ID before returning a new snapshot | Pass | 1.4807 |
| AR-03 | admin archive preserves identity, fields, timestamp and total count | Pass | 1.1702 |
| AR-04 | archive updates active and archived filters and shared directory | Pass | 0.9496 |
| AR-05 | archived customer retains quotation history and editing cannot restore the record | Pass | 0.5587 |
| AR-06 | service rejects sales, missing actors and disabled admins even through archive helper | Pass | 0.9964 |
| AR-07 | missing and malformed IDs fail without altering existing records | Pass | 0.5673 |
| AR-08 | repeat archive is idempotent and a failed request can be retried | Pass | 0.7943 |
| AR-09 | archive error messages classify known statuses and hide unexpected details | Pass | 0.5136 |

| Check | Result |
| --- | --- |
| `npm run format` | Pass |
| `npm run format:check` | Pass; all matched files use Prettier code style |
| `npm run lint` | Pass; no errors reported |
| `npm run build` | Pass with existing chunk-size warning |
| `npm run dev` | Started successfully |

| Build metric | Reported result |
| --- | ---: |
| Vite | 8.3.8 |
| Transformed modules | 2411 |
| Build duration | 639 ms |
| HTML (gzip) | 0.47 kB (0.31 kB) |
| CSS (gzip) | 43.69 kB (9.64 kB) |
| JavaScript (gzip) | 566.35 kB (181.59 kB) |
| Dev startup | 414 ms |

Development URL: `http://localhost:5173/`. The existing chunk-size warning remains; defer code splitting to performance refinement rather than increasing the warning limit. These are local build measurements, not production benchmarks. Prettier reported rewriting some existing files; the reviewed GitHub diff contains only the three intended files. Exact local working-tree equivalence is not established. Inspect `git status` before staging unrelated files.

**Manual verification:** The developer confirmed all nine CA-01 through CA-09 checks passed. This is developer-reported, not independently observed browser or React DOM evidence. Actual UI error/retry, pending dismissal, and concurrency injection were not independently verified. The close icon remains visually enabled during pending, but close requests are ignored. The helper tests establish service behavior rather than complete UI event or accessibility behavior. No CI result or exact tested local SHA is available. No mandatory source fix was identified. The route-local snapshot is valid for the current mock archive-only contract; production integration should refetch authoritative data and handle concurrency. No real backend authorization, HTTP request, persistent storage, restore action or audit event is introduced.

## 5. Next stage

Task 19 performs module-wide customer regression and refinement. Future quotation and ASP.NET Core stages enforce actual server-side business rules, authorization, concurrency and persistence.

## 6. Module closure — Task 19

Task 19 adds two cross-feature integration tests and the dependency-free `npm test` command. Customer creation, list/query, detail, editing and administrator archive use one shared in-memory service. No application component, service, API contract, CSS or dependency is changed. Task 19 local verification: 84/84 automated tests passed via `npm test` (terminal evidence), 4/4 standard quality checks passed, and development server startup succeeded. All 4/4 final manual acceptance checks passed as confirmed by the developer on 9 December 2026. No independent browser execution or CI result is claimed. The existing non-blocking Vite chunk-size warning remains. Final documentation repository review is pending. See [Customer Module Testing & Refinement](./customer-module.md).

See [Task 19 local verification](./customer-module.md#local-verification-results--task-19).
