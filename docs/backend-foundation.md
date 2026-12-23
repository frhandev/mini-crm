# Mini CRM — Backend Foundation

## 1. Overview

The Mini CRM backend uses ASP.NET Core Web API,
.NET 10, EF Core 10, PostgreSQL 17, and ASP.NET
Core Identity.

The implementation follows a simple layered
architecture and MVP-first development.

This phase implements the persistence foundation.
It does not implement production authentication,
business endpoints, or frontend API integration.

## 2. Architecture

The backend solution contains four projects:

| Project                | Responsibility                  |
| ---------------------- | ------------------------------- |
| MiniCrm.Domain         | Entities and enumerations       |
| MiniCrm.Application    | Application contracts and rules |
| MiniCrm.Infrastructure | EF Core, Identity persistence   |
| MiniCrm.Api            | HTTP controllers and startup    |

Dependencies:

- Domain has no project dependencies.
- Application references Domain.
- Infrastructure references Domain and Application.
- API references Application and Infrastructure.

No generic repository, MediatR, CQRS, or
microservices are used.

## 3. Technology

| Technology               | Version              |
| ------------------------ | -------------------- |
| .NET                     | 10                   |
| EF Core                  | 10.0.16              |
| EF Core Design           | 10.0.16              |
| Npgsql EF Core Provider  | 10.0.4               |
| ASP.NET Core Identity EF | 10.0.16 |
| PostgreSQL               | 17                   |
| dotnet-ef                | 10.0.16              |
| CSharpier                | 1.4.3                |
| OpenAPI                  | ASP.NET Core 10.0.11 |

The local .NET tools are defined in
`dotnet-tools.json`.

## 4. Domain Entities

### Customer

Properties:

- Id: Guid
- Name: string
- CompanyName: string
- Email: string
- Phone: string
- CreatedAt: DateTime
- IsArchived: bool
- Quotations: collection

Customer records are logically archived.

### Quotation

Properties:

- Id: Guid
- CustomerId: Guid
- Reference: string
- Status: QuotationStatus
- CreatedAt: DateTime
- Version: Guid
- Items: collection

Supported statuses:

- Draft
- Sent
- Accepted
- Rejected

Version is configured as an EF Core concurrency token.
Application services must later validate client versions
and rotate the token on successful mutations.

### QuotationItem

Properties:

- Id: Guid
- QuotationId: Guid
- Description: string
- Quantity: decimal
- UnitPrice: decimal
- Position: int

Line and quotation totals are derived.
They are not stored as independently editable columns.

### CompanySettings

Properties:

- Id: int
- CompanyName: string
- ContactEmail: string

The database permits only Id = 1.

This constraint does not automatically create
a company settings record.

### ApplicationUser

ApplicationUser extends IdentityUser<Guid>.

Additional fields:

- Name
- IsActive

Identity tables are provisioned for future
authentication and authorization implementation.

No production login, JWT, role enforcement, or
inactive-user enforcement is implemented yet.

## 5. EF Core Relationships

| Parent    | Child         | Delete Behavior |
| --------- | ------------- | --------------- |
| Customer  | Quotation     | Restrict        |
| Quotation | QuotationItem | Cascade         |

A customer may have multiple quotations.

A quotation may contain zero or multiple items.

Deleting a quotation item through database cascade
does not imply that public deletion endpoints exist.

## 6. Database Constraints

Customer:

- Name: varchar(100)
- CompanyName: varchar(150)
- Email: varchar(254)
- Phone: varchar(30)
- CreatedAt: timestamptz

Quotation:

- Reference: varchar(50), unique
- Status: varchar(20), constrained
- Version: uuid, concurrency token
- CreatedAt: timestamptz

QuotationItem:

- Description: varchar(500)
- Quantity: numeric(9,3)
- UnitPrice: numeric(11,2)
- Position: nonnegative integer
- Unique (QuotationId, Position)

CompanySettings:

- Id = 1
- CompanyName: varchar(150)
- ContactEmail: varchar(254)

Identity:

- Unique index on NormalizedEmail
- Additional Identity indexes and relationships
  are managed by the framework.

Database precision and check constraints do not
replace request validation in application services.

Business rules and transactions will be implemented
with the relevant backend modules.

See [Database Schema](database-schema.md).

## 7. Database Configuration

PostgreSQL is provided by Docker Compose.

Development settings:

| Parameter         | Value              |
| ----------------- | ------------------ |
| Database          | mini_crm           |
| Host              | localhost          |
| Host port         | 5434               |
| Container port    | 5432               |
| PostgreSQL image  | postgres:17-alpine |
| Persistent volume | postgres_data      |

Use:

    docker compose up -d --wait postgres

Local credentials are stored outside version control.

ASP.NET Core User Secrets supply:

    ConnectionStrings:DefaultConnection

The committed appsettings.json contains an
empty connection-string placeholder.

User Secrets are not encrypted and must not
be used as a production secret store.

Environment variable equivalent:

    ConnectionStrings__DefaultConnection

See [Database Setup](database-setup.md).

## 8. Backend Startup

From the repository root:

    dotnet restore backend/MiniCrm.slnx
    dotnet build backend/MiniCrm.slnx

Start the API:

    dotnet run --project backend/MiniCrm.Api `
      --launch-profile https `
      --urls "https://localhost:7080;http://localhost:5080"

Development URLs:

- https://localhost:7080/api/health
- https://localhost:7080/openapi/v1.json

The health endpoint verifies application liveness.
It does not verify database readiness.

The API requires a valid configured connection string
at startup.

## 9. Migrations

Initial migration:

    InitialBackendSchema

Generate it with:

    dotnet tool run dotnet-ef migrations add InitialBackendSchema `
      --project backend/MiniCrm.Infrastructure `
      --startup-project backend/MiniCrm.Api `
      --context ApplicationDbContext `
      --output-dir Persistence/Migrations

Apply it with:

    dotnet tool run dotnet-ef database update `
      --project backend/MiniCrm.Infrastructure `
      --startup-project backend/MiniCrm.Api `
      --context ApplicationDbContext

Migration files and the model snapshot are generated
by EF Core. Review the generated code before applying.

Do not delete or reset an existing database
as part of routine migration execution.

## 10. Verification

### Task 02.01

Developer-reported smoke testing:

- 7/7 checks passed.
- API startup and health endpoint verified.
- HTTP-to-HTTPS redirection verified.
- OpenAPI registration verified.
- Build errors: 0.
- Build warnings: 0.

### Task 02.02

Developer-reported local verification:

- NuGet package checks: 8/8.
- EF Core CLI checks: 5/5.
- User Secrets and configuration checks: 5/5.
- PostgreSQL and security checks: 8/8.
- Total: 26/26 passed.

These checks were completed before creation
of the EF Core application schema.

### Tasks 02.03-02.06

Developer-reported final verification:

- Release Build: passed.
- InitialBackendSchema migration: applied.
- Expected database tables: 12/12.
- PostgreSQL schema smoke tests: passed.
- EF Core pending model changes check: passed.
- Dependency vulnerability audit: passed.
- API health endpoint: HTTP 200.
- Git whitespace and secret-tracking checks: passed.

Migration:

- 20261223105601_InitialBackendSchema
- EF Core version: 10.0.16

Verification commands:

    dotnet build backend/MiniCrm.slnx -c Release

    powershell.exe -NoProfile `
      -ExecutionPolicy Bypass `
      -File backend/tests/Test-BackendFoundation.ps1

    dotnet tool run dotnet-ef migrations has-pending-model-changes `
      --project backend/MiniCrm.Infrastructure `
      --startup-project backend/MiniCrm.Api `
      --context ApplicationDbContext

    dotnet list backend/MiniCrm.slnx package `
      --vulnerable --include-transitive

The PostgreSQL smoke tests cover application and
Identity tables, migration history, unique indexes,
valid inserts, check constraints and foreign keys.

All SQL test data is rolled back.

Business rules, authorization and application-level
concurrency enforcement remain outside this phase.

## 11. Implementation Status

| Task                              | Status                             |
| --------------------------------- | ---------------------------------- |
| 02.01 — Solution Setup            | Completed                          |
| 02.02 — Packages and PostgreSQL   | Completed                          |
| 02.03 - Domain Entities | Completed |
| 02.04 - DbContext and Constraints | Completed |
| 02.05 - Migration and Connection | Completed |
| 02.06 - Testing and Documentation | Completed |


## 12. Known Limitations

- Authentication and JWT are not implemented.
- Authorization and roles are not enforced by API endpoints.
- Inactive-user policies are not yet enforced.
- Quotation mutation concurrency is not yet implemented.
- Quotation reference generation is not yet implemented.
- Business validation and monetary calculations
  are not yet implemented in backend services.
- The initial company settings record is not seeded.
- Frontend continues using mock data.
- Automated HTTP integration tests are not yet implemented.
- Outstanding decisions in database-schema.md
  remain subject to approval.

Next implementation phase: Package 03 — Authentication.
