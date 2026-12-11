# Mini CRM — Dashboard Integration (Task 27)

## 1. Scope and baseline

| Property | Value |
|---|---|
| Phase | Frontend Engineering |
| Task | 27 — Dashboard Integration |
| Review date | 11 December 2026 |
| Repository | `frhandev/mini-crm` |
| Main baseline | `4c8fea9af32c77f14cf4677c4f7c75fc81d3c37b` |
| Expected branch | `feature/dashboard-integration` |
| Prior task | Task 26, approved 98/100 and merged |
| Previous automated baseline | 158 tests |
| Remote implementation review | Completed; 15/15 changed files verified after clean merge |
| Merge commit (PR #26) | `30dc6084693859df743e1f842f0ca094ea374c93` |

Task 27 replaces the fixed Dashboard date, fixed month labels, year-insensitive grouping and fixture activity panel. It consolidates derived metrics, adds finite empty-state behavior and retains the existing UI architecture. It does not introduce production persistence, new dependencies or an actual HTTP API.

## 2. Metric definitions — OD-07

Task 27 mock OD-07 policy: customer totals include archived records; active customer count excludes archived records. Quotation count, status distribution and total quotation value include all statuses and all creation dates; accepted count and value include only currently Accepted quotations. Recent records are sorted by creation timestamp descending with ascending ID tie-break; show up to five quotations and three customers, including archived customers. The 3/6-month selector affects only the quotation trend. Calendar months use Europe/Istanbul, include the current month through the screen clock snapshot, distinguish years and fill missing months with zero. Future and invalid timestamps are excluded from the trend; invalid timestamps are excluded from recent lists. The trend groups current quotation values by creation date, not historical snapshots, payments or acceptance dates. Accepted quotation value is not collected revenue. The recent customer list is not an audit log. Production metric approval, aggregation, precision-safe response serialization and performance verification remain open.

| Metric | Source and calculation |
|---|---|
| Total customers | All records returned by customer directory |
| Active customers | Records with `isArchived === false` |
| Total quotations | All records returned by quotation directory |
| Drafts | Current status Draft |
| Accepted count | Current status Accepted |
| Total quotation value | Sum of rounded quotation line totals, all statuses |
| Accepted value | Same arithmetic, Accepted subset |
| Status distribution | Stable Draft, Sent, Accepted, Rejected counts and percentages |
| Recent quotations | Five latest valid creation timestamps |
| Recent customers | Three latest valid creation timestamps |
| Monthly trend | Current values of quotations created in each selected month |

## 3. Implementation and architecture

The existing `useCustomerDirectory` and `useQuotationDirectory` hooks load all pages of the shared mock services on route entry. `PreviewScreen` disables both reads in the empty Dashboard preview and passes no fixture activity records to Dashboard. `dashboard-metrics.ts` derives all-time KPIs, status rows, sorted recent records and year-aware trend points. Dashboard captures one `Date` at mount; the date and chart share that clock. Monetary totals reuse `quotation-money.ts` and stay as BigInt minor units; invalid amounts remain null, displayed as a dash or chart error. SVG coordinates and axis ticks alone use approximate Number conversion. Zero quotation data is handled without division by zero. Existing shared components, styles, services and DTOs remain unchanged; standalone Activity History still uses fixtures. Navigation refreshes shared store reads, not a subscription or a transactionally consistent production snapshot.

| File | Change |
|---|---|
| `frontend/src/features/dashboard/dashboard-metrics.ts` | New pure metric and calendar functions |
| `frontend/src/features/dashboard/DashboardPage.tsx` | Shared summary, clock, recent customer list and empty states |
| `frontend/src/features/dashboard/components/QuotationTrendChart.tsx` | Dynamic 3/6-month buckets and adaptive chart axis |
| `frontend/src/features/dashboard/components/QuotationStatusChart.tsx` | Shared distribution rows and zero-data handling |
| `frontend/src/preview/PreviewScreen.tsx` | Isolated empty scenario; no activity fixture input to Dashboard |
| `frontend/tests/dashboard-metrics.test.mjs` | Twelve automated tests |

```mermaid
flowchart TD
    A[Customer service] --> C[Paginated directories]
    B[Quotation service] --> C
    C --> D[Dashboard metrics]
    E[Shared quotation money] --> D
    D --> F[KPI cards]
    D --> G[Trend and status charts]
    D --> H[Recent records]
```

## 4. Calendar and aggregation behavior

`getMonthlyQuotationTrend(quotes, asOf, period)` accepts only 3 or 6 months and a valid Date. The year-month index is derived using Intl.DateTimeFormat in Europe/Istanbul. The month key combines year and month; the displayed Turkish label includes the year. The current calendar month is included up to and including the supplied instant. A quote at 2026-11-30T21:00:00Z belongs to December in Istanbul, unlike one a second earlier. A January 2027 three-month period yields November 2026, December 2026 and January 2027. Each bucket uses the existing exact monetary engine. No matching quotation produces a zero amount, while an invalid included monetary amount produces null. Future and invalid creation timestamps do not enter the trend. All-time KPIs are not filtered by the chart period. The clock is captured on mount, not continuously updated.

## 5. UI and service consistency

Both active roles see the same shared mock data. Navigating back after creating or editing a customer or quotation, archiving a customer, or changing quotation status reloads the directories. Archived customers remain included in overall counts and recent customer lists; the active count decreases. Updating a draft changes its current value, not its identity or the total number of quotations. Marking a quotation Accepted changes accepted counts and amounts; it is not collected revenue. Recent lists sort a new filtered array and do not mutate the supplied records. The empty design scenario does not load either directory. Normal empty and partial datasets have zero-safe KPIs and section-level empty states. A separate activity page remains preview-only.

## 6. Requirements traceability

| Requirement | Coverage |
|---|---|
| FR-02 | Both authorized mock roles use shared service reads |
| FR-03, FR-05 | Customer creation, editing and archival reflected on re-entry |
| FR-06, FR-07, FR-08, FR-09 | Quote lifecycle, validated items and exact amounts reflected |
| FR-10 | KPI counts, status chart, trend, recent records |
| NFR-03 | Pure testable aggregation, reused monetary module |
| NFR-06 | Empty and error handling retained; no production transaction claim |
| OD-07 | Mock metric definitions and calendar policy implemented; production approval pending |

## 7. Automated verification

| ID | Coverage | Result |
|---|---|---|
| DASH-01 | all-time KPIs include archived customers and all quotation statuses | Passed |
| DASH-02 | empty and customer-only snapshots have exact zero values and finite status rows | Passed |
| DASH-03 | status distribution uses stable ordering, exact counts and cumulative offsets | Passed |
| DASH-04 | recent records sort by timestamp and ID without mutating input arrays | Passed |
| DASH-05 | the displayed date uses the injected clock and Istanbul local day | Passed |
| DASH-06 | three and six calendar months include the current month and roll across years | Passed |
| DASH-07 | month grouping distinguishes years and includes every status by creation date | Passed |
| DASH-08 | Istanbul month boundaries, inclusive cutoff, future and invalid dates are handled | Passed |
| DASH-09 | monetary summaries retain half-up rounding, large portfolio sums and invalid placeholders | Passed |
| DASH-10 | invalid periods and invalid clock values are rejected explicitly | Passed |
| DASH-11 | refreshed shared directories reflect customer and quotation mutations for both roles | Passed |
| DASH-12 | both directory readers paginate beyond 100 records without truncating metrics | Passed |

| Run | Passed | Failed | Duration |
|---|---:|---:|---:|
| Targeted Dashboard tests | 12 | 0 | 229.0587 ms |
| Full regression | 170 | 0 | 1539.0323 ms |

Full regression distribution:

| Suite | Passed |
|---|---:|
| Customer module | 84 |
| Quotation service | 16 |
| Quotation list | 10 |
| Quotation details | 8 |
| Quotation creation | 8 |
| Quotation items | 8 |
| Monetary calculations | 12 |
| Quotation mutations | 12 |
| Dashboard integration | 12 |
| **Total** | **170** |

No failed, skipped, cancelled or todo tests. Evidence: developer-supplied terminal output dated 11 December 2026. Automated tests cover pure calculation and service integration; they are not automated DOM tests.

```powershell
node --test tests/dashboard-metrics.test.mjs
npm test
npm run format
npm run format:check
npm run lint
npm run build
npm run dev
```

## 8. Manual acceptance

All ten checks passed according to the developer's explicit report. Independent browser execution is not claimed.

| ID | Coverage | Result |
|---|---|---|
| DASH-M01 | Dynamic current date | Passed |
| DASH-M02 | Customer creation and archival KPIs | Passed |
| DASH-M03 | Quotation creation and recent list | Passed |
| DASH-M04 | Draft update without increasing record count | Passed |
| DASH-M05 | Send/accept status and accepted metrics | Passed |
| DASH-M06 | Dynamic 3/6-month chart periods | Passed |
| DASH-M07 | Recent customers and detail navigation | Passed |
| DASH-M08 | Empty, loading and error scenarios | Passed |
| DASH-M09 | Both roles and responsive UI | Passed |
| DASH-M10 | Regression and navigation | Passed |

## 9. Quality checks and build

| Command | Result |
|---|---|
| `npm run format` | Passed |
| `npm run format:check` | Passed |
| `npm run lint` | Passed |
| `npm run build` | Passed (TypeScript and Vite) |
| `npm run dev` | Started successfully |

| Metric | Task 26 | Task 27 |
|---|---:|---:|
| Vite | 8.3.8 | 8.3.8 |
| Transformed modules | 2423 | 2424 |
| Build duration | 1.73 s | 1.19 s |
| JavaScript | 593.24 kB | 595.28 kB |
| JavaScript gzip | 188.87 kB | 189.51 kB |
| CSS | 44.20 kB | 44.20 kB |
| CSS gzip | 9.70 kB | 9.70 kB |
| Development startup | 361 ms | 365 ms |

The existing Vite >500 kB chunk warning is non-blocking; investigate route-level code splitting during release refinement (Task 30). A single build duration is not a benchmark.

## 10. Limitations and production follow-up

- Directory-based client aggregation is transitional; the production Dashboard should aggregate in the backend/database rather than fetching every record. The two mock directory reads are not an atomic cross-store snapshot.
- No durable persistence, production authentication, real audit log, realtime subscription or automatic midnight refresh is introduced.
- Trend values are current quotation values grouped by creation date, not a history of value changes or accepted-date sales revenue.
- Standalone Activity History remains fixture-based. Recent customers are not activity events.
- The proposed OD-07 definitions are technical mock decisions, not confirmed company policy. Finalize the response schema, authorization scope, calendar convention and exact monetary serialization before production.
- No independent full test/build or browser automation claim is made; remote changed-file equivalence was verified after the clean merge.

## 11. Review and closure status

Local verification: 12/12 targeted Dashboard tests (229.0587 ms), 170/170 full regression tests (1539.0323 ms), 10/10 developer-reported manual acceptance checks and 4/4 quality checks passed. No failed, cancelled, skipped or todo tests. Vite 8.3.8 production build and development startup succeeded. The local full suite and manual checks were developer-performed. The delivered source package was inspected when the remote Task 27 branch was unavailable. Subsequent repository verification confirmed the clean Task 27 merge via PR #26 at `30dc6084693859df743e1f842f0ca094ea374c93`. All 15 changed files matched their pre-conflict-resolution versions by Git blob SHA; the current main retains this merge in its ancestry. Task 27 is closed and merged. No repeat test run was required solely for the cherry-pick and merge; the recorded local test evidence is unchanged. Independent full execution, CI, browser automation and exact tested working-tree equivalence are not claimed.

The source package was statically inspected and no mandatory source-package fix was identified within the current mock scope. Final repository closure was subsequently confirmed on main; the original missing-branch issue was resolved by transferring only the two Task 27 commits to a clean branch. Subsequent repository verification confirmed the clean Task 27 merge via PR #26 at `30dc6084693859df743e1f842f0ca094ea374c93`. All 15 changed files matched their pre-conflict-resolution versions by Git blob SHA; the current main retains this merge in its ancestry. Task 27 is closed and merged. No repeat test run was required solely for the cherry-pick and merge; the recorded local test evidence is unchanged. The documentation package contains complete copies of eight previous documents plus this new file. No remote changes are made by this review.

Suggested implementation commit:

```text
feat(dashboard): integrate live metrics and dynamic reporting periods
```

Suggested documentation commit:

```text
docs(dashboard): finalize task 27 metrics policy and verification results
```

## 12. Next stage

Task 28 — Users, Settings & Profile is implemented on main and locally verified; see [Account Management](account-management.md). Task 29 covers shared loading/error handling; Task 30 covers Frontend Release v0.1.0. No later task is implemented here.

## 13. Shared page feedback — Task 29

Dashboard retains its Task 27 metric policy and shared directory readers. PreviewScreen now combines read states with error priority and selective retry; successful directory results are retained when another read fails, subject to existing request identity rules. A development-only Dashboard render failure exercises page boundary recovery. No change to dashboard aggregation, monetary policy, or date periods is introduced. See [Shared Error Handling](shared-error-handling.md).
