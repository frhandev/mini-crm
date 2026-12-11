# Mini CRM — Edit Draft & Status Transitions (Task 26)

## 1. Scope and baseline

Review date: 11 December 2026.

- Branch: `feature/quotation-mutations`
- Baseline: `090f7300d74e0024eed1c54edec8273d0f35f96d` (Task 25 merged)
- Reviewed implementation: `afcb5052844a3ee9256293328903b65be098bd6b`
- Commit: `feat(quotations): implement draft editing and guarded status transitions`

This task completes normal quotation content update and status mutation integration at the in-memory frontend scope. It does not introduce an HTTP API, database, new dependencies, a new store, changes to the fixed-point policy, or new status values.

## 2. Business rules and state machine

The mock UI and service allow both active roles to edit Draft quotations, including empty drafts, and to replace the customer with an existing active customer. An archived customer cannot remain the selected customer when saving a normal draft update, and a draft associated with an archived customer cannot be sent. Draft -> Sent requires at least one valid line and valid monetary amounts. Sent -> Accepted or Rejected remains possible after customer archival. Sent and terminal quotations cannot be edited; repeated, reverse and otherwise disallowed transitions return 409 in the mock. Marking Sent does not send email. OD-04 and OD-09 production approval, transaction boundaries, stale-client versioning and distributed concurrency remain open.

| Current | Target | Condition |
|---|---|---|
| Draft | Sent | Non-empty valid items, valid total, active customer |
| Sent | Accepted | Active authorized actor |
| Sent | Rejected | Active authorized actor |

All other transitions, including repeats, are rejected. Terminal states have no outgoing transitions. Only Draft content is editable. Empty Draft records and zero-price valid items remain supported.

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Sent
    Sent --> Accepted
    Sent --> Rejected
    Accepted --> [*]
    Rejected --> [*]
```

## 3. Implementation and architecture

The existing `quotationService` is the only quotation store. `quotation-mutations.ts` maps draft updates to `updateQuotation(actor, id, { customerId, items })` and status changes to `changeQuotationStatus(actor, id, { status })`, bypassing writes in all non-normal scenarios. It provides UI transition guidance and safe operation-specific errors; the service independently validates the live record, actor, customer and monetary rules. The builder retains React Hook Form, Zod, fixed-point calculations, dirty-cancel confirmation and synchronous submission locking. On successful update it navigates to the same quotation ID. The details page renders the returned snapshot only after success, guards repeated confirmation, and retains the dialog on failure. The shared Modal supports an optional `busy` flag (default false) that disables close and prevents escape/outside dismissal during the request. Route remounts refresh readers when navigating; this is not a real-time subscription. The status timeline is derived from the current state, not an audit log.

| File | Change |
|---|---|
| frontend/src/features/quotations/quotation-mutations.ts | New: DTO mapping, preview isolation, transition guidance, safe errors |
| frontend/src/features/quotations/QuotationBuilderPage.tsx | Modified: normal draft updates, active customer check, shared create/update flow |
| frontend/src/features/quotations/QuotationDetailsPage.tsx | Modified: confirmation, pending/error/success handling, returned snapshot |
| frontend/src/components/shared/Modal.tsx | Modified: optional busy state, guarded dismissal |
| frontend/tests/quotation-mutations.test.mjs | New: 12 targeted tests |

The repository comparison against main contains five files, 454 additions and 48 deletions, one commit ahead and zero behind at implementation review. No stylesheet, package, service implementation, contract, route or monetary engine changes were present in that commit.

## 4. Request mapping and data consistency

The draft update payload includes only `customerId` and copied normalized items (`description`, `quantity`, `unitPrice`); the existing record ID is passed separately. The status payload includes only `status`. The service recalculates monetary totals, preserves ID, reference, creation timestamp and permitted status, and rejects invalid operations before writing. Task 25 arithmetic uses TRY minor units and per-line half-up rounding. No BigInt is serialized.

The shared service remains authoritative for the mock. UI transition checks are advisory, not security boundaries. All readers use the same store; navigation after a write retrieves current data. The details page uses the returned snapshot for immediate status display. If a response references a changed customer, it navigates to the quotation route for a fresh read.

## 5. Error and pending behavior

| Status | Meaning |
|---|---|
| 400 | Invalid request or monetary values |
| 401 | Unauthenticated or inactive actor |
| 403 | Permission error (safe mapped message) |
| 404 | Missing quotation/customer |
| 409 | Conflict with current quotation/customer state |
| 500 or unexpected | Safe operation-specific fallback |

Synchronous refs prevent duplicate in-flight submissions. Buttons and controls reflect pending state. Failed updates preserve form data; failed status mutations preserve the current display and leave confirmation available for retry. Modal busy mode blocks dismissal while pending. The mounted flag suppresses late UI state updates, not the underlying operation.

## 6. Requirements traceability

| Requirement | Contribution |
|---|---|
| FR-06, FR-07 | Update existing draft contents and customer assignment |
| FR-08 | Retain shared monetary calculation and validation |
| FR-09 | Guard permitted state transitions and terminal states |
| BR-01, BR-02, BR-03 | Enforce customer eligibility, send requirements and valid items |
| BR-04, BR-05, BR-06, BR-08 | Preserve identity, lock sent content, enforce state machine and mock service authority |
| OD-04, OD-09 | Implement provisional mock lifecycle rules; production decisions remain open |

## 7. Automated verification

| ID | Coverage | Result |
|---|---|---|
| QT-01 | Allowed transitions and independent arrays | Passed |
| QT-02 | UI guidance rejects invalid, empty, archived and invalid-amount sends | Passed |
| QT-03 | All non-normal scenarios bypass both mutations | Passed |
| QT-04 | Update forwards existing ID and editable DTO only | Passed |
| QT-05 | Status forwards actor, ID and target only | Passed |
| QT-06 | Safe operation-specific error mapping | Passed |
| QT-07 | Both roles update identity-preserving drafts; readers agree | Passed |
| QT-08 | Archived draft rejected until active reassignment | Passed |
| QT-09 | Empty draft allowed; send and invalid amounts rejected atomically | Passed |
| QT-10 | Both terminal outcomes preserve amounts and reject reverse/repeated changes | Passed |
| QT-11 | Unauthorized and missing-record attempts preserve store | Passed |
| QT-12 | Overlapping update and send cannot overwrite winning mutation | Passed |

| Suite | Passed | Failed |
|---|---:|---:|
| Customer Module | 84 | 0 |
| Quotation Service | 16 | 0 |
| Quotation List | 10 | 0 |
| Quotation Details | 8 | 0 |
| Quotation Creation | 8 | 0 |
| Quotation Items | 8 | 0 |
| Monetary Calculations | 12 | 0 |
| Quotation Mutations | 12 | 0 |
| **Total** | **158** | **0** |

Targeted local duration: 188.5451 ms. Full local regression duration: 1978.3039 ms. Failed, cancelled, skipped and todo tests: zero.

Previously reported independent targeted verification: 12/12 passed in 227.44 ms using Node.js 22.16.0 and a partial local project reconstruction; not a full checkout. The final local results above come from the developer's terminal output.

Commands from frontend:

```powershell
node --test tests/quotation-mutations.test.mjs
npm test
npm run format
npm run format:check
npm run lint
npm run build
npm run dev
```

## 8. Manual acceptance

| ID | Scenario | Result |
|---|---|---|
| QT-M01 | Edit draft: add/remove/edit items; preserve ID/reference and recompute total | Passed |
| QT-M02 | Save empty draft, zero total, prevent send | Passed |
| QT-M03 | Draft to Sent; edit disappears and decision actions appear | Passed |
| QT-M04 | Sent to Accepted; terminal actions hidden | Passed |
| QT-M05 | Sent to Rejected; terminal actions hidden | Passed |
| QT-M06 | Archived draft block, active reassignment and prior Sent outcome | Passed |
| QT-M07 | Admin and Sales workflows | Passed |
| QT-M08 | Details/list/history/Dashboard and filters agree | Passed |
| QT-M09 | Direct non-Draft edit route, cancel, confirmation and duplicate prevention | Passed |
| QT-M10 | Non-normal previews isolated; creation and monetary validation regressions | Passed |

All ten scenarios passed according to the developer's explicit checklist submission. Independent browser execution is not claimed.

## 9. Quality and build

| Command | Result |
|---|---|
| npm run format | Passed |
| npm run format:check | Passed |
| npm run lint | Passed |
| npm run build | Passed |
| npm run dev | Started successfully |

| Metric | Task 25 | Task 26 |
|---|---:|---:|
| Vite | 8.3.8 | 8.3.8 |
| Modules | 2422 | 2423 |
| Build duration | 1.64 s | 1.73 s |
| JavaScript | 590.36 kB | 593.24 kB |
| JavaScript gzip | 188.20 kB | 188.87 kB |
| CSS | 43.72 kB | 44.20 kB |
| CSS gzip | 9.65 kB | 9.70 kB |
| Dev startup | 374 ms | 361 ms |

JavaScript increased by 2.88 kB (~0.49%). The existing >500 kB chunk warning is non-blocking. The CSS output changed although no stylesheet source changed in the reviewed commit. Local formatting output also mentions some files outside the five-file commit; exact tested working-tree equivalence is not independently established.

## 10. Limitations and future work

- All writes are in-memory; full reload restores seed records. Mock actor checks are not production authorization.
- No persisted transition timestamps, audit trail, email delivery, version/ETag or distributed concurrency.
- The existing mock snapshot check addresses overlapping writes in the same instance, not stale forms submitted later or cross-store races.
- Pending UI protection does not cancel an already-started operation on navigation; global unsaved-navigation protection is not introduced.
- The UI uses loaded snapshots and relies on service-side validation of live state. A conflict may require navigating away/back to reload; no automatic conflict reconciliation is introduced.
- Independent React DOM/browser automation and CI verification are not claimed.
- Production OD-04/OD-09 approval, decimal enforcement (OD-06), actual HTTP contracts, database persistence and authorization remain future work.
- Dashboard period/metric refinement remains Task 27 scope.

## 11. Final assessment

| Category | Score |
|---|---:|
| Functional correctness | 30/30 |
| Code quality | 25/25 |
| Architecture and best practices | 19/20 |
| Testing and security | 14/15 |
| Git and documentation | 9/10 |
| **Total** | **97/100** |

Local verification: 12/12 targeted mutation tests (188.5451 ms), 158/158 full regression tests (1978.3039 ms), 10/10 developer-reported manual acceptance checks and 4/4 quality checks passed. No failed, cancelled, skipped or todo tests. Vite 8.3.8 production build and development startup succeeded. Reviewed implementation: `afcb5052844a3ee9256293328903b65be098bd6b`. Static code review: approved (97/100); documentation review and merge pending at this snapshot. The complete local suite and manual checks were developer-performed; independent full execution, CI, browser automation and exact tested working-tree equivalence are not claimed.

No mandatory code fix was identified within Task 26 scope. Documentation package contains full updated copies of ten prior documents plus this new document. Merge remains pending at this review snapshot.

## 12. Next stage

Task 27 — Dashboard Integration. Core customer and quotation operations are functional at mock frontend scope after Task 26 closure. No later task is implemented here.

## 13. Closure and Subsequent Integration — Task 27

Task 26 was approved (98/100) and merged at `4c8fea9af32c77f14cf4677c4f7c75fc81d3c37b`. Task 27 derives Dashboard counts and amounts from current shared service records, so create, draft edit, customer reassignment and permitted status transitions are visible after navigation. Draft edits do not increase quotation count; accepted and rejected statuses affect the corresponding distribution counts. A status change is not a payment. The recent customer list is creation-based rather than an audit log. Existing mutation rules, locking and service contracts remain unchanged.

Local verification: 12/12 targeted Dashboard tests (229.0587 ms), 170/170 full regression tests (1539.0323 ms), 10/10 developer-reported manual acceptance checks and 4/4 quality checks passed. No failed, cancelled, skipped or todo tests. Vite 8.3.8 production build and development startup succeeded. The local full suite and manual checks were developer-performed. The delivered source package was inspected when the remote Task 27 branch was unavailable. Subsequent repository verification confirmed the clean Task 27 merge via PR #26 at `30dc6084693859df743e1f842f0ca094ea374c93`. All 15 changed files matched their pre-conflict-resolution versions by Git blob SHA; the current main retains this merge in its ancestry. Task 27 is closed and merged. No repeat test run was required solely for the cherry-pick and merge; the recorded local test evidence is unchanged. Independent full execution, CI, browser automation and exact tested working-tree equivalence are not claimed.

See [Dashboard Integration](./dashboard-integration.md).
