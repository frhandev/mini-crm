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
| QC-01 | Customer selection validation | Pending |
| QC-02 | Request mapping and defensive copies | Pending |
| QC-03 | Preview mutation isolation | Pending |
| QC-04 | Empty draft creation for both roles | Pending |
| QC-05 | Cross-reader consistency | Pending |
| QC-06 | Live customer eligibility | Pending |
| QC-07 | Invalid items and authentication | Pending |
| QC-08 | Safe error mapping | Pending |

Eight new test cases are introduced.

Expected full suite: 126 tests, assuming the previous 118-test baseline.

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

Results remain pending local verification.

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

Implementation delivery prepared for local application.

Automated tests, quality checks, manual acceptance and final repository review remain pending.

No independent test execution, production build, browser verification or CI result is claimed.