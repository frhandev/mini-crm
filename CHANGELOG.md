# Changelog

All notable project changes are recorded here. This initial milestone uses semantic versioning for release identifiers. The entry below is a release candidate, not a claim that a Git tag or GitHub Release already exists.

## [0.1.0] — Frontend milestone (release pending)

### Added

- Turkish responsive CRM workspace, login, role-based mock navigation, profile and system pages.
- Shared mock customer service with creation, editing, archival, filtering, search, pagination, detail views and quotation history.
- Shared quotation service with draft creation/editing, dynamic validated items, exact TRY monetary totals and guarded Draft -> Sent -> Accepted/Rejected transitions.
- Dashboard with live mock KPIs, recent records, status breakdown and Istanbul calendar-month reporting.
- Shared mock user management, account deactivation, company settings and live current profile.
- Reusable loading, error, empty and retry states; read cleanup and application/page error boundaries.
- Route-based lazy loading for eleven feature modules, Suspense fallback, explicit reload recovery, route titles, responsive refinements and manifest-based build budget verification.

### Changed

- Replaced functional customer and quotation fixture reads with shared in-memory services.
- Centralized monetary calculations, account state and read-request lifecycle without new runtime dependencies in Task 30.
- Initial static JavaScript reduced from 602.58 kB to 428.05 kB (28.96%); largest chunk 378.67 kB. Total emitted JS 613.18 kB. Actual build budget passed and all 11 feature modules are deferred.

### Verification

- Local automated regression: 210/210; targeted bundle tests: 12/12.
- Developer-reported manual acceptance: 15/15; standard quality checks: 4/4; build budget: PASS.
- Detailed evidence: [Frontend Release report](docs/frontend-release.md).

### Known limitations

This is a mock frontend milestone, not a deployable full-stack CRM. Data resets on full reload, credentials are fictional, authorization is client-side, standalone activity history is fixture-based, and production API/database/security integration remains pending. Browser and accessibility checks are developer-reported, not certification. Version metadata, final documentation verification, Git tag and pre-release publication are still pending at the verification snapshot.
