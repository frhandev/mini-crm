# Mini CRM — Shared Loading & Error Handling (Task 29)

## 1. Scope and baseline

| Property | Value |
|---|---|
| Review date | 11 December 2026 |
| Phase | Frontend Engineering |
| Repository | frhandev/mini-crm |
| Previous approved task | Task 28 (97/100) |
| Baseline | `fadd08f910ca31df31240c12a4993614015d034c` |
| Implementation | `65243573c8e150661a2f1cee7f80d4679da0680f` |
| Actual branch | main (direct implementation commit) |
| Changed files | 18 (17 TS/TSX, one test) |
| Previous regression baseline | 184 tests |

Task 28 was finally approved (97/100), with all 11 documentation files verified on main at `fadd08f910ca31df31240c12a4993614015d034c`; no additional merge was required.

This task refactors existing frontend behavior rather than introducing HTTP, persistent storage, a new dependency or CSS redesign. Customer, quotation, dashboard, account and authentication contracts remain unchanged. Activity History remains a fixture-based preview.

## 2. Requirements and design choices

Task 29 centralizes read-request lifecycle handling in `lib/read-request.ts`: synchronous throws and asynchronous rejections map to safe results, and cleanup suppresses obsolete successes and failures without cancelling the underlying work. Customer/quotation list adapters retain result contracts and map 401/403 to fixed Turkish messages; other errors use feature-specific generic messages. Detail adapters preserve the existing invalid/missing ID policy (400/404 become missing); authorization and unexpected detail errors remain errors. Both directory hooks retain request identity and all-page reads. Multiple-source feedback gives errors priority over loading, retries only currently failed sources, and treats idle, missing and successful reads as ready for page-specific handling. Empty results remain successful reads. No automatic retry or write replay is introduced. Existing mutation handlers and domain validation remain separate.

Shared LoadingState, ErrorState, RetryButton and Empty components retain the existing CSS and Turkish labels; loading/empty states expose role=status, errors use role=alert, decorative icons are hidden from accessibility trees and retry buttons are type=button. App wraps the router/authentication tree in an ErrorBoundary; PreviewScreen wraps ScreenContent in a separate page boundary. A page failure can be retried or left by navigation while the shell remains available. Retry resets the boundary and normal preview scenario; remounting can discard unsaved local form state. Application-level retry remounts its subtree; persistent faults may recur. React boundaries handle descendant render/lifecycle failures, not arbitrary event-handler or asynchronous failures, nor errors in their own fallback. The deliberate Dashboard renderError scenario is only selectable and throwable in Vite DEV mode. This is a development test path, not a production error simulation API.

Related requirements: NFR-03 Maintainability, NFR-05 Accessibility, NFR-06 Reliability, FR-01/FR-02 authentication/authorization and the existing customer/quotation read flows. No production compliance claim is made.

## 3. Source files

| File | Responsibility |
|---|---|
| `frontend/src/App.tsx` | Application-wide boundary |
| `frontend/src/components/shared/Empty.tsx` | Accessible empty status |
| `frontend/src/components/shared/ErrorBoundary.tsx` | Render/lifecycle fallback and retry |
| `frontend/src/components/shared/ReadFeedback.tsx` | Shared loading, error and retry controls |
| `frontend/src/features/customers/CustomersPage.tsx` | Customer list feedback integration |
| `frontend/src/features/customers/customer-details.ts` | Customer detail read adapter |
| `frontend/src/features/customers/customer-list-loader.ts` | Customer list read adapter and safe mapping |
| `frontend/src/features/customers/useCustomerDirectory.ts` | Customer directory read lifecycle |
| `frontend/src/features/quotations/QuotationsPage.tsx` | Quotation list feedback integration |
| `frontend/src/features/quotations/quotation-details.ts` | Quotation detail read adapter |
| `frontend/src/features/quotations/quotation-list-loader.ts` | Quotation list read adapter and safe mapping |
| `frontend/src/features/quotations/useQuotationDirectory.ts` | Quotation directory read lifecycle |
| `frontend/src/features/system/SystemPage.tsx` | System page shared retry/accessibility |
| `frontend/src/lib/read-request.ts` | Shared lifecycle and feedback policy |
| `frontend/src/preview/PreviewScreen.tsx` | Page boundary, combined reads and DEV failure |
| `frontend/src/preview/scenarios.ts` | DEV-only scenario selection |
| `frontend/src/preview/types.ts` | Scenario union extension |
| `frontend/tests/shared-read-feedback.test.mjs` | 14 automated read-policy and adapter tests |

## 4. Read lifecycle

`startReadRequest<T>(load, onError, onResult)` starts a single read, awaits its result and returns a cleanup callback. The callback flips a local active flag. After cleanup, neither successful results nor failures are delivered; the error mapper is skipped for cancelled failures. The underlying read continues; this is not AbortController or network cancellation. Callers retain existing request identity checks. Error mapper and result callback are expected not to throw; the utility is not a generic exception boundary for arbitrary callback code.

```text
read -> success or mapped failure -> publish if active
cleanup -> active=false -> suppress late delivery
retry -> new request identity -> new read
```

No mutation uses this helper. List loaders preserve query, actor, paging metadata and successful empty responses. Directory readers remain all-or-nothing: failure of an intermediate page rejects the directory read; a retry starts at page one for that source.

## 5. Error classification

| Condition | List behavior | Detail/directory behavior |
|---|---|---|
| 400 invalid identifier | Generic list failure | Missing detail; directory failure |
| 401 | Oturum açmanız gerekiyor. | Error (not missing) |
| 403 | Bu işlem için yetkiniz bulunmuyor. | Error (not missing) |
| 404 | Generic list failure | Missing detail; directory failure |
| 409, 500, unknown | Generic feature message | Error |
| Empty successful list | Empty state | No failure |

Read error text never forwards arbitrary service error details. Missing or forbidden routes retain their existing SystemPage behavior; mock 401/403 read errors do not implement a production session-refresh or global sign-out policy. Form and mutation handlers retain domain-specific validation and safe messages.

## 6. Composite feedback and retries

`getReadFeedback` accepts sources with status and retry callback. Failed sources are collected first, so a pending request does not hide a known failure. A retry calls only the failed source callbacks in their supplied order. When none fail, any loading source yields loading; idle, missing and success allow page-specific logic to run. Disabled directory reads retain their previous empty-success representation. The user must explicitly request retry. No caching library, automatic backoff, write retry or deduplication of arbitrary callbacks is introduced.

## 7. Error boundary and UI integration

The application boundary wraps BrowserRouter, AuthProvider and Preview. The page boundary wraps ScreenContent under the existing shell and route/scenario/user key. The fallback uses a static Turkish error message, shared retry and no raw exception details. A route or scenario change remounts page content and clears a latched page failure. Retrying the page boundary also returns preview mode to normal. Root retry remounts the application subtree; it is not a full browser refresh. A reproducible error can recur. Unsaved component state may be lost after boundary recovery. Error boundaries are not a replacement for asynchronous or event-handler error handling.

For development verification: Dashboard -> Tasarım önizlemesi -> Görünüm -> Render hatası (geliştirme testi). The deliberate throw is guarded by import.meta.env.DEV, as is the selectable scenario. Production preview should not offer it. Existing application state and navigation shell are preserved for page-level faults, subject to normal component remount behavior.

## 8. Automated verification

Developer local terminal evidence, 11 December 2026:

| ID | Coverage | Result |
|---|---|---|
| READ-01 | Shared error mapping never exposes raw service messages | Passed |
| READ-02 | Missing-detail classification retains only existing 400/404 policy | Passed |
| READ-03 | Synchronous/asynchronous successful and empty reads publish once | Passed |
| READ-04 | Synchronous throw and asynchronous rejection map to safe results | Passed |
| READ-05 | Obsolete successful reads suppressed after cleanup | Passed |
| READ-06 | Obsolete rejection and error mapper suppressed after cleanup | Passed |
| READ-07 | Explicit retry without automatic repetition | Passed |
| READ-08 | Idle, successful and missing reads are ready for page-specific handling | Passed |
| READ-09 | Error priority and retry of failed sources only | Passed |
| READ-10 | Customer/quotation list metadata and empty successes for both roles | Passed |
| READ-11 | List adapters mask arbitrary 401/403 and unknown errors | Passed |
| READ-12 | Detail adapters preserve valid/missing/authorization results | Passed |
| READ-13 | List/detail adapter cleanup suppresses late results | Passed |
| READ-14 | Directory recovery without partial publication | Passed |

Targeted command: `node --test tests/shared-read-feedback.test.mjs` — 14/14 passed, 268.6404 ms.

Full command: `npm test` — 198/198 passed, 1666.8678 ms. No failed, cancelled, skipped or todo tests. All 184 prior tests pass. The earlier isolated implementation-stage report recorded 14/14 targeted and 59/59 selected regression tests; this is not an independent execution of the full repository or a browser test.

## 9. Manual acceptance

All results below are developer-reported, not reviewer-run browser automation.

| ID | Coverage | Result |
|---|---|---|
| READ-M01 | Loading skeletons on customers, quotations and dashboard | Passed |
| READ-M02 | Error feedback and retry on those pages | Passed |
| READ-M03 | Retry restores normal scenario without page refresh | Passed |
| READ-M04 | Empty states and finite dashboard values | Passed |
| READ-M05 | Rapid search/filter/page changes without stale results | Passed |
| READ-M06 | Missing records and forbidden administration routes | Passed |
| READ-M07 | Development page boundary fallback with shell intact | Passed |
| READ-M08 | Boundary retry and navigation recovery | Passed |
| READ-M09 | Customer/quotation mutations and no replay regression | Passed |
| READ-M10 | Admin/Sales authentication, users, settings and profile | Passed |
| READ-M11 | Production preview and absence of development render-error option | Passed |

## 10. Quality and build evidence

| Command | Result |
|---|---|
| `npm run format` | Passed |
| `npm run format:check` | Passed |
| `npm run lint` | Passed |
| `npm run build` | Passed |
| `npm run dev` | Started successfully |
| `npm run preview` | Manual acceptance confirmation (no separate terminal output) |

| Metric | Task 28 | Task 29 |
|---|---:|---:|
| Vite | 8.3.8 | 8.3.8 |
| Transformed modules | 2427 | 2430 |
| Build duration | 1.64 s | 1.42 s |
| JavaScript | 601.90 kB | 602.58 kB |
| JavaScript gzip | 191.65 kB | 191.61 kB |
| CSS | 44.20 kB | 44.22 kB |
| CSS gzip | 9.70 kB | 9.71 kB |
| Dev startup | 817 ms | 453 ms |

Vite reports a non-blocking warning for a minified chunk larger than 500 kB. Task 30 should address code splitting rather than hide the warning. These are local build observations, not end-user performance measurements.

## 11. Repository review

Local verification on 11 December 2026: 14/14 targeted shared-read tests (268.6404 ms), 198/198 full regression tests (1666.8678 ms), 11/11 developer-reported manual acceptance checks, and 4/4 standard quality checks passed. No failed, cancelled, skipped or todo tests. Vite 8.3.8 production build and development server startup succeeded. Production preview and page boundary recovery are covered by the developer-reported manual checks, not a separate preview terminal log or independent browser automation. Reviewed implementation `65243573c8e150661a2f1cee7f80d4679da0680f` on main, one commit ahead of Task 28 documentation baseline `fadd08f910ca31df31240c12a4993614015d034c`, with exactly 18 source/test files changed. No mandatory source fix identified within the mock scope. Task 29 was finally approved (97/100), with implementation `65243573c8e150661a2f1cee7f80d4679da0680f` and all ten documentation files verified on main at `16faf41ca946a6f9a83a69c8c33823e4fe8f7da4`; no additional merge was required. The complete local suite and browser checks were developer-performed; exact tested working-tree equivalence and CI results are not claimed.

The source was committed directly to main, rather than the requested feature branch. Do not rewrite shared history or replay the implementation. Create a documentation-only branch from updated main for review. Use feature branches for future work. Formatting in the terminal log does not prove the exact remote revision was tested. Static review covers the current mock scope; the full runtime checks are supplied by the developer. No remote write is made by this review.

Initial source review: 96/100 (functional 30/30, code quality 25/25, architecture 19/20, testing/security 14/15, Git/documentation 8/10). Final review: 97/100 after documentation verification (Git/documentation 9/10).

## 12. Limitations and next stage

No production HTTP cancellation, automatic recovery/backoff, external error monitoring, durable audit logs, server-side authentication or complete accessibility/performance certification. Existing actor-snapshot authorization limitations remain in the mock services. Actual browser behavior and production preview evidence are developer-reported; persistent errors may recur after retry. ErrorBoundary does not catch arbitrary asynchronous/event errors. Final release optimization and complete release acceptance are Task 30 responsibilities.

At Task 29 closure, 29/70 tasks were fully approved, including 22/23 frontend tasks. Task 30 is now implemented and locally verified; see the release candidate report for outstanding gates.

Suggested documentation commit:

```text
docs(frontend): finalize task 29 error handling verification and task 28 closure
```

## 13. Release recovery — Task 30

The existing page boundary wraps Suspense for deferred feature screens. The static error fallback now offers explicit reload in addition to retry, because failed lazy module loads may remain cached. Reload warns that mock records reset; unsaved form state can be lost. No automatic reload, automatic write retry or new monitoring service is introduced. The development-only render failure remains unavailable in production preview. The former chunk warning was resolved in the reported Task 30 build. See [Frontend Release](frontend-release.md).
