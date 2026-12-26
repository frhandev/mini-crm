# Quotation Financial Rules and Lifecycle

## Package 06

## Phase 06.01 - Financial Policy Consolidation

### Implementation

`backend/MiniCrm.Application/Quotations/QuotationMoney.cs` centralizes quantity and price validation, precision, per-line rounding and monetary bounds. QuotationRequests and QuotationService reuse the stateless policy. The service also validates monetary inputs independently of MVC validation.

| Rule | Value |
| --- | --- |
| Currency | TRY |
| Quantity | 0.001 to 999999.999 |
| Quantity precision | 3 |
| Unit price | 0 to 999999999.99 |
| Money precision | 2 |
| Maximum line and quotation amount | 999999999.99 |
| Rounding | AwayFromZero |

Round each line before summation. Empty drafts and zero-price items remain allowed. No tax, discount or currency conversion is introduced. No schema or HTTP contract changes are required.

### Verification - 2026-12-26

Developer-provided local execution logs:

| Check | Result |
| --- | --- |
| Release build | Passed (4.2 seconds) |
| EF Core pending model changes | None |
| Request validation | 35/35 |
| Financial policy | 24/24 |
| Quotation reads | 66/66 |
| Quotation writes | 80/80 |
| Total successful checks | 205 |

The write test branch allowlist now includes feature/quotation-lifecycle. WhatIf succeeded. Parallel PUT returned 412 and 200; parallel POST returned 201 and 201 with distinct IDs and references. The winning amount and item were persisted. Archived customer restrictions, reassignment and rejected-write consistency passed.

Client-side parallel requests do not guarantee overlap at a particular database instruction. Restart persistence and database fault injection were not repeated in this phase. Results are developer-provided, not independently executed by the reviewer.

### Remaining Work

- Status transition rules and transactional mutation.
- Status endpoint concurrency and lifecycle integration tests.
- Final financial policy approval.

Phase 06.01 local verification is complete; repository review is pending.
