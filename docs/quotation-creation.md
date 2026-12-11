# Mini CRM — Quotation Creation & Customer Selection (Task 23)

## 1. Scope

Task 23 introduces the first functional quotation creation workflow in the frontend.

Authorized Admin and Sales Employee users can select an active customer, create a draft quotation with zero or more valid items, and navigate to the created quotation's details.

The existing quotation builder design, shared quotation service, customer directory, routes and service contracts are reused.

Existing draft updates and quotation status transitions remain outside this task.

## 2. Architecture

| File | Responsibility |
| --- | --- |
| quotation-creation.ts | Customer selection validation, DTO mapping, creation orchestration and safe error mapping |
| QuotationBuilderPage.tsx | Form state, customer selection, submission, loading, error handling and navigation |
| quotation-creation.test.mjs | Automated creation and integration verification |

The quotation builder uses the existing singleton quotationService. No additional quotation store, dependency, database schema or HTTP endpoint is introduced.

## 3. Business Rules

- Both Admin and Sales Employee users may create quotations.
- The selected customer must exist and must not be archived.
- Empty drafts are allowed.
- Existing line items must have a non-empty description, positive finite quantity and non-negative finite unit price.
- The service generates quotation identifiers, references, timestamps and initial Draft status.
- Client-generated reference numbers and monetary totals are not submitted.
- The service remains responsible for validating the customer's current eligibility and quotation data.

## 4. Implementation

The existing customer directory provides customer selection data. Archived customers are excluded from new quotation selection.

Customer preselection through the existing customer-specific navigation is retained.

The creation helper maps form values to CreateQuotationRequest and removes UI-only item keys.

The quotation builder uses a synchronous submission lock and a rendering state to prevent duplicate submissions while a save is in progress.

Successful creation navigates to the quotation details route using the identifier returned by the service. Failed requests preserve form values and display safe Turkish messages.

Non-normal design preview scenarios do not perform real mutations. Editing an existing draft remains a preview until Task 26.

Effect cleanup prevents late completion from navigating away from a subsequently opened screen. It does not cancel the underlying mutation.

## 5. Data Consistency

The quotation is created in the same shared service store used by the quotation list, details, customer history and Dashboard directory.

These consumers reload through their existing service readers when revisited.

No additional fixture writes or synchronization mechanism is introduced.

## 6. Automated Testing

| ID | Coverage | Result |
| --- | --- | --- |
| QC-01 | Customer selection validation | Passed |
| QC-02 | Request mapping and defensive copies | Passed |
| QC-03 | Preview mutation isolation | Passed |
| QC-04 | Empty draft creation for both roles | Passed |
| QC-05 | Cross-reader consistency | Passed |
| QC-06 | Live customer eligibility | Passed |
| QC-07 | Invalid items and authentication | Passed |
| QC-08 | Safe error mapping | Passed |

Eight new test cases are introduced.

Verified full suite: 126/126 tests passed, including all eight new tests and 118 previous tests.

Run from frontend:

```powershell
node --test tests/quotation-creation.test.mjs
npm test
npm run format
npm run format:check
npm run lint
npm run build
npm run dev
```

## 7. Manual Acceptance Testing

| ID | Scenario | Expected result |
| --- | --- | --- |
| QC-M01 | Create an empty draft as Admin and Sales Employee | A new Draft is created with a unique reference |
| QC-M02 | Submit without selecting a customer | Validation message; no quotation created |
| QC-M03 | Open creation through an active customer's details | Customer is preselected; archived customers are excluded |
| QC-M04 | Create a quotation with valid items; attempt invalid items | Valid items are saved; invalid items are rejected |
| QC-M05 | Inspect list, details, customer history and Dashboard after creation | New quotation data is visible consistently |
| QC-M06 | Attempt rapid repeated submission, cancel dirty changes, and use design previews | No duplicate submission from the same form; previews do not mutate data |
| QC-M07 | Open an existing draft and submit its editor | Editing remains a preview and does not create or update a quotation |

All seven manual acceptance scenarios passed according to developer confirmation.

## 8. Requirements Traceability

- FR-06 — Quotation Management
- FR-07 — Quotation Items (initial item submission only)
- US-006 — Create and Manage Quotation
- BR-01 — Active Customer Requirement
- BR-02 — Minimum Quotation Items
- BR-03 — Valid Quotation Items
- BR-04 — Unique Quotation Reference
- BR-06 — Initial Draft Status

## 9. Known Limitations

- Data is stored in memory and is reset on a full page refresh.
- Mock authentication and authorization do not provide production security.
- The submission lock is local to the current form and is not server-side idempotency.
- No atomic cross-store transaction is available.
- Monetary precision and rounding remain provisional under OD-06.
- Reference numbering remains provisional under OD-05.
- Production authorization, API conventions and concurrency remain subject to OD-03, OD-08 and OD-09.
- Global unsaved-change protection remains incomplete.
- Browser automation and independent UI failure injection are not included.

## 10. Next Stage

Task 24 improves quotation item form management.

Task 25 finalizes monetary calculations and validation.

Task 26 integrates existing draft updates and permitted quotation status transitions.

## 11. Verification Status

Task 23 is complete and approved. Local verification passed with 126/126 automated tests, 7/7 developer-reported manual checks and 4/4 quality checks. The implementation and verification documentation are present on main. See Section 12 for detailed results. Independent test execution, browser automation and CI verification were not performed by the reviewer.

## 12. Final Verification Results — Task 23

**Review date:** 11 December 2026.

**Reviewed commit:** `a40229875d746d0bc85a1a7353e6fbe938c95664`

**Repository status:** Implementation available on main.

### Automated Testing

| Test Suite | Passed | Failed |
| --- | ---: | ---: |
| Customer Module | 84 | 0 |
| Quotation Service | 16 | 0 |
| Quotation List | 10 | 0 |
| Quotation Details | 8 | 0 |
| Quotation Creation | 8 | 0 |
| Total | 126 | 0 |

- Targeted test duration: 157.1159 ms.
- Full regression duration: 953.9776 ms.
- Failed tests: 0.
- Cancelled tests: 0.
- Skipped tests: 0.
- Todo tests: 0.

All QC-01 through QC-08 automated tests passed according to the supplied terminal output.

### Quality Checks

| Command | Result |
| --- | --- |
| npm run format | Passed |
| npm run format:check | Passed |
| npm run lint | Passed |
| npm run build | Passed |

### Production Build

| Metric | Result |
| --- | --- |
| Vite version | 8.3.8 |
| Transformed modules | 2421 |
| Build duration | 1.67 seconds |
| JavaScript bundle | 576.73 kB |
| JavaScript gzip | 184.32 kB |
| CSS bundle | 43.69 kB |
| CSS gzip | 9.64 kB |

The existing bundle-size warning remains non-blocking and is deferred to the performance refinement phase.

### Manual Acceptance Results

| ID | Scenario | Result |
| --- | --- | --- |
| QC-M01 | Empty draft creation for both roles | Passed |
| QC-M02 | Missing customer validation | Passed |
| QC-M03 | Customer preselection and eligibility | Passed |
| QC-M04 | Valid and invalid initial items | Passed |
| QC-M05 | Cross-reader consistency | Passed |
| QC-M06 | Duplicate submission, cancellation and preview isolation | Passed |
| QC-M07 | Existing draft editor isolation | Passed |

All seven manual acceptance scenarios passed according to developer confirmation.

### Repository Review

The implementation and eight new automated test definitions were reviewed on main.

The creation workflow correctly uses the existing quotation service, preserves the current design structure, prevents duplicate submissions within the current form, and navigates using the service-generated quotation identifier.

Three previously existing source/test files contain formatting-only changes.

No mandatory implementation fix was identified.

Automated test and build results are supported by the developer's terminal output. Manual acceptance results are developer-reported. Independent test execution, browser automation, CI verification and exact tested working-tree equivalence are not claimed.

### Final Assessment

- Static code review: Approved.
- Automated tests: 126/126 passed.
- Manual acceptance: 7/7 passed, developer-reported.
- Quality checks: 4/4 passed.
- Production build: Passed.
- Implementation and verification documentation merged into main.
- Reviewed documentation commit: `c8f6e24a75bee76ba2af5bb2f1470faaf4f77a1e`.
- Final review score: 97/100.

Task 23 — Completed and Approved.

## 13. Subsequent Integration — Task 24

The builder now uses React Hook Form, useFieldArray, useWatch and Zod. The shared creation helper and service contracts remain unchanged. The subsequent full regression suite passed 134/134 tests, including all eight QC tests. See [Quotation Items & Dynamic Form Arrays](./quotation-items.md).

## 14. Subsequent Integration — Task 26

The builder now chooses create or update according to whether an existing quotation is supplied. The existing creation helper remains unchanged; successful edits retain the quotation ID, reference and creation time and return to its details route. The previous creation workflow and non-normal scenario isolation remain intact.

Local verification: 12/12 targeted mutation tests (188.5451 ms), 158/158 full regression tests (1978.3039 ms), 10/10 developer-reported manual acceptance checks and 4/4 quality checks passed. No failed, cancelled, skipped or todo tests. Vite 8.3.8 production build and development startup succeeded. Reviewed implementation: `afcb5052844a3ee9256293328903b65be098bd6b`. Static code review: approved (97/100); documentation review and merge pending at this snapshot. The complete local suite and manual checks were developer-performed; independent full execution, CI, browser automation and exact tested working-tree equivalence are not claimed.

See [Edit Draft & Status Transitions](./quotation-mutations.md).
