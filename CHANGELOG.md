# Changelog

All notable project changes are recorded here.
Release identifiers follow semantic versioning.

## [Unreleased]

- Centralized quotation monetary validation and per-line rounding.
- Added version-protected quotation status transitions and conflict checks.

- PostgreSQL-backed customer management API.
- Customer search, archive filtering, sorting and pagination.
- Customer creation and conditional updates using ETag and If-Match.
- Administrator-only customer archival.
- Customer API integration checks in PowerShell.

### Added

<!-- PACKAGE-04.03 -->

- Integrated React customer management with the authenticated Customer API.
- Added real customer listing, details, creation, editing and archival.
- Reused same-origin cookie authentication and CSRF protection.
- Preserved original ETags for conditional customer updates.
- Added HTTP 412 and 428 concurrency conflict feedback.
- Added customer API session-expiration handling.
- Aligned frontend field limits with backend validation.
- Connected dependent customer directory consumers.
- Preserved explicit development mock mode.
- Added customer HTTP adapter regression tests.

- ASP.NET Core Identity cookie authentication.
- Login, logout, current user and CSRF endpoints.
- Administrator and Sales Employee authorization.
- Account lockout and login rate limiting.
- Security-stamp session revocation.
- Development-only account provisioning.
- Real React authentication integration.
- Explicit mock preview mode.
- Authentication smoke-test suite with 22 checks.
- Authentication and authorization documentation.

- PostgreSQL 17 development infrastructure.
- Docker Compose database service.
- Persistent PostgreSQL data volume.
- Environment configuration template.
- Database design and ER diagram.
- Physical schema, constraints and index specification.
- Database setup and troubleshooting documentation.
- .NET 10 layered backend solution.
- EF Core and ASP.NET Core Identity persistence models.
- PostgreSQL application and Identity schema.
- InitialBackendSchema migration.
- Database relationships, indexes and check constraints.
- Rollback-only database schema smoke tests.
- Backend Foundation documentation.

### Fixed

<!-- PACKAGE-04.04 -->

- Handle session expiration during customer CSRF token acquisition.
- Prevent customer mutations after failed CSRF requests.
- Extend customer HTTP adapter regression coverage.
- Complete customer management regression verification.
- Update customer management documentation.
- Record accepted MVP limitations.

- PostgreSQL host port conflict by changing
  the published port from 5433 to 5434.

### Verification

- Package 03 authentication smoke tests: 22/22 passed.
- Package 03 frontend regression: 210/210 passed.
- Package 03 manual acceptance: 16/16 passed.
- Package 03 build, quality and security checks: passed.

- Database infrastructure checks: 9/9 passed.
- Container health and data persistence verified.
- Temporary test table removed successfully.
- InitialBackendSchema migration applied successfully.
- All 12 expected database tables verified.
- Migration history verified with EF Core 10.0.16.

### Pending

- Business-module authorization and production account administration.
- Business services and application-level validation.
- Quotation mutation concurrency enforcement.
- Frontend-Backend integration.

## [0.1.0] — Frontend milestone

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

The frontend milestone has been published as
[v0.1.0](https://github.com/frhandev/mini-crm/releases/tag/v0.1.0).

Production backend and persistent application
data integration remain pending.
