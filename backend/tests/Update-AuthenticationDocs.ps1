[CmdletBinding(SupportsShouldProcess = $true)]
param()

$ErrorActionPreference = "Stop"

$root = (Resolve-Path (
    Join-Path $PSScriptRoot "../.."
)).Path

$utf8 = New-Object System.Text.UTF8Encoding($false)

function Update-Document {
    param(
        [string]$RelativePath,
        [hashtable]$Replacements = @{},
        [string]$Addition = "",
        [string]$Notice = ""
    )

    $path = Join-Path $root $RelativePath

    $content = [System.IO.File]::ReadAllText($path)

    $content = $content -replace "`r+`n", "`n"

    foreach ($old in $Replacements.Keys) {
        $new = $Replacements[$old]

        if ($content.Contains($old)) {
            $content = $content.Replace($old, $new)
        }
        elseif (-not $content.Contains($new)) {
            throw "Expected text missing in $RelativePath"
        }
    }

    if (
        $Notice -and
        -not $content.Contains($Notice.Trim())
    ) {
        $firstNewline = $content.IndexOf("`n")

        if ($firstNewline -lt 0) {
            throw "Document heading missing: $RelativePath"
        }

        $content = $content.Insert(
            $firstNewline + 1,
            "`n$($Notice.Trim())`n"
        )
    }

    if (
        $Addition -and
        -not $content.Contains($Addition.Trim())
    ) {
        $content =
            $content.TrimEnd() +
            "`n`n" +
            $Addition.Trim() +
            "`n"
    }

    if ($PSCmdlet.ShouldProcess(
        $RelativePath,
        "Update authentication documentation"
    )) {
        [System.IO.File]::WriteAllText(
            $path,
            $content,
            $utf8
        )
    }
}

Update-Document "README.md" -Replacements @{
    "backend persistence is implemented; authentication, JWT and frontend API integration remain pending." =
        "backend persistence and real authentication are implemented; business API integration remains pending."

    "- JWT-based authentication." =
        "- ASP.NET Core Identity cookie authentication."

    "| Authentication       | JWT                   |" =
        "| Authentication       | ASP.NET Core Identity Cookies |"

    "Backend Persistence Foundation Complete - Business APIs Pending" =
        "Authentication Foundation - Business APIs Pending"

    "Authentication: fictional development accounts, mock sessions and client-side route guards only. Backend persistence is implemented. Production JWT authentication and frontend integration with business APIs remain pending." =
        "Authentication: real Identity cookie sessions and React authentication context are implemented. Business API integration remains pending. Mock authentication is retained in explicit development preview mode."

    "Authentication, business services, and frontend integration remain pending." =
        "Authentication is implemented; business services and business API integration remain pending."

    "- Authentication and business APIs remain pending." =
        "- Authentication is implemented in Package 03. Business APIs remain pending."
} -Addition @'
## Authentication Foundation

See [Authentication and Authorization](docs/authentication.md).

For real local authentication, build the frontend and run
the ASP.NET Core API on https://localhost:7080.

Run `npm run dev -- --mode mock` only for the legacy
frontend demonstration mode.
'@

Update-Document "docs/requirements.md" -Replacements @{
    "| OD-01 | JWT and session management | Define token transport, storage, expiration, refresh, and server-side logout/revocation behavior. |" =
        "| OD-01 | Browser session management | Package 03 selects secure Identity cookies, an eight-hour expiration, CSRF protection and security-stamp revocation for the MVP. Deployment key management remains pending. |"
}

Update-Document "docs/api-contracts.md" -Replacements @{
    "- JWT-based authentication is planned. Bearer authentication is used illustratively in the examples; token transport, storage, refresh, expiration, and logout/revocation behavior remain subject to OD-01." =
        "- Package 03 uses secure HttpOnly Identity cookies and CSRF tokens for unsafe requests."

    "Deleting a JWT on the client does not by itself invalidate an already issued token. The server-side termination mechanism must be resolved under OD-01 before implementation." =
        "Logout changes the user's security stamp and clears the authentication cookie. Existing sessions are rejected on subsequent authenticated requests."
} -Addition @'
## Package 03 Authentication Contract

The browser sends the Identity authentication cookie.

GET /api/auth/csrf returns a JSON object containing token.

Unsafe controller requests send X-CSRF-TOKEN.

POST /api/auth/login accepts email and password.

Login and GET /api/auth/me return id, name, email,
admin and active.

POST /api/auth/logout returns 204 on success.

Missing or invalid CSRF validation returns 400.
Rate-limited login requests return 429.

See [Authentication](authentication.md).
'@

Update-Document "docs/backend-foundation.md" -Notice @'
> Historical Package 02 foundation document. Package 03
> extends the persistence foundation with real authentication.
> See [Authentication](authentication.md) for current behavior.
'@

Update-Document "docs/mock-authentication.md" -Notice @'
> This document describes the historical mock implementation.
> Package 03 provides real authentication. Mock authentication
> remains available only in explicit Vite development mock mode.
> See [Authentication](authentication.md).
'@

Update-Document "docs/account-management.md" -Notice @'
> Historical frontend mock account management documentation.
> Real authentication is implemented in Package 03.
> Real account management and company settings integration
> remain deferred to Package 09.
'@

Update-Document "docs/frontend-architecture.md" -Notice @'
> Package 03 introduces a real authentication provider.
> The mock authentication architecture described below is
> preserved for explicit development preview mode.
> See [Authentication](authentication.md).
'@

Update-Document "docs/database-schema.md" -Addition @'
## Package 03 Authentication

The existing Identity schema is reused without a new
migration. Development account seeding and active account
validation are described in [Authentication](authentication.md).
Production account administration remains deferred.
'@

Update-Document "CHANGELOG.md" -Replacements @{
    "- Backend authentication and authorization." =
        "- Business-module authorization and production account administration."
} -Addition @'
## Package 03 — Authentication

- ASP.NET Core Identity cookie authentication.
- HTTP login, logout and current user endpoints.
- Administrator and Sales Employee roles.
- CSRF protection, login rate limiting and account lockout.
- Security-stamp session revocation.
- Development-only account provisioning.
- Real React authentication integration.
- Explicit development mock authentication mode.
- Authentication verification script and documentation.

Verification results are recorded after local execution.
'@

Write-Host "Authentication documentation processing completed."