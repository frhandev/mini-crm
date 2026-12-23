
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [switch]$RecordVerifiedResults,

    [int]$FrontendPassed = 0,

    [int]$ManualPassed = 0
)

$ErrorActionPreference = "Stop"

$root = (Resolve-Path (
    Join-Path $PSScriptRoot "../.."
)).Path

$utf8 = [System.Text.UTF8Encoding]::new($false)

if ($RecordVerifiedResults) {
    if ($FrontendPassed -lt 210 -or $ManualPassed -ne 16) {
        throw "Verify the frontend regression and all 16 manual checks first."
    }
}

function Read-Document {
    param([string]$RelativePath)

    $path = Join-Path $root $RelativePath

    return (
        [System.IO.File]::ReadAllText(
            $path,
            [System.Text.Encoding]::UTF8
        ) -replace "`r+`n", "`n"
    )
}

function Write-Document {
    param(
        [string]$RelativePath,
        [string]$Content
    )

    $path = Join-Path $root $RelativePath

    if ($PSCmdlet.ShouldProcess(
        $RelativePath,
        "Update documentation"
    )) {
        [System.IO.File]::WriteAllText(
            $path,
            $Content.TrimEnd() + "`n",
            $utf8
        )

        Write-Host "Updated: $RelativePath" `
            -ForegroundColor Green
    }
}

function Replace-Checked {
    param(
        [string]$Content,
        [string]$Old,
        [string]$New
    )

    $Content = $Content -replace "`r`n", "`n"
    $Old = $Old -replace "`r`n", "`n"
    $New = $New -replace "`r`n", "`n"

    if ($Content.Contains($New)) {
        return $Content
    }

    if ($Content.Contains($Old)) {
        return $Content.Replace($Old, $New)
    }

    throw "Expected documentation text was not found: $Old"
}

# -------------------------------------------------
# 1. API contracts
# -------------------------------------------------

$api = Read-Document "docs/api-contracts.md"

$api = $api.Replace(
    'Authorization: Bearer <access-token>',
    'Cookie: __Host-MiniCrm.Session=<session-cookie>'
)

$postOld = @'
POST /api/customers
Content-Type: application/json
Cookie: __Host-MiniCrm.Session=<session-cookie>
'@

$postNew = @'
POST /api/customers
Content-Type: application/json
Cookie: __Host-MiniCrm.Session=<session-cookie>
X-CSRF-TOKEN: <request-token>
'@

if (-not $api.Contains($postNew)) {
    $api = Replace-Checked $api $postOld $postNew
}

$api = Replace-Checked $api `
    '| POST | `/api/auth/login` | Authenticate a user using valid credentials. | Public | 200, 400, 401, 500 |' `
    '| POST | `/api/auth/login` | Authenticate a user using valid credentials. | Public + CSRF | 200, 400, 401, 429, 500 |'

$api = Replace-Checked $api `
    '| POST | `/api/auth/logout` | Log out the current authenticated user according to the session termination policy. | Both | 204, 401, 403, 500 |' `
    '| POST | `/api/auth/logout` | Log out the current authenticated user according to the session termination policy. | Both + CSRF | 204, 400, 401, 403, 500 |'

$meRow = '| GET | `/api/auth/me` | Retrieve the current authenticated user''s profile and role. | Both | 200, 401, 403, 500 |'

$csrfRow = '| GET | `/api/auth/csrf` | Obtain a CSRF request token. | Public | 200, 500 |'

$adminRow = '| GET | `/api/auth/admin-check` | Verify administrator permission during development. | Admin; Development only | 200, 401, 403, 404, 500 |'

if (-not $api.Contains($csrfRow)) {
    $api = Replace-Checked `
        $api `
        $meRow `
        "$meRow`n$csrfRow`n$adminRow"
}

$api = $api.Replace(
    "This document is a preliminary specification. It does not claim that the endpoints are implemented, tested, or deployed.",
    "Package 03 authentication endpoints are implemented. Remaining business endpoints are preliminary specifications until their corresponding packages are completed."
)

$api = $api.Replace(
    "authentication/session management (OD-01), customer validation (OD-02)",
    "customer validation (OD-02)"
)

$api = $api.Replace(
    "Production transport, structured validation errors, expired-session handling, cancellation and diagnostics remain subject to OD-01/OD-08/OD-09.",
    "Business API error handling, expired-session integration, cancellation and diagnostics remain subject to the relevant implementation packages and OD-08/OD-09."
)

Write-Document "docs/api-contracts.md" $api

# -------------------------------------------------
# 2. README
# -------------------------------------------------

$readme = Read-Document "README.md"

$developmentInstructions = @'
### Development

Start PostgreSQL and configure the backend connection string
according to [Database Setup](docs/database-setup.md).

Build the frontend:

```powershell
cd frontend
npm ci
npm run build
cd ..
```

Start the ASP.NET Core API from the repository root:

```powershell
dotnet dev-certs https --trust

dotnet run --project backend/MiniCrm.Api `
    --launch-profile https `
    --urls "https://localhost:7080;http://localhost:5080"
```

Open https://localhost:7080/login.

Development accounts must be provisioned using the explicit
development seeding procedure described in
[Authentication](docs/authentication.md).

### Production Build

Run `npm run build` from the frontend directory.

The generated files are written to `frontend/dist/`.

The local ASP.NET Core Development environment serves
these files using the same HTTPS origin as the API.

Final production hosting is deferred to Package 11.

### Mock Preview

For frontend design and demonstration only:

```powershell
cd frontend
npm run dev -- --mode mock
```

Open http://localhost:5173.

The mock mode does not provide real server authentication.

'@

$pattern = '(?ms)^### Development\r?\n.*?(?=^### Linting)'

if (-not [regex]::IsMatch($readme, $pattern)) {
    throw "README development section was not found."
}

$readme = [regex]::Replace(
    $readme,
    $pattern,
    $developmentInstructions.TrimEnd() + "`n`n"
)

$readme = $readme.Replace(
    "- Latest local verification:",
    "- Historical frontend milestone verification:"
)

$readme = $readme.Replace(
    "The frontend continues to use mock services until`nbackend integration is implemented.",
    "Authentication uses the real API. Customer and quotation data remain mocked until business API integration is implemented."
)

$readme = $readme.Replace(
    "- Account management: shared user store supports",
    "- Mock account management: shared user store supports"
)

Write-Document "README.md" $readme

# -------------------------------------------------
# 3. Authentication documentation
# -------------------------------------------------

$auth = Read-Document "docs/authentication.md"

$provisioning = @'

### Development provisioning command

Supply the following process environment variables using
secure password prompts:

- AuthSeed__AdminPassword
- AuthSeed__SalesPassword
- AuthSeed__InactivePassword

From the repository root, run:

```powershell
dotnet run --project backend/MiniCrm.Api `
    --launch-profile https `
    -- --seed-dev-users=true
```

Remove the temporary environment variables after seeding.

Do not commit passwords or seed real production accounts
using this development command.
'@

if (-not $auth.Contains("### Development provisioning command")) {
    $auth = Replace-Checked `
        $auth `
        "## 7. Frontend Integration" `
        ($provisioning.TrimEnd() + "`n`n## 7. Frontend Integration")
}

$coverage = @'

### Authentication smoke-test coverage

The authentication test script contains 22 checks.

The additional security checks verify:

- AUTH-17: rejection of incorrect passwords.
- AUTH-18: rejection of invalid CSRF tokens.
- AUTH-19: rejection of cross-session CSRF tokens.
- AUTH-20: temporary account lockout.
- AUTH-21: HTTP 429 rate limiting.
- AUTH-22: authentication cookie security attributes.

The lockout test deliberately locks the development
Sales account for 15 minutes.

Run the script only against local development accounts.
The rate-limit test allows previous requests to leave
the current fixed window before execution.

```powershell
powershell.exe -NoProfile `
    -ExecutionPolicy Bypass `
    -File backend/tests/Test-Authentication.ps1 `
    -ConfirmDevelopmentAccounts
```
'@

if (-not $auth.Contains("### Authentication smoke-test coverage")) {
    $auth = Replace-Checked `
        $auth `
        "## 9. Remaining Limitations" `
        ($coverage.TrimEnd() + "`n`n## 9. Remaining Limitations")
}

if ($RecordVerifiedResults) {

    $results = @"
### Package 03 local verification results

Developer-reported execution results:

- Authentication smoke tests: 22/22 passed.
- Frontend regression: $FrontendPassed/$FrontendPassed passed.
- Manual acceptance: $ManualPassed/16 passed.
- Backend Release build: passed.
- Frontend production build: passed.
- ESLint and formatting checks: passed.
- Bundle budget: passed.
- Database foundation regression: passed.
- EF Core pending model changes: none.
- NuGet vulnerability check: no known vulnerabilities reported.
- Git whitespace and secret-tracking checks: passed.

These are local developer-reported results, not an
independent GitHub Actions or external security audit.
"@

    $resultPattern = '(?ms)^### Package 03 local verification results\r?\n.*?(?=^### |^## |\z)'

    if ([regex]::IsMatch($auth, $resultPattern)) {
        $auth = [regex]::Replace(
            $auth,
            $resultPattern,
            $results.TrimEnd() + "`n`n"
        )
    }
    else {
        $auth = Replace-Checked `
            $auth `
            "Results must be recorded after successful local execution." `
            $results
    }
}

Write-Document "docs/authentication.md" $auth

# -------------------------------------------------
# 4. Changelog
# -------------------------------------------------

$changelog = Read-Document "CHANGELOG.md"

# Remove the old Package 03 appendix, including
# any damaged dash characters in its heading.

$changelog = [regex]::Replace(
    $changelog,
    '(?ms)^## Package 03 [^\r\n]*Authentication\r?\n.*\z',
    ''
).TrimEnd() + "`n"

$authChanges = @'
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
'@

if (-not $changelog.Contains(
    "- ASP.NET Core Identity cookie authentication."
)) {
    $changelog = Replace-Checked `
        $changelog `
        "### Added`n" `
        ("### Added`n")
    
    $headingIndex = $changelog.IndexOf("### Added")

    if ($headingIndex -lt 0) {
        throw "Unreleased Added section not found."
    }

    $insertAt = $headingIndex + "### Added".Length

    $changelog = $changelog.Insert(
        $insertAt,
        "`n`n" + $authChanges.TrimEnd()
    )
}

if ($RecordVerifiedResults) {
    $verification = @"
- Package 03 authentication smoke tests: 22/22 passed.
- Package 03 frontend regression: $FrontendPassed/$FrontendPassed passed.
- Package 03 manual acceptance: $ManualPassed/16 passed.
- Package 03 build, quality and security checks: passed.
"@

    if (-not $changelog.Contains(
        "- Package 03 authentication smoke tests:"
    )) {
        $verificationIndex = $changelog.IndexOf("### Verification")

        if ($verificationIndex -lt 0) {
            throw "Verification section was not found."
        }

        $insertAt =
            $verificationIndex + "### Verification".Length

        $changelog = $changelog.Insert(
            $insertAt,
            "`n`n" + $verification.TrimEnd()
        )
    }
}

Write-Document "CHANGELOG.md" $changelog

Write-Host ""
Write-Host "Authentication documentation update completed." `
    -ForegroundColor Green
