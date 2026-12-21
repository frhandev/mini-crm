# Backend Foundation

## Overview

The Mini CRM backend is built using ASP.NET Core
Web API and .NET 10 LTS.

The backend follows a simple layered architecture
focused on maintainability, separation of concerns,
and MVP delivery.

## Technology Stack

| Technology              | Version              |
| ----------------------- | -------------------- |
| .NET                    | 10 LTS               |
| .NET SDK                | 10.0.400             |
| ASP.NET Core            | 10                   |
| Entity Framework Core   | 10.0.16              |
| Npgsql EF Core Provider | 10.0.4               |
| PostgreSQL              | 17                   |
| Language                | C#                   |
| API Style               | REST API Controllers |
| API Documentation       | OpenAPI              |
| Solution Format         | SLNX                 |
| Database Environment    | Docker Compose       |

## Project Structure

    backend/
    ├── MiniCrm.slnx
    ├── MiniCrm.Api/
    ├── MiniCrm.Application/
    ├── MiniCrm.Domain/
    └── MiniCrm.Infrastructure/

## Layer Responsibilities

### Domain

Contains business entities and enumerations.

### Application

Contains DTOs, service contracts, and application rules.

### Infrastructure

Contains persistence, EF Core, Identity, and
database-dependent service implementations.

### API

Contains controllers, HTTP configuration,
dependency injection, and application startup.

## Project Dependencies

| Project        | Direct Dependencies         |
| -------------- | --------------------------- |
| Domain         | None                        |
| Application    | Domain                      |
| Infrastructure | Domain, Application         |
| API            | Application, Infrastructure |

Circular dependencies are not allowed.

## Architecture Decisions

- Use a simple layered architecture.
- Use ASP.NET Core controllers.
- Use manual DTO mapping.
- Use EF Core directly in persistence-dependent services.
- Avoid generic repositories and unnecessary abstractions.
- Avoid CQRS, MediatR, and microservices for the MVP.
- Keep OpenAPI available in the Development environment.
- Use explicitly versioned NuGet dependencies.
- Use local .NET tools for reproducible tooling.
- Keep database credentials outside version control.

## NuGet Packages

### MiniCrm.Infrastructure

| Package                                  | Version |
| ---------------------------------------- | ------- |
| Microsoft.EntityFrameworkCore            | 10.0.16 |
| Microsoft.EntityFrameworkCore.Relational | 10.0.16 |
| Npgsql.EntityFrameworkCore.PostgreSQL    | 10.0.4  |

### MiniCrm.Api

| Package                              | Version |
| ------------------------------------ | ------- |
| Microsoft.AspNetCore.OpenApi         | 10.0.11 |
| Microsoft.EntityFrameworkCore.Design | 10.0.16 |

Domain and Application have no additional
external package dependencies at this stage.

## Local Development Tools

| Tool      | Version |
| --------- | ------- |
| CSharpier | 1.4.3   |
| dotnet-ef | 10.0.16 |

The local tool manifest is maintained at:

    dotnet-tools.json

Restore tools from the repository root:

    dotnet tool restore --tool-manifest ./dotnet-tools.json

Verify the EF Core CLI:

    dotnet tool run dotnet-ef --version

## PostgreSQL Configuration

PostgreSQL runs through Docker Compose.

| Setting        | Value              |
| -------------- | ------------------ |
| Docker Image   | postgres:17-alpine |
| Host           | localhost          |
| Host Port      | 5434               |
| Container Port | 5432               |
| Database       | mini_crm           |
| Username       | mini_crm_dev       |
| Password       | Local secret       |
| Volume         | postgres_data      |

Start PostgreSQL from the repository root:

    docker compose up -d postgres

Check the container status:

    docker compose ps

See [Database Setup](database-setup.md)
for database provisioning instructions.

## Connection String Configuration

The application configuration key is:

    ConnectionStrings:DefaultConnection

The committed appsettings.json contains
an empty connection string placeholder.

Development credentials are stored using
ASP.NET Core User Secrets.

Connection string format:

    Host=localhost;
    Port=5434;
    Database=mini_crm;
    Username=mini_crm_dev;
    Password=<LOCAL_PASSWORD>;

Initialize User Secrets if required:

    dotnet user-secrets init --project backend/MiniCrm.Api

Configure the connection string locally using
the PostgreSQL credentials from the root .env file.

Do not commit actual database credentials.

## Security Configuration

- The root .env file is excluded from Git.
- Actual database credentials are stored outside the repository.
- UserSecretsId is safe to commit.
- User Secrets are intended for local development.
- User Secrets are not encrypted.
- Production secrets must use environment variables
  or an appropriate secret management mechanism.
- Do not print or log connection strings.
- PostgreSQL is bound to the local loopback interface.
- NuGet dependencies are checked for known vulnerabilities.

For environment-based configuration, use:

    ConnectionStrings__DefaultConnection

## Local Development

Run the following commands from the backend directory.

    dotnet restore MiniCrm.slnx
    dotnet build MiniCrm.slnx
    dotnet dev-certs https --trust

Start the API using PowerShell:

    dotnet run --project MiniCrm.Api `
        --launch-profile https `
        --urls "https://localhost:7080;http://localhost:5080"

### Development URLs

| Resource  | URL                                    |
| --------- | -------------------------------------- |
| HTTPS API | https://localhost:7080                 |
| HTTP API  | http://localhost:5080                  |
| Health    | https://localhost:7080/api/health      |
| OpenAPI   | https://localhost:7080/openapi/v1.json |

## Health Endpoint

Method: GET

Path: /api/health

Success status: 200 OK

Response:

    {
        "status": "healthy"
    }

This endpoint confirms application liveness.
It does not verify database connectivity or readiness.

## Task 02.01 — Solution and Project Setup

### Completed Work

- Created the backend solution.
- Created four backend projects.
- Configured project references.
- Removed default template files.
- Configured controller routing and OpenAPI.
- Configured HTTPS redirection.
- Implemented the health endpoint.
- Verified build and application startup.

### Verification Results

| ID     | Test                                  | Result |
| ------ | ------------------------------------- | ------ |
| API-01 | Solution build                        | PASSED |
| API-02 | Application startup                   | PASSED |
| API-03 | Health response                       | PASSED |
| API-04 | HTTP 200 response                     | PASSED |
| API-05 | OpenAPI registration                  | PASSED |
| API-06 | Removed template endpoint returns 404 | PASSED |
| API-07 | HTTP to HTTPS redirection returns 307 | PASSED |

Summary:

- Manual smoke checks: 7/7 passed.
- Build errors: 0.
- Build warnings: 0.

## Task 02.02 — Packages and PostgreSQL Configuration

### Completed Work

- Installed EF Core packages.
- Installed the Npgsql PostgreSQL provider.
- Installed EF Core Design tooling.
- Configured the local dotnet-ef tool.
- Preserved the existing CSharpier tool.
- Initialized ASP.NET Core User Secrets.
- Configured the database connection string locally.
- Verified PostgreSQL container health.
- Verified PostgreSQL SQL execution.
- Verified host port accessibility.
- Verified that no application tables exist yet.
- Verified dependency and secret protection checks.
- Verified Release Build.

### Verification Summary

| Verification Group        | Passed | Total |
| ------------------------- | -----: | ----: |
| NuGet Packages            |      8 |     8 |
| EF Core CLI               |      5 |     5 |
| Configuration and Secrets |      5 |     5 |
| PostgreSQL and Security   |      8 |     8 |
| Total                     |     26 |    26 |

### Database and Security Verification

| ID       | Test                                        | Result |
| -------- | ------------------------------------------- | ------ |
| DB-01    | PostgreSQL container healthy                | PASSED |
| DB-02    | PostgreSQL accepting connections            | PASSED |
| DB-03    | SQL query executed successfully             | PASSED |
| DB-04    | Host port 5434 accessible                   | PASSED |
| DB-05    | No application tables in the default schema | PASSED |
| SEC-01   | Credentials and generated files excluded    | PASSED |
| SEC-02   | Known dependency vulnerability audit        | PASSED |
| BUILD-01 | Release Build                               | PASSED |

### Final Results

- Manual verification checks: 26/26 passed.
- Build errors: 0.
- Build warnings: 0.
- Known vulnerable packages detected: 0.
- Application tables in the default schema: 0.
- PostgreSQL container: Healthy.
- Database credentials: Configured locally.

Results are based on local developer verification.

The database checks verify PostgreSQL availability
and configuration prerequisites.

Actual ASP.NET Core database connectivity through
EF Core has not yet been verified.

## Implementation Status

| Task                                          | Status    |
| --------------------------------------------- | --------- |
| 02.01 — Solution and Project Setup            | Completed |
| 02.02 — Packages and PostgreSQL Configuration | Completed |
| 02.03 — Domain Entities                       | Pending   |
| 02.04 — DbContext and Entity Configuration    | Pending   |
| 02.05 — Migrations and Database Connection    | Pending   |
| 02.06 — Final Verification and Documentation  | Pending   |

## Current Limitations

- Domain entities are not implemented.
- ApplicationDbContext is not implemented.
- EF Core database connectivity is not verified yet.
- Database migrations have not been created.
- Authentication and authorization are not implemented.
- Automated backend tests are not implemented.

These items will be addressed in subsequent tasks.
