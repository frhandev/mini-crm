# Account Management Integration

## 1. Overview

Package 09 integrates user management, company settings,
and account profile functionality with the ASP.NET Core
backend and PostgreSQL database.

The existing Turkish frontend interface is preserved.
Explicit development mock mode remains available.

## 2. Implementation Scope

| Stage | Description                          |
| ----- | ------------------------------------ |
| 09.01 | Backend user management              |
| 09.02 | Backend company settings             |
| 09.03 | Frontend user management integration |
| 09.04 | Settings and profile integration     |
| 09.05 | Final verification and documentation |

The implementation reuses ASP.NET Core Identity,
the existing database schema, authentication cookies,
and antiforgery infrastructure.

No additional dependencies or database migrations
are required.

## 3. Architecture

### Backend

- Application: request and response contracts.
- Infrastructure: Identity-based user management
  and persisted company settings.
- API: authorized REST controllers.

### Frontend

- UsersPage: asynchronous user management.
- SettingsPage: asynchronous company settings.
- HTTP adapters: API communication and validation.
- Service selection: real or explicit mock mode.
- AuthProvider: authentication and account refresh.
- ProfilePage: read-only authenticated account details.

Normal application mode communicates with the real API.

Mock mode is available only through explicit
development configuration.

Real API failures do not fall back to mock data.

## 4. API Endpoints

| Method | Endpoint                   | Authorization      |
| ------ | -------------------------- | ------------------ |
| GET    | /api/users                 | Admin              |
| POST   | /api/users                 | Admin              |
| PUT    | /api/users/{id}            | Admin              |
| PATCH  | /api/users/{id}/deactivate | Admin              |
| GET    | /api/settings/company      | Admin              |
| PUT    | /api/settings/company      | Admin              |
| GET    | /api/auth/me               | Authenticated user |
| GET    | /api/auth/csrf             | Anonymous allowed  |

All state-changing account and settings endpoints
require antiforgery validation.

The CSRF token is transmitted using the
X-CSRF-TOKEN request header.

## 5. User Management

### Supported Operations

- List application users.
- Create administrator or sales employee accounts.
- Edit account name, email, and role.
- Deactivate accounts without deleting records.

### User Response

```json
{
  "id": "11111111-1111-4111-8111-111111111111",
  "name": "Example User",
  "email": "user@example.com",
  "admin": false,
  "active": true
}
```

### Create User Request

```json
{
  "name": "Example User",
  "email": "user@example.com",
  "admin": false,
  "password": "<strong-initial-password>"
}
```

The password placeholder must be replaced with a
strong password when creating a real account.

Passwords are write-only request fields and are
never included in user responses.

### Update User Request

```json
{
  "name": "Updated User",
  "email": "updated@example.com",
  "admin": false
}
```

### Business Rules

- User names are required and limited to 100 characters.
- Email addresses are required and limited to 254 characters.
- Email addresses must be unique.
- Accounts have one supported application role.
- Newly created accounts are active.
- Passwords must satisfy the configured Identity policy.
- Administrators cannot deactivate themselves.
- Administrators cannot remove their own administrator role.
- At least one active administrator must remain.
- Deactivation preserves historical records.
- Repeated deactivation is idempotent.
- Role changes and deactivation invalidate existing sessions.

User management writes use transactions and a PostgreSQL
transaction-scoped advisory lock.

This serializes user management operations and protects
administrator invariants across concurrent writes.

The actor's authorization state is checked again
inside the serialized write operation.

## 6. Company Settings

Company settings are represented by a singleton
database record with ID 1.

### Response

```json
{
  "companyName": "Example Company",
  "contactEmail": "info@example.com",
  "language": "tr-TR",
  "currency": "TRY"
}
```

### Update Request

```json
{
  "companyName": "Example Company",
  "contactEmail": "info@example.com"
}
```

### Business Rules

- Company name is required and limited to 150 characters.
- Contact email is required and limited to 254 characters.
- Input is trimmed before persistence.
- The frontend normalizes contact email to lowercase.
- Language remains Turkish.
- Currency remains TRY.
- GET does not create a database record.
- Default settings are returned when no record exists.
- PUT creates or updates the singleton record.
- Concurrent writes cannot create multiple settings records.

Persistence uses a parameterized PostgreSQL upsert.

The current concurrency policy is last-write-wins.

## 7. Authentication and Profile Refresh

Authentication uses the existing ASP.NET Core
Identity cookie infrastructure.

The application retrieves current account information
through GET /api/auth/me.

After a successful self-account update:

1. UsersPage receives the updated user response.
2. UsersPage requests an authentication refresh.
3. AuthProvider retrieves the current account.
4. AuthContext is updated.
5. ProfilePage and application layout consume the new state.

A revision guard prevents stale refresh responses
from overwriting newer authentication state.

A refresh failure is reported separately from a
successful account update.

The user can retry the refresh without repeating
the account mutation.

Mock account changes are propagated through the
existing mock user store.

## 8. Security

The implementation includes:

- Server-side administrator authorization.
- Cookie-based authentication.
- Antiforgery validation for write operations.
- Explicit request field selection.
- Input validation and Identity password validation.
- Unique email enforcement.
- Protection against administrator self-deactivation.
- Protection against administrator self-demotion.
- Protection of the last active administrator.
- Transactional user management writes.
- Session invalidation after role changes or deactivation.
- HTTP 401 session-expiration handling.
- HTTP 403 authorization error handling.
- No password or Identity security fields in API responses.
- No mock fallback in real application mode.

Frontend route restrictions are a usability feature.

The backend remains the authorization boundary.

## 9. HTTP Status Codes

| Status | Meaning                              |
| ------ | ------------------------------------ |
| 200    | Successful read or update            |
| 201    | User created                         |
| 400    | Invalid input or antiforgery failure |
| 401    | Missing or expired authentication    |
| 403    | Insufficient permissions             |
| 404    | User not found                       |
| 409    | User management conflict             |
| 500    | Unexpected server error              |

Conflict responses may represent duplicate email,
protected administrator operations, or concurrent
user management failures.

## 10. Verification

### Backend Tests

| Suite                    | Test Cases |
| ------------------------ | ---------: |
| Test-Users.ps1           |         25 |
| Test-CompanySettings.ps1 |         20 |
| Total                    |         45 |

Run from the repository root:

```powershell
dotnet build backend/MiniCrm.slnx --configuration Release

powershell.exe -NoProfile -ExecutionPolicy Bypass `
    -File backend/tests/Test-Users.ps1 `
    -ConfirmIsolatedDatabase

powershell.exe -NoProfile -ExecutionPolicy Bypass `
    -File backend/tests/Test-CompanySettings.ps1 `
    -ConfirmIsolatedDatabase

dotnet ef migrations has-pending-model-changes `
    --project backend/MiniCrm.Infrastructure `
    --startup-project backend/MiniCrm.Api
```

The integration scripts use isolated PostgreSQL
test databases and temporary test accounts.

### Frontend Tests

| Suite                         | Test Cases |
| ----------------------------- | ---------: |
| User HTTP adapter             |         23 |
| Company settings HTTP adapter |         20 |
| Authentication refresh API    |          6 |
| Total new frontend tests      |         49 |

Run from the frontend directory:

```powershell
npm test
npm run lint
npm run format:check
npm run build
```

Expected full frontend regression count: 334 tests.

Package 09 introduces 94 automated test cases
across the backend and frontend.

The final execution results must be recorded
in the package pull request.

Earlier local test results were developer-reported.
Independent CI verification is not implied.

### Manual Acceptance

Manual verification covers:

- Real user management operations.
- Company settings persistence.
- Administrator authorization.
- Account profile refresh.
- Session expiration.
- Loading, saving, error, and retry states.
- Explicit mock mode regression.

## 11. Accepted MVP Limitations

The following are outside the current package scope:

- User reactivation.
- Password reset and self-service password changes.
- Email invitations.
- Additional custom application roles.
- User pagination.
- Editable language and currency.
- Company settings optimistic concurrency.
- Cross-browser live profile synchronization.
- Full automated browser end-to-end coverage.
- Direct React component tests for AuthProvider
  refresh and race-condition behavior.

The authentication refresh tests cover the HTTP API,
not the complete React authentication lifecycle.

Concurrency integration tests exercise concurrent
requests but do not prove every possible interleaving.

Additional security hardening and regression coverage
are deferred to Package 10.

Production hosting and deployment are deferred
to Package 11.

## 12. Implementation References

| Stage                             | Commit  |
| --------------------------------- | ------- |
| Backend user management           | 62dd727 |
| User management authorization fix | e462a03 |
| Backend company settings          | 88d9417 |
| Frontend user management          | ccb6a21 |
| Settings and profile refresh      | 5ebfef5 |
| Settings page integration fix     | 7d8e837 |

Final merge verification is performed separately
after the package pull request is reviewed.
