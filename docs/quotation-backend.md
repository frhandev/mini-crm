# Quotation Backend

## Overview

Package 05 introduces the backend implementation of
quotation management using the existing domain model,
application layer, infrastructure layer and PostgreSQL database.

The implementation follows KISS, YAGNI and MVP-first principles.

## Phase 05.01 - Contracts and Request Validation

Implementation, local validation and repository review completed.

### Application Contracts

Location:

`backend/MiniCrm.Application/Quotations/`

| Type                  | Responsibility                                     |
| --------------------- | -------------------------------------------------- |
| QuotationItemRequest  | Validates individual line-item inputs.             |
| QuotationWriteRequest | Defines create and update request inputs.          |
| QuotationListQuery    | Defines search, filtering, sorting and pagination. |
| QuotationItemResponse | Represents a quotation line item.                  |
| QuotationResponse     | Represents a quotation and its calculated total.   |
| QuotationListResponse | Represents a paginated quotation collection.       |

### Request Validation

- Customer ID must not be an empty GUID.
- The items collection is required.
- Empty draft item collections are permitted.
- Null line items are rejected.
- Descriptions are trimmed and must contain 1-500 characters.
- Null characters in descriptions are rejected.
- Quantity must be between 0.001 and 999999.999.
- Quantity must be representable with three decimal places.
- Unit price is required.
- Unit price must be between 0 and 999999999.99.
- Unit price must be representable with two decimal places.
- Zero-price items are permitted.

### List Query

| Parameter  | Default | Validation                                 |
| ---------- | ------- | ------------------------------------------ |
| search     | null    | Maximum 50 characters; no null characters. |
| status     | null    | Draft, Sent, Accepted or Rejected.         |
| customerId | null    | Non-empty GUID when supplied.              |
| page       | 1       | Positive integer.                          |
| pageSize   | 20      | Between 1 and 100.                         |
| sortOrder  | newest  | newest or oldest.                          |

The proposed backend ordering follows the existing customer
pagination convention and frontend mock contract.

Filtering, ordering and pagination were implemented in Phase 05.02.

### Response Contracts

Quotation responses expose:

- id
- reference
- customerId
- createdAt
- status
- items
- totalAmount

Status is represented as a string to match the existing
frontend quotation contract.

Monetary response values use .NET decimal.

The response contracts do not expose internal entity
navigation properties or concurrency tokens.

### Verification

Run from the repository root:

```powershell
powershell.exe -NoProfile `
    -ExecutionPolicy Bypass `
    -File backend/tests/Test-QuotationValidation.ps1
```

Reported local verification results:

| Check                         | Result       |
| ----------------------------- | ------------ |
| Request validation tests      | 35/35 passed |
| Failed validation tests       | 0            |
| Release build                 | Passed       |
| Pending EF Core model changes | None         |

The validation script creates a temporary .NET console project
that references the actual application project.

Nested validation is performed explicitly by the test harness.

These tests do not exercise ASP.NET Core HTTP model binding,
database persistence, authorization or transaction behavior.

### Database and Dependencies

- No database schema changes.
- No new migrations.
- No new NuGet packages.
- No frontend changes.
- No changes to existing customer or authentication endpoints.

### Remaining Decisions

OD-03, OD-04, OD-05, OD-06, OD-08 and OD-09 remain provisional or subject to final approval.

## Phase 05.02 - Quotation Reads

| Method | Endpoint | Success |
| --- | --- | --- |
| GET | `/api/quotations` | 200 |
| GET | `/api/quotations/{id}` | 200 |

Both roles use the CrmUser policy. Reference search is case-insensitive; status and customer filters are supported. Pagination defaults to page 1, size 20, maximum 100. Newest/oldest ordering uses ascending ID as a tie-breaker. Out-of-range pages return empty items, and offsets are overflow-safe.

Details include ordered items, server-calculated totals and a strong quoted GUID ETag. Version is excluded from JSON. Archived customer history remains readable.

The initial read run passed 43 checks with data-dependent checks skipped. A later run with persisted data passed 60 checks.

## Related Documentation

- [API Contracts](api-contracts.md)
- [Database Design](database-design.md)
- [Quotation Service](quotation-service.md)
- [Quotation Money](quotation-money.md)
- [Quotation Mutations](quotation-mutations.md)
- [Requirements](requirements.md)

## Phase 05.03 - Draft Creation and Updates

### Scope

This phase introduces database-backed draft quotation creation
and updates using the existing quotation domain model and
application request contracts.

### Endpoints

| Method | Endpoint               | Success     |
| ------ | ---------------------- | ----------- |
| POST   | `/api/quotations`      | 201 Created |
| PUT    | `/api/quotations/{id}` | 200 OK      |

Both endpoints use the existing CrmUser authorization policy
and global antiforgery validation.

### Draft Rules

- New quotations are created in Draft status.
- Only Draft quotations can be edited.
- Empty draft item collections are permitted.
- The selected customer must exist and be active.
- Reassignment to another active customer is permitted.
- Existing archived customer associations remain readable.
- Reference and creation timestamp are preserved during updates.
- Item positions follow request array order.
- Updates replace the complete item collection.

### Reference Generation

The provisional MVP reference format is `QUO-YYYY-NNNN`.

The year is based on the UTC creation timestamp.
A PostgreSQL transaction-scoped advisory lock serializes
reference allocation for the same year.

The existing unique reference index provides an additional
database-level uniqueness guarantee.

### Monetary Safeguards

The existing server-side calculation rounds each non-negative
line amount to two decimal places using AwayFromZero.

Line amounts and quotation totals must not exceed
999999999.99 TRY.

The complete financial policy review remains assigned to
Package 06.

### Concurrency

The existing GUID Version property is configured as an
EF Core concurrency token.

GET details, POST and successful PUT responses return a
strong quoted GUID ETag.

PUT requires the original ETag through If-Match.

Successful updates generate a new GUID version.

The current MVP accepts one strong canonical quotation ETag.

| Condition                                | HTTP status |
| ---------------------------------------- | ----------- |
| Invalid request or malformed ETag        | 400         |
| Missing customer or quotation            | 404         |
| Archived customer or non-Draft quotation | 409         |
| Stale quotation version                  | 412         |
| Missing If-Match                         | 428         |

### Transaction Integrity

Quotation creation and item persistence share one explicit
database transaction.

Draft updates validate and update the parent concurrency
token before replacing existing items.

Customer eligibility is protected with a PostgreSQL
FOR SHARE row lock within the transaction.

Failed transactions are rolled back.

### Verification

Release build, validation, read regression and draft write checks passed according to developer-reported results.

### Remaining Work

- Integration testing and documentation are covered in Phase 05.04.
- Final review of provisional business decisions.
- Financial rules and status transitions in Package 06.
- Frontend HTTP integration in Package 07.

## Phase 05.04 - Integration Testing and Documentation

### Test Infrastructure

- `backend/tests/Test-QuotationValidation.ps1`
- `backend/tests/Test-QuotationReads.ps1`
- `backend/tests/Test-QuotationWrites.ps1`

Read helpers support FunctionsOnly mode. CSRF and If-Match headers are isolated between requests. Write tests support WhatIf and require explicit development database confirmation. Dedicated test customers and quotations are retained after execution.

### Reported Verification Results

The developer reported all final local tests passed. Exact final assertion counts were not supplied.

| Check | Reported result |
| --- | --- |
| Release build and EF model consistency | Passed |
| Request validation (35 checks in previous run) | Passed |
| Quotation read and write integration | Passed |
| CSRF, mass assignment and monetary limits | Passed |
| Archived customer restrictions and reassignment | Passed |
| Parallel updates and reference allocation | Passed |
| Persistence after backend restart | Passed |
| Customer and authentication regression | Passed |
| Frontend tests, lint, formatting and build | Passed |
| OpenAPI verification | Passed |

Parallel updates using the same ETag expect one 200 and one 412; parallel creates expect two 201 responses with distinct references and IDs. Client-side parallelism does not guarantee simultaneous database execution.

### Running Tests

Run from the repository root against the local development backend only.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File backend/tests/Test-QuotationValidation.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File backend/tests/Test-QuotationWrites.ps1 -ConfirmDevelopmentDatabase -WhatIf
powershell.exe -NoProfile -ExecutionPolicy Bypass -File backend/tests/Test-QuotationWrites.ps1 -ConfirmDevelopmentDatabase
powershell.exe -NoProfile -ExecutionPolicy Bypass -File backend/tests/Test-QuotationReads.ps1
```

### Known Limitations and Deferred Work

- Financial policy consolidation and status transitions: Package 06.
- Frontend HTTP integration: Package 07.
- Record-level ownership policy remains unresolved.
- Explicit maximum item count and quotation cache-control hardening remain open.
- Deterministic equal-timestamp fixtures and non-Draft mutation integration coverage remain open.
- Database fault-injection rollback testing: Package 10. Rejected-write consistency is not equivalent to fault-injection testing.
- Isolated test databases and fixture cleanup remain future improvements.

Implementation and developer-reported verification are complete. Final repository review and merge approval are pending.
