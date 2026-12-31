# System Architecture

## 1. Overview

Mini CRM is a full-stack Customer Relationship
Management application designed for small businesses.

The system supports customer management, sales
quotations, dashboard analytics, user administration
and company settings.

The application follows a layered backend architecture
and a feature-oriented frontend structure.

## 2. System Context

```mermaid
flowchart LR
    Admin[Administrator] --> Browser
    Sales[Sales Employee] --> Browser
    Browser -->|HTTPS| App[Mini CRM Application]
    App -->|EF Core / Npgsql| DB[(PostgreSQL)]
```

## 3. Application Architecture

```mermaid
flowchart TB
    Browser[Web Browser]

    subgraph Application Container
        UI[React Frontend]
        API[ASP.NET Core API]
        Auth[Identity and Authorization]
        Services[Application Services]
        EF[EF Core Persistence]

        UI -->|Same-origin API requests| API
        API --> Auth
        API --> Services
        Services --> EF
    end

    Browser -->|HTTPS| UI
    EF --> DB[(PostgreSQL 17)]
```

The production frontend and backend are hosted
within a single application container.

This design avoids unnecessary cross-origin
configuration and additional reverse proxy services
in the local deployment.

## 4. Backend Architecture

The backend consists of four projects:

| Project                | Responsibility                                    |
| ---------------------- | ------------------------------------------------- |
| MiniCrm.Domain         | Domain entities and business concepts             |
| MiniCrm.Application    | Application contracts and validation              |
| MiniCrm.Infrastructure | Persistence, Identity and service implementations |
| MiniCrm.Api            | HTTP endpoints, middleware and configuration      |

The API layer exposes HTTP endpoints and delegates
business operations to application services.

Infrastructure services use Entity Framework Core
to interact with PostgreSQL.

The project does not introduce unnecessary generic
repositories, message brokers or microservices.

## 5. Frontend Architecture

The frontend uses React, TypeScript and Vite.

Its responsibilities include:

- Feature-oriented user interfaces.
- Authentication state management.
- API communication.
- Runtime response validation.
- Form validation.
- Loading, empty and error states.
- Role-based navigation.
- Responsive presentation.

Real mode communicates with the backend API.

Mock mode is available only for development
and frontend demonstration.

Mock mode is not a production fallback.

## 6. Authentication Flow

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as ASP.NET Core API
    participant I as ASP.NET Core Identity
    participant D as PostgreSQL

    B->>A: GET /api/auth/csrf
    A-->>B: CSRF token and cookie
    B->>A: POST /api/auth/login
    A->>I: Validate credentials
    I->>D: Read account and roles
    D-->>I: Account information
    I-->>A: Authentication result
    A-->>B: Secure session cookie
    B->>A: GET /api/auth/me
    A-->>B: Current authenticated user
```

Authentication uses ASP.NET Core Identity
and secure HTTP-only cookies.

Unsafe HTTP requests require antiforgery validation.

Authorization is enforced by the backend rather
than relying on frontend navigation restrictions.

## 7. Authorization Model

| Capability                | Administrator | Sales Employee |
| ------------------------- | ------------- | -------------- |
| Dashboard                 | Yes           | Yes            |
| View customers            | Yes           | Yes            |
| Create and edit customers | Yes           | Yes            |
| Archive customers         | Yes           | No             |
| Manage quotations         | Yes           | Yes            |
| Manage users              | Yes           | No             |
| Manage company settings   | Yes           | No             |
| View own profile          | Yes           | Yes            |

The system uses a shared CRM workspace.

It is not a multi-tenant application and does not
implement per-employee customer ownership isolation.

## 8. Data Architecture

The database uses PostgreSQL 17 and EF Core.

Core business entities include:

- Customer
- Quotation
- QuotationItem
- CompanySettings
- ApplicationUser

ASP.NET Core Identity manages authentication
and role-related persistence.

Customer archival preserves historical records.

Quotation items belong to quotations, and
quotations reference customers.

Database constraints and application validation
protect relational integrity.

See [Database Design](database-design.md) and
[Database Schema](database-schema.md).

## 9. Concurrency and Transactions

Customer updates use content-based ETags
and conditional HTTP requests.

Quotation mutations use version-based ETags.

Stale conditional updates are rejected to reduce
lost-update risks.

Database transactions and PostgreSQL locking
protect operations requiring coordinated writes.

Quotation reference generation and administrator
management use explicit concurrency controls.

## 10. Deployment Architecture

```mermaid
flowchart TB
    Browser[Local Browser]
    Browser -->|HTTPS localhost:8443| App

    subgraph Docker Compose
        App[ASP.NET Core and React]
        DB[(PostgreSQL 17)]
        Keys[(Data Protection Volume)]
        Data[(Database Volume)]

        App --> DB
        App --> Keys
        DB --> Data
    end
```

The local deployment provides:

- Non-root application execution.
- Trusted local HTTPS.
- Explicit database initialization.
- Persistent PostgreSQL storage.
- Certificate-encrypted Data Protection keys.
- Private database networking.

See [Local Deployment Guide](deployment-guide.md).

## 11. Planned Cloud Architecture

```mermaid
flowchart LR
    Browser[Public Browser]
    Browser -->|HTTPS| Domain[crm.mferhan.com]
    Domain --> Render[Render Docker Application]
    Render -->|Encrypted Connection| Neon[(Neon PostgreSQL)]
```

Cloud deployment is planned for Package 13.

Render and Neon have been selected as the
target hosting providers.

The cloud architecture has not yet been deployed
or verified.

See [Cloud Deployment Plan](cloud-deployment-plan.md).

## 12. Architectural Decisions

| Decision                         | Rationale                                     |
| -------------------------------- | --------------------------------------------- |
| Modular monolith                 | Reduce operational complexity                 |
| Layered backend                  | Separate technical responsibilities           |
| Feature-oriented frontend        | Organize related UI functionality             |
| PostgreSQL                       | Relational integrity and persistence          |
| EF Core                          | Database access and schema management         |
| Cookie authentication            | Same-origin browser authentication            |
| Antiforgery validation           | Protect unsafe authenticated requests         |
| Docker Compose                   | Reproducible local deployment                 |
| Explicit database initialization | Avoid uncontrolled startup migrations         |
| Persistent Data Protection keys  | Preserve sessions across container recreation |

## 13. Known Limitations

- The application is not multi-tenant.
- Customer content-based ETags have an ABA limitation.
- Dashboard reads are not a single transactional snapshot.
- Automated browser coverage is limited to Chromium.
- Database backups are not automated.
- Public internet deployment is pending.

These limitations are accepted within the
current MVP scope.

See [Security Review](security-review.md).
