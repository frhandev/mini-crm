# Mini CRM

A full-stack Customer Relationship Management application
developed as part of a 20-working-day Full-Stack Software
Development Internship.

## Project Overview

Mini CRM provides customer management, sales quotation
management, dashboard analytics, user administration
and company settings through a centralized web application.

The application uses a Turkish user interface and
English technical documentation.

## Application Preview

![Mini CRM Dashboard](docs/screenshots/02-dashboard.png)

For additional application screenshots and
usage instructions, see the
[Turkish User Guide](docs/user-guide.md).

## Core Features

### Authentication and Authorization

- ASP.NET Core Identity cookie authentication.
- Administrator and sales employee roles.
- Server-side authorization.
- CSRF protection.
- Session expiration and invalidation.

### Customer Management

- Customer listing, searching, filtering and pagination.
- Customer creation and editing.
- Customer details and quotation history.
- Administrator-only customer archival.
- Persistent PostgreSQL storage.
- Conditional updates using ETag and If-Match.

### Quotation Management

- Quotation creation and editing.
- Dynamic quotation items.
- Fixed-point monetary calculations.
- Draft, Sent, Accepted and Rejected statuses.
- Validated quotation lifecycle transitions.
- Version-protected conditional updates.
- Persistent PostgreSQL storage.

### Dashboard

- Customer and quotation statistics.
- Quotation status distribution.
- Sales quotation values.
- Monthly quotation trends.
- Recent customer and quotation activity.

### Account Management

- Administrator-only user management.
- User creation, editing and deactivation.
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
| ORM               | Entity Framework Core 10                       |
| Database          | PostgreSQL 17                                  |
| Authentication    | ASP.NET Core Identity Cookies                  |
| API Documentation | OpenAPI                                        |
| Build Tool        | Vite                                           |
| Testing           | Node.js Test Runner, PowerShell and Playwright |
| Infrastructure    | Docker and Docker Compose                      |
| Version Control   | Git and GitHub                                 |

## Architecture

The React frontend communicates with the ASP.NET Core
API through a same-origin deployment.

The backend uses a layered solution with Domain,
Application, Infrastructure and API projects.

In local production mode, ASP.NET Core serves the
compiled frontend and API from a single container.

PostgreSQL runs in a separate container with persistent
storage and no published database port.

## Project Structure

```text
mini-crm/
├── frontend/
├── backend/
├── database/
├── docs/
├── tests/
├── Dockerfile
├── docker-compose.yml
├── docker-compose.prod.yml
├── .env.example
├── .env.production.example
├── CHANGELOG.md
└── README.md
```

| Directory | Purpose                                     |
| --------- | ------------------------------------------- |
| frontend  | React application                           |
| backend   | ASP.NET Core solution and integration tests |
| database  | Database design and setup resources         |
| docs      | Technical and user documentation            |
| tests     | Project verification resources              |

## Development Roadmap

| Package | Description                    | Status    |
| ------- | ------------------------------ | --------- |
| 01      | Database Foundation            | Completed |
| 02      | Backend Foundation             | Completed |
| 03      | Authentication                 | Completed |
| 04      | Customer Management            | Completed |
| 05      | Backend Quotations             | Completed |
| 06      | Accounts and Lifecycle         | Completed |
| 07      | Frontend Quotations            | Completed |
| 08      | Dashboard                      | Completed |
| 09      | Users, Settings and Profile    | Completed |
| 10      | Testing and Security           | Completed |
| 11      | Docker and Release             | Completed |
| 12      | Final Documentation            | Completed |
| 13      | Cloud Deployment and Live Demo | Planned   |

## Project Status

The functional MVP is complete and integrated with
the ASP.NET Core API and PostgreSQL.

Security hardening, local container deployment,
database initialization and persistence verification
have been completed within the current MVP scope.

Technical documentation, the Turkish user guide
and application screenshots have been prepared.

The recorded test baselines include:

| Test Suite                      | Result  |
| ------------------------------- | ------- |
| Frontend Regression             | 378/378 |
| Backend Security                | 30/30   |
| User Management                 | 25/25   |
| Company Settings                | 20/20   |
| Chromium Browser E2E            | 8/8     |
| Deployment Integration          | 15/15   |
| Total Automated Tests           | 476/476 |
| Production Browser Smoke Checks | 10/10   |

These results represent recorded verification across
development milestones rather than a single
release-day test run.

The browser E2E suite uses an isolated development
environment with the real API and PostgreSQL.

The deployment integration suite verifies an isolated
production Docker environment.

Public cloud deployment remains planned for Package 13.

## Local Production Deployment

For the complete containerized setup, see:

[Local Production Deployment Guide](docs/deployment-guide.md)

The deployment includes:

- Multi-stage Docker application image.
- Non-root application execution.
- HTTPS with a trusted local certificate.
- Explicit database initialization.
- Persistent PostgreSQL storage.
- Encrypted persistent Data Protection keys.

Local application URL:

https://localhost:8443/login

## Development Setup

### Prerequisites

- .NET 10 SDK
- EF Core CLI compatible with EF Core 10
- Node.js 24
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

Never commit passwords, secrets or environment files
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

### Integration and Browser Tests

See the [Testing Guide](docs/testing-guide.md)
for test commands, prerequisites and database
isolation requirements.

### Deployment Tests

Build the current production image and run:

```powershell
powershell.exe -NoProfile `
    -ExecutionPolicy Bypass `
    -File ./backend/tests/Test-Deployment.ps1 `
    -ConfirmIsolatedDatabase
```

See the [Deployment Guide](docs/deployment-guide.md)
for configuration and verification requirements.

## Cloud Deployment

The planned public demonstration URL is:

https://crm.mferhan.com

The approved hosting architecture uses:

- Render Free for the Docker application.
- Neon Free for managed PostgreSQL.
- Managed HTTPS and a custom domain.
- Synthetic demonstration data.
- Restricted public demonstration accounts.

The target recurring hosting cost is USD 0,
excluding the existing domain registration.

Cloud deployment has not yet been completed.

See [Cloud Deployment Plan](docs/cloud-deployment-plan.md).

## Documentation

For the complete documentation index, see
[Mini CRM Documentation](docs/README.md).

### User Documentation

- [Turkish User Guide](docs/user-guide.md)
- [Application Screenshots](docs/screenshots/)

### Project and Architecture

- [Requirements](docs/requirements.md)
- [System Architecture](docs/system-architecture.md)
- [Engineering Decisions](docs/engineering-decisions.md)
- [API Reference](docs/api-reference.md)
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

### Deployment and Releases

- [Local Production Deployment](docs/deployment-guide.md)
- [Cloud Deployment Plan](docs/cloud-deployment-plan.md)
- [Frontend Release Documentation](docs/frontend-release.md)
- [GitHub Releases](https://github.com/frhandev/mini-crm/releases)

## Security and Deployment Status

The application implements server-side authorization,
cookie authentication, antiforgery validation,
input validation and database constraints.

Security hardening and local production verification
have been performed within the current MVP scope.

Local production verification does not establish
public internet deployment readiness.

Development settings and mock authentication must
not be used as production security controls.

See the [Security Review](docs/security-review.md)
and [Deployment Guide](docs/deployment-guide.md)
for verification results and known limitations.
