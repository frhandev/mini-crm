# Quotation Financial Rules and Lifecycle

## Package 06

## Phase 06.01 - Financial Policy Consolidation

### Implementation

`backend/MiniCrm.Application/Quotations/QuotationMoney.cs` centralizes quantity and price validation, precision, per-line rounding and monetary bounds. QuotationRequests and QuotationService reuse the stateless policy. The service also validates monetary inputs independently of MVC validation.

| Rule                              | Value               |
| --------------------------------- | ------------------- |
| Currency                          | TRY                 |
| Quantity                          | 0.001 to 999999.999 |
| Quantity precision                | 3                   |
| Unit price                        | 0 to 999999999.99   |
| Money precision                   | 2                   |
| Maximum line and quotation amount | 999999999.99        |
| Rounding                          | AwayFromZero        |

Round each line before summation. Empty drafts and zero-price items remain allowed. No tax, discount or currency conversion is introduced. No schema or HTTP contract changes are required.

### Verification - 2026-12-26

Developer-provided local execution logs:

| Check                         | Result               |
| ----------------------------- | -------------------- |
| Release build                 | Passed (4.2 seconds) |
| EF Core pending model changes | None                 |
| Request validation            | 35/35                |
| Financial policy              | 24/24                |
| Quotation reads               | 66/66                |
| Quotation writes              | 80/80                |
| Total successful checks       | 205                  |

The write test branch allowlist now includes feature/quotation-lifecycle. WhatIf succeeded. Parallel PUT returned 412 and 200; parallel POST returned 201 and 201 with distinct IDs and references. The winning amount and item were persisted. Archived customer restrictions, reassignment and rejected-write consistency passed.

Client-side parallel requests do not guarantee overlap at a particular database instruction. Restart persistence and database fault injection were not repeated in this phase. Results are developer-provided, not independently executed by the reviewer.

### Remaining Work

- Status transition rules and transactional mutation.
- Status endpoint concurrency and lifecycle integration tests.
- Final financial policy approval.

Phase 06.01 was reviewed and approved.

## Phase 06.02 - Quotation State Machine

### Implementation

The quotation lifecycle policy is implemented in:

`backend/MiniCrm.Application/Quotations/QuotationLifecycle.cs`

The policy is stateless and independent of HTTP,
database access and persistence.

### Allowed Transitions

| Current status | Target status | Allowed                              |
| -------------- | ------------- | ------------------------------------ |
| Draft          | Sent          | Yes, subject to sending requirements |
| Sent           | Accepted      | Yes                                  |
| Sent           | Rejected      | Yes                                  |

All other transitions are rejected.

Accepted and Rejected are terminal states.

Repeated transitions to the current state are rejected
under the provisional MVP policy.

### Sending Requirements

A Draft quotation can be sent only when:

- The associated customer is active.
- At least one line item exists.
- All line item descriptions are valid.
- All quantities and unit prices are valid.
- Individual line amounts remain within the monetary limit.
- The rounded aggregate amount remains within the monetary limit.

The existing QuotationMoney policy is reused.

Zero-price items remain permitted.

### Archived Customers

Sending a draft for an archived customer is blocked.

A previously sent quotation may still be accepted
or rejected after customer archival.

This behavior follows the provisional OD-04 policy.

### Transition Errors

| Error             | Meaning                              |
| ----------------- | ------------------------------------ |
| None              | Transition permitted                 |
| InvalidTransition | Unsupported or repeated transition   |
| ArchivedCustomer  | Sending blocked by customer archival |
| EmptyQuotation    | No quotation items                   |
| InvalidItem       | Invalid item data                    |
| InvalidAmount     | Monetary limits exceeded             |

### Verification

The validation harness includes 32 lifecycle checks
covering the complete four-state transition matrix,
customer eligibility, item validation, monetary limits
and unknown enum values.

The developer reported 91 passing checks for Phase 06.02 (35 validation, 24 money and 32 lifecycle).

### Scope

This phase does not introduce HTTP endpoints,
database mutations, migrations or new dependencies.

## Phase 06.03 - Status API

PATCH /api/quotations/{id}/status requires CrmUser, CSRF and one strong If-Match.
PUT and PATCH share the quotation version. Missing, malformed and stale tags
return 428, 400 and 412 respectively. Invalid transitions return 409.
Sending checks the customer under a shared row lock inside the transaction.
A successful change returns 200 and a new ETag. No email is sent.

## Phase 06.04 - Verification procedure

- Run Test-QuotationValidation.ps1. Expect 94 checks including null items,
  descriptions over 500 characters and embedded NUL characters.
- Run Test-QuotationWrites.ps1 with -ConfirmDevelopmentDatabase and
  -VerifyAfterRestart against a disposable development database.
  The script creates records and archives test customers.
- Concurrent acceptance and rejection with one ETag must produce one 200
  and one 412. Parallel requests do not guarantee database overlap.
- Restart only the API at the prompt, confirm manually and sign in again.
  The script compares three saved decisions, content and ETags.
  It does not independently detect the process restart.
- Run Test-QuotationReads.ps1 with populated data. Record actual counts
  separately as they can vary with the dataset and race outcome.
