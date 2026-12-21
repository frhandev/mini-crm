# Mini CRM — Frontend Release v0.1.0 (Task 30)

## 1. Status and scope

| Property                     | Value                                                      |
| ---------------------------- | ---------------------------------------------------------- |
| Review date                  | 11 December 2026                                           |
| Repository                   | frhandev/mini-crm                                          |
| Baseline                     | `16faf41ca946a6f9a83a69c8c33823e4fe8f7da4`                 |
| Implementation               | `4c4b02a7d4cc68966194ae345a2b761272b114a1`                 |
| Target version               | 0.1.0                                                      |
| Release status               | Candidate; metadata, documentation and publication pending |
| Actual implementation branch | main (direct commit)                                       |
| Scope                        | Mock frontend milestone; not a production CRM deployment   |

Task 29 was finally approved (97/100), with implementation `65243573c8e150661a2f1cee7f80d4679da0680f` and all ten documentation files verified on main at `16faf41ca946a6f9a83a69c8c33823e4fe8f7da4`; no additional merge was required.

The Task 30 implementation is on main at `4c4b02a7d4cc68966194ae345a2b761272b114a1`. All nine source/test/config files were statically reviewed; seven match the delivered package by Git blob SHA, and the remaining two have formatting changes consistent with the local Prettier output. The package and lockfile still declare 0.0.0 at that commit. Final closure requires version metadata 0.1.0, verification of this documentation, final main build/budget confirmation, and a verified tag and GitHub pre-release. No tag or publication is claimed.

## 2. Architecture and implementation

Task 30 declares eleven stable module-level React.lazy wrappers for Dashboard, customer list/details/form, quotation list/details/builder, users, settings, profile and activity. Named exports are adapted to default exports without changing feature modules. Login, shell, system pages, routing, and shared read/service dependencies remain eager. The existing page ErrorBoundary wraps Suspense with shared LoadingState; the application boundary is retained. Read failures still use Task 29 feedback. Failed dynamic imports may remain cached: the fallback offers explicit page reload as well as retry and warns that reload resets mock data. No automatic reload or mutation replay is introduced. RouteTitle updates the Turkish browser tab title from the matched URL. release.css adds constrained long-text wrapping, narrow viewport layout and focus refinements without redesign. Vite manifest is enabled; no warning limit override or new dependencies are introduced.

| File                                               | Change                                 |
| -------------------------------------------------- | -------------------------------------- |
| `frontend/src/preview/PreviewScreen.tsx`           | Lazy screens and Suspense              |
| `frontend/src/components/shared/ErrorBoundary.tsx` | Explicit reload recovery               |
| `frontend/src/app/RouteTitle.tsx`                  | Route-based document title             |
| `frontend/src/App.tsx`                             | Mount RouteTitle under router          |
| `frontend/src/main.tsx`                            | Import release CSS                     |
| `frontend/src/styles/release.css`                  | Responsive constraints and table focus |
| `frontend/vite.config.ts`                          | Build manifest                         |
| `frontend/scripts/check-bundle.mjs`                | Executable bundle gate                 |
| `frontend/tests/bundle-budget.test.mjs`            | Twelve budget tests                    |

The lazy wrappers defer UI code rather than creating new service instances. New and edit routes share their corresponding form/editor module. Authorization remains enforced by existing mock route guards and services; lazy loading is not a security boundary. Module download and service read loading are separate, even though both reuse LoadingState.

## 3. Bundle gate

Run `npm run build` and then `node scripts/check-bundle.mjs` inside frontend. The verifier reads `dist/.vite/manifest.json`, recursively measures emitted JavaScript files, resolves static imports by manifest key, deduplicates by output filename, and traverses dynamic imports separately for reachability. Missing manifest entries/assets fail verification. Each of the eleven required route module entries must be reachable, dynamic and absent from the initial file set. Each emitted chunk and initial static graph must fit 500,000 bytes. Gzip is the sum of per-file gzip byte lengths; the gate uses raw bytes. Failure returns a nonzero exit code. It is not a measure of network waterfalls, browser execution, LCP or real user speed.

| Metric                       |                  Task 29 | Task 30 |
| ---------------------------- | -----------------------: | ------: |
| Initial raw JS (decimal kB)  |                   602.58 |  428.05 |
| Initial gzip JS (kB)         |                   191.61 |  141.26 |
| Largest chunk (kB, verifier) |                   602.58 |  378.67 |
| Total emitted JS (kB)        |                   602.58 |  613.18 |
| CSS (kB)                     |                    44.22 |   45.08 |
| CSS gzip (kB)                |                     9.71 |    9.88 |
| Transformed modules          |                     2430 |    2433 |
| Vite build duration          |                   1.42 s |  1.15 s |
| Deferred modules             |          Not implemented |   11/11 |
| Bundle budget                | Not met by baseline size |    PASS |

Initial reduction reported by script: 28.96% (approximately 174.53 kB). Total emitted JS increased by about 1.76%; this is acceptable for the initial-loading objective. Largest file is `assets/index-CV1RzUW2.js`; Vite printed 378.66 kB and the verifier 378.67 kB. Use the verifier's reported value for the budget. No actual timing benchmark beyond local build duration is supplied.

## 4. Automated verification

Developer local verification on 11 December 2026: 12/12 targeted bundle tests (123.2404 ms), 210/210 full regression tests (1650.6681 ms), 15/15 developer-reported manual checks and 4/4 standard quality checks passed. Zero failed, cancelled, skipped or todo tests. Vite 8.3.8 built 2433 modules in 1.15 s. The real build budget passed: initial static JavaScript 428.05 kB (141.26 kB gzip), all emitted JavaScript 613.18 kB, largest chunk 378.67 kB, initial reduction 28.96%, deferred modules 11/11. No chunk-size warning is present in the supplied build output. The complete local build and browser checks were developer-performed; independent full build, CI, browser automation, exact tested working-tree equivalence and real-user load-time improvement are not claimed.

| ID     | Coverage                                       | Result |
| ------ | ---------------------------------------------- | ------ |
| REL-01 | Static closure and shared asset deduplication  | Passed |
| REL-02 | Initial static budget across multiple chunks   | Passed |
| REL-03 | Oversized lazy chunk rejection                 | Passed |
| REL-04 | Exact budget boundary                          | Passed |
| REL-05 | Static route detection                         | Passed |
| REL-06 | Static file alias detection                    | Passed |
| REL-07 | Unreachable/non-dynamic route detection        | Passed |
| REL-08 | Nested dynamic imports and cycle handling      | Passed |
| REL-09 | Missing manifest nodes/assets or invalid entry | Passed |
| REL-10 | Oversized unreachable emitted file             | Passed |
| REL-11 | Actual raw and gzip file sizes; ignore non-JS  | Passed |
| REL-12 | Missing build output rejection                 | Passed |

| Suite                 | Passed |
| --------------------- | -----: |
| Customer module       |     84 |
| Quotation service     |     16 |
| Quotation list        |     10 |
| Quotation details     |      8 |
| Quotation creation    |      8 |
| Quotation items       |      8 |
| Monetary calculations |     12 |
| Quotation mutations   |     12 |
| Dashboard             |     12 |
| Account management    |     14 |
| Shared read feedback  |     14 |
| Bundle budget         |     12 |
| Total                 |    210 |

Implementation-stage isolated verification previously reported 12/12 targeted tests and 71/71 selected regression tests. These are not independent execution of the complete project or browser.

## 5. Manual acceptance

All results are developer-reported; no screenshots, independent browser automation or separate production preview console log are supplied.

| ID      | Coverage                                                                       | Result |
| ------- | ------------------------------------------------------------------------------ | ------ |
| REL-M01 | Login, logout and restoration for both roles                                   | Passed |
| REL-M02 | RBAC, protected routes, direct links, 403/404                                  | Passed |
| REL-M03 | Customer creation, editing, archive, search, filters and pagination            | Passed |
| REL-M04 | Quotation creation, items, draft editing, send and outcomes                    | Passed |
| REL-M05 | Exact monetary calculation, rounding and TRY formatting                        | Passed |
| REL-M06 | Dashboard metrics, periods and recent records                                  | Passed |
| REL-M07 | User management, settings and live profile                                     | Passed |
| REL-M08 | Loading, empty, error and retry states                                         | Passed |
| REL-M09 | Network inspection of lazy modules                                             | Passed |
| REL-M10 | Blocked chunk, fallback, unblock and reload                                    | Passed |
| REL-M11 | Responsive at 320x568, 390x844, 768x1024, 1366x768, 1920x1080; table scrolling | Passed |
| REL-M12 | Keyboard, skip link, menus and dialogs                                         | Passed |
| REL-M13 | Focus, accessible names, page titles and zoom                                  | Passed |
| REL-M14 | Navigation and shared mock state retention                                     | Passed |
| REL-M15 | Production preview, no DEV crash option, direct URLs and console               | Passed |

## 6. Quality and release gates

| Check                             | Result                                        |
| --------------------------------- | --------------------------------------------- |
| `npm run format`                  | Passed                                        |
| `npm run format:check`            | Passed                                        |
| `npm run lint`                    | Passed                                        |
| `npm run build`                   | Passed                                        |
| `node scripts/check-bundle.mjs`   | PASS                                          |
| `npm run preview`                 | Developer manual confirmation                 |
| Code review                       | Passed at mock scope; no mandatory source fix |
| Version in package and lockfile   | Pending; remote 0.0.0                         |
| Documentation upload verification | Pending                                       |
| Final tag and GitHub pre-release  | Pending                                       |

The implementation was committed directly to main again. Do not rewrite history. Use a clean branch from current main for version metadata and documentation. Version metadata must not alter dependency resolutions. No remote write has been performed by this review.

## 7. Version, documentation and release procedure

From an up-to-date main, create a release-preparation branch. Extract the documentation archive at repository root. In frontend run:

```bash
npm version 0.1.0 --no-git-tag-version
npm run build
node scripts/check-bundle.mjs
```

If the version is already 0.1.0, do not repeat the version command. Verify that package.json and the root metadata in package-lock.json are 0.1.0 and that no dependency versions changed. Retain the recorded 210 passing tests if only documentation and version metadata changed; rerun the full suite if code or dependency resolutions changed. Review the new build report and upload both metadata files and all seven documentation files. Commit message: `chore(release): finalize frontend v0.1.0 metadata and verification`. Open and review a PR into main. Once the final main commit is verified and all gates are satisfied, tag that exact commit as `v0.1.0` and publish a GitHub pre-release titled `v0.1.0 — Frontend Milestone`. Do not move an existing tag without review. Mark the release as a pre-release rather than claiming production deployment. The final release commit and publication URL should be recorded after verification; the current report does not assert either exists.

## 8. Known limitations and next phase

- Fictional credentials and client-side authentication/RBAC only. No ASP.NET Core endpoints, JWT security, database, durable persistence or real audit log. Activity History remains fixture-based.
- Data is shared within a running application and resets on full reload; failed module reload may discard unsaved work. No service worker recovery, monitoring or real HTTP cancellation.
- Responsive and keyboard checks are limited to reported acceptance; no WCAG conformance or production performance certification.
- Production data access, monetary/business rule approval, identity lifecycle, concurrency and API decisions remain open in the Requirements and API Contracts documents.
- Implementation progress: 30/70, fully approved 29/70, frontend implementation 23/23. Release closure is pending. Task 31 starts database development only after approval; no database implementation is included here.

See [Requirements](requirements.md), [Frontend Architecture](frontend-architecture.md), [Shared Error Handling](shared-error-handling.md), and [Changelog](../CHANGELOG.md).

## Release Publication Update

The frontend milestone has been published as v0.1.0.

Release:
https://github.com/frhandev/mini-crm/releases/tag/v0.1.0

The published release is a frontend milestone,
not a production-ready full-stack CRM release.

Earlier release-candidate and publication-pending
statements describe historical review snapshots.

The published GitHub Release is a standard release,
not a pre-release.

Backend integration and persistent application
storage remain pending.
