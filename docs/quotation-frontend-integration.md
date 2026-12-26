# Quotation Frontend Integration

## 1. Overview

Package 07 integrates the quotation frontend with the ASP.NET Core
Quotation API and PostgreSQL persistence.

The integration covers quotation listing, details, creation,
draft editing, and lifecycle management.

## 2. Implementation

| Phase | Scope                                | Status    |
| ----- | ------------------------------------ | --------- |
| 07.01 | HTTP Adapter and Contracts           | Completed |
| 07.02 | Read Integration                     | Completed |
| 07.03 | Write Integration and Lifecycle      | Completed |
| 07.04 | Final Verification and Documentation | Completed |

## 3. Service Selection

- Real mode uses the HTTP quotation adapter.
- Mock mode uses the in-memory quotation service.
- Real mode never falls back to mock data.
- Non-normal preview scenarios do not execute write requests.

## 4. API Endpoints

| Method | Endpoint                      | Purpose                 |
| ------ | ----------------------------- | ----------------------- |
| GET    | `/api/quotations`             | List quotations         |
| GET    | `/api/quotations/{id}`        | Get quotation details   |
| POST   | `/api/quotations`             | Create a draft          |
| PUT    | `/api/quotations/{id}`        | Update a draft          |
| PATCH  | `/api/quotations/{id}/status` | Change quotation status |

The quotation list supports searching, filtering, sorting,
customer filtering, and pagination.

## 5. Quotation Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Sent
    Sent --> Accepted
    Sent --> Rejected
    Accepted --> [*]
    Rejected --> [*]
```

### Business Rules

- Only draft quotations can be edited.
- Empty drafts cannot be marked as sent.
- Archived customers cannot receive new quotations.
- Drafts belonging to archived customers cannot be sent.
- Previously sent quotations may reach a terminal state
  even when their customer is archived.
- Accepted and Rejected are terminal states.
- Marking a quotation as Sent does not send an email.

## 6. Security

- Cookie-based authentication.
- CSRF protection for all write operations.
- Explicit request payload mapping.
- Protection against mass assignment.
- UUID validation before HTTP requests.
- Session expiration handling for HTTP 401.
- Backend enforcement of authorization and business rules.

## 7. Optimistic Concurrency

The frontend uses strong ETags to prevent lost updates.

1. Quotation details are retrieved with an ETag.
2. Update and status requests include the If-Match header.
3. Successful writes return a new ETag.
4. Stale versions are rejected with HTTP 412.
5. Missing versions are rejected with HTTP 428.

The frontend does not automatically retry conflicting writes.

## 8. Error Handling

| HTTP Status | Meaning                   |
| ----------- | ------------------------- |
| 400         | Invalid request           |
| 401         | Authentication required   |
| 403         | Insufficient permissions  |
| 404         | Resource not found        |
| 409         | Business rule conflict    |
| 412         | Stale quotation version   |
| 428         | Missing quotation version |
| 500         | Server failure            |

Network failures, server errors, and invalid responses after
a write begins may indicate an uncertain write outcome.

The frontend blocks repeated submissions in this situation
and instructs the user to inspect the current quotation list.

This behavior reduces duplicate submission risks but does
not provide an exactly-once execution guarantee.

## 9. Financial Rules

- Currency: TRY.
- Quantity precision: three decimal places.
- Unit price precision: two decimal places.
- Monetary calculations use minor units on the frontend.
- Persisted quotation totals are authoritative on the server.
- Backend validation enforces monetary limits.

## 10. Automated Tests

The integration includes:

- `quotation-http.test.mjs`
- `quotation-read-integration.test.mjs`
- `quotation-write-integration.test.mjs`
- Existing quotation creation and mutation regression tests.

Run the following commands from the frontend directory:

```bash
npm test
npm run lint
npm run format:check
npm run build
```

Build the backend from the repository root:

```bash
dotnet build backend/MiniCrm.slnx --configuration Release
```

## 11. Acceptance Verification

The following acceptance checks were reported as passed
during local verification.

| ID    | Acceptance Check                    | Result |
| ----- | ----------------------------------- | ------ |
| QT-01 | Real quotation listing              | PASS   |
| QT-02 | Search, filtering, and sorting      | PASS   |
| QT-03 | Quotation details                   | PASS   |
| QT-04 | Customer quotation history          | PASS   |
| QT-05 | Draft creation                      | PASS   |
| QT-06 | Draft editing                       | PASS   |
| QT-07 | Financial total consistency         | PASS   |
| QT-08 | Persistence after refresh           | PASS   |
| QT-09 | Draft to Sent                       | PASS   |
| QT-10 | Sent to Accepted                    | PASS   |
| QT-11 | Sent to Rejected                    | PASS   |
| QT-12 | Sent quotation editing restrictions | PASS   |
| QT-13 | Empty draft restrictions            | PASS   |
| QT-14 | Archived customer restrictions      | PASS   |
| QT-15 | Stale ETag rejection                | PASS   |
| QT-16 | Session expiration handling         | PASS   |
| QT-17 | Uncertain write outcome handling    | PASS   |
| QT-18 | No mock fallback in real mode       | PASS   |

Mock mode compatibility was also reported as verified.

## 12. Known Limitations

- No email delivery integration.
- No automatic conflict merging.
- No automatic retry after uncertain write outcomes.
- HTTP response validation is not exhaustive.
- Full browser-based end-to-end automation is deferred.

These limitations are accepted within the current MVP scope.

## 13. Completion

Package 07 implementation and local acceptance verification
are complete.

Dashboard enhancements, account management, deployment,
and final project documentation remain outside this package.

The package is pending final repository review and merge approval.
