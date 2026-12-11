# Mini CRM — Quotation Items & Dynamic Form Arrays (Task 24)

## 1. Scope and Baseline

- Baseline: `c8f6e24a75bee76ba2af5bb2f1470faaf4f77a1e` (Task 23 merged into main).
- Reviewed implementation: `2409df0cdc44ef603a9e6701be15cb5605464bbf`.
- Branch: `feature/quotation-items`.
- Review date: 11 December 2026.

Task 24 refactors the existing quotation builder to use React Hook Form, useFieldArray, useWatch and Zod. The existing visual components, routes, customer selection and shared quotation creation service are retained. No dependency, stylesheet, service contract, database schema or HTTP endpoint changes are introduced. Existing draft updates and quotation status transitions remain outside the scope of this task.

## 2. Architecture

| File | Responsibility |
| --- | --- |
| `frontend/src/features/quotations/quotation-schema.ts` | Item and form schemas, default values and independent empty item factory |
| `frontend/src/features/quotations/QuotationBuilderPage.tsx` | Form registration, dynamic item fields, validation, live previews and submission |
| `frontend/tests/quotation-schema.test.mjs` | Schema, default values, normalization and shared creation integration tests |

React Hook Form owns the editable form values. `useFieldArray` manages item addition/removal and supplies stable React field identifiers. `useWatch` provides current customer and item values to the presentation layer. The Zod resolver validates and normalizes data before submission. The existing `saveNewQuotation` helper remains the mutation boundary for creation; the existing mock service is the authoritative validation and persistence boundary within the frontend mock scope.

## 3. Business Rules

- New quotations require an existing, non-archived customer.
- Both active Admin and Sales Employee users may create quotations.
- An empty draft is valid; at least one valid item is required for sending, which remains Task 26 scope.
- Item descriptions must contain non-whitespace text; quantities must be finite and strictly positive; unit prices must be finite and non-negative.
- The form submits only customerId and item descriptions, quantities and unit prices. React-generated field IDs, reference numbers, timestamps, statuses and client-calculated totals are not submitted.
- An archived original customer remains visible in an existing draft preview. This preview exception does not permit archived-customer writes.
- The service independently validates the authenticated actor, customer eligibility and item values.

## 4. Implementation Details

### Form and dynamic items

`quotationFormSchema` validates the customer selection and the item array. `quotationItemSchema` trims descriptions and rejects invalid numeric values. The array has no minimum length to preserve empty-draft behavior. Default values copy existing item objects; a new item starts with an empty description, quantity 1 and unit price 0.

The builder registers nested fields using paths such as `items.0.description`. `field.id` is the React key; array indexes are used only in field names and remove operations. The numeric fields use `valueAsNumber`, so clearing a numeric input produces NaN rather than silently producing zero. Nested errors are displayed beside the corresponding fields. The form uses `isDirty` and preserves the explicit dirty design scenario.

### Submission and navigation

A synchronous submission lock covers validation and creation. Input disabling/read-only state begins when the save operation starts. Validated values are passed to `saveNewQuotation`, which maps the existing request contract and skips mutation for non-normal design scenarios. Submitting an existing draft remains a preview. On successful creation the form navigates to the returned quotation identifier, retaining the lock until unmount. Failures release the lock and preserve editable values. Cleanup prevents late completion from navigating after the form has unmounted; it does not cancel the underlying write.

### Live totals

`useWatch` drives the existing line and quotation total previews. Non-finite amounts display a placeholder. Financial precision, rounding and calculation consistency remain Task 25 scope; JavaScript number arithmetic is still provisional. The service independently rejects non-finite aggregate amounts.

## 5. Requirements Traceability

| Requirement | Task 24 contribution |
| --- | --- |
| FR-06 / US-006 | Preserve functional draft creation and customer selection |
| FR-07 | Dynamic item addition/removal and validation in the builder |
| FR-08 | Live indicative totals; final monetary rules remain Task 25 scope |
| BR-01 | Existing active customer required for creation |
| BR-02 | Empty drafts permitted |
| BR-03 | Valid item descriptions, positive quantities and non-negative prices |
| BR-05 | Existing draft mutation remains deferred to Task 26 |

## 6. Automated Verification

| ID | Coverage | Result |
| --- | --- | --- |
| QI-01 | New form defaults and customer preselection | Passed |
| QI-02 | Defensive copies of existing draft items | Passed |
| QI-03 | Independent new item objects | Passed |
| QI-04 | Empty drafts and required customer | Passed |
| QI-05 | Description normalization and UI-only field stripping | Passed |
| QI-06 | Numeric validation, including empty and non-finite values | Passed |
| QI-07 | Correct nested item and field error paths | Passed |
| QI-08 | Multiple-item creation and preview isolation | Passed |

The eight targeted tests passed in 311.0451 ms. The full regression suite passed in 1352.1939 ms, with no failed, cancelled, skipped or todo tests.

| Test suite | Passed | Failed |
| --- | ---: | ---: |
| Customer module | 84 | 0 |
| Quotation service | 16 | 0 |
| Quotation list | 10 | 0 |
| Quotation details | 8 | 0 |
| Quotation creation | 8 | 0 |
| Quotation items and schema | 8 | 0 |
| **Total** | **134** | **0** |

Commands executed from `frontend/`:

```powershell
node --test tests/quotation-schema.test.mjs
npm test
npm run format
npm run format:check
npm run lint
npm run build
npm run dev
```

These results are supported by the developer's supplied terminal output. The tests cover schemas, helpers and service integration; they do not constitute independent React DOM/browser automation.

## 7. Manual Acceptance

| ID | Scenario | Result |
| --- | --- | --- |
| QI-M01 | Add three items, remove the middle item, preserve remaining values and identities | Passed |
| QI-M02 | Invalid description, quantity, price and empty numeric input show correct field errors | Passed |
| QI-M03 | Line totals and quotation summary update as values change | Passed |
| QI-M04 | Remove all items and save an empty draft for an active customer | Passed |
| QI-M05 | Create a multi-item draft and verify saved details | Passed |
| QI-M06 | Load existing draft values, inspect dirty/cancel behavior and preserve preview-only editing | Passed |
| QI-M07 | Verify non-mutating design scenarios and duplicate submission protection | Passed |

All seven manual acceptance scenarios passed according to developer confirmation. This is manual verification, not independent browser execution.

## 8. Quality Checks and Build

| Command | Result |
| --- | --- |
| `npm run format` | Passed |
| `npm run format:check` | Passed |
| `npm run lint` | Passed |
| `npm run build` | Passed |
| `npm run dev` | Started successfully |

| Metric | Result |
| --- | --- |
| Vite | 8.3.8 |
| Transformed modules | 2422 |
| Build duration | 1.51 s |
| JavaScript bundle | 588.69 kB |
| JavaScript gzip | 187.55 kB |
| CSS bundle | 43.69 kB |
| CSS gzip | 9.64 kB |
| Development startup | 690 ms |

The JavaScript bundle increased by 11.96 kB (approximately 2.07%) compared with Task 23. The existing Vite warning for chunks above 500 kB is non-blocking and remains deferred to performance refinement.

## 9. Repository Review

The implementation comparison against main contained four files (475 additions, 191 deletions), one commit ahead and zero behind. The three intended source/test files were present; the frontend README change was a newline-only adjustment. The code and eight test definitions were inspected at the reviewed implementation SHA. No mandatory code fix was identified within the current scope. Final documentation is delivered separately from this implementation commit.

| Criterion | Score |
| --- | ---: |
| Functional correctness | 30/30 |
| Code quality | 25/25 |
| Architecture and best practices | 19/20 |
| Testing and security | 14/15 |
| Git and documentation | 9/10 |
| **Review score** | **97/100** |

## 10. Known Limitations

- Validation is partially duplicated between the Zod schema, the earlier form helper and the authoritative mock service. Task 25 will refine the shared rules while preserving independent service validation.
- The form locks submission before validation, but visual input locking begins during saving. The form lock is not server-side idempotency.
- Global unsaved-change protection and independent React DOM/browser tests remain future work.
- Data is held in memory, resets on full refresh and is not protected by production authorization or transactions.
- Dynamic dashboard periods, monetary precision, persistence and audit history remain future work.

## 11. Documentation and Closure

Task 23 documentation is corrected using the previously verified 126/126 automated tests, 7/7 developer-reported manual checks and 4/4 quality checks. Current project-status summaries and documentation links are updated without discarding historical task records.

- Implementation: Completed.
- Static code review: Approved (97/100).
- Automated verification: 134/134 passed.
- Manual acceptance: 7/7 passed, developer-reported.
- Quality checks: 4/4 passed; development server started.
- Mandatory implementation fixes: None identified.
- Merge: Pending at the time of review; documentation must be committed and reviewed before merging.

Independent execution, CI verification, independent browser automation and exact tested working-tree equivalence are not claimed. No test is marked pending merely because the reviewer did not independently execute it; the results above are developer-supplied evidence.

## 12. Next Stage

Task 25 — Monetary Calculations & Validation. Task 26 will integrate existing draft updates and allowed quotation status transitions. No later task is implemented here.

## 13. Closure and Subsequent Integration — Task 25

Task 24 documentation was reviewed at `fcbd7d1885ee4e733851507d1b936a939aa44166`, approved (98/100) and merged at `628f516da143ac15552cbbc2ddac174bd0976243`. The historical merge-pending review snapshot above is superseded by this closure record.

Task 25 integrates the shared monetary module into the existing Zod schema and dynamic builder. Quantity precision and price precision are validated; line overflow produces a unit-price field issue, and total overflow produces a collection issue plus a visible summary warning. Invalid numeric amounts display a placeholder instead of zero. `useWatch`, stable field IDs, empty drafts and preview isolation remain intact. Form input locking starts before validation and the submit path rejects submissions while the discard dialog is open. Existing draft writes and status changes are still Task 26 scope.

The Task 25 mock MVP uses TRY only; quantity is 0.001–999,999.999 with up to three decimal places, and unit price is 0–999,999,999.99 TRY with up to two decimal places. Each line total and quotation total is capped at 999,999,999.99 TRY. Round each non-negative line to the nearest kuruş using half-up, then sum rounded line amounts. Empty drafts and zero-price items are allowed. Invalid precision, invalid numeric values and overflow are rejected rather than silently normalized. Portfolio totals sum valid quotations without the single-quotation cap. No tax, discount or currency conversion is introduced. Production approval of OD-06 and decimal enforcement in ASP.NET Core/PostgreSQL remain pending.

Local verification: 7/7 monetary unit tests (290.898 ms), 5/5 monetary integration tests (406.3811 ms), 146/146 full regression tests (1322.0559 ms), 8/8 developer-reported manual acceptance checks and 4/4 quality checks passed. Production build and development startup succeeded. No failed, cancelled, skipped or todo tests. Reviewed implementation: `966c8c44d398644b0cb9650efd21c6fd9a90818b`. Static code review: approved (97/100), with documentation verification and merge pending at the review snapshot. Full-suite execution and manual browser verification were developer-performed; independent full execution, CI results and exact tested working-tree equivalence are not claimed.

See [Monetary Calculations & Validation](./quotation-money.md).

## 14. Subsequent Integration — Task 26

Dynamic form registration, stable field identifiers, monetary constraints and dirty-cancel confirmation remain unchanged. The builder now saves normal edits using the existing quotation ID and only editable DTO fields. A normal archived-customer draft must be reassigned before saving; preview submissions are isolated.

Local verification: 12/12 targeted mutation tests (188.5451 ms), 158/158 full regression tests (1978.3039 ms), 10/10 developer-reported manual acceptance checks and 4/4 quality checks passed. No failed, cancelled, skipped or todo tests. Vite 8.3.8 production build and development startup succeeded. Reviewed implementation: `afcb5052844a3ee9256293328903b65be098bd6b`. Static code review: approved (97/100); documentation review and merge pending at this snapshot. The complete local suite and manual checks were developer-performed; independent full execution, CI, browser automation and exact tested working-tree equivalence are not claimed.

See [Edit Draft & Status Transitions](./quotation-mutations.md).
