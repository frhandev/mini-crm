# Mini CRM — Quotation Types, Contracts & Mock Service (Task 20)

## 1. Scope and baseline

**Reading guide:** Sections 1–5 record the Task 20 service foundation and its historical verification state. Sections 6–12 track later integration. The current UI supports normal draft creation, dynamic items, shared fixed-point monetary validation, draft updates and permitted status changes. See Sections 11–12 for the Task 26 and Task 27 results.

Task 19 was approved at `69e43ed54edb5086c3cac4e0ce59cff2f2b8b284` and merged into main at `1bfcba577cb37e089e6f7f660f6008b6a5fedd50`. Task 20 establishes the mock quotation data/service layer while preserving existing customer behavior and UI design. The current `Quote`, `Item`, `Status`, `Member`, `PaginatedResponse<T>` and `ApiError` types are reused. No new dependency, route, component, CSS, HTTP endpoint implementation or persistent storage is introduced.

Sources reviewed: [API Contracts, Section 5](./api-contracts.md#5-quotation-endpoints) and [Requirements Specification](./requirements.md), particularly BR-01–BR-06, BR-08 and OD-03/04/05/06/08/09. These are proposed project contracts, not evidence of an implemented server.

| File | Responsibility |
| --- | --- |
| `frontend/src/features/quotations/quotation-contracts.ts` | Request/response DTOs, list query and service interface |
| `frontend/src/features/quotations/quotation-seed.ts` | Original 36 quotations with stable IDs, references, timestamps, customer relationships, statuses and empty draft |
| `frontend/src/features/quotations/mock-quotation-service.ts` | Isolated store factory, shared singleton, customer eligibility, read/write validation, provisional amount and state rules |
| `frontend/src/preview/fixtures.ts` | Copy seed for unchanged preview consumers; existing customer/member/activity fixtures preserved |
| `frontend/tests/quotation-service.test.mjs` | Sixteen new service and cross-service integration cases |

## 2. Contracts and implementation

| Service method | Planned HTTP contract | Success |
| --- | --- | --- |
| `getQuotations(actor, query?)` | GET `/api/quotations` | 200 |
| `getQuotationById(actor, id)` | GET `/api/quotations/{id}` | 200 |
| `createQuotation(actor, input)` | POST `/api/quotations` | 201 |
| `updateQuotation(actor, id, input)` | PUT `/api/quotations/{id}` | 200 |
| `changeQuotationStatus(actor, id, input)` | PATCH `/api/quotations/{id}/status` | 200 |

Create and update payloads contain only `customerId` and `items` (each with description, quantity, unitPrice). The status payload contains only `status`. The service constructs its own ID, reference, UTC timestamp and initial Draft state. The provisional `QuotationResponse` extends existing `Quote` with derived `totalAmount`; this is not a finalized HTTP DTO. No taxes, discounts, currency conversion, persisted line-item IDs or final monetary precision are implemented. The response includes items for both list and detail; future HTTP list projection may be smaller.

List: reference substring search (trimmed, case-insensitive); exact status/customer ID filters before pagination; default page 1, size 20, provisional maximum 100; newest first, ID tie-break; valid empty filters/out-of-range page return empty items and correct metadata. A valid UUID customer filter need not identify an existing customer. UUIDs are validated and normalized to lowercase. Both active mock roles can access all records; missing/disabled actors receive 401. Actual record-level permissions are open under OD-03.

`createMockQuotationService(customers, seed)` accepts a `Pick<CustomerService, 'getCustomerById'>` and a trusted seed. Tests use independent instances and explicit injected customer readers; `quotationService` defaults to the existing shared `customerService` instance. Customer eligibility is resolved from the service at mutation time, not from a static customer snapshot. `Map` stores copied quotes, and copies of nested items are returned to callers. Seed data is trusted; caller-controlled seed validation is not a public operation. The old fixtures import a deep copy of the single quotation seed; they are not live reads of the writable store. Tasks 21–22 must migrate readers (including customer history and dashboard before functional quotation writes) before Tasks 23–26 enable mutations in UI. No quote mutation is wired to UI in Task 20.

## 3. Business rules and provisional decisions

- BR-01: existing active customer required for new quotation; malformed ID 400, absent customer 404, archived customer 409.
- BR-02/03: empty draft permitted; submitted items require a trimmed non-empty description, finite numeric quantity > 0, finite numeric unit price >= 0, finite aggregate total. Invalid input returns 400 without partial store mutation. Extra system fields and item fields are ignored.
- BR-04 / OD-05: provisional `QUO-YYYY-NNNN`, UTC creation year, next suffix above existing numeric suffixes for the year. Reference is unchanged on edit/status change. Allocation and insertion are synchronous after the customer check, within one store only; no durable uniqueness guarantee. Production requires a database constraint and transactional allocation.
- BR-05: only Draft content can change; the entire item array is replaced atomically within one in-memory record. No partial item endpoints. Non-draft content update returns 409.
- BR-06: Draft -> Sent (at least one valid item), Sent -> Accepted or Rejected. Terminal states cannot change. Unknown target status returns 400; disallowed transitions return 409. No automatic email sending.
- OD-04 and customer reassignment: provisional choice for this mock: a draft may be reassigned to an active customer; saving against an archived customer and sending an archived customer's draft are blocked. Existing sent quotations remain readable and their acceptance/rejection may be recorded even after customer archival. This does not settle company policy. Existing preview edit screens still allow their prior demonstration behavior; service-backed UI must reflect these rules later.
- OD-06: raw finite JavaScript `number` arithmetic only, no rounding or monetary precision claim. Final numeric rules and validation are Task 25/Backend scope. `totalAmount` is derived from validated items, not client-provided totals.
- OD-08: pagination limits, ordering and DTO/error conventions are provisional, aligned with customer mock where applicable.
- OD-09: repeat status requests return 409 provisionally (no same-state success). The service compares a captured record object with the current Map record after asynchronous eligibility checks to reject stale overlapping draft updates/sends. This is not optimistic concurrency for a real API, transaction isolation across customer/quotation stores, or a substitute for server-side concurrency and idempotency controls.

## 4. Verification

Run in `frontend/` using existing installed dependencies and Node 24 LTS:

```bash
npm test
npm run format
npm run format:check
npm run lint
npm run build
npm run dev
```

Expected: 100 tests (84 previous + 16 new). To run only new tests: `node --test tests/quotation-service.test.mjs`. Node 22.12–22.17 needs `--experimental-strip-types`.

### Preparation verification

- New service tests: 16/16 passed (Node 22.16.0, `--experimental-strip-types`), 190.879064 ms.
- Combined isolated non-Zod regression: 94/94 passed (78 previous + 16 new), 628.982392 ms; zero failed/cancelled/skipped/todo.
- Strict TypeScript 5.8.3 compilation with no emit, bundler resolution and existing alias mapping passed for the three new TS modules and imported non-React dependencies.
- Exact baseline Git blob hashes verified for the customer service, seed, contracts, customer directory, Customer/Quote/Member/pagination types, ApiError and original preview fixtures. An executable deep equality check against the original fixture seed passed for all 36 quotations. Other older test/helper sources were restored from previous delivery archives and are not all byte-identical to baseline. This does not replace the local exact-working-tree run.
- Three prior documentation files verified against baseline blob hashes before updates. Six existing Zod tests excluded from isolated combined run due to unavailable installed dependencies; they passed in Task 19 local run. Full local run, Prettier, ESLint, application build, manual browser and CI remain pending. No changes pushed remotely.

| ID | Coverage | Preparation result |
| --- | --- | --- |
| QS-01 | 36 seed records, unique references, relationships, empty draft, derived total | Pass |
| QS-02 | Search + status/customer filters and pagination | Pass |
| QS-03 | Empty filter and out-of-range page | Pass |
| QS-04 | Invalid query and malformed/missing quotation IDs | Pass |
| QS-05 | Both active roles, protected metadata, unique generated references | Pass |
| QS-06 | Live customer creation/archive integration | Pass |
| QS-07 | Missing/archived/malformed customer rejection without mutation | Pass |
| QS-08 | Invalid items, sparse arrays, aggregate overflow, atomic rejection | Pass |
| QS-09 | Draft replacement, trim, metadata and derived total | Pass |
| QS-10 | Invalid draft replacement leaves original untouched | Pass |
| QS-11 | Empty draft and disallowed/invalid/repeated transitions | Pass |
| QS-12 | Sent/Accepted/Rejected paths and immutable non-draft content | Pass |
| QS-13 | Provisional archived customer and reassignment policy | Pass |
| QS-14 | Missing and disabled actors denied all operations | Pass |
| QS-15 | Nested defensive copies and isolated stores | Pass |
| QS-16 | Delayed stale update cannot overwrite sent record | Pass |

### Manual UI regression (developer-reported pass)

| ID | Check | Expected | Result |
| --- | --- | --- | --- |
| QM-01 | Open dashboard, quotation list and existing quotation details | Same seeded records, statuses, references and displayed amounts | Pass |
| QM-02 | Open customer histories and draft editor (including empty draft) | Same existing relationships and preview behavior | Pass |
| QM-03 | Create/edit/archive a customer, navigate to new quotation picker | Existing shared-customer behavior and archive restrictions unchanged | Pass |
| QM-04 | Switch Admin/Sales; inspect responsive UI and console | Existing design/role guards preserved; no new errors | Pass |

No browser-driven quotation persistence is expected in this task. Do not use the UI to claim that the new mock quotation writes are wired. Service-level tests are the verification of those methods.

### Local verification results — Task 20

**Status:** Static code review approved; local verification passed; final documentation commit pending review.

**Report date:** 9 December 2026.

**Reviewed implementation:** `4127b3d8edeb4c8331ca620b246f0b20b6eb8eb0` on `feature/quotation-service`, based on `1bfcba577cb37e089e6f7f660f6008b6a5fedd50`. One commit ahead and zero behind main. The five intended source/test files are present in the diff; no unrelated files or CI check runs were recorded. The service, DTO, seed and preview adapter were inspected; all 16 named tests are present in the committed test file.

**Environment:** Windows PowerShell, `C:\Users\Farhan\Documents\GitHub\mini-crm\frontend`, Vite 8.3.8. Exact Node/browser versions and tested local SHA were not reported. The local path differs from the preceding task; timing differences do not establish a performance regression.

Task 20 local verification: 100/100 automated tests passed via `npm test` (terminal evidence), including all 84 prior tests and 16 new quotation service tests. All 4/4 standard quality checks passed, and the development server started successfully. All 4/4 manual regression checks passed as confirmed by the developer. No independent browser execution, CI result or exact tested local SHA is claimed. Final documentation repository review is pending. The existing non-blocking Vite chunk-size warning remains.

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
| Total | 100 | 0 |

Duration: 1232.0858 ms; zero failed, cancelled, skipped or todo. All six Zod tests excluded from preparation passed locally.

| ID | New test (terminal evidence) | Result | Duration (ms) |
| --- | --- | --- | ---: |
| QS-01 | seed retains 36 records, stable references, customer relationships and the empty draft | Pass | 2.7452 |
| QS-02 | reference search, customer and status filters combine before pagination | Pass | 1.4508 |
| QS-03 | empty filters and pages beyond the final page are successful | Pass | 0.3589 |
| QS-04 | invalid list queries and record identifiers return 400 or 404 | Pass | 1.2828 |
| QS-05 | both active roles create drafts, with generated identifiers and unique references | Pass | 4.5335 |
| QS-06 | creation uses the injected live customer service rather than static customer data | Pass | 0.6861 |
| QS-07 | missing, archived and malformed customers are rejected without writes | Pass | 0.3871 |
| QS-08 | invalid item values and overflow are rejected atomically | Pass | 0.7069 |
| QS-09 | draft replacement normalizes item fields, recomputes totals and preserves metadata | Pass | 0.6875 |
| QS-10 | invalid draft update does not partially replace existing data | Pass | 0.4986 |
| QS-11 | empty draft cannot be sent and invalid or repeated transitions are rejected | Pass | 0.5307 |
| QS-12 | valid drafts become Sent, then Accepted or Rejected; content remains locked | Pass | 0.6897 |
| QS-13 | archive policy blocks sending or editing for the archived customer but allows active reassignment and recording prior sent outcomes | Pass | 20.1905 |
| QS-14 | unauthenticated and disabled actors cannot read or mutate quotations | Pass | 0.7929 |
| QS-15 | deep copies protect nested items, input and independent service instances | Pass | 0.6493 |
| QS-16 | overlapping draft update and send cannot overwrite a newer quotation snapshot | Pass | 0.3672 |

| Command | Result |
| --- | --- |
| `npm run format` | Pass |
| `npm run format:check` | Pass; all matched files use Prettier code style |
| `npm run lint` | Pass; no errors reported |
| `npm run build` | Pass; existing chunk-size warning |
| `npm run dev` | Started successfully |

| Build metric | Result |
| --- | ---: |
| Vite | 8.3.8 |
| Transformed modules | 2412 |
| Build duration | 2.25 s |
| HTML (gzip) | 0.47 kB (0.30 kB) |
| CSS (gzip) | 43.69 kB (9.64 kB) |
| JavaScript (gzip) | 566.40 kB (181.61 kB) |
| Dev startup | 813 ms |

The development server started at `http://localhost:5173/`. The existing >500 kB chunk warning is deferred to performance refinement. The build size reflects the preview seed extraction; it does not measure the full future integrated quotation service. Build durations are local observations, not benchmarks.

**Manual verification:** All four QM-01–QM-04 checks passed according to developer confirmation. These are not independent DOM/browser tests. Quotation writes are still not connected to UI. The passing service tests validate the current mock rules, not real HTTP or production security. The stale-record comparison protects overlapping writes to one quotation within one store; it does not protect against cross-store races, stale form submissions or distributed requests. The archived-draft/reassignment, reference, money and repeat-transition policies remain provisional. No mandatory code change is required at this scope. No remote changes were made by the reviewer.

## 5. Next stage

Task 21 integrates list/search/filter/pagination. Task 22 integrates quotation details and history and replaces remaining functional quotation fixture reads before any UI write is enabled. Tasks 23–26 wire creation, dynamic items, monetary rules and draft/state transitions. Customer store remains shared. Production ASP.NET Core authorization, atomic persistence, audit history, database reference uniqueness, final decimal policy and concurrency remain future work.

## 6. Subsequent integration — Task 21

Task 21 connects only the quotation list to the shared `quotationService` via `useQuotations` and a cancellable-result loader. Reference search is debounced by 300 ms; status/customer filters and newest/oldest ordering reset pagination. Six records per page are requested from the service; filtering and sorting precede slicing. `sortOrder` is a mock-only OD-08 extension, not a finalized HTTP parameter. The existing table, toolbar, customer directory, pagination and empty-state components remain in use. Archived customers remain available as historical quotation filters. Loading, safe errors, retry, empty results and out-of-range recovery are supported. Details, customer history, dashboard and draft editors still use their previous quotation snapshot until Task 22; UI mutations remain disabled. Ten new automated tests passed in isolation; combined non-Zod regression 104/104. Full local target: 110 tests. See [Quotation List](./quotation-list.md).

Task 21 local verification: 110/110 automated tests passed via `npm test` (terminal evidence), including all 100 previous tests and 10 new quotation list tests. All 4/4 standard quality checks passed, and the development server started successfully. All 6/6 manual acceptance checks passed as confirmed by the developer. No independent browser execution, CI result or exact tested local SHA is claimed. Final documentation repository review is pending. The existing non-blocking Vite chunk-size warning remains. See [Task 21 local verification](./quotation-list.md#local-verification-results--task-21).

## 7. Subsequent integration — Task 22

Task 22 migrates quotation details, draft editor, customer history and Dashboard to the existing shared quotation service. Direct detail requests use the route ID; history uses the canonical customer filter and Dashboard reads the full paginated directory. Existing list, layout and mock mutation rules remain unchanged. Only design-review sample navigation still uses quotation fixture IDs; no functional screen reads quotation content from fixtures. Eight new tests and 104 previous non-Zod tests passed in isolation (112/112); full local target is 118 tests. UI quotation writes remain previews until Tasks 23–26. Dynamic dashboard periods, monetary precision and production persistence/authorization remain future work. See [Quotation Details & History](./quotation-details.md).

### Task 22 — Shared Reader Integration Review

The shared quotation service is now consumed by the quotation list, direct details, customer history, Dashboard and draft editor.

The reviewed implementation uses the same singleton service without introducing an additional functional quotation store. Customer history preserves archived relationships, and the directory reader supports multiple pages.

The QD-08 integration test verifies consistency across service read paths after isolated quotation creation, updates and status transitions.

UI quotation writes remain disabled at this stage. Task 23 introduces the first functional quotation creation workflow.

Reviewed implementation: `be7a51a8b20ca948ccc1b59346933c4000e76011`.

See [Quotation Details & History](./quotation-details.md).

## 8. Subsequent Integration — Task 23

The existing createQuotation method is now integrated into the frontend quotation builder.

The frontend submits customer identifiers and mapped item values. The shared service validates customer eligibility and quotation data and generates identifiers, references, timestamps, totals and initial Draft status.

All functional quotation readers use the same service store. No additional quotation store or dependency was introduced.

Local verification passed with 126/126 automated tests and 7/7 developer-reported manual checks.

Existing draft updates and status transitions remain deferred to Task 26.

See [Quotation Creation & Customer Selection](./quotation-creation.md).

## 9. Subsequent Integration — Task 24

The shared quotation service and contracts remain unchanged. React Hook Form manages the quotation builder, useFieldArray supplies stable UI-only field IDs, useWatch supplies current preview values and Zod validates and normalizes the submitted form. The existing saveNewQuotation helper maps the request and calls the singleton createQuotation method for normal creation. Empty drafts remain valid. The mock service still independently enforces actor, customer eligibility, item and aggregate validation. Existing draft edits and non-normal design scenarios do not mutate quotation data.

All 8/8 targeted tests and 134/134 full regression tests passed, including the existing service tests. All 7/7 manual acceptance checks passed according to developer confirmation; all 4/4 quality checks passed. Production build and development startup succeeded. The implementation was reviewed at `2409df0cdc44ef603a9e6701be15cb5605464bbf` and scored 97/100. No independent execution or CI result is claimed.

The service remains an in-memory mock. Final monetary precision, production authorization, transactional persistence, idempotency and real HTTP integration remain future work. Task 25 addresses monetary calculations and validation consistency; Task 26 integrates draft updates and permitted status changes.

See [Quotation Items & Dynamic Form Arrays](./quotation-items.md).

## 10. Subsequent Integration — Task 25

The Task 25 mock MVP uses TRY only; quantity is 0.001–999,999.999 with up to three decimal places, and unit price is 0–999,999,999.99 TRY with up to two decimal places. Each line total and quotation total is capped at 999,999,999.99 TRY. Round each non-negative line to the nearest kuruş using half-up, then sum rounded line amounts. Empty drafts and zero-price items are allowed. Invalid precision, invalid numeric values and overflow are rejected rather than silently normalized. Portfolio totals sum valid quotations without the single-quotation cap. No tax, discount or currency conversion is introduced. Production approval of OD-06 and decimal enforcement in ASP.NET Core/PostgreSQL remain pending.

The mock service calls `quotationTotalAmount` for response totals and validates numeric input and line overflow with the shared monetary functions before committing create/update operations. `normalizeItems` still rejects malformed objects, sparse arrays and blank descriptions, strips unknown fields, and normalizes negative zero unit price to zero. Total overflow returns `ApiError(400, ...)` before mutation. Sending a draft continues to validate existing items and current customer eligibility. Existing status and authorization semantics are retained. Client-provided totals remain ignored. The seed data is unchanged. The mock response keeps `totalAmount: number` within the bounded cent-resolution range. Production DTO and decimal persistence are not finalized.

Local verification: 7/7 monetary unit tests (290.898 ms), 5/5 monetary integration tests (406.3811 ms), 146/146 full regression tests (1322.0559 ms), 8/8 developer-reported manual acceptance checks and 4/4 quality checks passed. Production build and development startup succeeded. No failed, cancelled, skipped or todo tests. Reviewed implementation: `966c8c44d398644b0cb9650efd21c6fd9a90818b`. Static code review: approved (97/100), with documentation verification and merge pending at the review snapshot. Full-suite execution and manual browser verification were developer-performed; independent full execution, CI results and exact tested working-tree equivalence are not claimed.

See [Monetary Calculations & Validation](./quotation-money.md).

## 11. Subsequent Integration — Task 26

The existing service implementation and contracts are unchanged. Task 26 connects its existing draft update and status methods to the UI. Request mapping sends only editable fields; response totals, metadata and allowed status transitions remain service-controlled. Snapshot comparison in the service prevents a mutation that awaited customer lookup from overwriting a newer quotation snapshot within the same store.

The mock UI and service allow both active roles to edit Draft quotations, including empty drafts, and to replace the customer with an existing active customer. An archived customer cannot remain the selected customer when saving a normal draft update, and a draft associated with an archived customer cannot be sent. Draft -> Sent requires at least one valid line and valid monetary amounts. Sent -> Accepted or Rejected remains possible after customer archival. Sent and terminal quotations cannot be edited; repeated, reverse and otherwise disallowed transitions return 409 in the mock. Marking Sent does not send email. OD-04 and OD-09 production approval, transaction boundaries, stale-client versioning and distributed concurrency remain open.

Local verification: 12/12 targeted mutation tests (188.5451 ms), 158/158 full regression tests (1978.3039 ms), 10/10 developer-reported manual acceptance checks and 4/4 quality checks passed. No failed, cancelled, skipped or todo tests. Vite 8.3.8 production build and development startup succeeded. Reviewed implementation: `afcb5052844a3ee9256293328903b65be098bd6b`. Static code review: approved (97/100); documentation review and merge pending at this snapshot. The complete local suite and manual checks were developer-performed; independent full execution, CI, browser automation and exact tested working-tree equivalence are not claimed.

See [Edit Draft & Status Transitions](./quotation-mutations.md).

## 12. Subsequent Integration — Task 27

Task 27 keeps the service contracts and mock store unchanged. Dashboard uses `readQuotationDirectory` through `useQuotationDirectory` to retrieve every page and calculate current totals, status counts, recent records and trend buckets. Customer directory reads likewise cover every page. The dashboard recalculates when revisited after a mutation. There is no separate dashboard service or fixture-derived activity list in this view.

Task 27 mock OD-07 policy: customer totals include archived records; active customer count excludes archived records. Quotation count, status distribution and total quotation value include all statuses and all creation dates; accepted count and value include only currently Accepted quotations. Recent records are sorted by creation timestamp descending with ascending ID tie-break; show up to five quotations and three customers, including archived customers. The 3/6-month selector affects only the quotation trend. Calendar months use Europe/Istanbul, include the current month through the screen clock snapshot, distinguish years and fill missing months with zero. Future and invalid timestamps are excluded from the trend; invalid timestamps are excluded from recent lists. The trend groups current quotation values by creation date, not historical snapshots, payments or acceptance dates. Accepted quotation value is not collected revenue. The recent customer list is not an audit log. Production metric approval, aggregation, precision-safe response serialization and performance verification remain open.

Local verification: 12/12 targeted Dashboard tests (229.0587 ms), 170/170 full regression tests (1539.0323 ms), 10/10 developer-reported manual acceptance checks and 4/4 quality checks passed. No failed, cancelled, skipped or todo tests. Vite 8.3.8 production build and development startup succeeded. The local full suite and manual checks were developer-performed. The delivered source package was inspected when the remote Task 27 branch was unavailable. Subsequent repository verification confirmed the clean Task 27 merge via PR #26 at `30dc6084693859df743e1f842f0ca094ea374c93`. All 15 changed files matched their pre-conflict-resolution versions by Git blob SHA; the current main retains this merge in its ancestry. Task 27 is closed and merged. No repeat test run was required solely for the cherry-pick and merge; the recorded local test evidence is unchanged. Independent full execution, CI, browser automation and exact tested working-tree equivalence are not claimed.

See [Dashboard Integration](./dashboard-integration.md).

## 13. Shared read lifecycle — Task 29

Task 29 centralizes read-request lifecycle handling in `lib/read-request.ts`: synchronous throws and asynchronous rejections map to safe results, and cleanup suppresses obsolete successes and failures without cancelling the underlying work. Customer/quotation list adapters retain result contracts and map 401/403 to fixed Turkish messages; other errors use feature-specific generic messages. Detail adapters preserve the existing invalid/missing ID policy (400/404 become missing); authorization and unexpected detail errors remain errors. Both directory hooks retain request identity and all-page reads. Multiple-source feedback gives errors priority over loading, retries only currently failed sources, and treats idle, missing and successful reads as ready for page-specific handling. Empty results remain successful reads. No automatic retry or write replay is introduced. Existing mutation handlers and domain validation remain separate.

Quotation service contracts, seed data, money arithmetic and business mutation rules are unchanged. See [Shared Error Handling](shared-error-handling.md) for current verification.
