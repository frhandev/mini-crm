# Mini CRM

A full-stack Customer Relationship Management application
developed as part of a 20-working-day Full-Stack Software
Development Internship.

## Project Overview

Mini CRM provides customer management, sales quotation
management, dashboard analytics, user administration,
and company settings through a centralized web application.

The application uses a Turkish user interface and
English technical documentation.

## Core Features

### Authentication and Authorization

- ASP.NET Core Identity cookie authentication.
- Administrator and sales employee roles.
- Server-side authorization.
- CSRF protection.
- Session expiration and invalidation.

### Customer Management

- Customer listing, searching, filtering, and pagination.
- Customer creation and editing.
- Customer details and quotation history.
- Administrator-only customer archival.
- Persistent PostgreSQL storage.
- Conditional updates using ETag and If-Match.

### Quotation Management

- Quotation creation and editing.
- Dynamic quotation items.
- Fixed-point monetary calculations.
- Draft, Sent, Accepted, and Rejected statuses.
- Validated quotation lifecycle transitions.
- Persistent PostgreSQL storage.

### Dashboard

- Customer and quotation statistics.
- Quotation status distribution.
- Sales quotation values.
- Monthly quotation trends.
- Recent customer and quotation activity.

### Account Management

- Administrator-only user management.
- User creation, editing, and deactivation.
- Identity password policy enforcement.
- Administrator protection rules.
- Persistent company settings.
- Authenticated account profile refresh.

## Technology Stack

| Category          | Technology                                     |
| ----------------- | ---------------------------------------------- |
| Frontend          | React and TypeScript                           |
| Styling           | Tailwind CSS and shadcn/ui                     |
| Backend           | ASP.NET Core Web API (.NET 10)                 |
| ORM               | Entity Framework Core                          |
| Database          | PostgreSQL 17                                  |
| Authentication    | ASP.NET Core Identity Cookies                  |
| API Documentation | OpenAPI                                        |
| Build Tool        | Vite                                           |
| Testing           | Node.js Test Runner and PowerShell             |
| Infrastructure    | Docker Compose                                 |
| Version Control   | Git and GitHub                                 |
| Testing           | Node.js Test Runner, PowerShell and Playwright |

## Project Structure

```text
mini-crm/
├── frontend/
├── backend/
├── database/
├── docs/
├── tests/
├── .gitignore
└── README.md
```

| Directory | Purpose                                     |
| --------- | ------------------------------------------- |
| frontend  | React application                           |
| backend   | ASP.NET Core solution and integration tests |
| database  | Database design and setup resources         |
| docs      | Technical documentation                     |
| tests     | Project verification resources              |

## Development Roadmap

| Package | Description                 | Status                          |
| ------- | --------------------------- | ------------------------------- |
| 01      | Database Foundation         | Completed                       |
| 02      | Backend Foundation          | Completed                       |
| 03      | Authentication              | Completed                       |
| 04      | Customer Management         | Completed                       |
| 05      | Backend Quotations          | Completed                       |
| 06      | Accounts and Lifecycle      | Completed                       |
| 07      | Frontend Quotations         | Completed                       |
| 08      | Dashboard                   | Completed                       |
| 09      | Users, Settings and Profile | Implemented; final verification |
| 10      | Testing and Security        | Planned                         |
| 11      | Docker and Release          | Planned                         |
| 12      | Final Documentation         | Planned                         |
| 09      | Users, Settings and Profile | Completed                       |
| 10      | Testing and Security        | Completed                       |

## Project Status

The core business modules are integrated with the
ASP.NET Core API and PostgreSQL.

The functional MVP includes customer management,
quotation management, dashboard analytics, user
administration, company settings and account profiles.

Package 10 introduces security hardening, runtime
API response validation, isolated integration testing
and Chromium browser end-to-end testing.

The latest verified frontend regression baseline
contains 378 passing tests.

All eight browser end-to-end tests passed against
the real application and an isolated PostgreSQL database.

Security hardening and local verification have been
completed within the current MVP scope.

Production deployment and final release documentation
remain pending.

The historical frontend-only v0.1.0 milestone is
available in the repository releases.

## Getting Started

### Prerequisites

- .NET 10 SDK
- Node.js compatible with the installed Vite version
- npm
- Docker Desktop with Docker Compose
- Git
- PowerShell 5.1 or later

### Clone the Repository

```powershell
git clone https://github.com/frhandev/mini-crm.git
Set-Location mini-crm
```

### Configure the Database

Follow the [Database Setup Guide](docs/database-setup.md)
to configure the local environment and backend
connection string.

Start PostgreSQL:

```powershell
docker compose up -d --wait
docker compose ps
```

Default development database configuration:

- Host: 127.0.0.1
- Port: 5434
- Database: mini_crm
- Username: mini_crm_dev

Database credentials must remain in local configuration.

Never commit passwords, secrets, or environment files
containing sensitive values.

### Apply Database Migrations

After configuring the connection string:

```powershell
dotnet ef database update `
    --project backend/MiniCrm.Infrastructure `
    --startup-project backend/MiniCrm.Api
```

Development accounts must be provisioned using the
explicit development seeding procedure described in
[Authentication](docs/authentication.md).

### Build the Frontend

```powershell
Set-Location frontend
npm ci
npm run build
Set-Location ..
```

### Run the Backend

```powershell
dotnet dev-certs https --trust

dotnet run --project backend/MiniCrm.Api `
    --launch-profile https
```

Open:

https://localhost:7080/login

The ASP.NET Core Development environment serves the
built frontend using the same HTTPS origin as the API.

### Frontend Development

With the backend running, open another terminal:

```powershell
Set-Location frontend
npm run dev
```

The development frontend communicates with the
real API through the configured Vite proxy.

### Mock Preview

For frontend demonstration and development only:

```powershell
Set-Location frontend
npm run dev -- --mode mock
```

Mock mode does not provide real server authentication
or persistent PostgreSQL storage.

Normal application mode does not fall back to mock data.

## Verification

### Backend

From the repository root:

```powershell
dotnet build backend/MiniCrm.slnx --configuration Release
```

### Frontend

```powershell
Set-Location frontend
npm test
npm run lint
npm run format:check
npm run build
```

### Integration Tests

See the relevant module documentation for backend
integration test commands and database isolation
requirements.

## Documentation

### Project and Architecture

- [Requirements](docs/requirements.md)
- [API Contracts](docs/api-contracts.md)
- [Frontend Architecture](docs/frontend-architecture.md)
- [Backend Foundation](docs/backend-foundation.md)
- [Frontend README](frontend/README.md)
- [Changelog](CHANGELOG.md)

### Database

- [Database Design](docs/database-design.md)
- [Database Schema](docs/database-schema.md)
- [Database Setup](docs/database-setup.md)

### Authentication

- [Authentication](docs/authentication.md)
- [Mock Authentication](docs/mock-authentication.md)

### Customers

- [Customer Service](docs/customer-service.md)

### Quotations

- [Quotation Service](docs/quotation-service.md)
- [Quotation Details](docs/quotation-details.md)
- [Quotation Creation](docs/quotation-creation.md)
- [Quotation Items](docs/quotation-items.md)
- [Quotation Money](docs/quotation-money.md)
- [Quotation Mutations](docs/quotation-mutations.md)
- [Quotation Lifecycle](docs/quotation-lifecycle.md)

### Dashboard and Accounts

- [Dashboard Integration](docs/dashboard-integration.md)
- [Account Management](docs/account-management.md)
- [Real Account Management Integration](docs/account-management-integration.md)
- [Shared Error Handling](docs/shared-error-handling.md)

### Testing and Security

- [Testing Guide](docs/testing-guide.md)
- [Security Baseline](docs/security-baseline.md)
- [Security Review](docs/security-review.md)

### Releases

- [Frontend Release Documentation](docs/frontend-release.md)
- [GitHub Releases](https://github.com/frhandev/mini-crm/releases)

## Security and Deployment Status

The application implements server-side authorization,
cookie authentication, antiforgery validation,
input validation and database constraints.

Security hardening and regression testing have been
performed within the current MVP scope.

Production deployment readiness remains subject to
the Docker and Release package and final release
verification.

Development settings and mock authentication must
not be used as production security controls.

See the Security Review for verification results,
known limitations and remaining deployment requirements.
