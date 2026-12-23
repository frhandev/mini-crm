# Mini CRM — Database Design

## 1. Overview

Mini CRM uses PostgreSQL 17 as its relational database.

The database supports customer management, quotations,
quotation items, authentication, authorization, and
company settings.

Entity Framework Core Code First migrations will manage
the database schema.

## 2. Design Principles

- KISS and YAGNI.
- Single-company architecture.
- Relational data integrity.
- UUID identifiers for business entities.
- UTC timestamps.
- Logical customer archiving.
- Logical user deactivation.
- ASP.NET Core Identity for authentication and roles.
- No duplicated dashboard or profile data.

## 3. Entity Relationship Diagram

```mermaid
erDiagram
    CUSTOMERS ||--o{ QUOTATIONS : has
    QUOTATIONS ||--o{ QUOTATION_ITEMS : contains
    ASP_NET_USERS ||--o{ ASP_NET_USER_ROLES : assigned
    ASP_NET_ROLES ||--o{ ASP_NET_USER_ROLES : grants

    CUSTOMERS {
        uuid Id PK
        string Name
        string CompanyName
        string Email
        string Phone
        datetime CreatedAt
        boolean IsArchived
    }

    QUOTATIONS {
        uuid Id PK
        uuid CustomerId FK
        string Reference UK
        string Status
        datetime CreatedAt
        uuid Version
    }

    QUOTATION_ITEMS {
        uuid Id PK
        uuid QuotationId FK
        string Description
        decimal Quantity
        decimal UnitPrice
        int Position
    }

    ASP_NET_USERS {
        uuid Id PK
        string Name
        string Email
        string PasswordHash
        boolean IsActive
    }

    ASP_NET_ROLES {
        uuid Id PK
        string Name
    }

    ASP_NET_USER_ROLES {
        uuid UserId PK,FK
        uuid RoleId PK,FK
    }

    COMPANY_SETTINGS {
        int Id PK
        string CompanyName
        string ContactEmail
    }
```

## 4. Entity Responsibilities

### Customers

Stores customer contact information and archive status.
Archived customers remain available for historical
quotation records.

### Quotations

Stores quotation references, customer relationships,
creation timestamps, and lifecycle status.

Supported statuses:

- Draft
- Sent
- Accepted
- Rejected

A draft quotation may contain zero items.
A quotation must contain valid items before being sent.

### QuotationItems

Stores the description, quantity, and unit price of
each quotation line.

Line totals and quotation totals are calculated using
decimal arithmetic and the documented rounding policy.

### ApplicationUser

Extends ASP.NET Core IdentityUser with:

- Name
- IsActive

Identity manages password hashes, normalized account
fields, security stamps, and authentication metadata.

### Roles

The application supports:

- Admin
- Sales Employee

Identity manages user-role relationships.

### CompanySettings

Stores company name and contact email.

The application uses a single company settings record.

Currency and language are fixed application settings:

- Currency: TRY
- Language: tr-TR

## 5. Relationships

- One customer can have zero or many quotations.
- Each quotation belongs to exactly one customer.
- One quotation can contain zero or many items.
- Each quotation item belongs to exactly one quotation.
- Identity manages user and role relationships.

## 6. Derived Data

The following features do not require dedicated tables:

- Dashboard statistics
- Customer quotation history
- User profile
- Quotation totals

These values are retrieved or calculated from existing
entities.

## 7. Database Infrastructure

- Database engine: PostgreSQL 17 Alpine
- Database name: mini_crm
- Development host: 127.0.0.1
- Host port: 5434
- Container port: 5432
- Persistent volume: postgres_data
- Configuration: Docker Compose
- Secrets: Local ignored .env file

## 8. Physical Schema Specification

See [Database Schema](database-schema.md) for:

- PostgreSQL data types
- Field lengths and nullability
- Unique and check constraints
- Indexes
- Foreign key delete behavior
- Concurrency strategy
- Quotation item ordering
- Outstanding production decisions

The logical and physical design specifications
are documentation artifacts.

The initial database migration and relational constraints
are implemented in Package 02. Application-level business
rules remain pending.
