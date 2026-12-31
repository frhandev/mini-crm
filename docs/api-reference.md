# API Reference

## 1. Overview

Mini CRM exposes a JSON-based HTTP API
implemented using ASP.NET Core.

The production frontend communicates with
the API through the same origin.

Local production base URL:

https://localhost:8443/api

Development base URL:

https://localhost:7080/api

## 2. Authentication

The API uses ASP.NET Core Identity cookies.

Protected endpoints require an authenticated
and active account with an authorized role.

The supported roles are:

- Admin
- SalesEmployee

Unsafe HTTP requests require a valid antiforgery
token unless explicitly exempted.

The antiforgery request header is:

X-CSRF-TOKEN

## 3. Authentication Endpoints

| Method | Endpoint         | Access        |
| ------ | ---------------- | ------------- |
| GET    | /api/auth/csrf   | Anonymous     |
| POST   | /api/auth/login  | Anonymous     |
| GET    | /api/auth/me     | Authenticated |
| POST   | /api/auth/logout | Authenticated |

### Login Request

```json
{
  "email": "user@example.com",
  "password": "<password>"
}
```

The server validates credentials and account
status before issuing an authentication cookie.

The current-user endpoint returns the
authenticated account information.

Logout invalidates the current account's
existing sessions.

See [Authentication](authentication.md).

## 4. Customer Endpoints

| Method | Endpoint                    | Access   |
| ------ | --------------------------- | -------- |
| GET    | /api/customers              | CRM User |
| GET    | /api/customers/{id}         | CRM User |
| POST   | /api/customers              | CRM User |
| PUT    | /api/customers/{id}         | CRM User |
| PATCH  | /api/customers/{id}/archive | Admin    |

### Customer Creation

```json
{
  "name": "Example Customer",
  "companyName": "Example Company",
  "email": "customer@example.com",
  "phone": "05551234567"
}
```

Customer listing supports search, filtering,
sorting and pagination.

Customer updates require an If-Match header
containing the current ETag.

Customer archival preserves historical
quotation relationships.

See [Customer Service](customer-service.md).

## 5. Quotation Endpoints

| Method | Endpoint                    | Access   |
| ------ | --------------------------- | -------- |
| GET    | /api/quotations             | CRM User |
| GET    | /api/quotations/{id}        | CRM User |
| POST   | /api/quotations             | CRM User |
| PUT    | /api/quotations/{id}        | CRM User |
| PATCH  | /api/quotations/{id}/status | CRM User |

### Quotation Creation

```json
{
  "customerId": "00000000-0000-0000-0000-000000000001",
  "items": [
    {
      "description": "Example Service",
      "quantity": 3,
      "unitPrice": 125.25
    }
  ]
}
```

The customer identifier must reference an
existing eligible customer.

The backend calculates quotation totals
and validates monetary values.

The supported lifecycle is:

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Sent
    Sent --> Accepted
    Sent --> Rejected
```

Quotation updates and status transitions
require valid conditional request headers.

See:

- [Quotation Service](quotation-service.md)
- [Quotation Creation](quotation-creation.md)
- [Quotation Lifecycle](quotation-lifecycle.md)
- [Quotation Money](quotation-money.md)

## 6. User Management Endpoints

| Method | Endpoint                   | Access |
| ------ | -------------------------- | ------ |
| GET    | /api/users                 | Admin  |
| POST   | /api/users                 | Admin  |
| PUT    | /api/users/{id}            | Admin  |
| PATCH  | /api/users/{id}/deactivate | Admin  |

### User Creation

```json
{
  "name": "Example Employee",
  "email": "employee@example.com",
  "password": "<strong-password>",
  "admin": false
}
```

User management enforces unique email addresses,
password policies and administrator protection.

User deactivation preserves account history.

Role changes and deactivation invalidate
affected authentication sessions.

## 7. Company Settings Endpoints

| Method | Endpoint              | Access |
| ------ | --------------------- | ------ |
| GET    | /api/settings/company | Admin  |
| PUT    | /api/settings/company | Admin  |

### Settings Update

```json
{
  "companyName": "Example Company",
  "contactEmail": "info@example.com"
}
```

Company settings are persisted in PostgreSQL.

The application uses Turkish localization
and Turkish lira currency.

See [Account Management Integration](account-management-integration.md).

## 8. Dashboard and Profile

The dashboard consumes existing customer
and quotation API data.

A separate dashboard API is not required
within the current MVP architecture.

The profile uses the authenticated current-user
endpoint.

## 9. Health Endpoint

| Method | Endpoint    | Access    |
| ------ | ----------- | --------- |
| GET    | /api/health | Anonymous |

Example response:

```json
{
  "status": "healthy"
}
```

The health endpoint confirms application
availability but is not a comprehensive
database readiness probe.

## 10. HTTP Status Codes

| Status | Meaning                                           |
| ------ | ------------------------------------------------- |
| 200    | Successful request                                |
| 201    | Resource created                                  |
| 204    | Successful request without response body          |
| 400    | Invalid request or antiforgery validation failure |
| 401    | Authentication required or invalid session        |
| 403    | Insufficient permissions                          |
| 404    | Resource not found                                |
| 409    | Business rule or resource conflict                |
| 412    | Stale conditional request                         |
| 428    | Required conditional header missing               |
| 429    | Rate limit exceeded                               |
| 500    | Unexpected server error                           |

The applicable response codes depend on
the endpoint and operation.

## 11. Conditional Requests

The server returns ETags for resources
supporting conditional updates.

Clients submit the current ETag using:

If-Match: "<current-etag>"

Missing required conditional headers
result in HTTP 428.

Stale resource versions result in HTTP 412.

Clients should reload the resource before
retrying a conflicting update.

## 12. OpenAPI

The development OpenAPI document is available at:

https://localhost:7080/openapi/v1.json

OpenAPI exposure is disabled in the
local production configuration.

This reference provides an endpoint overview.

Detailed request contracts and business rules
are documented in the corresponding feature
documentation and implemented controllers.

See [API Contracts](api-contracts.md).
