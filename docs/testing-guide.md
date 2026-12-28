# Testing Guide

## 1. Prerequisites

- Windows PowerShell 5.1 or later.
- .NET 10 SDK.
- Node.js 24 and npm.
- Docker Desktop.
- PostgreSQL 17 Docker image.
- Trusted ASP.NET Core HTTPS development certificate.
- Entity Framework Core CLI tools.

Run commands from the repository root unless otherwise
specified.

## 2. Install Frontend Dependencies

```powershell
Set-Location frontend
npm ci
npx playwright install chromium
Set-Location ..
```

Trust the development HTTPS certificate:

```powershell
dotnet dev-certs https --trust
```

## 3. Backend Verification

```powershell
dotnet build backend/MiniCrm.slnx --configuration Release

dotnet ef migrations has-pending-model-changes `
    --project backend/MiniCrm.Infrastructure `
    --startup-project backend/MiniCrm.Api

dotnet list backend/MiniCrm.slnx package `
    --vulnerable `
    --include-transitive
```

## 4. Isolated Backend Integration Tests

Run these scripts sequentially:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass `
    -File backend/tests/Test-Security.ps1 `
    -ConfirmIsolatedDatabase

powershell.exe -NoProfile -ExecutionPolicy Bypass `
    -File backend/tests/Test-Users.ps1 `
    -ConfirmIsolatedDatabase

powershell.exe -NoProfile -ExecutionPolicy Bypass `
    -File backend/tests/Test-CompanySettings.ps1 `
    -ConfirmIsolatedDatabase
```

Expected baseline results:

| Suite            | Expected  |
| ---------------- | --------- |
| Security         | 30 passed |
| Users            | 25 passed |
| Company Settings | 20 passed |

These runners use isolated databases and generated
test credentials.

Do not point isolated test runners at a production
or shared development database.

## 5. Quotation Validation

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass `
    -File backend/tests/Test-QuotationValidation.ps1
```

This suite verifies quotation request validation and
domain rules using a temporary .NET project.

## 6. Frontend Quality Gates

```powershell
Set-Location frontend

npm test
npx tsc --project e2e/tsconfig.json
npm run lint
npm run format:check
npm run build
npm audit
npm audit --omit=dev

Set-Location ..
```

Expected Package 10 frontend regression baseline:
378 passing tests.

## 7. Browser End-to-End Tests

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass `
    -File backend/tests/Test-BrowserE2E.ps1 `
    -ConfirmIsolatedDatabase
```

The runner prepares an isolated PostgreSQL database,
generates credentials, applies migrations, seeds test
accounts, builds the application, starts the real API,
executes Chromium tests and cleans up its resources.

The browser test environment uses:

- PostgreSQL host port: 55442.
- Application HTTPS port: 7192.
- Chromium browser.
- One Playwright worker.
- Real API and persistent database storage.

Expected result: eight passing browser tests.

### Run a Single Browser Test

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass `
    -File backend/tests/Test-BrowserE2E.ps1 `
    -ConfirmIsolatedDatabase `
    -TestFilter "E2E-05"
```

### Browser Test Coverage

| ID     | Workflow                                   |
| ------ | ------------------------------------------ |
| E2E-01 | Guest protection and admin login           |
| E2E-02 | Sales role authorization                   |
| E2E-03 | Admin screen accessibility                 |
| E2E-04 | Customer CRUD and safe text rendering      |
| E2E-05 | Quotation lifecycle and monetary precision |
| E2E-06 | User management lifecycle                  |
| E2E-07 | Settings persistence and profile refresh   |
| E2E-08 | Logout and session invalidation            |

## 8. Browser Reports

```powershell
Set-Location frontend
npx playwright show-report
```

Reports and traces may contain sensitive test information.

Do not commit or publicly share raw authentication
state, cookies, traces or screenshots containing secrets.

## 9. Troubleshooting

### Port Already in Use

Identify the process using the required port.

Do not stop unrelated processes or remove unrelated
Docker containers.

### HTTPS Certificate Failure

Verify the development certificate is trusted.

Use the supported Node.js system certificate configuration.

Do not disable TLS certificate validation.

### Authentication Failure

Run the isolated browser test runner to ensure seeded
credentials and browser credentials are consistent.

Do not reuse credentials from a previous isolated run.

### PostgreSQL Startup

The test runner checks TCP readiness before applying
migrations to avoid the temporary initialization server.

## 10. Legacy Test Suites

Some earlier integration scripts target the development
API at https://localhost:7080.

They may create or modify records, archive customers,
change quotation statuses or trigger account lockout.

Review the corresponding module documentation before
running these scripts.

Use a disposable environment and respect their existing
confirmation and branch restrictions.

## 11. Final Repository Checks

```powershell
git diff --check
git status --short
```

Successful local testing does not replace independent
CI execution or production security verification.
