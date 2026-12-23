
[CmdletBinding(SupportsShouldProcess = $true)]
param()

$ErrorActionPreference = "Stop"

$root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$encoding = [System.Text.UTF8Encoding]::new($false)
$documents = @{}

function Read-Document {
    param([string]$RelativePath)

    $path = Join-Path $root $RelativePath

    if (-not (Test-Path $path)) {
        throw "File not found: $RelativePath"
    }

    return [System.IO.File]::ReadAllText($path).Replace(
        "`r`n", "`n"
    )
}

function Replace-Required {
    param(
        [string]$Content,
        [string]$Pattern,
        [string]$Replacement
    )

    if (-not [regex]::IsMatch($Content, $Pattern)) {
        throw "Required section not found: $Pattern"
    }

    return [regex]::Replace(
        $Content,
        $Pattern,
        $Replacement
    )
}

# ==========================================
# 1. README
# ==========================================

$readme = Read-Document "README.md"

$readme = Replace-Required `
    -Content $readme `
    -Pattern '(?m)^\*\*Current Phase:\*\*.*$' `
    -Replacement '**Current Phase:** Backend Persistence Foundation Complete - Business APIs Pending'

$readme = $readme.Replace(
    "EF Core migrations and backend implementation remain pending.",
    "The backend persistence foundation is implemented. Authentication, business services, and frontend integration remain pending."
)

$readme = $readme.Replace(
    "- EF Core migrations and application tables remain pending.",
    "- The initial EF Core application and Identity schema is managed through migrations."
)

$readme = $readme.Replace(
    "backend security, JWT and persistent storage are not implemented yet.",
    "backend persistence is implemented; authentication, JWT and frontend API integration remain pending."
)

$readmeSection = @'
### Backend Foundation

- .NET 10 layered backend solution.
- EF Core 10, Npgsql and PostgreSQL 17.
- Customer, Quotation, QuotationItem and CompanySettings entities.
- ASP.NET Core Identity persistence schema.
- InitialBackendSchema migration.
- Relational constraints and database indexes.
- UUID concurrency token and UTC timestamps.
- Local database configuration through User Secrets.
- Rollback-only database schema smoke tests.
- Authentication and business APIs remain pending.

See [Backend Foundation](docs/backend-foundation.md).

'@

if ($readme -match '(?m)^### Backend Foundation\s*$') {
    $readme = [regex]::Replace(
        $readme,
        '(?ms)^### Backend Foundation\s*\n.*?(?=^#{1,3} |\z)',
        $readmeSection + "`n"
    )
}
else {
    $readme = Replace-Required `
        -Content $readme `
        -Pattern '(?m)^## Getting Started\s*$' `
        -Replacement ($readmeSection + "`n## Getting Started")
}

$documents["README.md"] = $readme

# ==========================================
# 2. CHANGELOG
# ==========================================

$changelog = Read-Document "CHANGELOG.md"

$unreleased = @'
## [Unreleased]

### Added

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

- PostgreSQL host port conflict by changing
  the published port from 5433 to 5434.

### Verification

- Database infrastructure checks: 9/9 passed.
- Container health and data persistence verified.
- Temporary test table removed successfully.
- InitialBackendSchema migration applied successfully.
- All 12 expected database tables verified.
- Migration history verified with EF Core 10.0.16.

### Pending

- Backend authentication and authorization.
- Business services and application-level validation.
- Quotation mutation concurrency enforcement.
- Frontend-Backend integration.

'@

$changelog = Replace-Required `
    -Content $changelog `
    -Pattern '(?ms)^## \[Unreleased\].*?(?=^## \[|\z)' `
    -Replacement ($unreleased + "`n")

$documents["CHANGELOG.md"] = $changelog

# ==========================================
# 3. DATABASE SCHEMA
# ==========================================

$schema = Read-Document "docs/database-schema.md"

$schemaStatus = @'
## 13. Implementation Status

The initial physical database schema is implemented
through EF Core Code First migrations in Package 02.

Migration:

- 20261223105601_InitialBackendSchema
- EF Core version: 10.0.16

The migration was applied successfully to the
local PostgreSQL development database.

All 12 expected tables were verified:

- Four business tables.
- Seven ASP.NET Core Identity tables.
- One EF Core migration history table.

Database relationships, indexes and check constraints
are defined in ApplicationDbContext.

Application-level validation, authorization,
transactional business rules and performance
verification remain pending.

Outstanding business decisions remain subject
to stakeholder approval.

'@

$schema = Replace-Required `
    -Content $schema `
    -Pattern '(?ms)^## 13\. Implementation Status.*?(?=^## |\z)' `
    -Replacement ($schemaStatus + "`n")

$documents["docs/database-schema.md"] = $schema

# ==========================================
# 4. DATABASE DESIGN
# ==========================================

$design = Read-Document "docs/database-design.md"

$design = $design.Replace(
    "Database migrations and constraint enforcement`nwill be implemented during backend development.",
    "The initial database migration and relational constraints`nare implemented in Package 02. Application-level business`nrules remain pending."
)

$documents["docs/database-design.md"] = $design

# ==========================================
# 5. WRITE DOCUMENTS
# ==========================================

foreach ($relativePath in ($documents.Keys | Sort-Object)) {

    $path = Join-Path $root $relativePath

    $original = [System.IO.File]::ReadAllText($path)
    $updated = $documents[$relativePath].TrimEnd() + "`n"

    if ($original.Contains("`r`n")) {
        $updated = $updated.Replace("`n", "`r`n")
    }

    if ($original -ceq $updated) {
        Write-Host "UNCHANGED: $relativePath" `
            -ForegroundColor DarkGray

        continue
    }

    if ($PSCmdlet.ShouldProcess($relativePath, "Update documentation")) {

        [System.IO.File]::WriteAllText(
            $path,
            $updated,
            $encoding
        )

        Write-Host "UPDATED: $relativePath" `
            -ForegroundColor Green
    }
}

Write-Host ""
Write-Host "Documentation processing completed." `
    -ForegroundColor Green
