# Mini CRM

A full-stack Customer Relationship Management (CRM) application developed as part of a 20-working-day Full-Stack Software Development Internship.

## Project Overview

Mini CRM is a web-based customer and quotation management system designed for small and medium-sized businesses.

The application enables users to manage customer information, create sales quotations, track quotation statuses, and monitor key business metrics through a centralized dashboard.

The project aims to deliver a secure, maintainable, and production-oriented application using modern web development technologies and software engineering practices.

## Project Objectives

- Centralize customer information and management.
- Simplify the sales quotation management process.
- Improve quotation tracking and sales visibility.
- Develop a secure and maintainable full-stack application.
- Implement RESTful API architecture and relational database modeling.
- Apply professional software development practices.
- Deliver a tested and deployable application.

## Core Features

The following lists describe the intended MVP scope. Current functionality is tracked in Project Status; backend persistence and real authentication are implemented; business API integration remains pending.

### Authentication & Authorization

- Secure user authentication.
- ASP.NET Core Identity cookie authentication.
- Role-based access control.
- Protected application routes.

### Customer Management

- Create, view, update, and manage customers.
- Search and filter customers.
- View detailed customer information.
- View customer quotation history.

### Quotation Management

- Create and manage customer quotations.
- Add and manage quotation items.
- Automatically calculate quotation totals.
- Search and filter quotations.
- Track quotation statuses:
  - Draft
  - Sent
  - Accepted
  - Rejected

### Dashboard

- Total number of customers.
- Total number of quotations.
- Quotation status distribution.
- Total quotation value.
- Sales overview.

### System Features

- Responsive user interface.
- Form and input validation.
- Centralized error handling.
- RESTful API integration.
- Secure data management.

## Technology Stack

The stack includes both implemented frontend technologies and planned backend, database, authentication, containerization and CI/CD technologies. See Project Status for the implementation boundary.

| Category             | Technology                    |
| -------------------- | ----------------------------- |
| Frontend             | React                         |
| Programming Language | TypeScript                    |
| Styling              | Tailwind CSS                  |
| Backend              | ASP.NET Core Web API          |
| Backend Language     | C#                            |
| ORM                  | Entity Framework Core         |
| Database             | PostgreSQL                    |
| Authentication       | ASP.NET Core Identity Cookies |
| API Documentation    | OpenAPI                       |
| Version Control      | Git & GitHub                  |
| Build Tool           | Vite                          |
| UI Components        | shadcn/ui                     |
| Containerization     | Docker                        |
| CI/CD                | GitHub Actions                |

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

| Directory | Description                                      |
| --------- | ------------------------------------------------ |
| frontend/ | React and TypeScript application                 |
| backend/  | ASP.NET Core Web API application                 |
| database/ | Database design, SQL scripts and seed data       |
| docs/     | Project requirements and technical documentation |
| tests/    | Application and integration tests                |

## Development Roadmap

- [x] Phase 1 — Project Planning & Requirements
- [x] Phase 2 — UI/UX Design
- [x] Phase 3 — Frontend Development
- [x] Phase 4 — Database Design & Modeling
- [ ] Phase 5 — Backend Development
- [ ] Phase 6 — Frontend–Backend Integration
- [ ] Phase 7 — Testing & Quality Assurance
- [ ] Phase 8 — Security Review
- [ ] Phase 9 — Deployment & Final Documentation

## Project Status

**Status:** In Development

**Current Phase:** Authentication Foundation - Business APIs Pending

**Project Type:** Full-Stack Software Development Internship

**Development Duration:** 20 Working Days

**Development Start Date:** November 24, 2026

This project is under active development. Features, architecture, and documentation will be progressively updated throughout the development lifecycle.

### Frontend implementation — v0.1.0

- Customer module: mock service-backed listing, search, details, creation, editing and administrator archival are functional.
- Quotation module: shared service-backed list, details, customer history and creation are functional. Dynamic item forms use React Hook Form and Zod. Task 25 adds shared fixed-point TRY calculations, per-line half-up rounding, precision and amount limits. Task 26 activates normal draft updates and guarded status transitions through the existing mock service; non-normal design previews remain non-mutating.
- Dashboard: shared mock data, exact minor-unit KPIs, status distribution, current Istanbul date, dynamic 3/6 calendar-month trend and recent customer/quotation lists are implemented. Production aggregation and OD-07 approval remain future work.
- Mock account management: shared user store supports administrator list/create/edit/deactivate, live mock login and profile identity, and administrator company settings.
- Shared feedback: common loading, error, empty and retry UI; read lifecycle cleanup and safe error mapping; application and page error boundaries.
- Authentication: real Identity cookie sessions and React authentication context are implemented. Business API integration remains pending. Mock authentication is retained in explicit development preview mode.
- Task 24 is approved (98/100) and merged at `628f516da143ac15552cbbc2ddac174bd0976243`. Task 25 is approved (98/100) and merged at `090f7300d74e0024eed1c54edec8273d0f35f96d`. Task 26 is approved (98/100) and merged at `4c8fea9af32c77f14cf4677c4f7c75fc81d3c37b`. Task 27 is approved and merged via PR #26 at `30dc6084693859df743e1f842f0ca094ea374c93`. Task 28 is approved (97/100); implementation `bf638cb8559c8faf6094d3aa0799eb2514cc61dd` and verified documentation `fadd08f910ca31df31240c12a4993614015d034c` are on main. Task 29 was finally approved (97/100), with implementation `65243573c8e150661a2f1cee7f80d4679da0680f` and all ten documentation files verified on main at `16faf41ca946a6f9a83a69c8c33823e4fe8f7da4`; no additional merge was required.
- Frontend milestone: v0.1.0 has been published.
  See the [GitHub Release](https://github.com/frhandev/mini-crm/releases/tag/v0.1.0).
- Task-level progress: 30/70 original tasks implemented.
  Frontend implementation is complete.
  Database foundation is complete.
  The backend persistence foundation is implemented. Authentication is implemented; business services and business API integration remain pending.
- Historical frontend milestone verification: 210/210 automated tests, 15/15 developer-reported manual acceptance checks, 4/4 quality checks, successful production build and passing bundle budget. These are developer-supplied results, not independent CI or browser automation.

- Performance: initial JavaScript 428.05 kB (28.96% smaller than Task 29); 11/11 deferred feature modules.

### Database Foundation

- PostgreSQL 17 development infrastructure is operational.
- Docker Compose manages the database container.
- Database access is bound to localhost port 5434.
- Database files persist in a named Docker volume.
- Logical database design and physical schema specification
  are documented.
- Infrastructure verification: 9/9 checks passed.
- The initial EF Core application and Identity schema is managed through migrations.

### Documentation

- [Frontend README](frontend/README.md)
- [Requirements](docs/requirements.md)
- [API Contracts](docs/api-contracts.md)
- [Frontend Architecture](docs/frontend-architecture.md)
- [Quotation Service](docs/quotation-service.md)
- [Quotation Details — Task 22](docs/quotation-details.md)
- [Quotation Creation — Task 23](docs/quotation-creation.md)
- [Dynamic Quotation Items — Task 24](docs/quotation-items.md)
- [Monetary Calculations & Validation — Task 25](docs/quotation-money.md)
- [Edit Draft & Status Transitions — Task 26](docs/quotation-mutations.md)
- [Dashboard Integration — Task 27](docs/dashboard-integration.md)
- [Account Management — Task 28](docs/account-management.md)
- [Shared Loading & Error Handling — Task 29](docs/shared-error-handling.md)
- [Mock Authentication](docs/mock-authentication.md)
- [Frontend Release — Task 30](docs/frontend-release.md)
- [Changelog](CHANGELOG.md)
- [Database Design](docs/database-design.md)
- [Database Schema](docs/database-schema.md)
- [Database Setup](docs/database-setup.md)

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
- Authentication is implemented in Package 03. Business APIs remain pending.

See [Backend Foundation](docs/backend-foundation.md).

## Getting Started

The following instructions describe how to install and run the Mini CRM frontend locally.

### Prerequisites

Ensure that the following tools are installed:

- Node.js (compatible with the project's Vite version)
- npm
- Git

### Installation

Clone the repository:

```bash
git clone https://github.com/frhandev/mini-crm.git
cd mini-crm
```

Navigate to the frontend directory and install dependencies:

```bash
cd frontend
npm ci
```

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

### Linting

Run ESLint to identify code quality issues:

```bash
npm run lint
```

### Formatting

Format the source code using Prettier:

```bash
npm run format
```

### Formatting Check

Check code formatting without modifying files:

```bash
npm run format:check
```

## Database Development Setup

Install Docker Desktop with Docker Compose support.

Follow the [Database Setup Guide](docs/database-setup.md)
to generate the local environment configuration.

Start PostgreSQL from the repository root:

```powershell
docker compose up -d --wait
docker compose ps
```

Development database connection:

- Host: 127.0.0.1
- Port: 5434
- Database: mini_crm
- Username: mini_crm_dev

The password is stored in the local `.env` file.

Never commit database credentials.

Authentication uses the real API.

The [Customer API](docs/api-contracts.md#4-customer-endpoints)
supports PostgreSQL-backed customer management.

## Authentication Foundation

See [Authentication and Authorization](docs/authentication.md).

For real local authentication, build the frontend and run
the ASP.NET Core API on https://localhost:7080.

Run `npm run dev -- --mode mock` only for the legacy
frontend demonstration mode.

<!-- PACKAGE-04.03-START -->

## Customer Management Integration

Customer management is connected to the PostgreSQL-backed
ASP.NET Core Customer API in normal application mode.

### Supported Operations

- Customer listing with search, filtering, sorting and pagination.
- Customer detail retrieval.
- Customer creation and editing.
- Administrator-only customer archival.
- Persistent customer storage in PostgreSQL.

### Security

- Same-origin cookie authentication.
- Server-side role-based authorization.
- CSRF protection for write operations.
- ETag and If-Match conditional updates.
- Stale update rejection with HTTP 412.
- Missing precondition handling with HTTP 428.
- Session expiration handling for customer HTTP 401 responses.
- Explicit selection of editable request fields.

### Application Modes

Normal application mode uses the real Customer API.

Explicit development mock mode remains available:

```powershell
cd frontend
npm run dev -- --mode mock
```

Mock mode retains the original customer and quotation fixtures.

The backend persists quotations and supports status transitions.
The React quotation store still uses memory in real mode until Package 07.
See [Quotation lifecycle](docs/quotation-lifecycle.md).

### Frontend Verification

```powershell
cd frontend
npm test
npm run lint
npm run format:check
npm run build
```

<!-- PACKAGE-04.03-END -->

<!-- PACKAGE-04.04-START -->

## Customer Management - Final Verification

The customer management module is implemented and locally
verified against the real ASP.NET Core API and PostgreSQL.

### Completed functionality

- Customer listing, search, filtering, sorting and pagination.
- Customer details and persistent customer creation.
- Conditional customer updates using ETag and If-Match.
- Administrator-only customer archival.
- Cookie authentication and server-side authorization.
- CSRF protection for all customer write operations.
- Session-expiration handling during CSRF acquisition.
- Explicit development mock mode.

### Verification

The developer reported successful completion of the frontend,
backend, authentication and browser regression checks.

See [Customer Service](docs/customer-service.md)
for implementation details, verification results and
accepted MVP limitations.

Final repository review and merge approval remain separate steps.

<!-- PACKAGE-04.04-END -->
