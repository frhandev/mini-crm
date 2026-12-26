# Quotation Backend

## Overview

Package 05 introduces the backend implementation of
quotation management using the existing domain model,
application layer, infrastructure layer and PostgreSQL database.

The implementation follows KISS, YAGNI and MVP-first principles.

## Phase 05.01 - Contracts and Request Validation

Implementation and local validation completed.
Repository review and phase approval are pending.

### Application Contracts

Location:

`backend/MiniCrm.Application/Quotations/`

| Type | Responsibility |
| --- | --- |
| QuotationItemRequest | Validates individual line-item inputs. |
| QuotationWriteRequest | Defines create and update request inputs. |
| QuotationListQuery | Defines search, filtering, sorting and pagination. |
| QuotationItemResponse | Represents a quotation line item. |
| QuotationResponse | Represents a quotation and its calculated total. |
| QuotationListResponse | Represents a paginated quotation collection. |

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

| Parameter | Default | Validation |
| --- | --- | --- |
| search | null | Maximum 50 characters; no null characters. |
| status | null | Draft, Sent, Accepted or Rejected. |
| customerId | null | Non-empty GUID when supplied. |
| page | 1 | Positive integer. |
| pageSize | 20 | Between 1 and 100. |
| sortOrder | newest | newest or oldest. |

The proposed backend ordering follows the existing customer
pagination convention and frontend mock contract.

Actual filtering, ordering and pagination will be implemented
and verified in a subsequent phase.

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

| Check | Result |
| --- | --- |
| Request validation tests | 35/35 passed |
| Failed validation tests | 0 |
| Release build | Passed |
| Pending EF Core model changes | None |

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

### Pending Implementation and Decisions

The following are not implemented or finalized by Phase 05.01:

- Quotation HTTP endpoints.
- Database-backed quotation queries.
- Customer existence and archival checks.
- Reference number generation.
- Atomic quotation and item persistence.
- Server-side monetary calculations.
- Line and aggregate monetary limit enforcement.
- Status transition rules.
- Record-level authorization policy (OD-03).
- Archived customer policy (OD-04).
- Production monetary policy approval (OD-06).
- Final API and ordering policy (OD-08).
- Optimistic concurrency and mutation policy (OD-09).

GUID-based ETag and If-Match handling remain proposed
concurrency mechanisms, not implemented HTTP behavior.

No quotation write endpoint should be exposed for use before
the required monetary, authorization and persistence rules
are implemented and verified.

## Related Documentation

- [API Contracts](api-contracts.md)
- [Database Design](database-design.md)
- [Quotation Service](quotation-service.md)
- [Quotation Money](quotation-money.md)
- [Quotation Mutations](quotation-mutations.md)
- [Requirements](requirements.md)
