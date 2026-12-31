# Local Production Deployment

## 1. Overview

Mini CRM supports a containerized local production
deployment using Docker Compose.

The React frontend and ASP.NET Core backend are
served from a single application container.
PostgreSQL runs in a separate container.

This deployment is intended for local verification,
internship evaluation and release testing.

Public cloud deployment is documented separately in
[Cloud Deployment Plan](cloud-deployment-plan.md).

## 2. Prerequisites

- Docker Desktop with Docker Compose 2.24.4 or later
- .NET 10 SDK
- PowerShell 5.1 or later
- Git
- Available local HTTPS port 8443

Run all commands from the repository root.

## 3. Environment Configuration

Create the production environment file:

```powershell
if (-not (Test-Path .env.production)) {
    Copy-Item .env.production.example .env.production
}
else {
    Write-Host "Existing production configuration preserved."
}
```

Configure the following values:

- POSTGRES_PASSWORD
- HTTPS_CERT_PASSWORD

Use a unique, randomly generated alphanumeric
database password of at least 32 characters.

Never commit the populated environment file.

## 4. HTTPS Certificate

Create the certificate directory and trust the
local development certificate:

```powershell
New-Item -ItemType Directory -Path certs -Force

dotnet dev-certs https --trust
```

Export the certificate:

```powershell
$certificatePassword = Read-Host "Certificate password"

dotnet dev-certs https `
    --export-path ./certs/mini-crm.pfx `
    --password $certificatePassword

Remove-Variable certificatePassword
```

Use the same certificate password in
.env.production.

The local certificate is not suitable for public
internet deployment. Its password may be visible
to local process inspection during export.

## 5. Build the Application

```powershell
docker compose --env-file .env.production `
    -f docker-compose.prod.yml config --quiet

docker compose --env-file .env.production `
    -f docker-compose.prod.yml build app
```

The application image is tagged mini-crm:1.0.0.

## 6. Start PostgreSQL

```powershell
docker compose --env-file .env.production `
    -f docker-compose.prod.yml up -d --wait db
```

The database is not published to the host network.

## 7. Initialize the Database

The initialization command applies database
migrations and provisions the first administrator
when no accounts exist.

Run the following interactively:

```powershell
$env:Bootstrap__AdminName = Read-Host "Admin name"
$env:Bootstrap__AdminEmail = Read-Host "Admin email"

$securePassword = Read-Host "Admin password" -AsSecureString

$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR(
    $securePassword
)

try {
    $env:Bootstrap__AdminPassword = `
        [Runtime.InteropServices.Marshal]::PtrToStringBSTR(
            $passwordPointer
        )

    docker compose --env-file .env.production `
        -f docker-compose.prod.yml `
        run --rm --no-deps `
        -e Bootstrap__AdminName `
        -e Bootstrap__AdminEmail `
        -e Bootstrap__AdminPassword `
        app --initialize-database=true

    if ($LASTEXITCODE -ne 0) {
        throw "Database initialization failed."
    }
}
finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR(
        $passwordPointer
    )

    Remove-Item Env:Bootstrap__AdminName `
        -ErrorAction SilentlyContinue

    Remove-Item Env:Bootstrap__AdminEmail `
        -ErrorAction SilentlyContinue

    Remove-Item Env:Bootstrap__AdminPassword `
        -ErrorAction SilentlyContinue

    Remove-Variable securePassword
}
```

The administrator password must satisfy the
configured Identity password policy.

Subsequent initialization can be performed without
bootstrap credentials:

```powershell
docker compose --env-file .env.production `
    -f docker-compose.prod.yml `
    run --rm --no-deps app --initialize-database=true
```

Existing accounts are preserved.

Do not execute concurrent initialization commands.

## 8. Start the Application

```powershell
docker compose --env-file .env.production `
    -f docker-compose.prod.yml up -d app

docker compose --env-file .env.production `
    -f docker-compose.prod.yml ps
```

Open:

https://localhost:8443/login

Sign in using the administrator account created
during initialization.

## 9. Health Verification

```powershell
curl.exe --fail --silent --show-error `
    https://localhost:8443/api/health
```

Expected response:

```json
{ "status": "healthy" }
```

This endpoint confirms application availability.
Authenticated API checks are required to verify
database-backed functionality.

## 10. Persistent Storage

The production deployment uses two named volumes:

- postgres_data: application and Identity data
- protection_keys: encrypted Data Protection keys

The Compose project name is mini-crm-prod.

The application runs as a non-root user.
Data Protection keys are encrypted using the
configured certificate.

Preserve both volumes and the certificate to
maintain data and session continuity.

Persistent volumes do not replace database backups.

## 11. Stop the Application

```powershell
docker compose --env-file .env.production `
    -f docker-compose.prod.yml stop
```

To remove containers while retaining volumes:

```powershell
docker compose --env-file .env.production `
    -f docker-compose.prod.yml down
```

Do not use down --volumes on an environment
containing data that must be preserved.

## 12. Deployment Verification

Build the current application image before testing.

Run the isolated deployment integration suite:

```powershell
powershell.exe -NoProfile `
    -ExecutionPolicy Bypass `
    -File ./backend/tests/Test-Deployment.ps1 `
    -ConfirmIsolatedDatabase
```

The test suite creates a temporary Compose project
with a separate database and persistent volumes.

The isolated application uses HTTPS port 18443.

The test project is removed after execution.
The existing production environment is preserved.

The verified deployment baseline includes:

- 15 deployment integration tests
- 10 manual browser smoke checks
- Trusted HTTPS
- Non-root application execution
- Authentication and antiforgery enforcement
- Session persistence after application recreation
- Database persistence after container recreation
- Development seeding rejection

## 13. Troubleshooting

Inspect application logs:

```powershell
docker compose --env-file .env.production `
    -f docker-compose.prod.yml logs --tail 100 app
```

Inspect database logs:

```powershell
docker compose --env-file .env.production `
    -f docker-compose.prod.yml logs --tail 100 db
```

Verify certificate trust, certificate password,
database credentials and port availability.

A missing Kerberos library warning was observed
during local verification. PostgreSQL password
authentication remained functional.

Do not publish logs containing sensitive values.

## 14. Known Limitations

- Local HTTPS certificate only.
- Docker environment values are accessible to
  authorized Docker administrators.
- PostgreSQL uses a private container network.
- Database backup and restore procedures are not
  automated.
- Certificate rotation requires additional planning.
- Full production browser E2E automation is
  outside the current local verification scope.
- Container image digests are not pinned.

Public deployment requires additional configuration
and security verification.

See [Cloud Deployment Plan](cloud-deployment-plan.md).
