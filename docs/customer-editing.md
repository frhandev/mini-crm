# Mini CRM — Edit Customer & Form State Management (Task 17)

## 1. Scope and baseline

Task 17 builds on approved Task 16 commit `99d059c35ec403d8e7903b9f4411d2d249a48155`. Task 16 was subsequently merged into main at `ec7a7186eb05f2da4f0c2aa4691893999966764d`, the baseline of the reviewed `feature/edit-customer` branch.

The create and edit flows now share one CustomerForm component, the existing React Hook Form configuration, Zod schema, Field components, and customer service. Task 16 direct detail loading and all other readers remain unchanged. No new dependency, service contract, router, CSS, or mutation beyond enabling the existing update operation is added. Archive remains a non-mutating preview (Task 18).

## 2. Implementation

| File | Responsibility |
| --- | --- |
| `frontend/src/features/customers/customer-form.ts` | Extract editable defaults and DTO fields, select create/update, map safe form errors |
| `frontend/src/features/customers/CustomerFormPage.tsx` | Unified form, existing validation and submission guard, dirty state, reset, cancel confirmation and success navigation |
| `frontend/tests/customer-form.test.mjs` | Nine form-helper and shared-service integration tests |

The optional customer prop selects edit mode. The route adapter already resolves a record by ID before mounting the form; location/scenario/actor-keyed remounts initialize fresh defaults. getCustomerFormValues copies only name, companyName, email and phone; no ID, creation time or archive flag is registered or sent in the payload. In create mode all defaults are empty. The existing createCustomerSchema and zodResolver are reused because CreateCustomerRequest and UpdateCustomerRequest currently share the same four fields. The mock service independently validates inputs and enforces mock access. OD-02 field rules and OD-03 access rules remain provisional.

Normal create calls createCustomer; normal edit calls updateCustomer with the existing canonical ID. Only an undefined ID selects create; a malformed supplied ID cannot fall back to creation. No service duplication or second writable store is introduced. The service preserves id, createdAt and isArchived and record count on update. Archived customer editing remains provisionally allowed (OD-04); it does not restore the record. Quotation history remains associated with the unchanged ID. New Quote is still hidden for archived customers in the detail view.

## 3. Form state and submission behavior

| State/action | Behavior |
| --- | --- |
| Initial create | Empty fields; save validates required values |
| Initial edit | Existing values; normal save disabled until dirty |
| Dirty | Unsaved-change notice; edit reset button available |
| Reset | Restores original defaults and clears form errors without mutation |
| Cancel while dirty | Existing Modal asks whether to discard; continue preserves input; discard navigates without mutation |
| Cancel while clean | Create returns to list; edit returns to original details |
| Submitting | Existing isSubmitting disables buttons and makes fields read-only; ref lock prevents overlapping service writes |
| Failure | Releases lock, retains input, displays safe Turkish message; retry possible |
| Success | Reset to returned normalized fields, keep form read-only and lock held, display operation-specific notice and detail/list links |
| Invalid preview | Disabled save and example email error |
| Other non-normal previews | No service mutation; existing PreviewNotice after valid submit |

isDirty compares current input to raw default values; whitespace-only changes can be dirty even though normalization yields the same business value. It is not a server-side diff or concurrency control. Cancel protection is limited to the form's Vazgeç action (both create and edit); sidebar navigation, browser Back, reload and other routes are not blocked. No new global navigation guard is introduced. The submit handler retains the Task 15 lint correction: `onSubmit={(event) => { void handleSubmit(save)(event); }}`. Ref reads occur in event callbacks rather than render. Existing error messages for known mock 400/401/403 are retained, 404 uses a fixed Turkish missing-record message, and unknown failures use a generic message.

Destination routes remount and read the shared service again, so the edited name/company/email/phone is visible in the paginated list, direct details, dashboard-linked quotation table and quotation selection. Static quotation and activity fixture records remain unchanged; historical activity descriptions may still reflect seeded names. No audit entry, durable persistence, backend authorization, HTTP request, update timestamp or optimistic concurrency is added. Full reload resets all mock changes.

## 4. Verification

Run from `frontend/` with installed existing dependencies (use npm ci if needed):

```bash
node --test tests/customer-service.test.mjs tests/customer-list-loader.test.mjs tests/customer-list-query.test.mjs tests/customer-directory.test.mjs tests/customer-schema.test.mjs tests/customer-details.test.mjs tests/customer-form.test.mjs
npm run format
npm run format:check
npm run lint
npm run build
npm run dev
```

Target: 73 tests (64 prior + 9 new). Node 24 LTS is the intended runtime; Node 22.12–22.17 needs `--experimental-strip-types`.

### Preparation results

- Isolated Node 22.16.0 with experimental type stripping: 67/67 passed, 0 failed/cancelled/skipped/todo; 604.565792 ms (58 previous, 9 new).
- Strict TypeScript 5.8.3 check of form helper, service, directory, detail/history and model dependencies passed. No React component type check is claimed.
- The six existing Zod tests were not run in this environment because the installed frontend dependencies were unavailable. They passed during the developer's Task 16 local run.
- The service, contract, seed, directory, Customer, Quote and pagination types used in preparation match the reviewed baseline Git blob hashes. Existing regression tests, detail module, ApiError and reconstructed Member type were not exact baseline blobs; isolated results do not replace the full local regression. The four prior documentation files matched the approved Task 16 blob hashes before updating.
- Full-project lint, formatting, compilation, browser checks, CI and exact local tested SHA remain pending. No remote changes were made.

| ID | Test | Preparation result |
| --- | --- | --- |
| EF-01 | Empty creation defaults and independent editable defaults | Pass |
| EF-02 | Shared save chooses operation and sends only editable fields | Pass |
| EF-03 | Both active roles update without changing count or metadata | Pass |
| EF-04 | Archived update preserves archive status and quotation relationship | Pass |
| EF-05 | Updated values visible in detail, search and directory | Pass |
| EF-06 | Create then update retains one new record and returns normalized values | Pass |
| EF-07 | Invalid edit, missing ID and malformed ID do not create or change records | Pass |
| EF-08 | Unauthenticated and disabled actors cannot update | Pass |
| EF-09 | Safe known and unexpected error mapping | Pass |

### Manual regression checklist (developer-reported pass)

| ID | Check | Expected result | Result |
| --- | --- | --- | --- |
| CE-01 | Open edit from list/details and direct URL | Correct four initial fields; unchanged normal edit cannot save | Pass |
| CE-02 | Change a field, revert it manually, then reset another change | Dirty notice/button respond; reset clears errors and no write occurs | Pass |
| CE-03 | Cancel dirty edit; continue, then discard | Continue preserves input; discard returns to original details unchanged | Pass |
| CE-04 | Submit invalid email or blank field, correct then save | Field errors; no invalid write; success with normalized values | Pass |
| CE-05 | Edit as admin and sales, rapid repeated save | One successful form submission; customer count and metadata unchanged | Pass |
| CE-06 | Create customer, then edit it; inspect list, details, dashboard and quotation picker | Same ID, current values in all runtime readers; no duplicate record | Pass |
| CE-07 | Edit archived record | Archive flag and history retained; New Quote still hidden | Pass |
| CE-08 | Creation regression and non-normal preview scenarios | Create works, cancel does not save, invalid/success previews never mutate | Pass |
| CE-09 | Change between records; inspect mobile/desktop and console | Fresh defaults, no unexpected overflow or application errors | Pass |
| CE-10 | In-app navigation and full reload | Updated data retained during runtime, full reload restores original seed | Pass |

These are browser checks, not results established by the Node tests. Service failure and error mapping have isolated test coverage; actual UI error/retry and submission concurrency require browser/component verification and controlled test doubles. Do not alter the shared production-like mock data just to inject failures.


### Local verification results — Task 17

**Status:** Code review passed; local verification passed; final documentation commit pending repository review.

**Report date:** 8 December 2026.

**Reviewed implementation:** `b9f38d16e8c262a4b9610f540ee89c64219528de` on `feature/edit-customer`, based on merged Task 16 commit `ec7a7186eb05f2da4f0c2aa4691893999966764d`. The branch is one commit ahead and zero behind main. The reviewed comparison contains only CustomerFormPage.tsx, customer-form.ts and customer-form.test.mjs. All five intended documentation files are prepared for the final commit. No CI check runs were recorded at the reviewed commit.

**Environment:** Windows PowerShell, `D:\GitHub\mini-crm\frontend`, Vite 8.3.8. Node version, browser version and exact locally tested SHA were not provided. Results are based on developer terminal output and manual confirmation, plus static inspection of the three committed source/test files.

| Suite | Passed | Failed |
| --- | ---: | ---: |
| Customer service | 24 | 0 |
| Customer list loader | 8 | 0 |
| Customer query | 12 | 0 |
| Customer directory | 4 | 0 |
| Zod schema | 6 | 0 |
| Customer details | 10 | 0 |
| Customer form | 9 | 0 |
| Total | 73 | 0 |

Total duration: 345.6655 ms. Zero cancelled, skipped or todo tests; zero suites (top-level tests). All 64 previous tests, including six Zod tests unavailable during isolated preparation, passed locally.

| ID | New test (terminal output) | Result | Duration (ms) |
| --- | --- | --- | ---: |
| EF-01 | create defaults are empty; edit defaults contain only independent editable fields | Pass | 2.9149 |
| EF-02 | shared save selects only the correct operation and sends only editable fields | Pass | 0.9264 |
| EF-03 | both active roles update an existing record without changing count or metadata | Pass | 1.9205 |
| EF-04 | editing an archived record preserves archive status and quotation relationship | Pass | 0.6169 |
| EF-05 | updated values are visible in detail, search and shared directory | Pass | 1.3078 |
| EF-06 | create then update retains one new record and returns normalized values for reset | Pass | 4.9414 |
| EF-07 | invalid edit, absent record and malformed identifier do not create or change records | Pass | 3.0313 |
| EF-08 | unauthenticated and disabled actors cannot update through shared save | Pass | 0.6222 |
| EF-09 | safe form errors preserve known validation messages and hide unexpected details | Pass | 0.916 |

| Check | Result |
| --- | --- |
| `npm run format` | Pass |
| `npm run format:check` | Pass; all matched files use Prettier code style |
| `npm run lint` | Pass; no errors reported |
| `npm run build` | Pass with existing chunk-size warning |
| `npm run dev` | Started successfully |

| Build metric | Reported result |
| --- | ---: |
| Vite | 8.3.8 |
| Transformed modules | 2410 |
| Build duration | 664 ms |
| HTML (gzip) | 0.47 kB (0.30 kB) |
| CSS (gzip) | 43.69 kB (9.64 kB) |
| JavaScript (gzip) | 565.37 kB (181.25 kB) |
| Dev startup (final run) | 468 ms |

Development URL: `http://localhost:5173/`. The earlier development startup in the same transcript was 388 ms. The existing chunk-size warning remains; defer code splitting to performance refinement rather than increasing the warning limit. Build times are local measurements, not production performance benchmarks. Prettier reported rewriting several pre-existing files locally; the reviewed GitHub diff contains only the three intended source/test files. Exact working-tree equivalence is not established. Inspect local changes before staging unrelated files.

**Manual verification:** Developer confirmed all ten CE-01 through CE-10 checks passed. This is developer-reported, not independently observed browser or React DOM test evidence. Controlled UI failure/retry and concurrency injection were not independently verified. The form helper tests establish service behavior, not full React event or accessibility behavior. No CI result or exact local tested SHA was available. No code fix is required from the static review. The four baseline documentation files were checked against their Git blob hashes before preparing the updated documentation; the final documentation commit remains to be reviewed. No real HTTP, persistent storage, production authorization, audit event or global unsaved-navigation guard is introduced.

## 5. Next stage

Task 18 connects the administrator-only archive action, retaining customer identity and quotation history and refreshing affected readers. Task 19 completes the customer module regression and refinement. The existing minified bundle-size warning remains deferred to the performance stage.

## 6. Subsequent integration — Task 18

Task 18 activates administrator-only customer archival on the existing detail page. The existing Modal, archiveCustomer operation, and shared store are reused. The detail component displays a route-local archived snapshot only after service success; subsequent navigation rereads the authoritative mock service. Record identity, contact fields, creation time, quotation relationships and total customer count remain unchanged. The existing archive filter and new-quotation selection guard consume updated data. No restoration, deletion, audit write, real HTTP or persistent storage is introduced. See [Customer Archive Workflow](./customer-archive.md). Task 18 local verification: 82/82 automated tests passed (terminal evidence), 4/4 standard quality checks passed, and development server startup succeeded. All 9/9 manual regression checks passed as confirmed by the developer. No independent browser execution is claimed. The existing non-blocking Vite chunk-size warning remains. See [Task 18 verification](./customer-archive.md#local-verification-results--task-18).
