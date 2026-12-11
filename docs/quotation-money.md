# Mini CRM — Monetary Calculations & Validation (Task 25)

## 1. Scope and baseline

- Review date: 11 December 2026.
- Task 24 merge / baseline: `628f516da143ac15552cbbc2ddac174bd0976243`.
- Reviewed implementation: `966c8c44d398644b0cb9650efd21c6fd9a90818b`.
- Branch: `feature/quotation-money`.
- Task 24 final review: 98/100; 134/134 automated tests.

Task 25 centralizes financial calculations and validation in the existing React/TypeScript mock frontend. It preserves the existing service, creation workflow, API DTO shape, layout, quotation seed and status rules. No package dependency, stylesheet source, new endpoint, database schema or production backend is introduced. Draft editing and status transitions in the UI remain preview-only until Task 26.

## 2. Monetary policy — OD-06

The Task 25 mock MVP uses TRY only; quantity is 0.001–999,999.999 with up to three decimal places, and unit price is 0–999,999,999.99 TRY with up to two decimal places. Each line total and quotation total is capped at 999,999,999.99 TRY. Round each non-negative line to the nearest kuruş using half-up, then sum rounded line amounts. Empty drafts and zero-price items are allowed. Invalid precision, invalid numeric values and overflow are rejected rather than silently normalized. Portfolio totals sum valid quotations without the single-quotation cap. No tax, discount or currency conversion is introduced. Production approval of OD-06 and decimal enforcement in ASP.NET Core/PostgreSQL remain pending.

| Rule | Implemented mock policy |
|---|---|
| Currency | TRY (Turkish lira); 100 kuruş per lira |
| Quantity scale | 3 decimal places; 0.001 to 999,999.999 |
| Unit price scale | 2 decimal places; 0 to 999,999,999.99 TRY |
| Maximum line total | 999,999,999.99 TRY after rounding |
| Maximum quotation total | 999,999,999.99 TRY |
| Rounding | Half-up, per non-negative line, to kuruş |
| Total | Sum of rounded line amounts |
| Empty draft | Allowed, zero total |
| Zero price | Allowed; positive quantity still required |
| Portfolio | Sum valid quotation totals without the individual cap |
| Invalid input | Reject; do not silently round input precision |
| Tax, discounts and FX | Out of scope |

These limits are proposed engineering defaults implemented and verified for the mock MVP, not evidence of stakeholder or supervisor approval. Production business approval and numeric transport/storage remain open. The backend must remain authoritative (FR-08, BR-08).

## 3. Arithmetic and formatting

The shared module converts the decimal representation of a validated JavaScript number into an integer. Quantity is scaled by 1,000 and price by 100. It does not multiply a floating-point amount to convert it. Non-finite, negative, out-of-range or over-precision values return `null`; quantity zero is also invalid. The conversion operates on `String(value)` and does not preserve original lexical input or trailing zeros. Within the supported range the canonical numeric representation can represent the permitted decimal increments for this mock.

The per-line formula is:

```text
quantityMilli = quantity × 1000 (exact integer)
priceMinor = unitPrice × 100 (exact integer)
lineMinor = (quantityMilli × priceMinor + 500) / 1000
quotationMinor = sum(lineMinor)
```

The division is integer division. The formula is valid for non-negative amounts only. Two items each with quantity 1.005 and unit price 1.00 yield 101 kuruş each and 202 kuruş total, rather than 201 kuruş from rounding the aggregate. Two lines of 0.10 and 0.20 TRY yield 30 kuruş. A valid line of 0.499 units at 0.01 TRY rounds to zero. A non-finite or invalid calculation uses `null`, not a valid zero. Quotation total conversion to Number occurs only at the bounded mock DTO boundary. Portfolio totals stay BigInt; formatting uses Intl.NumberFormat `tr-TR` with two decimal digits and formats integer and fractional parts without lossy conversion. SVG geometry alone uses approximate Number coordinates.

## 4. Architecture and changed files

| File | Responsibility |
|---|---|
| `quotation-money.ts` | Shared fixed-point validation, conversion, line/quotation/portfolio totals and formatting |
| `quotation-schema.ts` | Numeric refinements; line and collection-level overflow validation |
| `quotation-creation.ts` | Existing item validity helper delegates to shared numeric rules |
| `quotation-contracts.ts` | Clarifies mock policy; DTO shape unchanged |
| `mock-quotation-service.ts` | Independent runtime checks, recalculation, atomic validation before writes |
| `QuotationBuilderPage.tsx` | Live rounded totals, input constraints, aggregate warning, submission lock |
| `QuotationDetailsPage.tsx` | Shared exact unit, line and quotation formatting; immutable display row identity by index |
| `components/QuotationTable.tsx` | Shared total formatting for list, history and recent quotations |
| `DashboardPage.tsx` | Exact portfolio and accepted quotation sums |
| `components/QuotationTrendChart.tsx` | Exact monthly values/labels; approximate geometry; invalid aggregate fallback |
| `preview/calculations.ts` | Legacy adapter delegating to shared module |
| `quotation-money.test.mjs` | Seven unit tests |
| `quotation-money-integration.test.mjs` | Five integration tests |

The existing service generates authoritative mock totals, IDs, references and timestamps. Form field IDs are not sent, and forged client totals are ignored. No BigInt value crosses the numeric DTO boundary. The service still checks authentication, customer eligibility and status constraints. Create and update reject bad data before mutating the store. This is a frontend mock, not production transactional persistence or authorization. The builder also locks inputs during validation and save and blocks submission while discard confirmation is open.

## 5. Requirements traceability

| Requirement | Task 25 contribution |
|---|---|
| FR-07 | Validated dynamic item values |
| FR-08 | Shared line and quotation calculations with service-authoritative mock totals |
| FR-10 | Consistent quotation monetary aggregation, not collected revenue |
| NFR-03 | Centralized monetary engine and regression coverage |
| NFR-07 | Fixed-point arithmetic and numeric bounds in the mock |
| BR-02 | Empty draft remains allowed |
| BR-03 | Positive quantity and non-negative price, with precision/limits |
| BR-08 | Service recalculates rather than trusting client totals |
| US-006 | Validated creation and service update calculations |
| OD-06 | Mock policy implemented; production approval and decimal enforcement pending |

See [Requirements](requirements.md#52-quotation-calculation-rules) and [API Contracts](api-contracts.md#56-monetary-policy-and-mock-quotation-dtos--task-25-od-06).

## 6. Automated verification

| ID | Coverage | Result |
|---|---|---|
| QM-01 | Exact decimal conversion and limits | Passed |
| QM-02 | Invalid values, precision and oversized input | Passed |
| QM-03 | Half-up rounding at cent boundaries | Passed |
| QM-04 | No binary floating-point drift in rounded sums | Passed |
| QM-05 | Separate line and quotation caps | Passed |
| QM-06 | Exact portfolio sums beyond individual cap | Passed |
| QM-07 | TRY formatting, including large integer amounts | Passed |
| QM-08 | Schema and previous helper validation agreement | Passed |
| QM-09 | Distinct line and aggregate overflow issue paths | Passed |
| QM-10 | Service, client total stripping and reader consistency | Passed |
| QM-11 | Atomic invalid create/update rejection | Passed |
| QM-12 | Draft updates, status transitions and all 36 legacy seed totals | Passed |

| Suite | Passed | Failed | Duration |
|---|---:|---:|---:|
| Monetary unit | 7 | 0 | 290.898 ms |
| Monetary integration | 5 | 0 | 406.3811 ms |
| Full regression | 146 | 0 | 1322.0559 ms |

| Regression group | Passed | Failed |
|---|---:|---:|
| Customer module | 84 | 0 |
| Quotation service | 16 | 0 |
| Quotation list | 10 | 0 |
| Quotation details | 8 | 0 |
| Quotation creation | 8 | 0 |
| Quotation items/schema | 8 | 0 |
| Monetary unit | 7 | 0 |
| Monetary integration | 5 | 0 |
| **Total** | **146** | **0** |

Zero cancelled, skipped or todo tests. All results above are from the developer's supplied local terminal log. Seven monetary unit tests also passed independently during initial implementation preparation, before the final local run; this does not establish independent full regression execution against the final commit.

Commands (from `frontend`):

```powershell
node --test tests/quotation-money.test.mjs
node --test tests/quotation-money-integration.test.mjs
npm test
npm run format
npm run format:check
npm run lint
npm run build
npm run dev
```

## 7. Quality checks and build

| Command | Result |
|---|---|
| npm run format | Passed |
| npm run format:check | Passed |
| npm run lint | Passed |
| npm run build | Passed |
| npm run dev | Started successfully |

| Metric | Task 24 | Task 25 |
|---|---:|---:|
| Vite | 8.3.8 | 8.3.8 |
| Transformed modules | 2422 | 2422 |
| Build duration | 1.51 s | 1.64 s |
| JavaScript | 588.69 kB | 590.36 kB |
| JavaScript gzip | 187.55 kB | 188.20 kB |
| CSS | 43.69 kB | 43.72 kB |
| CSS gzip | 9.64 kB | 9.65 kB |
| Dev startup | 690 ms | 374 ms |

JavaScript increased by 1.67 kB (~0.28%). The existing Vite chunk-size warning is non-blocking. No stylesheet source was changed; the small output CSS difference is a build artifact. Bundle optimization remains deferred to refinement.

## 8. Manual acceptance

| ID | Scenario | Expected behavior | Result |
|---|---|---|---|
| QM-M01 | Floating-point precision | 0.10 + 0.20 = 0.30 TRY | Passed |
| QM-M02 | Half-up rounding | Two 1.005 × 1.00 lines total 2.02 TRY | Passed |
| QM-M03 | Excess precision | Quantity 1.2345 or price 10.123 rejected | Passed |
| QM-M04 | Invalid values | Empty numbers, zero/negative quantity and negative price rejected | Passed |
| QM-M05 | Amount caps | Line or total overflow blocks save | Passed |
| QM-M06 | Cross-page consistency | Same total in builder, detail, list, customer history and Dashboard | Passed |
| QM-M07 | Empty and zero-price drafts | Valid zero totals display as TRY 0.00 | Passed |
| QM-M08 | Regression and previews | Existing data visible, edit/status previews non-mutating | Passed |

All eight manual checks passed according to developer confirmation. These are not independently executed browser tests.

## 9. Repository review and remaining limitations

The branch was one commit ahead and zero behind main at the review snapshot. The reviewed comparison contained 13 changed files (11 source files and two test files), with no unrelated functional changes, new dependency or stylesheet source modification. The shared arithmetic, form integration, independent service checks, monetary read paths and all twelve named test definitions were statically reviewed. No mandatory implementation fix was identified.

- Existing dashboard month labels, fixed date window and metric definitions are Task 27 scope; the chart still groups by UTC month without a dynamic year-aware period.
- Client Number conversion cannot validate the original textual decimal lexeme; production ASP.NET Core decimal binding and PostgreSQL numeric constraints must be finalized, including rejection of over-scale values before rounding and overflow-safe aggregate handling.
- Production financial authority, database persistence, security, idempotency and concurrency enforcement are not provided by the mock.
- No independent React DOM/browser automation or CI verification is claimed. The exact tested local working-tree equivalence to the reviewed commit has not been independently established.
- The legacy preview adapter remains for compatibility. No real invoice, payment, tax or currency-conversion functionality is implied.

## 10. Final assessment

| Review category | Score |
|---|---:|
| Functional correctness | 30/30 |
| Code quality | 25/25 |
| Architecture and best practices | 19/20 |
| Testing and security | 14/15 |
| Git and documentation | 9/10 |
| Total | 97/100 |

Static code review: Approved. Automated tests: 146/146 passed. Manual acceptance: 8/8 passed (developer-reported). Quality checks: 4/4 passed. Production build and development startup: Passed. Documentation verification and merge are pending at this review snapshot. No mandatory code fix is required in Task 25 scope.

## 11. Next stage

Task 26 — Edit Draft & Status Transitions. Task 27 will refine Dashboard periods and metrics. Task 25 does not enable draft update/status UI mutations.

## 12. Closure and Subsequent Integration — Task 26

Task 25 was approved (98/100) and merged at `090f7300d74e0024eed1c54edec8273d0f35f96d`. Task 26 uses the existing fixed-point engine and monetary validation without modifying either. Draft updates recalculate the total; state changes retain the validated contents and amount. Empty drafts remain valid and cannot be sent. Monetary policy approval for production remains open under OD-06.

Local verification: 12/12 targeted mutation tests (188.5451 ms), 158/158 full regression tests (1978.3039 ms), 10/10 developer-reported manual acceptance checks and 4/4 quality checks passed. No failed, cancelled, skipped or todo tests. Vite 8.3.8 production build and development startup succeeded. Reviewed implementation: `afcb5052844a3ee9256293328903b65be098bd6b`. Static code review: approved (97/100); documentation review and merge pending at this snapshot. The complete local suite and manual checks were developer-performed; independent full execution, CI, browser automation and exact tested working-tree equivalence are not claimed.

See [Edit Draft & Status Transitions](./quotation-mutations.md).

## 13. Subsequent Integration — Task 27

Dashboard uses `sumQuotationTotalsMinorUnits` for all-time totals, accepted totals and each monthly bucket. Empty sets produce 0n; invalid included amounts produce null, not fabricated zero totals. Portfolio aggregation retains exact minor units above the single-quotation limit. Only SVG coordinates and axis tick formatting use approximate Number values. The dynamic trend groups by current year and month in Europe/Istanbul and includes the current month through the captured clock. It is not revenue or a historical valuation series. OD-06 production approval remains open.

Local verification: 12/12 targeted Dashboard tests (229.0587 ms), 170/170 full regression tests (1539.0323 ms), 10/10 developer-reported manual acceptance checks and 4/4 quality checks passed. No failed, cancelled, skipped or todo tests. Vite 8.3.8 production build and development startup succeeded. The local full suite and manual checks were developer-performed. The delivered source package was inspected when the remote Task 27 branch was unavailable. Subsequent repository verification confirmed the clean Task 27 merge via PR #26 at `30dc6084693859df743e1f842f0ca094ea374c93`. All 15 changed files matched their pre-conflict-resolution versions by Git blob SHA; the current main retains this merge in its ancestry. Task 27 is closed and merged. No repeat test run was required solely for the cherry-pick and merge; the recorded local test evidence is unchanged. Independent full execution, CI, browser automation and exact tested working-tree equivalence are not claimed.

See [Dashboard Integration](./dashboard-integration.md).
