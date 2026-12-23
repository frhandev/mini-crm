# Mini CRM — Mock Authentication

> This document describes the historical mock implementation.
> Package 03 provides real authentication. Mock authentication
> remains available only in explicit Vite development mock mode.
> See [Authentication](authentication.md).

## 1. Overview

Task 11 introduces a centralized mock authentication architecture for the Mini CRM frontend.

The implementation replaces the temporary signed-in and administrator state previously maintained by the Preview component.

The authentication architecture supports fictional credential validation, centralized user identity, role-based interface behavior, temporary session restoration, logout, and client-side route restrictions.

The implementation is intended exclusively for frontend development and testing.

Sections 1–14 preserve the Task 11 design and verification history; Section 15 describes the current Task 28 shared-account architecture and supersedes earlier references to static account lookups and session restoration.

## 2. Related Requirements

| Requirement | Description              |
| ----------- | ------------------------ |
| FR-01       | Authentication           |
| FR-02       | Role-Based Authorization |
| NFR-01      | Security                 |

This implementation prepares the frontend for the authentication endpoints defined in the preliminary API contracts.

It does not satisfy the production security requirements independently.

## 3. Authentication Architecture

| File                                 | Responsibility                                        |
| ------------------------------------ | ----------------------------------------------------- |
| `features/auth/auth.types.ts`        | Authentication contracts and result types             |
| `features/auth/mock-accounts.ts`     | Fictional user records and demonstration credentials  |
| `features/auth/mock-auth-service.ts` | Credential validation and temporary session storage   |
| `features/auth/auth-context.ts`      | Authentication context definition                     |
| `features/auth/AuthProvider.tsx`     | Centralized authentication state                      |
| `features/auth/useAuth.ts`           | Authentication context access hook                    |
| `features/auth/LoginPage.tsx`        | Login form and authentication feedback                |
| `app/access-policy.ts`               | Administrator-only route classification               |
| `app/RouteGuards.tsx`                | Session and administrator route guards                |
| `app/route-paths.ts`                 | Route generation, matching, and return URL validation |
| `App.tsx`                            | Application provider composition                      |
| `preview/Preview.tsx`                | Route composition and preview scenario management     |

Authentication state is maintained by AuthProvider rather than individual application screens.

The existing Member type is reused to preserve compatibility with the application layout, profile page, customer details, and user management interfaces.

## 4. Demonstration Accounts

| Email             | Password | Role           | Status   |
| ----------------- | -------- | -------------- | -------- |
| selin@example.com | Demo123  | Admin          | Active   |
| mert@example.com  | Demo123  | Sales Employee | Active   |
| ayca@example.com  | Demo123  | Sales Employee | Disabled |

All accounts and credentials are fictional and publicly documented for development purposes.

They must never be used as real production credentials.

The existing fictional user records have been moved to a shared mock account module to avoid duplicating account data.

## 5. Login Workflow

The login form collects an email address and password through controlled React inputs.

The mock authentication service normalizes the email address, locates the corresponding fictional account, verifies its active status, and compares the supplied demonstration password.

Successful authentication updates the current user through AuthProvider.

Unknown accounts, disabled accounts, and incorrect passwords return the same generic Turkish error message.

The mock service performs synchronous, local validation. No HTTP request or artificial network delay is introduced.

The existing loading and validation-error preview scenarios remain available for visual testing.

The provider and login form use the explicit `result.ok === false` comparison for discriminated-union narrowing under the current TypeScript configuration.

## 6. Session Management

The mock authentication state is maintained in memory and restored using browser sessionStorage.

Storage key: `mini-crm:mock-session:v1`

Storage value: The fictional user's identifier.

Passwords, JWTs, refresh tokens, and role information are not stored in sessionStorage.

During initialization, AuthProvider attempts to locate an active fictional account matching the stored identifier.

Unknown, missing, or inactive identifiers do not restore authentication.

Session restoration supports page refreshes within the same browser tab under normal storage conditions.

If browser storage is unavailable, the application can continue with in-memory authentication, but session restoration is not guaranteed.

## 7. Logout

Logout removes the stored mock session and clears the current user from AuthProvider.

The application then navigates to the login page.

Protected routes require an authenticated user before rendering their content.

Under normal browser storage conditions, refreshing the application after logout does not restore the previous session.

If browser storage removal fails, in-memory logout still occurs, but an old stored identifier may remain. This mock-only limitation does not represent a production session termination mechanism.

No server-side session revocation is performed.

## 8. Role-Based Access Control

The application supports two fictional roles: Admin and Sales Employee.

Both roles can access the dashboard, customer management, quotation management, and profile interfaces.

Administrator-only routes include user management, company settings, and activity history.

The existing customer archive control remains restricted to the administrator interface.

Route access classification is defined independently of the navigation menu configuration.

The logged-in user's role determines administrative menu visibility and route access.

The preview panel no longer provides unrestricted role switching.

To test another role, the user must log out and authenticate with the corresponding fictional account.

## 9. Protected Routes

RequireSession redirects unauthenticated users to the login page.

The originally requested internal URL is retained for post-login navigation.

RequireAdmin restricts administrator-only routes and redirects unauthorized fictional users to the forbidden page.

The existing nested route structure and application layout remain unchanged.

Return URL validation rejects external navigation targets and login redirect loops.

## 10. API Integration Preparation

| Mock Operation              | Future API Endpoint   |
| --------------------------- | --------------------- |
| authenticate                | POST /api/auth/login  |
| clearMockSession and logout | POST /api/auth/logout |
| restoreMockSession          | GET /api/auth/me      |

The mapping describes future integration responsibilities rather than implemented HTTP communication.

The exact request and response schemas, token transport, token expiration, refresh behavior, and server-side logout policy remain subject to the relevant open decisions in the requirements specification.

No production authentication contract is finalized by this task.

## 11. Security Limitations

This implementation is not a secure authentication system.

The fictional credentials and user records are included in the frontend source code.

The stored mock session identifier can be modified through browser developer tools.

Client-side route restrictions and interface visibility checks do not protect backend resources.

Any locally stored identifier corresponding to an active fictional account may restore that account. This behavior is acceptable only within the mock development environment.

The future ASP.NET Core backend must independently authenticate users, validate credentials, enforce roles, protect data access, and implement the agreed token or session lifecycle.

The mock authentication implementation must not be exposed as production authentication.

## 12. Verification

Required verification includes successful and unsuccessful login attempts, inactive account rejection, role-based menu visibility, administrator route restrictions, session restoration, logout, invalid stored session handling, return URL navigation, and regression testing of the existing frontend.

Formatting, ESLint, TypeScript compilation, and the Vite production build must pass before merging the implementation.

Actual test results must be recorded after execution.

## 13. Scope

Task 11 introduces functional mock authentication without a real backend connection.

Customer and quotation persistence, production credential validation, JWT authentication, secure session transport, server-side authorization, and database integration remain outside the current scope.

Task 12 will introduce customer API contracts and mock customer services.

## 14. Verification Results

**Status:** Completed — all listed checks passed according to the developer's local verification report.

**Reviewed baseline commit:** `5f6571d8b64e8f8a8635d135e3f72cef36d1357b`

**Reviewed corrected commit:** `1f4ba322f418096513f0635dd86ae79a10764304`

**Tested revision:** Corrected Task 11 implementation, as reported by the developer. The exact local commit SHA was not included in the terminal output and has not been independently confirmed.

**Report date:** 3 December 2026. The exact execution timestamp was not supplied.

**Environment:** Local frontend; Vite 8.3.8; development URL `http://localhost:5173/`. Browser version and operating system were not recorded in the supplied test evidence.

**Evidence:** Developer-supplied terminal output for formatting, linting, the TypeScript/Vite build, and development server startup; developer confirmation that all listed browser authentication and regression checks passed. Browser recordings, individual test logs, and CI results were not supplied. The reviewer performed a static source review, not an independent runtime test.

### Automated Quality Checks

| Check | Command | Result | Evidence |
| --- | --- | --- | --- |
| Formatting | `npm run format` | Pass | Prettier completed; all listed files unchanged. |
| Formatting verification | `npm run format:check` | Pass | All matched files use Prettier code style. |
| ESLint | `npm run lint` | Pass | ESLint completed with no errors reported in the supplied output. |
| TypeScript and Vite build | `npm run build` | Pass | `tsc -b && vite build` completed; 2300 modules transformed; build completed in 685 ms. |

### Build and Development Server Evidence

| Metric | Reported Result |
| --- | --- |
| Vite version | 8.3.8 |
| Transformed modules | 2300 |
| Vite build duration | 685 ms |
| HTML output | 0.47 kB (gzip: 0.30 kB) |
| CSS output | 43.64 kB (gzip: 9.62 kB) |
| JavaScript output | 437.70 kB (gzip: 141.10 kB) |
| Development server startup | Ready in 399 ms |
| Local development URL | `http://localhost:5173/` |

These are reported local build measurements, not production performance or security certification results.

### Authentication and Regression Tests

The developer confirmed that all 22 checks below passed. The results are developer-reported; individual browser evidence was not supplied. In particular, AUTH-22 (production preview) is covered by that confirmation rather than a separate `npm run preview` terminal log.

| ID      | Test                                                       | Expected Result                                                         | Actual Result |
| ------- | ---------------------------------------------------------- | ----------------------------------------------------------------------- | ------------- |
| AUTH-01 | Admin login: selin@example.com / Demo123                   | Successful login; administrator navigation visible                      | Pass          |
| AUTH-02 | Sales login: mert@example.com / Demo123                    | Successful login; administrator navigation hidden                       | Pass          |
| AUTH-03 | Incorrect password                                         | Generic error; no session established                                   | Pass          |
| AUTH-04 | Unknown account                                            | Same generic error; no session established                              | Pass          |
| AUTH-05 | Disabled account: ayca@example.com / Demo123               | Same generic error; no session established                              | Pass          |
| AUTH-06 | Admin accesses /users, /settings, /activity                | All three routes accessible                                             | Pass          |
| AUTH-07 | Sales employee directly opens /users, /settings, /activity | Each redirects to /403                                                  | Pass          |
| AUTH-08 | Refresh a protected page while signed in                   | Current user and route restored under normal storage conditions         | Pass          |
| AUTH-09 | Store an invalid user ID and refresh                       | Session rejected; redirect to login                                     | Pass          |
| AUTH-10 | Store the disabled account ID and refresh                  | Session rejected; redirect to login                                     | Pass          |
| AUTH-11 | Logout and inspect sessionStorage                          | Mock session key removed; redirect to login                             | Pass          |
| AUTH-12 | Browser Back and refresh after logout                      | Protected content not displayed                                         | Pass          |
| AUTH-13 | Open /customers without a session, then sign in            | Return to /customers                                                    | Pass          |
| AUTH-14 | Check /profile for each active account                     | Correct current user name, email, and role                              | Pass          |
| AUTH-15 | View active customer details with each role                | Archive control visible only for Admin                                  | Pass          |
| AUTH-16 | Navigate through the mobile drawer                         | Drawer and routes operate correctly                                     | Pass          |
| AUTH-17 | Exercise login and workspace preview scenarios             | Scenario feedback works; direct role switching unavailable              | Pass          |
| AUTH-18 | Inspect browser Console during tests                       | No new application errors                                               | Pass          |
| AUTH-19 | Login using uppercase email                                | Email normalization permits login with correct password                 | Pass          |
| AUTH-20 | Submit missing fields or malformed email                   | Native required-field or email validation prevents submission           | Pass          |
| AUTH-21 | Inspect mock session storage                               | Only the fictional user identifier is stored under the mock session key | Pass          |
| AUTH-22 | Preview the production build using `npm run preview`       | Login, refresh, logout, and role guards behave as expected              | Pass          |

### Final Verification Summary

- Automated quality checks: 4/4 passed (supplied terminal output).
- Development server startup: successful (supplied terminal output).
- Authentication and regression checks: 22/22 passed (developer-reported).
- Open runtime issues: none reported.
- Independent runtime verification: not performed by the reviewer; no CI results supplied.
- Merge readiness: local verification requirements reported satisfied; final repository review and merge remain separate actions.

These results apply only to the mock frontend implementation. They do not demonstrate production authentication, server-side authorization, or secure session management.

## 15. Shared account integration — Task 28

Authentication and user management use the same `userService` singleton. `AuthProvider` stores the current account ID and uses `useSyncExternalStore` with stable frozen snapshots to resolve current user identity and role. Store updates notify subscribers synchronously. Successful profile-related edits refresh the header/sidebar and route authorization through AuthContext. Login resolves active users by normalized email; session restoration resolves an active ID from the current store. The session key remains `mini-crm:mock-session:v1`; only the ID is stored. Invalid or inactive restored IDs are removed when storage permits. The profile reads AuthContext and is read-only. The settings service receives a `requireAdmin` capability from the same user service. The user list and settings forms refresh local state after successful writes. Existing route guards remain unchanged. No new dependencies or CSS modifications are required.

Task 28 mock account policy: active administrators can list, create, update and deactivate users and read/update company settings. Sales employees can view their own read-only profile but cannot manage accounts or settings. The shared user store is seeded from fictional accounts and resolves the current actor by ID for administrative operations; inactive, unknown or absent actors are rejected, and a current non-admin is denied even if a stale actor claims Admin. New users receive a generated UUID and active status; edits preserve ID and active status. Names are trimmed and limited to 100 characters; email addresses are trimmed, lowercased, syntactically checked and limited to 254 characters; uniqueness includes disabled accounts. Admin must be a boolean. Self-demotion and self-deactivation are rejected; at least one active administrator must remain. Repeated deactivation of another already inactive account is a no-op. Settings allow company name (1–150 characters) and contact email only; language tr-TR and currency TRY are fixed. Normal scenarios mutate the in-memory store; non-normal design scenarios do not.

This is development-only behavior: all accounts use the existing public demonstration password, and full reload resets the user and company settings stores. A newly created account cannot restore a session after that reset; a seeded account can revert to its original role, email and active state. No cross-tab synchronization, durable storage, real password provisioning, account reactivation, credential recovery, audit log, HTTP endpoints, JWT or production authorization is implemented. A caller can forge a mock actor ID; the existing customer and quotation services still use their existing actor-snapshot checks and are not centralized production authorization boundaries. Production Identity, credential policies, session invalidation, record access, uniqueness constraints and concurrency remain open. The standalone Activity History is still fixture-based.

Local verification on 11 December 2026: 14/14 targeted account-management tests (241.3325 ms); 184/184 full regression tests (2217.4089 ms); 11/11 developer-reported manual acceptance checks; 4/4 formatting/lint/build quality checks passed. Zero failed, cancelled, skipped or todo tests. Vite 8.3.8 build and development startup succeeded. Reviewed implementation `bf638cb8559c8faf6094d3aa0799eb2514cc61dd` on `main` (12 source/test files), compared with pre-task main `4345493b152a71f88653c9c49744e4c2ebeb2c16`. Static review found no mandatory fix within the mock scope. Task 28 was finally approved (97/100), with all 11 documentation files verified on main at `fadd08f910ca31df31240c12a4993614015d034c`; no additional merge was required. The full runtime tests and manual acceptance were developer-performed, not independently rerun; CI, browser automation and exact tested working-tree equivalence are not claimed.

See [Account Management](account-management.md) for current contracts and acceptance tests.
