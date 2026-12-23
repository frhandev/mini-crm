# Mini CRM — Authentication and Authorization

## 1. Scope

Package 03 introduces real authentication using
ASP.NET Core Identity, PostgreSQL and secure cookies.

It extends the existing Package 02 persistence foundation
without introducing a new database migration.

## 2. Architecture

- ASP.NET Core Identity
- EF Core and PostgreSQL
- HTTPS
- HttpOnly authentication cookie
- Secure cookie policy
- SameSite Strict
- Eight-hour session expiration
- CSRF protection for unsafe controller requests
- Security stamp validation
- Login rate limiting
- Account lockout
- React authentication context

The cookie-based session design supersedes the earlier
proposed JWT transport for the browser-based MVP.

No access token or refresh token is stored in browser storage.

## 3. Roles

| Role          | Purpose                   |
| ------------- | ------------------------- |
| Admin         | Administrative operations |
| SalesEmployee | Standard CRM operations   |

The server resolves user identity and roles from Identity.

Client-side route guards provide navigation behavior only.

## 4. Authentication API

| Method | Endpoint              | Access                       |
| ------ | --------------------- | ---------------------------- |
| GET    | /api/auth/csrf        | Public                       |
| POST   | /api/auth/login       | Public, CSRF required        |
| GET    | /api/auth/me          | Authenticated CRM roles      |
| POST   | /api/auth/logout      | Authenticated, CSRF required |
| GET    | /api/auth/admin-check | Admin, Development only      |

Authentication responses do not contain passwords,
password hashes or security stamps.

The current user response contains:

- id
- name
- email
- admin
- active

## 5. Session Lifecycle

The authentication cookie is protected by ASP.NET Core.

Security stamps and active-account status are checked
on authenticated requests.

Current roles are resolved from Identity.

Logout changes the user's security stamp and clears
the authentication cookie.

This invalidates all existing sessions for that user
on subsequent authenticated requests.

## 6. Development Provisioning

Development accounts are created using an explicit
development-only seeding command.

Passwords are supplied through process environment
variables and must not be committed.

Existing accounts are not silently overwritten.

Public registration is not available.

## 7. Frontend Integration

Production-style frontend builds use the real authentication
API. During local integration development, ASP.NET Core
serves the built frontend from the same HTTPS origin.

Build the frontend and then run the API.

The explicit Vite development mock mode preserves the
previous frontend demonstration behavior.

Customer and quotation data remain mocked until their
respective business API packages are implemented.

Real-mode user management and company settings are
deferred to Package 09.

## 8. Verification

Verification commands and acceptance checks:

- Test-Authentication.ps1
- Test-BackendFoundation.ps1
- Release backend build
- Frontend automated regression tests
- ESLint
- Production frontend build
- Bundle budget checks
- Manual browser and security verification

Results must be recorded after successful local execution.

## 9. Remaining Limitations

- Production account administration and recovery
  remain outside this package.
- Production HTTPS hosting and data protection key
  persistence are addressed in the deployment package.
- Role and account mutation workflows remain deferred.
- Record-level customer and quotation authorization
  must be resolved in the relevant business packages.
- Rate limiting is local to the application instance.
- Multi-factor authentication is not included.
- Full business API integration remains pending.
