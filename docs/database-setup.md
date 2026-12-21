# Mini CRM — Database Setup

## 1. Overview

Mini CRM uses PostgreSQL 17 for relational persistence.

The development database runs in Docker Compose.
Application tables will be created using EF Core
Code First migrations during backend development.

## 2. Prerequisites

- Docker Desktop
- Docker Compose v2
- Git
- PowerShell

## 3. Database Configuration

| Property       | Value              |
| -------------- | ------------------ |
| Image          | postgres:17-alpine |
| Database       | mini_crm           |
| Username       | mini_crm_dev       |
| Host           | 127.0.0.1          |
| Host port      | 5434               |
| Container port | 5432               |
| Volume         | postgres_data      |

The database port is bound to localhost only.

## 4. Environment Variables

Create a local `.env` file in the repository root
using `.env.example` as the configuration template.

Generate a strong random password using PowerShell:

```powershell
if (Test-Path .env) {
    throw ".env already exists. Do not overwrite it."
}

$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()

try {
    $rng.GetBytes($bytes)
}
finally {
    $rng.Dispose()
}

$password = [Convert]::ToBase64String($bytes)

@"
POSTGRES_DB=mini_crm
POSTGRES_USER=mini_crm_dev
POSTGRES_PASSWORD=$password
"@ | Set-Content -Path .env -Encoding ascii

Remove-Variable password, bytes
```

Never commit the `.env` file.

The `.env.example` file must not contain real secrets.

## 5. Start PostgreSQL

Run from the repository root:

```powershell
docker compose up -d --wait
docker compose ps
```

Expected container status:

    Up (healthy)

Verify the published port:

```powershell
docker compose port postgres 5432
```

Expected output:

    127.0.0.1:5434

## 6. Verify Database Connectivity

```powershell
docker compose exec -T postgres psql `
    -U mini_crm_dev `
    -d mini_crm `
    -v ON_ERROR_STOP=1 `
    -c "SELECT current_database(), current_user;"
```

Expected database and user:

    mini_crm | mini_crm_dev

This command verifies database connectivity inside
the container. Host-side application connectivity
will be verified during backend integration.

## 7. Stop and Restart

Stop the database without deleting its data:

```powershell
docker compose down
```

Restart:

```powershell
docker compose up -d --wait
```

The named volume preserves database files when
the container is removed and recreated.

WARNING: `docker compose down -v` deletes the
database volume and its stored data.

## 8. Troubleshooting

### Host Port Conflict

The original host port 5433 was already allocated.

The issue was resolved by changing the host
port to 5434 while retaining the internal
PostgreSQL port 5432.

Current mapping:

    127.0.0.1:5434:5432

Check running containers:

```powershell
docker ps
```

Check host port usage:

```powershell
Get-NetTCPConnection -LocalPort 5434 `
    -ErrorAction SilentlyContinue
```

### Environment Variable Changes

PostgreSQL initialization variables are applied
when a new database volume is initialized.

Changing POSTGRES_PASSWORD in `.env` does not
automatically change an existing database password.

Existing credentials must be updated explicitly.

## 9. Verification Results

| ID     | Verification           | Result |
| ------ | ---------------------- | ------ |
| DB-M01 | Compose configuration  | Passed |
| DB-M02 | Container startup      | Passed |
| DB-M03 | Container health check | Passed |
| DB-M04 | Host port mapping      | Passed |
| DB-M05 | Database connectivity  | Passed |
| DB-M06 | Test data insertion    | Passed |
| DB-M07 | Container recreation   | Passed |
| DB-M08 | Data persistence       | Passed |
| DB-M09 | Test table cleanup     | Passed |

Total: 9 passed, 0 failed in the final
infrastructure verification run.

The original port conflict was resolved before
the successful final run.

Data persistence was verified by inserting a
test record, removing and recreating the
container, and retrieving the same record.

The temporary persistence_test table was
successfully removed after verification.

Results are based on developer-provided
PowerShell output.

## 10. Security and Implementation Boundary

- Localhost-only database port publishing.
- Randomly generated database password.
- Local secrets excluded from Git.
- No credentials committed in the environment template.
- Persistent named Docker volume.
- PostgreSQL readiness health check.

This setup is intended for local development.

Production database hardening, application
authorization, backup procedures, migrations,
business constraints and application connectivity
are not verified by these infrastructure tests.

## 11. Related Documentation

- [Database Design](database-design.md)
- [Database Schema](database-schema.md)
- [API Contracts](api-contracts.md)
- [Requirements](requirements.md)
