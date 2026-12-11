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

The following lists describe the intended MVP scope. Current functionality is tracked in Project Status; backend security, JWT and persistent storage are not implemented yet.

### Authentication & Authorization

- Secure user authentication.
- JWT-based authentication.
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

| Category | Technology |
|---|---|
| Frontend | React |
| Programming Language | TypeScript |
| Styling | Tailwind CSS |
| Backend | ASP.NET Core Web API |
| Backend Language | C# |
| ORM | Entity Framework Core |
| Database | PostgreSQL |
| Authentication | JWT |
| API Documentation | OpenAPI |
| Version Control | Git & GitHub |
| Build Tool | Vite |
| UI Components | shadcn/ui |
| Containerization | Docker |
| CI/CD | GitHub Actions |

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

| Directory | Description |
|---|---|
| frontend/ | React and TypeScript application |
| backend/ | ASP.NET Core Web API application |
| database/ | Database design, SQL scripts and seed data |
| docs/ | Project requirements and technical documentation |
| tests/ | Application and integration tests |

## Development Roadmap

- [x] Phase 1 — Project Planning & Requirements
- [x] Phase 2 — UI/UX Design
- [ ] Phase 3 — Frontend Development
- [ ] Phase 4 — Database Design & Modeling
- [ ] Phase 5 — Backend Development
- [ ] Phase 6 — Frontend–Backend Integration
- [ ] Phase 7 — Testing & Quality Assurance
- [ ] Phase 8 — Security Review
- [ ] Phase 9 — Deployment & Final Documentation

## Project Status

**Status:** In Development

**Current Phase:** Phase 3 — Frontend Engineering

**Project Type:** Full-Stack Software Development Internship

**Development Duration:** 20 Working Days

**Development Start Date:** November 24, 2026

This project is under active development. Features, architecture, and documentation will be progressively updated throughout the development lifecycle.

### Current implementation — Task 29 verification snapshot (11 December 2026)

- Customer module: mock service-backed listing, search, details, creation, editing and administrator archival are functional.
- Quotation module: shared service-backed list, details, customer history and creation are functional. Dynamic item forms use React Hook Form and Zod. Task 25 adds shared fixed-point TRY calculations, per-line half-up rounding, precision and amount limits. Task 26 activates normal draft updates and guarded status transitions through the existing mock service; non-normal design previews remain non-mutating.
- Dashboard: shared mock data, exact minor-unit KPIs, status distribution, current Istanbul date, dynamic 3/6 calendar-month trend and recent customer/quotation lists are implemented. Production aggregation and OD-07 approval remain future work.
- Account management: shared user store supports administrator list/create/edit/deactivate, live mock login and profile identity, and administrator company settings.
- Shared feedback: common loading, error, empty and retry UI; read lifecycle cleanup and safe error mapping; application and page error boundaries.
- Authentication: fictional development accounts, mock sessions and client-side route guards only. No production JWT, REST API or durable database is implemented.
- Task 24 is approved (98/100) and merged at `628f516da143ac15552cbbc2ddac174bd0976243`. Task 25 is approved (98/100) and merged at `090f7300d74e0024eed1c54edec8273d0f35f96d`. Task 26 is approved (98/100) and merged at `4c8fea9af32c77f14cf4677c4f7c75fc81d3c37b`. Task 27 is approved and merged via PR #26 at `30dc6084693859df743e1f842f0ca094ea374c93`. Task 28 is approved (97/100); implementation `bf638cb8559c8faf6094d3aa0799eb2514cc61dd` and verified documentation `fadd08f910ca31df31240c12a4993614015d034c` are on main. Task 29 implementation is on main at `65243573c8e150661a2f1cee7f80d4679da0680f`, locally verified and source-reviewed; final documentation verification is pending.
- Task-level progress: 29/70 implemented (41.43%); 28/70 fully approved and integrated (40%).
- Latest local verification: 198/198 automated tests, 11/11 developer-reported manual acceptance checks, 4/4 quality checks and successful production build. These are developer-supplied results, not independent CI or browser automation.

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

Start the development server:

```bash
npm run dev
```

Open the application in your browser:

http://localhost:5173

### Production Build

Create an optimized production build:

```bash
npm run build
```

The generated files will be available in the `frontend/dist/` directory.

### Preview

Preview the production build locally:

```bash
npm run preview
```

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
