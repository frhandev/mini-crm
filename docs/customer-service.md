# Mini CRM — Customer Service Foundation

## 1. Purpose and Status

Task 12 introduces an asynchronous, in-memory customer service and typed contracts. It builds on the existing Customer and Member models, the Task 11 mock authentication architecture, and the preliminary API contracts in `docs/api-contracts.md` (Sections 2, 4, 7.1, and 7.2).

Related requirements: FR-02, FR-03, FR-04, FR-05, BR-07, BR-08, NFR-02, NFR-03, NFR-06, and NFR-07. This task is a service foundation, not completion of the customer UI or backend requirements.

## 2. Source Organization

| File                                                       | Responsibility                                                                       |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `frontend/src/types/customer.ts`                           | Existing customer record model; unchanged                                            |
| `frontend/src/types/pagination.ts`                         | Generic paginated response                                                           |
| `frontend/src/lib/api-error.ts`                            | Typed simulated API error                                                            |
| `frontend/src/features/customers/customer-contracts.ts`    | Request DTOs, query, response, and async service interface                           |
| `frontend/src/features/customers/customer-seed.ts`         | Single definition of the 12 original fictional customer records                      |
| `frontend/src/features/customers/mock-customer-service.ts` | Isolated service factory and shared runtime service instance                         |
| `frontend/src/preview/fixtures.ts`                         | Transitional customer snapshot plus unchanged quotation, activity, and user fixtures |
| `frontend/tests/customer-service.test.mjs`                 | Independent executable service tests                                                 |

## 3. Contracts

The existing Customer model represents the returned record. CreateCustomerRequest and UpdateCustomerRequest contain only `name`, `companyName`, `email`, and `phone`. Both currently have the same field shape. The service selects those fields explicitly; caller-supplied `id`, `createdAt`, and `isArchived` cannot override system-managed metadata.

The generic `PaginatedResponse<T>` contains `items`, `page`, `pageSize`, `totalCount`, and `totalPages`. `CustomerListResponse` uses Customer as T.

All service operations return a Promise and use a Member or null as the mock actor. The UI will obtain the actor from useAuth. This argument is only for simulating permission checks; a future HTTP client must not send it as a trusted identity or role claim. The backend determines identity and authorization independently.

| Service method                     | Future API                          | Success semantics       |
| ---------------------------------- | ----------------------------------- | ----------------------- |
| `getCustomers(actor, query?)`      | GET `/api/customers`                | 200, paginated response |
| `getCustomerById(actor, id)`       | GET `/api/customers/{id}`           | 200, customer record    |
| `createCustomer(actor, input)`     | POST `/api/customers`               | 201, created record     |
| `updateCustomer(actor, id, input)` | PUT `/api/customers/{id}`           | 200, updated record     |
| `archiveCustomer(actor, id)`       | PATCH `/api/customers/{id}/archive` | 204, no response body   |

No actual HTTP requests, headers, response status codes, Location headers, or network latency are produced by the mock. Success semantics above describe the preliminary future HTTP contract. Rejected Promises carry a local ApiError. Final Problem Details mapping remains open under OD-08.

## 4. Query and Pagination Behavior

The documented query names are `search`, `isArchived`, `page`, and `pageSize`. Search matches customer name, company name, or email with trimmed, Turkish case-insensitive substring matching. Search and archival filtering are applied before sorting and pagination. The default page is 1 and default page size is 20. An omitted archival filter returns all records in this mock. Sorting defaults to newest creation timestamp first and uses ID as the deterministic tie-breaker. `sortOrder` (`newest` or `oldest`) is a mock-only proposed extension to preserve the existing date-sort UI; it is not an approved HTTP query parameter.

Non-positive, non-integer, unsafe, or oversized pagination values are rejected. A valid page outside the matching result set returns an empty items array with unchanged totalCount and totalPages. Zero matching records produce totalCount 0 and totalPages 0. The returned items are copies, not direct references to private data.

## 5. Mutations and Mock Permissions

Both active mock roles can list, retrieve, create, and update customers. Only an active administrator can archive a customer. Missing or inactive actors cause 401-style rejection; sales archive attempts cause 403-style rejection. Malformed UUIDs cause 400-style rejection; well-formed missing IDs cause 404-style rejection.

Creation generates a UUID using crypto.randomUUID, a UTC ISO timestamp, and a false archival flag. Use localhost or HTTPS in the browser for crypto.randomUUID. Updating changes only editable fields. Archive sets isArchived to true without removing the record or changing its identifier. This preserves the identifier needed by existing quotation references. The service does not mutate quotation history or create an audit entry. There is no delete or restore method.

## 6. Provisional Development Decisions

The following are temporary frontend mock policies, not approved changes to the requirements or API contract:

| Open decision | Temporary mock policy                                                                                                                                                        |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OD-02         | All four editable fields must be non-empty strings; email receives a basic syntax check; phone is a non-empty string. No uniqueness rule or maximum field length is imposed. |
| OD-03         | Both active roles can access all fictional customer records. Record ownership is unresolved.                                                                                 |
| OD-04         | Omitted archival filter includes all records; editing an archived record is provisionally allowed without restoring it.                                                      |
| OD-08         | Maximum page size 100; default newest-first ordering; Turkish substring search; mock-only sortOrder; ApiError with numeric status and message.                               |
| OD-09         | Repeated archive calls are idempotent and complete without another state change.                                                                                             |

Final field schemas and user-facing form validation belong to Task 15 and must reflect confirmed decisions. Backend authentication, authorization, concurrency, validation, and persistence remain authoritative future requirements.

## 7. Data Lifecycle and Integration Boundaries

Customer seed identifiers, names, emails, phone values, dates, ordering, and archival flags are retained from the original fixtures. The mock service factory creates an independent Map from copied seed records. The exported shared customerService is intended for functional UI integration, while automated tests create fresh instances. Data changes are held in memory and lost on page reload. No localStorage, sessionStorage, database, or HTTP persistence is added for business data.

At the Task 12 stage the UI used its original fixture snapshot. Task 13 connects the customer list and its existing query controls to the shared service; other views still use fixtures. Do not enable functional mutations while affected destinations read stale preview data. Task 14 refines query management, debouncing, pagination boundaries and regression coverage; Tasks 15–18 connect creation, detail, editing, and archive workflows. Before enabling writes, connect all affected views to the shared runtime customer store or appropriate service-backed refresh mechanism, including dependent customer lookups used by quotation screens. Do not create a new service instance on each render. Subsequent quotation and dashboard integration must consume current service data rather than assume the seed is authoritative.

Existing preview scenarios and the Task 11 authentication provider remain unchanged in this task. The API contracts and requirements files remain proposed baselines and are not rewritten as approved production policies.

## 8. Testing

From `frontend/`, run `node --version`. The standalone tests use Node's built-in test runner and erasable TypeScript syntax. Node 22.18+ or Node 24 LTS can run:

```bash
node --test tests/customer-service.test.mjs
```

For Node 22.12–22.17, use `node --experimental-strip-types --test tests/customer-service.test.mjs`. No additional dependency is required. The runtime imports inside the service use explicit `.ts` extensions for Node compatibility. Type-only aliases are erased. The existing application tsconfig already allows TypeScript import extensions. Node type stripping is not a substitute for TypeScript type-checking.

Also run the project's standard checks:

```bash
npm run format
npm run format:check
npm run lint
npm run build
npm run dev
```

Manually verify that the existing dashboard, customer list, customer details, quotation details/customer relationships, new quotation customer selection, login/role restrictions, and preview scenarios still behave as before. The visible create/edit/archive forms remain previews in this task.

### Verification Results

**Status:** Completed — all reported local checks passed.

**Reviewed commit:** `b0daedf4aa98b9b1603c4e6112359491b82173ed`

**Branch:** `feature/customer-service`

**Report date:** 3 December 2026.

**Tested revision:** Task 12 implementation as reported by the developer. The exact locally tested commit SHA was not included in the terminal output and has not been independently confirmed.

**Environment:** Windows PowerShell, `D:\GitHub\mini-crm\frontend`; Node.js v24.18.0; Vite v8.3.8; development URL `http://localhost:5173/`. The browser version and exact execution timestamp were not supplied.

**Evidence:** Developer-supplied terminal output for service tests, formatting, linting, compilation, build and development server startup; developer confirmation that all nine browser regression checks passed. The reviewer inspected the repository at the reviewed commit; independent browser execution and CI results were not available during this review.

#### Preparation Environment Checks (Historical)

| Check                       | Result                                                                                                               |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Isolated Node service tests | 24/24 passed in the assistant preparation environment (Node 22.16.0 with type stripping), as previously documented   |
| Isolated TypeScript check   | Passed in the preparation environment (TypeScript 5.8.3, strict; not a full-project build), as previously documented |

#### Local Automated Checks

| Check                           | Command                                       | Result | Evidence                                              |
| ------------------------------- | --------------------------------------------- | ------ | ----------------------------------------------------- |
| Service unit tests              | `node --test tests/customer-service.test.mjs` | Pass   | 24 passed, 0 failed; 131.0577 ms total                |
| Formatting                      | `npm run format`                              | Pass   | Prettier completed                                    |
| Formatting verification         | `npm run format:check`                        | Pass   | All matched files use Prettier code style             |
| ESLint                          | `npm run lint`                                | Pass   | No errors reported in supplied output                 |
| TypeScript and production build | `npm run build`                               | Pass   | `tsc -b && vite build`; 2301 modules; built in 640 ms |
| Development server startup      | `npm run dev`                                 | Pass   | Vite ready in 424 ms                                  |

The formatting command reported rewriting some files. The subsequent formatting check passed. Repository comparison at the reviewed commit showed only the 11 intended Task 12 files changed relative to the baseline `454db2e2625d961555df1817655749d7af3c57f8`; the terminal output alone does not establish the exact tested tree.

#### Node Test Runner Summary

| Metric              | Reported value |
| ------------------- | -------------: |
| Tests               |             24 |
| Passed              |             24 |
| Failed              |              0 |
| Cancelled           |              0 |
| Skipped             |              0 |
| Todo                |              0 |
| Total duration (ms) |       131.0577 |

| ID    | Unit test                                                                          | Result |
| ----- | ---------------------------------------------------------------------------------- | ------ |
| CS-01 | default list returns all 12 records and correct metadata                           | Pass   |
| CS-02 | sales can list customers                                                           | Pass   |
| CS-03 | search matches company, name, and email                                            | Pass   |
| CS-04 | Turkish case normalization matches IŞIK                                            | Pass   |
| CS-05 | archive filters return 10 active and 2 archived records                            | Pass   |
| CS-06 | search and filter are combined before pagination                                   | Pass   |
| CS-07 | pagination returns two distinct pages                                              | Pass   |
| CS-08 | empty search and out-of-range page succeed with empty items                        | Pass   |
| CS-09 | oldest and newest ordering work                                                    | Pass   |
| CS-10 | equal creation timestamps use deterministic ID ordering                            | Pass   |
| CS-11 | invalid pagination parameters return 400                                           | Pass   |
| CS-12 | invalid search, archival filter, and sort order return 400                         | Pass   |
| CS-13 | valid detail ID returns the requested record for either role                       | Pass   |
| CS-14 | malformed ID returns 400 and missing UUID returns 404                              | Pass   |
| CS-15 | create generates ID and UTC timestamp, ignores protected fields, and adds a record | Pass   |
| CS-16 | invalid customer creation does not modify the store                                | Pass   |
| CS-17 | update preserves identifier, creation timestamp, and archive status                | Pass   |
| CS-18 | invalid update leaves the original record unchanged                                | Pass   |
| CS-19 | archived record editing is provisional and does not restore the record             | Pass   |
| CS-20 | admin archive preserves record identity and count; repeat is idempotent            | Pass   |
| CS-21 | sales cannot archive a customer                                                    | Pass   |
| CS-22 | unauthenticated and disabled actors cannot perform any operation                   | Pass   |
| CS-23 | admin archiving a missing record returns 404                                       | Pass   |
| CS-24 | returned records are defensive copies and instances remain isolated                | Pass   |

#### Browser Regression Checks

All nine checks below were reported as passed by the developer. Individual browser logs, recordings and screenshots were not supplied; these results are developer-reported rather than independently executed by the reviewer.

| ID     | Check                                  | Expected behavior                                                    | Result |
| ------ | -------------------------------------- | -------------------------------------------------------------------- | ------ |
| REG-01 | Dashboard statistics                   | Existing dashboard statistics remain unchanged                       | Pass   |
| REG-02 | Customer list                          | All 12 original customers remain available                           | Pass   |
| REG-03 | Customer details                       | Requested customer details display correctly                         | Pass   |
| REG-04 | Quotation history                      | Original customer-to-quotation relationships remain intact           | Pass   |
| REG-05 | New quotation customer selection       | Active customers remain selectable                                   | Pass   |
| REG-06 | Authentication and session restoration | Login, logout and session restoration continue to work               | Pass   |
| REG-07 | Role-based access                      | Existing administrator and sales employee restrictions remain intact | Pass   |
| REG-08 | Preview scenarios                      | Loading, empty and error previews continue to work                   | Pass   |
| REG-09 | Browser Console                        | No new application console errors reported                           | Pass   |

#### Build and Development Server Evidence

| Metric                     | Reported result             |
| -------------------------- | --------------------------- |
| Node.js version            | 24.18.0                     |
| Vite version               | 8.3.8                       |
| Transformed modules        | 2301                        |
| Vite build duration        | 640 ms                      |
| HTML output                | 0.47 kB (gzip: 0.30 kB)     |
| CSS output                 | 43.64 kB (gzip: 9.62 kB)    |
| JavaScript output          | 437.78 kB (gzip: 141.12 kB) |
| Development server startup | Ready in 424 ms             |
| Local URL                  | `http://localhost:5173/`    |

These measurements describe the reported local build and startup. They do not establish production performance or the runtime cost of the customer service, which has not yet been bound to the UI.

#### Final Verification Summary

- Customer service unit tests: 24/24 passed; no failed, cancelled, skipped or todo tests (terminal evidence).
- Standard quality checks: 4/4 passed (terminal evidence).
- Development server startup: successful (terminal evidence).
- Browser regression checks: 9/9 passed (developer-reported).
- Open runtime issues: none reported.
- Independent full-project or browser runtime verification during final review: not performed; no CI check runs were recorded at the reviewed commit.
- Merge readiness: reported local verification requirements are satisfied; final repository review and merge are separate actions.

This verification covers the standalone mock service and preservation of the existing fixture-backed UI. It does not establish production security, persistent storage, real HTTP behavior, or completed customer CRUD UI integration. The provisional policies remain subject to the open decisions documented above.

## 9. Next Development Stage

Task 13 binds the existing CustomersPage table and existing query controls to the async customer service with loading, error, empty, and success behavior. See [Customer List Integration](./customer-list.md). Task 14 refines query management, debouncing, pagination boundaries and regression coverage. No new UI design is required.

Task 13 local verification passed as reported by the developer: 32/32 automated tests (24 service and 8 loader tests), 4/4 standard quality checks, successful development server startup, and 13/13 browser regression checks. Automated results have terminal evidence; browser results are developer-reported. See [Task 13 verification](./customer-list.md#local-verification-results). The Task 12 historical results above remain unchanged.

## 10. Functional creation and directory integration — Task 15

Task 15 enables normal customer creation using React Hook Form and Zod, maintaining the provisional OD-02 validation rules and independent mock service validation. The list continues using the shared service directly. Customer details, edit preview, dashboard and quotation-dependent screens now read the current customer directory from that same service. The static seed array is used for historical quote/activity fixtures and stable preview sample IDs only, not for functional customer reads. Creation is the sole enabled UI mutation; update and archive remain previews. Data remains in memory until full reload; no audit entry or production backend integration is added. See [Customer Creation & Validation](./customer-creation.md) for implementation, limitations and verification. Task 15 local verification: 54/54 automated tests passed before the submit-handler fix (terminal evidence), all 4/4 standard quality checks passed after the fix (terminal evidence), development server startup succeeded, and 10/10 manual regression checks passed as reported by the developer. The fixed commit has not yet been verified on GitHub. The non-blocking Vite chunk-size warning remains. See [Task 15 verification](./customer-creation.md#local-verification-results).

## Package 04.01 — Customer Contracts

Status: verified.

Customer response contracts are defined in
MiniCrm.Application/Customers.

Customer request validation uses built-in
Data Annotations.

The initial DTOs reuse the existing Customer
entity fields and frontend response shape.

No database schema changes are required.

## المرحلة 04.02 — واجهات إدارة العملاء

The customer HTTP API supports list, detail, creation,
conditional update and administrator-only archival.

Persistence uses the existing ApplicationDbContext
and PostgreSQL Customers table.

No additional database migration or runtime dependency
is required.

Customer search uses Turkish case-insensitive matching.
Conditional updates use ETag and If-Match.

At the end of Package 04.02, the React customer module still used mock data. Package 04.03 subsequently integrated the real Customer API.

See [Customer API contracts](./api-contracts.md#4-customer-endpoints).

### الاختبارات

Run backend/tests/Test-Customers.ps1 against the local
development API on https://localhost:7080.

The script performs HTTP status and response-body checks.
Each successful run leaves one archived test customer.

Package 04.02 was reviewed and approved with a score of 97/100. Final regression results are documented under Package 04.04.

<!-- PACKAGE-04.03-START -->

## Package 04.03 - Frontend Customer Integration

**Status:** Approved and closed (96/100). Reviewed commit: 0197600c95bc8e7b6a8a0d05712a00005ec012ec.

### Objective

Connect the existing React customer management screens
to the authenticated ASP.NET Core Customer API without
changing the established user interface.

### Architecture

```text
React Customer Screens
        |
Customer Service Contract
        |
Service Selection
        |
        +-- Development Mock Service
        |
        +-- HTTP Customer Service
                    |
             ASP.NET Core API
                    |
                 EF Core
                    |
                PostgreSQL
```

### Service Selection

- `customer-service.ts` selects the active customer service.
- `http-customers.ts` implements the real HTTP adapter.
- `mock-customer-service.ts` remains available in explicit
  development mock mode.
- Real API failures do not trigger a fallback to mock data.

### API Integration

| Method | Endpoint                    | Purpose                   |
| ------ | --------------------------- | ------------------------- |
| GET    | /api/customers              | List customers            |
| GET    | /api/customers/{id}         | Retrieve customer details |
| POST   | /api/customers              | Create customer           |
| PUT    | /api/customers/{id}         | Update customer           |
| PATCH  | /api/customers/{id}/archive | Archive customer          |

Customer listing supports search, archive filtering,
pagination and sorting.

### Authentication and Authorization

- HTTP requests use same-origin credentials.
- Authentication cookies are managed by the browser.
- The backend determines the authenticated identity.
- Frontend actor information is not trusted as authorization.
- Archive authorization remains enforced by the backend.
- Customer HTTP 401 responses notify the authentication provider.
- HTTP 403 does not automatically terminate the user session.

### CSRF Protection

Write requests obtain an antiforgery token from:

```http
GET /api/auth/csrf
```

The token is sent using:

```http
X-CSRF-TOKEN: <token>
```

CSRF protection applies to POST, PUT and PATCH operations.

### Optimistic Concurrency

Customer detail requests obtain the ETag response header.

The edit form preserves the ETag received when the customer
was originally loaded.

Updates send that original value using:

```http
If-Match: "<etag>"
```

The HTTP adapter does not retrieve a newer ETag immediately
before saving.

- Missing ETag prevents the update request.
- HTTP 412 indicates a stale customer version.
- HTTP 428 indicates a missing required precondition.
- Form input is preserved when a concurrency conflict occurs.
- Conflicting updates are not automatically retried.

### Input Validation

| Field       | Maximum Length |
| ----------- | -------------: |
| Name        |            100 |
| CompanyName |            150 |
| Email       |            254 |
| Phone       |             30 |

Frontend validation uses Zod.

Backend validation remains authoritative.

Only name, companyName, email and phone are included
in customer creation and update request bodies.

### Error Handling

| Status | Handling                                               |
| ------ | ------------------------------------------------------ |
| 400    | Invalid request feedback                               |
| 401    | Session expiration notification for customer responses |
| 403    | Authorization error                                    |
| 404    | Missing customer feedback                              |
| 409    | Conflict feedback                                      |
| 412    | Stale customer version                                 |
| 428    | Missing update precondition                            |
| 500    | Generic operation failure                              |

Archive requests accept HTTP 204 without attempting
to parse an empty JSON response.

### Dependent Features

Customer directory consumers use the selected customer service.

The quotation service uses the active customer directory
to validate customer references.

Real-mode quotations remain in memory and start empty.
Quotation persistence is outside the scope of Package 04.03.

Explicit mock mode retains the original demonstration fixtures.

### Automated Tests

The existing frontend test suite is preserved.

Additional tests in `frontend/tests/customer-http.test.mjs`
cover:

1. Original ETag forwarding and CSRF protection.
2. Missing ETag rejection before network access.
3. Empty HTTP 204 archive responses.
4. No automatic retry after a stale update conflict.

These tests use mocked HTTP responses and do not replace
browser-to-database integration verification.

### Local Verification

The developer reported that the local verification tests
completed successfully.

Exact test counts and individual runtime evidence remain
subject to final review.

Verification commands:

```powershell
cd frontend
npm test
npm run lint
npm run format:check
npm run build
```

### Scope and Limitations

- No new dependencies.
- No database migrations.
- No backend architecture changes.
- No redesign of the existing customer screens.
- Quotation persistence remains pending.
- Final package regression and documentation review
  belong to Package 04.04.

<!-- PACKAGE-04.03-END -->

<!-- PACKAGE-04.04-START -->

## Package 04.04 - Final Customer Management Verification

**Status:** Implementation and local verification completed.

**Verification date:** 2026-12-25

**Branch:** feature/customer-management

**Repository review:** Pending final review and merge approval.

### Package implementation status

| Stage | Description                        | Status             |
| ----- | ---------------------------------- | ------------------ |
| 04.01 | Customer contracts and validation  | Approved - 100/100 |
| 04.02 | Customer business logic and API    | Approved - 97/100  |
| 04.03 | Frontend and backend integration   | Approved - 96/100  |
| 04.04 | Final regression and documentation | Locally verified   |

### Completed functionality

- Persistent customer management using PostgreSQL.
- Customer listing, details, creation and editing.
- Administrator-only customer archival.
- Search, filtering, sorting and pagination.
- Turkish case-insensitive customer search.
- Backend request validation.
- Explicit development mock mode.
- Existing frontend design preserved.

### Security verification

- Cookie-based authentication.
- Server-side role-based authorization.
- CSRF protection for POST, PUT and PATCH.
- Explicit selection of editable request fields.
- Rejection of malformed customer identifiers.
- ETag and If-Match conditional updates.
- HTTP 412 and 428 concurrency handling.
- Session-expiration handling for customer HTTP 401 responses.
- Session-expiration handling during CSRF token acquisition.
- No mutation after failed CSRF token acquisition.
- No automatic retry of conflicting updates.

### Final regression results

The following checks were reported as successful
by the developer after local execution.

| Check                           | Reported result |
| ------------------------------- | --------------- |
| Customer HTTP adapter tests     | Passed          |
| Full frontend automated suite   | Passed          |
| Customer API integration tests  | Passed          |
| Authentication regression tests | Passed          |
| ESLint                          | Passed          |
| Prettier                        | Passed          |
| Frontend production build       | Passed          |
| Backend Release build           | Passed          |
| Git whitespace validation       | Passed          |
| Manual browser regression       | Passed          |
| PostgreSQL persistence          | Passed          |
| Explicit mock-mode regression   | Passed          |

Exact terminal test counts and execution durations
were not supplied in the final developer confirmation.

These results are developer-reported and do not imply
independent CI or browser execution by the reviewer.

### Additional HTTP adapter regression coverage

Package 04.04 extends the existing HTTP adapter tests
with seven additional scenarios:

1. Customer list query parameter forwarding.
2. Explicit selection of editable creation fields.
3. Session-expiration notification for HTTP 401.
4. Session preservation for HTTP 403.
5. CSRF HTTP 401 handling without sending a mutation.
6. Failed CSRF acquisition prevents mutations.
7. Invalid customer identifiers are rejected before network access.

The existing ETag, conflict and archive response tests
remain part of the regression suite.

### Technical observation register

| ID      | Observation                             | Status                  |
| ------- | --------------------------------------- | ----------------------- |
| SEC-01  | CSRF token acquisition returns HTTP 401 | Resolved                |
| TEST-01 | Additional HTTP adapter coverage        | Resolved                |
| TEST-02 | Final verification documentation        | Recorded                |
| DOC-01  | Outdated Package 04.02 status           | Resolved                |
| DOC-02  | Package 04.03 approval status           | Resolved                |
| PERF-01 | Full customer directory retrieval       | Accepted MVP limitation |

### Accepted MVP limitations

- Customer directory consumers may retrieve multiple pages.
- Directory optimization is deferred until justified by
  actual dataset size and performance requirements.
- Quotation persistence is outside Package 04.
- Real-mode quotations remain temporary in-memory records.
- Content-based ETags retain their documented limitations.
- Historical mock-service documentation is preserved.

### Architecture and dependency impact

- No additional runtime dependencies.
- No database schema changes.
- No new database migrations.
- No frontend redesign.
- No unnecessary architectural abstractions.

### Merge readiness

All local verification checks were reported as successful.

Final GitHub review must confirm the committed implementation,
tests and documentation before merge approval.

Package 05 has not been started.

<!-- PACKAGE-04.04-END -->
