# Mini CRM — Customer Module Testing & Refinement (Task 19)

## 1. Baseline and scope

Task 18 was approved at `9d9962b232fcbaa707431d2b689560aab4a878ff` and merged into main at `a286770afb90de65884cd7dfa85a96b711ccc5c2`. Task 19 closes the mock customer frontend module after local acceptance and repository review. No new user-facing feature or dependency is introduced.

The review inspected the current list/query controls and loaders, direct detail and directory readers, unified form, archive flow, role guards, dashboard, quotation builder and seed/fixture relationships, using the approved Tasks 12–18 implementation and current main. No new blocking defect was identified in this static review. This is not a claim that the application is defect-free. The concrete workflow improvement is a repeatable test command and cross-feature integration coverage. The README's current-state description is updated; historical task results are retained.

## 2. Coverage and acceptance

| Task | Existing coverage | Tests passed in Task 18 local run |
| --- | --- | ---: |
| 12 | Service, data contracts and mock access | 24 |
| 13 | Paginated list loader and cleanup | 8 |
| 14 | Query controls, debounce and recovery | 12 |
| 15 | Directory and Zod validation | 10 |
| 16 | Direct detail loader and quotation history | 10 |
| 17 | Shared form defaults and save operation | 9 |
| 18 | Archive helper and service integration | 9 |
| Total | Previous baseline | 82 |

The two added integration cases compose existing helpers on a single isolated service instance. They do not replace or rewrite any prior test.

| ID | Test | Expected behavior |
| --- | --- | --- |
| CL-01 | Create, search, read, edit, deny sales archive, admin archive | Same ID and creation timestamp; old email no longer matches; current data visible across readers; unauthorized archive unchanged; final counts and quote relationship correct |
| CL-02 | Archive the sole record on the last active page | Active count decreases from seven to six, empty page two recovers to page one, total count stays seven |

The first case uses synthetic quotation objects solely to test the relationship selector; no real quotation is created. The second deliberately retains a filtered page query across a mutation to exercise the existing recovery mechanism. Normal route remounts may reset list controls instead. Neither test drives a DOM or browser.

## 3. Repeatable verification

Run in `frontend/` using Node 24 LTS with existing dependencies installed (`npm ci` if necessary):

```bash
npm test
npm run format
npm run format:check
npm run lint
npm run build
npm run dev
```

The new package script is `"test": "node --test"`. Node's test discovery includes the nine existing/new `.test.mjs` files in `tests/` (eight previous files, one new file). The expected total is 84 tests (82 + 2), zero failed/cancelled/skipped/todo. No package lock dependency changes are needed for adding a script. Node 22.12–22.17 can run with `NODE_OPTIONS=--experimental-strip-types` configured for the process; use Node 24 for the intended local environment.

### Preparation verification

- Node 22.16.0 with experimental type stripping: 78/78 passed in a direct isolated run (76 previous non-Zod tests and 2 new integration tests), 676.062372 ms.
- `npm test` discovery verified in the isolated copy with `NODE_OPTIONS=--experimental-strip-types` and the six-test Zod file temporarily excluded: 78/78 passed; zero failures, cancellations, skips or todos; 727.933452 ms. The excluded file was restored in the temporary test tree. It is not removed from the user's project.
- CL-01 passed (11.127071 ms) and CL-02 passed (0.709 ms) in the npm run.
- Six existing Zod tests could not be executed because Zod and the frontend dependencies are not installed in the isolated environment. They passed in the prior developer-reported Task 18 run. Full local execution is required.
- Exact Git blob hashes matched the baseline for the package manifest before adding the script, three existing documentation files, mock service, seed, contracts, directory and Customer/Quote/pagination types. Other isolated helper/test files and Member/ApiError definitions were recovered from earlier delivery/test copies and are not byte-identical to all baseline Git blobs. Results are limited to the isolated copy; do not substitute them for current-main full regression.
- Full-project Prettier, ESLint, TypeScript/build, browser and CI results for Task 19 are pending. No remote change or independent browser execution was performed.

## 4. Final manual acceptance (developer-reported pass)

Use existing fictional Admin and Sales accounts. Start with a fresh reload to reset the in-memory seed. These are concise module-level checks, not repetitions of every prior checklist.

| ID | Scenario | Expected | Result |
| --- | --- | --- | --- |
| CM-01 | As Sales, create a unique customer, search it, open details, edit name and email, then search old and new email | One record with unchanged ID and timestamp; updated details; only new email matches | Pass |
| CM-02 | Sign out and sign in as Admin without a full reload; archive that customer; inspect All, Active and Archived and dashboard | Record retained; total stays unchanged across archive; active count decreases; record excluded from active filter and new quotation picker | Pass |
| CM-03 | Archive an active seeded customer with quotations as Admin; open its history and a quotation; open a new-quotation URL with archived customerId | History and links retained; New Quote hidden; builder has no archived preselection | Pass |
| CM-04 | As Sales, read archived and active records, verify archive action absent; test invalid/missing customer URL and responsive layout | No archive action; existing 404 page; no unexpected console error or broken layout | Pass |

No service failure injection, automated DOM/browser test, production permission enforcement or real API verification is claimed. The developer-confirmed results and local terminal output are recorded below; final repository review is still required.

### Local verification results — Task 19

**Status:** Static code review passed; local automated and manual acceptance passed; final documentation commit pending repository review.

Task 19 local verification: 84/84 automated tests passed via `npm test` (terminal evidence), 4/4 standard quality checks passed, and development server startup succeeded. All 4/4 final manual acceptance checks passed as confirmed by the developer on 9 December 2026. No independent browser execution or CI result is claimed. The existing non-blocking Vite chunk-size warning remains. Final documentation repository review is pending.

**Report date:** 9 December 2026 (Europe/Istanbul).

**Reviewed implementation:** `15b19006a2075411af2c22c187353b513a8ef177` on `feature/customer-module-refinement`, based on merged Task 18 main commit `a286770afb90de65884cd7dfa85a96b711ccc5c2`. The branch is one commit ahead and zero behind main. The reviewed comparison contains only `frontend/package.json` (one added test script) and `frontend/tests/customer-lifecycle.test.mjs` (two integration cases). No source, CSS, dependency or lockfile changes are present. The four intended documentation files await the final commit. No CI check runs were recorded.

**Environment:** Windows PowerShell, `D:\GitHub\mini-crm\frontend`, Vite 8.3.8. Node/browser versions and exact locally tested SHA were not printed. The developer supplied terminal output and manual acceptance confirmation; the reviewer inspected the committed manifest and test file.

| Suite | Passed | Failed |
| --- | ---: | ---: |
| Customer service | 24 | 0 |
| Customer list loader | 8 | 0 |
| Customer query | 12 | 0 |
| Customer directory | 4 | 0 |
| Zod schema | 6 | 0 |
| Customer details | 10 | 0 |
| Customer form | 9 | 0 |
| Customer archive | 9 | 0 |
| Customer lifecycle | 2 | 0 |
| Total | 84 | 0 |

`npm test` invoked `node --test` and discovered all nine test files, including the six existing Zod tests. Total duration: 401.727 ms. Zero failed, cancelled, skipped or todo tests; zero suites (top-level tests).

| ID | New test (terminal output) | Result | Duration (ms) |
| --- | --- | --- | ---: |
| CL-01 | customer lifecycle keeps all readers consistent across create, edit, denied archive and admin archive | Pass | 9.943 |
| CL-02 | archiving the last record on a filtered page allows recovery to the previous valid page | Pass | 0.7464 |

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
| Transformed modules | 2411 |
| Build duration | 730 ms |
| HTML (gzip) | 0.47 kB (0.31 kB) |
| CSS (gzip) | 43.69 kB (9.64 kB) |
| JavaScript (gzip) | 566.35 kB (181.59 kB) |
| Dev startup | 391 ms |

Development URL: `http://localhost:5173/`. The JS and CSS asset names and sizes match the reported Task 18 build. Build duration is a local measurement, not a production benchmark. The existing >500 kB warning remains deferred to performance refinement. Prettier reported rewriting several pre-existing files locally; the committed diff contains only the two intended files. Exact local working-tree equivalence is unconfirmed. Inspect `git status` before staging unrelated changes.

**Manual acceptance:** The developer confirmed all four CM-01 through CM-04 checks passed. This is developer-reported, not independent browser/React DOM evidence. No screenshot, controlled UI failure injection or independent accessibility test was supplied. The integration cases operate on isolated mock services and synthetic quotation records, not a real quotation API or browser. No CI result or exact locally tested SHA is available. No mandatory source fix was identified in the static review. Final documentation repository verification is the outstanding closure gate. Production authentication, authorization, persistence, concurrency and quotation writes remain future work.

## 5. Deferred technical debt and integration boundaries

- Mock data exists only in memory; full reload resets it. Client role checks are not production authorization.
- Quote and activity records remain fixtures; no customer audit event, restoration or permanent deletion is introduced.
- OD-02/03/04/08/09 remain provisional where already documented, including archived edit/draft policy, validation, access, pagination and idempotency.
- No global unsaved-navigation guard, authoritative post-archive server refetch, real concurrency handling or CI exists yet.
- Existing minified JS chunk warning (566.35 kB at Task 18) is deferred to performance refinement. Do not hide the warning by increasing the threshold.
- Real service/UI failure and pending dismissal behavior needs future DOM/browser coverage. The current archive close icon remains visible during pending and the close callback ignores dismissal.

## 6. Closure gate

- Full 84-test run with local dependencies: passed.
- Four standard quality commands and dev startup: passed.
- Four final manual acceptance scenarios: developer confirmed.
- Static GitHub source/configuration review: passed. Final documentation commit verification: pending.

After approval, Task 20 begins quotation types/contracts and mock quotation service. Customer CRUD (create/read/update/archive) is complete only at the current mock frontend scope, not as a production full-stack feature.

## 7. Subsequent integration — Task 20

Task 20 introduces a shared mock quotation service and its typed DTOs. The original 36-record quotation seed is extracted without changing its data. The factory uses the existing customer service for live eligibility checks, and supports reference search, filters, pagination, draft writes and guarded state transitions. The current UI still consumes a separate read-only preview snapshot; functional readers must be migrated before UI writes. Sixteen new service tests and 78 prior non-Zod tests passed in isolation (94/94). The preparation target was 100 tests, including six Zod tests not run in isolation. Monetary precision, archived draft/reassignment policy, reference format, access, pagination and concurrency decisions remain provisional. See [Quotation Service Foundation](./quotation-service.md).

Task 20 local verification: 100/100 automated tests passed via `npm test` (terminal evidence), including all 84 prior tests and 16 new quotation service tests. All 4/4 standard quality checks passed, and the development server started successfully. All 4/4 manual regression checks passed as confirmed by the developer. No independent browser execution, CI result or exact tested local SHA is claimed. Final documentation repository review is pending. The existing non-blocking Vite chunk-size warning remains. See [Task 20 local verification](./quotation-service.md#local-verification-results--task-20).
