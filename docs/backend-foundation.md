# Backend Foundation

## Overview

The Mini CRM backend is built using ASP.NET Core
Web API and .NET 10 LTS.

The backend follows a simple layered architecture
focused on maintainability, separation of concerns,
and MVP delivery.

## Technology Stack

| Technology        | Version / Description |
| ----------------- | --------------------- |
| .NET              | 10 LTS                |
| .NET SDK          | 10.0.400              |
| ASP.NET Core      | 10                    |
| Language          | C#                    |
| API Style         | REST API Controllers  |
| API Documentation | OpenAPI               |
| Solution Format   | SLNX                  |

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

The results are based on local developer verification.

## Implementation Status

| Task                                          | Status    |
| --------------------------------------------- | --------- |
| 02.01 — Solution and Project Setup            | Completed |
| 02.02 — Packages and PostgreSQL Configuration | Pending   |
| 02.03 — Domain Entities                       | Pending   |
| 02.04 — DbContext and Entity Configuration    | Pending   |
| 02.05 — Migrations and Database Connection    | Pending   |
| 02.06 — Final Verification and Documentation  | Pending   |

## Current Limitations

- EF Core packages are not installed yet.
- Database connectivity is not configured.
- Application entities are not implemented.
- Authentication and authorization are not implemented.
- Automated backend tests are not implemented.

These items will be addressed in subsequent tasks.
