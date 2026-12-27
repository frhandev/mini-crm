# Dashboard Integration

## 1. Overview

Package 08 integrates the dashboard with persisted customer
and quotation data from the ASP.NET Core API.

The dashboard provides sales indicators, financial summaries,
quotation trends, status distribution, and recent records.

The existing frontend architecture and visual design are preserved.

## 2. Implementation

| Phase | Scope                                | Status               |
| ----- | ------------------------------------ | -------------------- |
| 08.01 | Authoritative Financial Totals       | Completed            |
| 08.02 | Real Data Integration                | Completed            |
| 08.03 | Dashboard UI Verification            | Completed            |
| 08.04 | Final Verification and Documentation | Pending final review |

## 3. Data Sources

The dashboard uses the existing customer and quotation services.

| Method | Endpoint          | Purpose                    |
| ------ | ----------------- | -------------------------- |
| GET    | `/api/customers`  | Retrieve customer records  |
| GET    | `/api/quotations` | Retrieve quotation records |

No dedicated dashboard API is introduced.

Customer and quotation directories retrieve all available
pages using a page size of 100 records.

Customer records are requested in oldest-first order.
Quotation records are requested in newest-first order.

The dashboard includes archived customers and quotations
in all supported lifecycle states.

If a page request fails, the directory read fails instead
of returning an incomplete collection.

## 4. Data Flow

```mermaid
flowchart TD
    A[Customer API] --> C[Customer Directory]
    B[Quotation API] --> D[Quotation Directory]
    C --> E[Dashboard Metrics]
    D --> E
    E --> F[KPI Cards]
    E --> G[Quotation Charts]
    E --> H[Recent Records]
```

The existing read hooks coordinate data loading,
error handling, and retry behavior.

## 5. Dashboard Indicators

| Indicator              | Definition                        |
| ---------------------- | --------------------------------- |
| Total customers        | All customer records              |
| Active customers       | Customers that are not archived   |
| Total quotations       | All quotation records             |
| Draft quotations       | Quotations in Draft status        |
| Total quotation amount | Sum of all persisted quote totals |
| Accepted quotations    | Quotations in Accepted status     |
| Accepted amount        | Sum of accepted quotation totals  |

The total quotation amount is not recognized revenue.

Accepted quotation amounts represent accepted offers,
not confirmed payments or collected revenue.

## 6. Financial Consistency

Persisted quotation totals returned by the API are
the authoritative financial source.

The dashboard does not recalculate persisted totals
from individual quotation items.

The quotation table also displays persisted totals,
including when used in customer quotation history.

Financial aggregation uses integer minor units with BigInt
to avoid floating-point accumulation errors.

- Currency: TRY.
- Monetary precision: two decimal places.
- Portfolio totals may exceed the maximum amount
  allowed for a single quotation.
- Invalid monetary values produce an unavailable
  financial result instead of an incorrect zero.
- Empty collections produce zero totals.

Mock mode calculates quotation totals using its existing
monetary rules and exposes them through the same response contract.

## 7. Quotation Charts

### Monthly Quotation Trend

The trend chart displays quotation amounts grouped
by creation month.

Supported periods:

- Last three calendar months.
- Last six calendar months.

The current calendar month is included.

Calendar calculations use the Europe/Istanbul time zone.

Months without quotations have a zero amount.

Future-dated quotations and records with invalid creation
dates are excluded from the monthly trend.

The trend includes quotations in all lifecycle states.

Exact monetary amounts use integer minor units.
Numeric conversion is used only for approximate SVG
geometry and axis labels.

### Quotation Status Distribution

The status chart includes:

- Draft
- Sent
- Accepted
- Rejected

Status percentages are calculated from the complete
quotation collection.

The chart displays an empty state when no quotations exist.

## 8. Recent Records

The dashboard displays:

- The five most recently created quotations.
- The three most recently created customers.

Records are ordered by creation date in descending order,
with the record ID used as a deterministic tie-breaker.

Records with invalid creation dates are excluded
from recent-record collections.

Existing navigation is preserved for customer details,
quotation details, and creation actions.

## 9. User Interface States

| State   | Behavior                              |
| ------- | ------------------------------------- |
| Loading | Displays the existing loading state   |
| Success | Displays dashboard data and summaries |
| Empty   | Displays zero indicators and messages |
| Error   | Displays an error and retry action    |

The dashboard does not intentionally present partial
directory results as complete financial summaries.

Real mode does not fall back to mock data
when API requests fail.

Existing error boundaries handle unexpected render errors.

## 10. Authentication and Authorization

The dashboard uses the existing authentication
and authorization infrastructure.

Both Admin and SalesEmployee users can access
the dashboard according to existing API policies.

Cookie-based authentication and session expiration
handling remain unchanged.

The dashboard introduces no new write endpoints
or authorization policies.

## 11. Real and Mock Modes

Real mode uses the existing HTTP adapters.

Mock mode uses the existing in-memory services.

Both modes use the same dashboard calculations
and quotation response contracts.

Run real mode from the frontend directory:

```bash
npm run dev
```

Run mock mode:

```bash
npm run dev -- --mode mock
```

## 12. Local Development Configuration

The ASP.NET Core development launch profiles use:

- HTTP: http://localhost:5080
- HTTPS: https://localhost:7080

The Vite development server proxies `/api` requests
to `https://localhost:7080`.

The local proxy disables upstream TLS certificate
verification to support the development certificate.

This configuration is restricted to local development
and must not be reused as a production TLS policy.

Production routing and deployment configuration
will be reviewed in Package 11.

## 13. Automated Tests

Dashboard-specific test files:

- `dashboard-metrics.test.mjs`
- `dashboard-money.test.mjs`
- `dashboard-http-integration.test.mjs`

The dashboard test suite contains 36 tests.

| Test Group                 | Tests |
| -------------------------- | ----: |
| Dashboard Metrics          |    12 |
| Dashboard Money            |    12 |
| Dashboard HTTP Integration |    12 |
| Total                      |    36 |

The complete frontend suite contains 285 tests.

HTTP integration tests exercise the real HTTP adapters
with mocked fetch responses.

They cover pagination, financial aggregation, status
distribution, empty collections, request failures,
fresh reads, and retry behavior.

These tests do not establish a live PostgreSQL connection
or execute a real browser.

Run the frontend checks from the frontend directory:

```bash
npm test
npm run lint
npm run format:check
npm run build
```

Run the backend Release build from the repository root:

```bash
dotnet build backend/MiniCrm.slnx --configuration Release
```

## 14. Integration Acceptance Verification

The following local integration checks were reported
as passed during Phase 08.02.

| ID          | Acceptance Check                 | Result |
| ----------- | -------------------------------- | ------ |
| DASH-INT-01 | Real API requests                | PASS   |
| DASH-INT-02 | Customer count consistency       | PASS   |
| DASH-INT-03 | Quotation count consistency      | PASS   |
| DASH-INT-04 | Refresh after customer creation  | PASS   |
| DASH-INT-05 | Refresh after quotation creation | PASS   |
| DASH-INT-06 | Refresh after quotation editing  | PASS   |
| DASH-INT-07 | Accepted quotation indicators    | PASS   |
| DASH-INT-08 | Archived customer indicators     | PASS   |
| DASH-INT-09 | No mock fallback on API failure  | PASS   |
| DASH-INT-10 | Error recovery and retry         | PASS   |
| DASH-INT-11 | SalesEmployee access             | PASS   |
| DASH-INT-12 | Mock mode compatibility          | PASS   |

## 15. User Interface Acceptance Verification

The following local UI checks were reported
as passed during Phase 08.03.

| ID    | Acceptance Check                | Result |
| ----- | ------------------------------- | ------ |
| UI-01 | Total customer count            | PASS   |
| UI-02 | Active customer count           | PASS   |
| UI-03 | Quotation and draft counts      | PASS   |
| UI-04 | Authoritative financial totals  | PASS   |
| UI-05 | Accepted quotation indicators   | PASS   |
| UI-06 | Default six-month chart         | PASS   |
| UI-07 | Three-month chart selection     | PASS   |
| UI-08 | Monthly financial values        | PASS   |
| UI-09 | Status distribution             | PASS   |
| UI-10 | Zero-value months               | PASS   |
| UI-11 | Recent quotations               | PASS   |
| UI-12 | Recent customers                | PASS   |
| UI-13 | Navigation and creation actions | PASS   |
| UI-14 | Loading state                   | PASS   |
| UI-15 | Error state                     | PASS   |
| UI-16 | Retry behavior                  | PASS   |
| UI-17 | Empty state                     | PASS   |
| UI-18 | No mock fallback                | PASS   |
| UI-19 | Desktop viewport at 1440px      | PASS   |
| UI-20 | Laptop viewport at 1024px       | PASS   |
| UI-21 | Tablet viewport at 768px        | PASS   |
| UI-22 | Mobile viewport at 375px        | PASS   |
| UI-23 | Mobile viewport at 320px        | PASS   |
| UI-24 | SalesEmployee compatibility     | PASS   |
| UI-25 | Mock mode compatibility         | PASS   |

Phase 08.03 required no production code changes.

## 16. Verification Summary

| Verification                  | Reported Result |
| ----------------------------- | --------------: |
| Frontend automated tests      |         285/285 |
| Dashboard-specific tests      |           36/36 |
| Integration acceptance checks |           12/12 |
| UI acceptance checks          |           25/25 |
| ESLint                        |            PASS |
| Prettier                      |            PASS |
| TypeScript                    |            PASS |
| Frontend production build     |            PASS |

These results are based on reported local verification.

Final repository review and merge approval are required
before the package is considered merged.

## 17. Known Limitations

- Dashboard aggregation occurs on the frontend.
- All customer and quotation pages must be retrieved.
- Large datasets may increase request volume,
  memory usage, and loading time.
- Paginated reads do not provide a transactional snapshot
  across multiple API requests.
- The dashboard does not provide real-time push updates.
- Full automated browser end-to-end coverage is deferred.
- HTTP response validation is not exhaustive.
- Accepted quotation amounts do not represent
  confirmed payments or accounting revenue.

These limitations are accepted within the current MVP scope.

A dedicated server-side aggregation endpoint may be
introduced if future data volume justifies it.

## 18. Completion

Package 08 implementation and local acceptance
verification are complete.

The package is pending final repository review
and merge approval.

User management, settings, profile integration,
security hardening, deployment, and final project
documentation remain outside this package.
