# Mini CRM — Quotation Details & History (Task 22)

## 1. Scope and baseline

Baseline: `2a4f1d2489e240ed7f0d2ec9ec513179fc2495c2` (Task 21 merged into main). Task 22 migrates the remaining functional quotation readers to the shared mock `quotationService`. No UI mutation, HTTP endpoint, new dependency, CSS, service contract or database change is introduced. The existing visual components, table, customer tabs and draft editor remain unchanged.

| Consumer | Read path |
| --- | --- |
| Quotation list | Existing `useQuotations` (Task 21) |
| Quotation details | `useQuotationDetails` / `getQuotationById` |
| Draft editor | Same direct lookup; non-Draft redirects to detail |
| Customer history | `useQuotationDirectory` with canonical customer ID |
| Dashboard | `useQuotationDirectory` without a customer filter |

The `quotes` fixture is no longer imported by `PreviewScreen`. The design-review selector in `Preview.tsx` still uses stable sample IDs from fixtures to choose an example route; it does not provide record content to any screen. All functional record content is resolved from the service. A sample draft ID may later become non-Draft and redirect to details. Activity records remain demonstration fixtures.

## 2. Implementation

`quotation-details.ts` calls `getQuotationById(actor, id)` directly; absent IDs and ApiError 400/404 map to missing, whereas authorization and unexpected errors map to error. Cleanup suppresses obsolete callbacks. `useQuotationDetails.ts` associates results with the actor, ID, enabled flag and retry attempt. Disabled reads return idle; missing IDs return missing without a service call.

`quotation-directory.ts` requests pages of 100 in newest-first order until `totalPages` is reached. Customer history passes `customerId` on every request; Dashboard requests all records. A failed page rejects the entire read. `useQuotationDirectory.ts` memoizes the actor, filter, enabled flag and retry attempt; obsolete callbacks cannot update current results. Disabled reads return an empty success without reading the store.

`PreviewScreen.tsx` calls all hooks unconditionally but enables only the needed reads. Customer history waits for a successful customer lookup and uses its canonical ID. Quote detail/edit routes resolve the related customer from the existing customer directory, including archived customers; missing records/relationships redirect to `/404`. Non-Draft editor URLs redirect to details. The Dashboard empty preview skips quotation reads. Existing route-level loading/error scenarios and retry controls are retained; each failed reader has its own retry. Navigation remounts the screen and reloads data from the same singleton. There is no live subscription or cross-store transaction.

The existing customer history selector is retained, including all quotation statuses and deterministic ordering. Dashboard totals, recent quotation list and status distribution consume the service records. Its fixed date caption and June–November preview trend window are unchanged and must be made dynamic in Task 27; the trend does not yet represent every new month. The displayed quotation status timeline is derived from the current status, not a persisted audit history. Monetary rounding is still Task 25 scope. Draft editing/sending and creation controls remain previews until Tasks 23–26.

## 3. Automated verification

Run from `frontend/` with the existing dependencies and intended Node 24 LTS:

```powershell
node --test tests/quotation-details.test.mjs
npm test
npm run format
npm run format:check
npm run lint
npm run build
npm run dev
```

| ID | Coverage | Preparation |
| --- | --- | --- |
| QD-01 | Direct detail actor/ID forwarding and complete response | Pass |
| QD-02 | Both roles, archived customer history and empty draft | Pass |
| QD-03 | Missing vs error mapping and subsequent successful read | Pass |
| QD-04 | Obsolete success and rejection suppression | Pass |
| QD-05 | All 205 records over three pages, customer filter and order | Pass |
| QD-06 | All statuses, archived relationships and empty results | Pass |
| QD-07 | Failed directory page rejects whole read; retry from page one | Pass |
| QD-08 | Cross-reader consistency after isolated service writes | Pass |

Preparation: Node 22.16.0 with `--experimental-strip-types`; 8/8 new tests passed in 146.190407 ms; combined non-Zod regression 112/112 passed in 726.394497 ms, zero failed/cancelled/skipped/todo. Strict TypeScript 5.8.3 no-emit compilation passed for the non-React read helpers and imported service/types. The test tree uses earlier delivery copies, not an exact checkout of main. Customer service/contracts/seed, pagination, Customer/Member/Quote types and ApiError match the current Git blob hashes; other restored source/tests may differ, including formatting. Six existing Zod tests were not executed because dependencies are unavailable. Full local target: 118 tests (110 previous + 8 new). React hook/component build, ESLint, browser and CI remain pending. QD-08 writes only to independent test service instances, not the UI or shared application store.

## 4. Manual acceptance checklist

| ID | Scenario | Expected |
| --- | --- | --- |
| QD-M01 | Open normal detail and empty draft as Admin and Sales | Reference, customer, items, total and status match the list; empty item view intact |
| QD-M02 | Open a Draft edit URL and a non-Draft edit URL | Existing editor data populated; non-Draft redirects to details; saving remains a preview |
| QD-M03 | Open active/archived customer histories, then a newly created customer | Matching historical quotes and links only; archived history retained; new customer empty |
| QD-M04 | Open Dashboard, verify counts, amounts, recent records and status distribution; use empty preview | Original 36 seed quotations; newest records first; empty scenario shows zero without quotation read |
| QD-M05 | Open malformed and unknown quotation IDs; exercise available preview loading/error controls | Missing route shows 404; loading/error screens remain usable; no console errors |
| QD-M06 | Navigate quickly between list, details, customer history and editor; inspect responsive UI | No stale record flash or broken navigation; existing layout retained |

Preview error/loading checks are not real failed-request injection. Do not claim independent browser automation or actual UI quotation persistence from this checklist.

## 5. Closure and next stage

The intended closure gate is 118/118 local tests, four quality commands, dev startup, six manual checks, and repository review. All functional quotation readers are prepared for Task 23 creation, subject to local verification. The full directory is transitional, not a scalable replacement for targeted history queries or the future dashboard aggregate endpoint. Real authorization, durability, decimal arithmetic, audit history, dynamic dashboard periods, and concurrency remain future work.

## 6. Final Repository Review — Task 22

**Review date:** 11 December 2026.

**Reviewed implementation:** `be7a51a8b20ca948ccc1b59346933c4000e76011`

**Branch:** `feature/quotation-details`

**Baseline:** `2a4f1d2489e240ed7f0d2ec9ec513179fc2495c2`

### Repository verification

The implementation branch is one commit ahead and zero commits behind main. The comparison contains ten changed files, with 453 additions and 20 deletions.

All reviewed changes are related to Task 22. No dependency, stylesheet, service contract, database schema, or quotation mutation rule changes were introduced.

### Implementation verification

- Quotation details use direct service lookup.
- Customer quotation history uses the canonical customer identifier.
- Dashboard quotation data uses the shared paginated directory.
- Draft editing resolves quotation data from the shared service.
- Non-Draft editing routes redirect to quotation details.
- Functional quotation fixture reads were removed from PreviewScreen.
- Design-review sample navigation retains fixture identifiers only.
- Loading, error, missing-record and retry handling are preserved.
- Obsolete asynchronous results are prevented from updating the current view.
- Existing quotation mutation controls remain previews.

### Automated verification

All eight new test cases, QD-01 through QD-08, are present in the reviewed commit.

| Verification | Result |
| --- | --- |
| Previous approved automated tests | 110 |
| New automated test definitions | 8 |
| Expected full suite | 118 |
| Documented preparation tests | 8/8 passed |
| Documented preparation regression | 112/112 passed |
| Local automated testing | Passed, developer-reported |
| Exact local test count | Not independently verified |
| Independent execution during final review | Not performed |
| Browser automation | Not performed |

The developer confirmed successful local testing before pushing the implementation. Exact terminal output, execution duration, tested working-tree equivalence and individual quality command results were not supplied for this review.

### Review limitations

The repository review establishes the implementation structure and static correctness of the inspected read paths. It does not establish independent browser execution or a fresh automated test run.

The full directory reader remains a transitional implementation. Production dashboard aggregation, HTTP request cancellation, monetary precision, durable persistence and audit history remain future work.

### Review decision

Static implementation review: Approved.

No mandatory implementation change was identified within the reviewed Task 22 scope.

The documentation was subsequently reviewed and Task 22 was approved for merge (97/100). Its integrated read paths are present on main and are reused by Tasks 23 and 24. The later full regression logs show that all eight QD tests passed, within the 126/126 and 134/134 suites respectively. The original standalone Task 22 count and timing remain unverified; later regression evidence is not a reconstruction of that earlier run.

## 7. Subsequent Verification — Tasks 23 and 24

All eight QD tests passed in the developer-supplied Task 23 and Task 24 full regression logs. Task 23 local verification passed 126/126 automated tests and 4/4 quality checks; Task 24 passed 134/134 automated tests and 4/4 quality checks. Both tasks' seven manual acceptance scenarios passed according to developer confirmation. These results do not establish a separate historical Task 22 manual checklist or independent browser run. The quotation creation workflow and dynamic forms reuse the same read service; existing draft updates and status changes remain deferred to Task 26. See [Task 23 verification](./quotation-creation.md#12-final-verification-results--task-23) and [Task 24 verification](./quotation-items.md#6-automated-verification).

## 8. Subsequent Integration — Task 26

The details page now performs permitted status changes via the existing shared service after confirmation. It renders the returned snapshot only after success; failed operations keep the dialog open with a safe error. The edit action is restricted to Draft, and direct non-Draft edit routes redirect to details using the existing route guard. The timeline remains derived from status, not a persisted audit trail. List, history and Dashboard readers obtain updated records on navigation.

Local verification: 12/12 targeted mutation tests (188.5451 ms), 158/158 full regression tests (1978.3039 ms), 10/10 developer-reported manual acceptance checks and 4/4 quality checks passed. No failed, cancelled, skipped or todo tests. Vite 8.3.8 production build and development startup succeeded. Reviewed implementation: `afcb5052844a3ee9256293328903b65be098bd6b`. Static code review: approved (97/100); documentation review and merge pending at this snapshot. The complete local suite and manual checks were developer-performed; independent full execution, CI, browser automation and exact tested working-tree equivalence are not claimed.

See [Edit Draft & Status Transitions](./quotation-mutations.md).
