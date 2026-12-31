# Changelog

All notable project changes are recorded here.
Release identifiers follow semantic versioning.

## [Unreleased]

### Planned

- Render cloud application deployment.
- Neon PostgreSQL integration.
- Cloud-compatible application configuration.
- Persistent cloud Data Protection key storage.
- Custom domain and public HTTPS configuration.
- Restricted public demonstration accounts.
- Demonstration data reset procedures.
- Automated deployment and verification.
- Portfolio integration.

## [1.0.0] — 2026-12-31

First complete full-stack MVP release of Mini CRM,
including the backend API, persistent database,
security controls, automated testing, local Docker
deployment and project documentation.

### Added

#### Database and Backend Foundation

- PostgreSQL 17 development infrastructure.
- Persistent Docker Compose database storage.
- Layered ASP.NET Core backend targeting .NET 10.
- Entity Framework Core and Identity persistence.
- Initial database schema and migration.
- Database constraints, relationships and indexes.

#### Authentication

- ASP.NET Core Identity cookie authentication.
- Administrator and Sales Employee authorization.
- Login, logout, current user and CSRF endpoints.
- Account lockout and login rate limiting.
- Security-stamp session invalidation.
- Explicit development account provisioning.
- Real frontend authentication integration.

#### Customer Management

- PostgreSQL-backed customer management API.
- Customer search, filtering, sorting and pagination.
- Customer creation, editing and archival.
- Conditional updates using ETag and If-Match.
- Real frontend customer management integration.
- Concurrency conflict and session-expiration handling.

#### Quotation Management

- PostgreSQL-backed quotation management.
- Quotation creation and draft editing.
- Dynamic quotation items.
- Fixed-point monetary calculations.
- Per-line monetary rounding.
- Version-protected conditional updates.
- Validated quotation lifecycle transitions.
- Archived customer restrictions.
- Real frontend quotation management integration.

#### Dashboard and Accounts

- Dashboard integration with real application data.
- Customer and quotation statistics.
- Monthly quotation trends.
- Administrator-only user management.
- User creation, editing and deactivation.
- Last active administrator protection.
- Persistent company settings.
- Authenticated profile refresh.

#### Testing and Security

- Authentication and session lifecycle hardening.
- Runtime API response validation.
- Shared frontend error handling.
- Isolated backend security integration tests.
- Concurrent update verification.
- User management and company settings test suites.
- Chromium browser end-to-end tests using Playwright.
- Security review and testing documentation.

#### Docker and Local Deployment

- Multi-stage Docker application image.
- Same-origin production frontend and API hosting.
- Non-root application container.
- Local HTTPS configuration.
- Production Docker Compose configuration.
- Explicit database migration and administrator bootstrap.
- Persistent PostgreSQL and Data Protection volumes.
- Certificate-encrypted Data Protection keys.
- Isolated production deployment integration tests.
- Local production deployment documentation.
- Render and Neon cloud deployment plan.

#### Final Documentation

- Consolidated system architecture documentation.
- System context and application architecture diagrams.
- Authentication and authorization flow documentation.
- Centralized API endpoint reference.
- Engineering decisions and accepted trade-offs.
- Turkish user guide.
- Twelve application screenshots.
- Responsive mobile interface documentation.
- Centralized technical documentation index.
- Application preview in the project README.
- Updated local production deployment instructions.
- Documented MVP limitations and planned cloud deployment.

### Fixed

- PostgreSQL development host port conflict.
- Session expiration during CSRF token acquisition.
- Customer mutations after failed CSRF requests.
- Stale authentication state updates.
- Invalid API response handling.
- Fractional quotation quantity response validation.
- Real-mode account management route access.
- Windows PowerShell native stderr handling in
  deployment restriction verification.
- Deployment instructions that could overwrite
  existing production environment configuration.

### Verification

Recorded verification baselines:

| Test Suite                      | Passed | Total |
| ------------------------------- | -----: | ----: |
| Frontend Regression             |    378 |   378 |
| Backend Security                |     30 |    30 |
| User Management                 |     25 |    25 |
| Company Settings                |     20 |    20 |
| Chromium Browser E2E            |      8 |     8 |
| Production Deployment           |     15 |    15 |
| Total Automated Tests           |    476 |   476 |
| Production Browser Smoke Checks |     10 |    10 |

The automated test total represents recorded
verification across development milestones,
rather than a single release-day test run.

The manual production browser smoke checks
are recorded separately from automated tests.

Verified deployment scenarios include:

- Local HTTPS application access.
- Explicit database initialization.
- Administrator account provisioning.
- Authentication and authorization.
- Antiforgery validation.
- Non-root application execution.
- Private database networking.
- Session persistence after application recreation.
- Database persistence after database recreation.
- Rejection of development account seeding
  in the production environment.
- Cleanup of the isolated deployment test environment.

Automated Chromium browser tests were executed
against an isolated development environment
using the real API and PostgreSQL.

Production deployment integration tests were
executed against an isolated Docker environment.

### Documentation

- [Project README](README.md)
- [Documentation Index](docs/README.md)
- [System Architecture](docs/system-architecture.md)
- [API Reference](docs/api-reference.md)
- [Engineering Decisions](docs/engineering-decisions.md)
- [Turkish User Guide](docs/user-guide.md)
- [Testing Guide](docs/testing-guide.md)
- [Security Review](docs/security-review.md)
- [Local Deployment Guide](docs/deployment-guide.md)
- [Cloud Deployment Plan](docs/cloud-deployment-plan.md)

### Known Limitations

- The application uses a shared CRM workspace
  without multi-tenant isolation.
- Customer content-based ETags have an accepted ABA
  limitation within the current MVP scope.
- Dashboard aggregation does not provide a single
  transactional snapshot.
- Automated browser coverage is limited to Chromium.
- Full production browser E2E automation is pending.
- Local deployment uses a trusted local certificate.
- Database backup and certificate rotation procedures
  are not automated.
- Self-service password recovery is not implemented.
- Automated email delivery is outside the current scope.
- Public internet deployment has not been verified.

Public cloud deployment is planned for Package 13
and is not included in this release.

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

At the time of this milestone, production backend
and persistent application data integration
remained pending.
