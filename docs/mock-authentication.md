# Mini CRM — Mock Authentication

## 1. Overview

Task 11 introduces a centralized mock authentication architecture for the Mini CRM frontend.

The implementation replaces the temporary signed-in and administrator state previously maintained by the Preview component.

The authentication architecture supports fictional credential validation, centralized user identity, role-based interface behavior, temporary session restoration, logout, and client-side route restrictions.

The implementation is intended exclusively for frontend development and testing.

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

**Status:** Pending execution.

**Reviewed baseline commit:** `5f6571d8b64e8f8a8635d135e3f72cef36d1357b`

**Tested commit:** Pending

**Execution date:** Pending

**Browser and environment:** Pending

**Review method:** Static source review of the baseline commit. The explicit TypeScript narrowing and documentation corrections require final local verification. No CI check runs were available at the reviewed baseline.

### Automated Quality Checks

Run the commands in `frontend/`. Record the actual result, relevant output, and tested commit before merging.

| Check                     | Command                | Result  | Evidence |
| ------------------------- | ---------------------- | ------- | -------- |
| Formatting                | `npm run format`       | Pending | —        |
| Formatting verification   | `npm run format:check` | Pending | —        |
| ESLint                    | `npm run lint`         | Pending | —        |
| TypeScript and Vite build | `npm run build`        | Pending | —        |

### Authentication and Regression Tests

Use fictional accounts only. Run the following checks in the browser and update each result to Pass or Fail based on the observed behavior. Record reproduction steps and console errors for failures.

| ID      | Test                                                       | Expected Result                                                         | Actual Result |
| ------- | ---------------------------------------------------------- | ----------------------------------------------------------------------- | ------------- |
| AUTH-01 | Admin login: selin@example.com / Demo123                   | Successful login; administrator navigation visible                      | Pending       |
| AUTH-02 | Sales login: mert@example.com / Demo123                    | Successful login; administrator navigation hidden                       | Pending       |
| AUTH-03 | Incorrect password                                         | Generic error; no session established                                   | Pending       |
| AUTH-04 | Unknown account                                            | Same generic error; no session established                              | Pending       |
| AUTH-05 | Disabled account: ayca@example.com / Demo123               | Same generic error; no session established                              | Pending       |
| AUTH-06 | Admin accesses /users, /settings, /activity                | All three routes accessible                                             | Pending       |
| AUTH-07 | Sales employee directly opens /users, /settings, /activity | Each redirects to /403                                                  | Pending       |
| AUTH-08 | Refresh a protected page while signed in                   | Current user and route restored under normal storage conditions         | Pending       |
| AUTH-09 | Store an invalid user ID and refresh                       | Session rejected; redirect to login                                     | Pending       |
| AUTH-10 | Store the disabled account ID and refresh                  | Session rejected; redirect to login                                     | Pending       |
| AUTH-11 | Logout and inspect sessionStorage                          | Mock session key removed; redirect to login                             | Pending       |
| AUTH-12 | Browser Back and refresh after logout                      | Protected content not displayed                                         | Pending       |
| AUTH-13 | Open /customers without a session, then sign in            | Return to /customers                                                    | Pending       |
| AUTH-14 | Check /profile for each active account                     | Correct current user name, email, and role                              | Pending       |
| AUTH-15 | View active customer details with each role                | Archive control visible only for Admin                                  | Pending       |
| AUTH-16 | Navigate through the mobile drawer                         | Drawer and routes operate correctly                                     | Pending       |
| AUTH-17 | Exercise login and workspace preview scenarios             | Scenario feedback works; direct role switching unavailable              | Pending       |
| AUTH-18 | Inspect browser Console during tests                       | No new application errors                                               | Pending       |
| AUTH-19 | Login using uppercase email                                | Email normalization permits login with correct password                 | Pending       |
| AUTH-20 | Submit missing fields or malformed email                   | Native required-field or email validation prevents submission           | Pending       |
| AUTH-21 | Inspect mock session storage                               | Only the fictional user identifier is stored under the mock session key | Pending       |
| AUTH-22 | Preview the production build using `npm run preview`       | Login, refresh, logout, and role guards behave as expected              | Pending       |

For AUTH-09 and AUTH-10, use the application origin's sessionStorage key `mini-crm:mock-session:v1`. The disabled account ID is `00000000-0000-4000-8000-000000003003`. Use an invalid identifier for AUTH-09. Reload after modifying storage and clean up the test value before continuing.

### Final Verification Summary

- Automated quality checks: pending.
- Manual authentication and regression checks: pending.
- Open runtime issues: not yet assessed.
- Merge readiness: pending successful local checks and review of actual results.
