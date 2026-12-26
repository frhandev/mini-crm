# Mini CRM - Preliminary API Contracts

## 1. Document Overview

### 1.1 Purpose

This document defines the preliminary HTTP API contracts between the React frontend and the ASP.NET Core Web API backend of Mini CRM. It establishes shared endpoint paths, responsibilities, authorization requirements, expected HTTP status codes, and initial request and response examples.

The contracts are intended to guide frontend-first development using mock data and to reduce integration inconsistencies when the backend is implemented.

### 1.2 Scope and Status

| Property          | Value                                                                         |
| ----------------- | ----------------------------------------------------------------------------- |
| Version           | 1.0                                                                           |
| Status            | Proposed baseline — pending approval                                          |
| API Style         | REST-oriented HTTP API                                                        |
| API Base Path     | `/api`                                                                        |
| Data Format       | JSON                                                                          |
| Related Documents | [Project README](../README.md), [Requirements Specification](requirements.md) |

The mandatory scope covers FR-01 through FR-10. Task 28 adds mock implementation and provisional semantic contracts for FR-11 (User Management) and FR-12 (Company Settings), without finalizing HTTP schemas. FR-13 (Activity History) and FR-14 (PDF Export) remain deferred or optional.

Detailed request and response bodies are specified only for Create Customer and Get Customers in this initial version. The remaining schemas will be defined during feature development.

## 2. API Conventions

### 2.1 HTTP Methods

| Method | Purpose                                                      |
| ------ | ------------------------------------------------------------ |
| GET    | Retrieve a resource or collection.                           |
| POST   | Create a resource or execute an authentication operation.    |
| PUT    | Replace the editable representation of an existing resource. |
| PATCH  | Apply a specific partial update or state change.             |

Permanent customer deletion is outside the initial release scope. No DELETE endpoint is defined.

### 2.2 Authentication and Authorization

| Access Level | Description                                                       |
| ------------ | ----------------------------------------------------------------- |
| Public       | No authentication required.                                       |
| Both         | Authenticated users with either the Admin or Sales Employee role. |
| Admin        | Authenticated users with the Admin role only.                     |

- The backend shall validate authentication and enforce the required role for every protected endpoint (FR-01, FR-02, NFR-01).
- Missing, invalid, or expired authentication shall result in `401 Unauthorized`.
- Validly authenticated users without the required permission shall receive `403 Forbidden`.
- Role-based permissions do not override business rules.
- Record-level access restrictions remain open under OD-03 in the Requirements Specification; role authorization alone does not resolve record ownership.
- Package 03 uses secure HttpOnly Identity cookies and CSRF tokens for unsafe requests.
- Production requests shall use HTTPS.

Illustrative authenticated request header:

```http
Cookie: __Host-MiniCrm.Session=<session-cookie>
```

### 2.3 Data Representation

The following are proposed wire-format conventions for the initial contract examples:

- JSON field names use `camelCase`.
- Resource identifiers are represented as UUID strings.
- Timestamps are represented in ISO 8601 UTC format, such as `2026-11-24T10:00:00Z`.
- Boolean values use JSON `true` and `false`.
- Quotation statuses are represented by the strings `Draft`, `Sent`, `Accepted`, and `Rejected`.
- Request bodies containing JSON use `Content-Type: application/json`.
- Server-generated identifiers, timestamps, quotation references, initial states, and authoritative monetary totals shall not be controlled by the client.
- Customer field requiredness, maximum lengths, nullability, and uniqueness constraints remain subject to OD-02. Financial precision and rounding follow the Task 25 mock MVP proposal in Section 5.6; production approval and enforcement remain subject to OD-06.

### 2.4 Pagination, Search and Filtering

Customer and quotation list endpoints shall support pagination with a default page size of 20 (NFR-02).

| Parameter  | Type    | Proposed Meaning                         |
| ---------- | ------- | ---------------------------------------- |
| `page`     | Integer | One-based page number; default: 1.       |
| `pageSize` | Integer | Number of records per page; default: 20. |

Proposed common behavior:

- Non-positive or invalid pagination parameters return `400 Bad Request`.
- No matching records, including a valid page beyond the available results, return `200 OK` with an empty `items` array.
- `totalCount` represents the number of accessible records matching the filters before pagination.
- `totalPages` represents the number of pages for the matching result set; zero matches yield zero pages.
- Ordering shall be deterministic so that pagination is consistent for an unchanged dataset. Maximum page size and default ordering remain subject to OD-08.
- The query parameter names and paginated response shape are proposed conventions pending approval under OD-08.

### 2.5 Error Handling

The backend shall return appropriate HTTP status codes and standardized error responses without exposing sensitive information (NFR-01, NFR-06).

- Invalid input or malformed parameters: `400 Bad Request`.
- Missing or invalid authentication: `401 Unauthorized`.
- Insufficient permissions: `403 Forbidden`.
- Missing resources: `404 Not Found`.
- Conflicts with current resource state or business rules: `409 Conflict`.
- Unexpected server errors: `500 Internal Server Error`, with internal logging and no sensitive details in the response.

An ASP.NET Core Problem Details-based format is proposed; the exact error body and validation-error structure remain subject to OD-08. A `204 No Content` response shall not include a response body.

## 3. Authentication Endpoints

Related requirements: FR-01, FR-02, NFR-01.

| Method | URL                     | Description                                                                         | Authorization           | Expected Status Codes   |
| ------ | ----------------------- | ----------------------------------------------------------------------------------- | ----------------------- | ----------------------- |
| POST   | `/api/auth/login`       | Authenticate a user using valid credentials.                                        | Public + CSRF           | 200, 400, 401, 429, 500 |
| POST   | `/api/auth/logout`      | Log out the current authenticated user according to the session termination policy. | Both + CSRF             | 204, 400, 401, 403, 500 |
| GET    | `/api/auth/me`          | Retrieve the current authenticated user's profile and role.                         | Both                    | 200, 401, 403, 500      |
| GET    | `/api/auth/csrf`        | Obtain a CSRF request token.                                                        | Public                  | 200, 500                |
| GET    | `/api/auth/admin-check` | Verify administrator permission during development.                                 | Admin; Development only | 200, 401, 403, 404, 500 |

### 3.1 Login

- Valid credentials result in successful authentication (`200 OK`).
- Invalid credentials result in `401 Unauthorized`; malformed input results in `400 Bad Request`.
- Failure messages shall not disclose whether a specific account exists.

### 3.2 Logout

- The client shall clear its authenticated state on successful logout.
- The server shall apply the agreed session termination policy.
- Logout changes the user's security stamp and clears the authentication cookie. Existing sessions are rejected on subsequent authenticated requests.

### 3.3 Current User

The endpoint provides the authenticated user's identity and role for restoring frontend authentication state and rendering authorized features. Frontend role checks do not replace backend authorization.

## 4. Customer Endpoints

### سياسة إدارة العملاء المعتمدة في المرحلة 04.02

- Admin and SalesEmployee share one customer directory
  in the current single-company MVP (OD-03).
- Both roles can list, read, create and update customers.
- Only Admin can archive customers.
- All write requests require a valid X-CSRF-TOKEN.
- Name, companyName, email and phone are trimmed and required.
- Maximum field lengths are 100, 150, 254 and 30 respectively.
- Email requires a syntactically valid dotted domain.
- Customer email uniqueness is not enforced.
- Id, createdAt and isArchived are controlled by the server.

Related requirements: FR-02, FR-03, FR-04, FR-05; BR-07, BR-08.

| Method | URL                           | Description                                                            | Authorization | Expected Status Codes                  |
| ------ | ----------------------------- | ---------------------------------------------------------------------- | ------------- | -------------------------------------- |
| GET    | `/api/customers`              | Retrieve a paginated customer list with search and archival filtering. | Both          | 200, 400, 401, 403, 500                |
| GET    | `/api/customers/{id}`         | Retrieve the details of a specific customer.                           | Both          | 200, 400, 401, 403, 404, 500           |
| POST   | `/api/customers`              | Create a new customer using validated input.                           | Both          | 201, 400, 401, 403, 500                |
| PUT    | `/api/customers/{id}`         | Update editable customer fields using If-Match.                        | Both          | 200, 400, 401, 403, 404, 412, 428, 500 |
| PATCH  | `/api/customers/{id}/archive` | Archive a customer while preserving existing quotations.               | Admin         | 204, 400, 401, 403, 404, 500           |

### 4.1 Get Customers

Proposed query parameters:

| Parameter    | Type    | Description                                                          |
| ------------ | ------- | -------------------------------------------------------------------- |
| `search`     | String  | Search by customer name, company name, or email.                     |
| `isArchived` | Boolean | `true` selects archived customers; `false` selects active customers. |
| `page`       | Integer | Requested page number.                                               |
| `pageSize`   | Integer | Number of records per page.                                          |
| `sortOrder`  | String  | `newest` (default) or `oldest`, followed by ascending ID.            |

Omitting isArchived includes active and archived customers.
The default page is 1 and the default page size is 20.
The maximum page size is 100.

Search uses Turkish case-insensitive substring matching
on name, companyName and email. Search is limited to 254
characters and uses PostgreSQL tr-x-icu collation.

Filtering precedes sorting and pagination.
Empty results have zero total pages.
Out-of-range pages return empty items.

### 4.2 Get Customer Details

The endpoint returns the requested customer's information if the resource exists and is accessible. The customer details page shall retrieve the associated quotation history using `GET /api/quotations?customerId={id}` as proposed in the Requirements Specification traceability matrix. A separate history endpoint is not required for the initial release.

### 4.3 Create Customer

The backend shall validate the submitted fields, generate the identifier and creation timestamp, and initialize the new customer as non-archived. Successful creation returns `201 Created` with the created customer representation and a Location header. See Section 7.1.

A uniqueness-related `409 Conflict` is not currently defined because customer uniqueness rules are unresolved (OD-02). Add it if such rules are approved.

### 4.4 Update Customer

The request updates editable customer fields only. The customer identifier, creation timestamp, and archival state are not editable through this endpoint. Missing customers return `404 Not Found`.

Archived customers remain editable without restoration.

The detail GET response includes an ETag header.
PUT requires the single quoted ETag value in If-Match.

- Missing If-Match returns 428.
- Stale or mismatched If-Match returns 412.
- Successful updates return 200.
- The client must reload the current representation
  before retrying a conflicting update.
- A fresh detail GET is required before the next edit.

The database update also checks the original editable
values and archival status to prevent concurrent overwrites.

### 4.5 Archive Customer

- Only administrators may archive customers.
- Archiving shall preserve the customer record and its associated quotation history.
- A successful archive returns `204 No Content`.
- A Sales Employee attempting to archive a customer receives `403 Forbidden`.
- Permanent deletion and restoration are not exposed by the current endpoint list.
- Repeated archive requests return 204 without another state change.

## 5. Quotation Endpoints

Related requirements: FR-02, FR-06, FR-07, FR-08, FR-09; BR-01 through BR-06 and BR-08.

| Method | URL                           | Description                                                       | Authorization | Expected Status Codes             |
| ------ | ----------------------------- | ----------------------------------------------------------------- | ------------- | --------------------------------- |
| GET    | `/api/quotations`             | Retrieve a paginated quotation list with search and filters.      | Both          | 200, 400, 401, 403, 500           |
| GET    | `/api/quotations/{id}`        | Retrieve a quotation and its line items.                          | Both          | 200, 400, 401, 403, 404, 500      |
| POST   | `/api/quotations`             | Create a draft quotation and its initial line items.              | Both          | 201, 400, 401, 403, 404, 409, 500 |
| PUT | `/api/quotations/{id}` | Update the editable contents and line items of a draft quotation. | Both | 200, 400, 401, 403, 404, 409, 412, 428, 500 |
| PATCH  | `/api/quotations/{id}/status` | Change a quotation status according to the state machine.         | Both          | 200, 400, 401, 403, 404, 409, 412, 428, 500 |

### 5.1 Get Quotations

| Parameter | Type | Behavior |
| --- | --- | --- |
| `search` | String | Case-insensitive reference substring; maximum 50 characters; no null characters. |
| `status` | String | Draft, Sent, Accepted or Rejected. |
| `customerId` | UUID | Non-empty customer identifier. |
| `page` | Integer | Positive; default 1. |
| `pageSize` | Integer | 1-100; default 20. |
| `sortOrder` | String | newest or oldest; default newest. |

Filtering precedes sorting and pagination. Creation timestamp ordering uses ascending ID as a tie-breaker. Empty and out-of-range pages return 200 with empty items. The response contains items, page, pageSize, totalCount and totalPages. Archived customer associations remain accessible. Invalid parameters return 400.

### 5.2 Get Quotation Details

Returns id, reference, customerId, createdAt, status, ordered items and server-calculated totalAmount. A strong quoted GUID ETag is returned; Version is not exposed in JSON. Malformed or empty IDs return 400; missing quotations return 404.

### 5.3 Create Quotation

- A quotation may only be created for an existing, non-archived customer (BR-01).
- A missing customer results in `404 Not Found`; an archived customer results in `409 Conflict`.
- A new quotation shall have Draft status and a unique backend-generated reference number.
- An empty draft is permitted. Any submitted line item shall have a quantity greater than zero and a non-negative unit price.
- Invalid item data returns `400 Bad Request`.
- The backend calculates all monetary totals from validated inputs.
- Quotation and line-item persistence shall be atomic (NFR-06).
- Successful creation returns `201 Created` with the created representation and a Location header.

### 5.4 Update Draft Quotation

- Only Draft quotations may have their contents or line items modified.
- Adding, updating, and removing draft line items shall be supported through this endpoint; no separate item endpoints are required for the initial release.
- The backend shall recalculate totals and persist the changes atomically.
- Attempts to modify content in Sent, Accepted, or Rejected status return `409 Conflict`, leaving existing data unchanged.
- Reference number and status cannot be modified through this content update endpoint.
- The Task 26 mock replaces the editable customer ID and complete item array; the target customer must be active. An archived-customer draft can be reassigned to an active customer. Production approval and persistence semantics remain subject to OD-04 and OD-09; see Section 5.7.

### Implemented Quotation Concurrency Contract

GET details, POST and successful PUT return a strong quoted GUID ETag. PUT requires the original ETag in If-Match. Missing If-Match returns 428; malformed or unsupported values return 400; stale versions return 412. Successful updates rotate the ETag. Clients must reload before retrying conflicts and must not automatically overwrite changes.

Package 05 implements reads and draft writes. Package 06.03 adds status transitions.

### 5.5 Change Quotation Status

Status changes shall follow the state machine in Section 5.1 of the Requirements Specification.

| Current Status | Target Status                | Condition                                    | Expected Result |
| -------------- | ---------------------------- | -------------------------------------------- | --------------- |
| Draft          | Sent                         | At least one valid line item exists.         | 200 OK          |
| Draft          | Sent                         | No line items exist.                         | 409 Conflict    |
| Sent           | Accepted                     | Authorized user records customer acceptance. | 200 OK          |
| Sent           | Rejected                     | Authorized user records customer rejection.  | 200 OK          |
| Any            | Different, disallowed status | Transition is not permitted.                 | 409 Conflict    |

An unrecognized status value returns `400 Bad Request`. Accepted and Rejected are terminal states for state-changing transitions. With a current version, repeating a status returns 409. A stale version returns 412.

Changing a quotation to Sent records its status and locks its content; it does not trigger automatic email delivery. The API blocks sending an archived-customer draft, while a prior Sent quotation may still be accepted or rejected after archival.

### 5.6 Monetary policy and mock quotation DTOs — Task 25 (OD-06)

The following documents the frontend mock policy and provisional monetary safeguards implemented in Package 05. The Task 25 mock MVP uses TRY only; quantity is 0.001–999,999.999 with up to three decimal places, and unit price is 0–999,999,999.99 TRY with up to two decimal places. Each line total and quotation total is capped at 999,999,999.99 TRY. Round each non-negative line to the nearest kuruş using half-up, then sum rounded line amounts. Empty drafts and zero-price items are allowed. Invalid precision, invalid numeric values and overflow are rejected rather than silently normalized. Portfolio totals sum valid quotations without the single-quotation cap. No tax, discount or currency conversion is introduced. Package 05 implements decimal validation and monetary limits; final financial policy approval remains pending.

| Field                 | Current mock type      | Validation / ownership                                                   |
| --------------------- | ---------------------- | ------------------------------------------------------------------------ |
| `customerId`          | UUID string            | Existing active customer required for create and draft update.           |
| `items`               | Array                  | Empty draft allowed; each item validated; no client-generated field IDs. |
| `items[].description` | String                 | Trimmed, non-empty.                                                      |
| `items[].quantity`    | Number                 | Positive; at most three decimal places and within quantity range.        |
| `items[].unitPrice`   | Number                 | Non-negative; at most two decimal places and within price range.         |
| `totalAmount`         | Number (response only) | Computed from validated items; client-supplied totals ignored.           |

Illustrative create/update body (current mock shape):

```json
{
  "customerId": "00000000-0000-4000-8000-000000001000",
  "items": [
    { "description": "Consulting", "quantity": 1.005, "unitPrice": 1.0 },
    { "description": "Support", "quantity": 1.005, "unitPrice": 1.0 }
  ]
}
```

The derived quotation total is 2.02 TRY. The response remains `Quote & { totalAmount: number }` in the mock; it includes the service-generated ID, reference, creation timestamp, status, customer ID and copied items. No BigInt is serialized into JSON. The frontend validates normalized JavaScript numbers, not the original decimal lexical representation. Production request binding must avoid binary floating-point for financial validation, reject out-of-scale values before database rounding, and use fixed-precision `decimal`/`numeric` with an explicitly agreed range. The backend must recalculate and return authoritative totals, even when a client sends forged values. Invalid precision or a line/quotation cap violation returns 400 without a partial mutation in the mock; the same error category is proposed for the backend. Exact error payload and production response projection remain subject to OD-08. Dashboard aggregate precision and wire representation must accommodate totals exceeding a single quotation's cap.

See [Task 25 implementation and verification](quotation-money.md).

### 5.7 Draft update and status mutation — Task 26 (OD-04, OD-09)

PATCH /api/quotations/{id}/status requires the same CSRF token and single strong If-Match as PUT. Missing If-Match returns 428, malformed tags return 400. Both writes share one version. Success returns 200 with the quotation and a new ETag. Sending requires an active customer and valid, nonempty items within monetary limits (409 otherwise). Archival does not block a decision on a sent quotation. No email is sent.

| Operation     | HTTP mapping                      | Mock request                                           |
| ------------- | --------------------------------- | ------------------------------------------------------ |
| Update draft  | PUT /api/quotations/{id}          | `customerId` and complete `items` array (Section 5.6)  |
| Change status | PATCH /api/quotations/{id}/status | `{ "status": "Sent" }` (or an allowed terminal target) |

Both return the updated quotation representation with preserved ID, reference, creation timestamp and computed `totalAmount`. Content updates preserve Draft status; status changes preserve contents and amounts. The UI waits for the service response. Neither caller-provided IDs, references, totals nor system-managed metadata are editable.

The mock UI and service allow both active roles to edit Draft quotations, including empty drafts, and to replace the customer with an existing active customer. An archived customer cannot remain the selected customer when saving a normal draft update, and a draft associated with an archived customer cannot be sent. Draft -> Sent requires at least one valid line and valid monetary amounts. Sent -> Accepted or Rejected remains possible after customer archival. Sent and terminal quotations cannot be edited; repeated, reverse and otherwise disallowed transitions return 409 in the mock. Marking Sent does not send email.

Malformed input/invalid monetary values return 400, unauthenticated/disabled actors return 401, absent records or required customers return 404, and state/customer conflicts return 409 in the mock. The UI maps errors to safe messages. Production 403 handling, error payloads and concurrency tokens remain to be finalized. The mock does not implement HTTP, transactional persistence or version-based stale client protection.

See [Task 26 implementation and verification](quotation-mutations.md).

## 6. Dashboard Endpoints

Related requirements: FR-02, FR-10.

| Method | URL                      | Description                                                                          | Authorization | Expected Status Codes |
| ------ | ------------------------ | ------------------------------------------------------------------------------------ | ------------- | --------------------- |
| GET    | `/api/dashboard/summary` | Retrieve aggregated customer and quotation statistics and a sales activity overview. | Both          | 200, 401, 403, 500    |

The backend shall aggregate the data required by the dashboard rather than returning all customer and quotation records for client-side calculation.

The response shall support customer counts, quotation counts, quotation status distribution, aggregated quotation values, and a sales activity overview. Empty datasets shall yield appropriate zero-value or empty results. Quotation values shall not be presented as collected revenue.

The Task 27 mock implements the metric definitions below; production approval and the detailed HTTP response schema remain subject to OD-07.

### 6.1 Dashboard metrics — Task 27 (OD-07)

Task 27 mock OD-07 policy: customer totals include archived records; active customer count excludes archived records. Quotation count, status distribution and total quotation value include all statuses and all creation dates; accepted count and value include only currently Accepted quotations. Recent records are sorted by creation timestamp descending with ascending ID tie-break; show up to five quotations and three customers, including archived customers. The 3/6-month selector affects only the quotation trend. Calendar months use Europe/Istanbul, include the current month through the screen clock snapshot, distinguish years and fill missing months with zero. Future and invalid timestamps are excluded from the trend; invalid timestamps are excluded from recent lists. The trend groups current quotation values by creation date, not historical snapshots, payments or acceptance dates. Accepted quotation value is not collected revenue. The recent customer list is not an audit log. Production metric approval, aggregation, precision-safe response serialization and performance verification remain open.

Proposed semantic fields for the future summary response (not a finalized JSON schema):

| Field                                           | Meaning                                                                         |
| ----------------------------------------------- | ------------------------------------------------------------------------------- |
| `customerCount`, `activeCustomerCount`          | All customers and active subset.                                                |
| `quotationCount`, `draftCount`, `acceptedCount` | All quotations and status subsets.                                              |
| `totalAmount`, `acceptedAmount`                 | Exact TRY totals; production wire representation to be finalized.               |
| `statusCounts`                                  | Counts for Draft, Sent, Accepted and Rejected.                                  |
| `recentQuotations`, `recentCustomers`           | At most five and three creation-ordered records respectively.                   |
| `monthlyTrend`                                  | Ordered year-month buckets with count and exact amount; 3 or 6 calendar months. |
| `asOf`, `timeZone`                              | Snapshot timestamp and Europe/Istanbul calendar interpretation.                 |

The existing mock reads both paginated directories and computes these values client-side; it does not implement this HTTP endpoint. The production endpoint should aggregate from authorized database records and return a coherent snapshot, without sending every record to the browser. Exact decimal serialization, query parameter naming, date validation and applicable error responses must be agreed before backend implementation. No BigInt JSON value is implied by this proposal. See [Dashboard Integration](dashboard-integration.md).

### 6.2 Account management and company settings — Task 28 (proposed optional endpoints)

These endpoints are proposed for future backend integration only; the existing mandatory 14-endpoint scope and acceptance checklist are unchanged. No HTTP calls are implemented by Task 28.

| Method | Proposed URL                 | Operation                                               | Authorization | Proposed success and error statuses |
| ------ | ---------------------------- | ------------------------------------------------------- | ------------- | ----------------------------------- |
| GET    | `/api/users`                 | List user summaries                                     | Admin         | 200, 401, 403, 500                  |
| POST   | `/api/users`                 | Create account                                          | Admin         | 201, 400, 401, 403, 409, 500        |
| PUT    | `/api/users/{id}`            | Edit name, email, role                                  | Admin         | 200, 400, 401, 403, 404, 409, 500   |
| PATCH  | `/api/users/{id}/deactivate` | Deactivate account without deletion                     | Admin         | 200, 400, 401, 403, 404, 409, 500   |
| GET    | `/api/settings`              | Read company settings                                   | Admin         | 200, 401, 403, 500                  |
| PUT    | `/api/settings`              | Update editable company settings                        | Admin         | 200, 400, 401, 403, 500             |
| GET    | `/api/auth/me`               | Read own current identity (existing mandatory endpoint) | Both          | 200, 401, 403, 500                  |

Mock member input contains `name`, `email`, `admin`; responses contain `id`, `name`, `email`, `admin`, `active`. Production role representation, password provisioning, pagination and status codes are proposals to confirm, not finalized wire contracts. Mock company settings input contains `companyName`, `contactEmail`; responses also contain fixed `language`, `currency`.

Task 28 mock account policy: active administrators can list, create, update and deactivate users and read/update company settings. Sales employees can view their own read-only profile but cannot manage accounts or settings. The shared user store is seeded from fictional accounts and resolves the current actor by ID for administrative operations; inactive, unknown or absent actors are rejected, and a current non-admin is denied even if a stale actor claims Admin. New users receive a generated UUID and active status; edits preserve ID and active status. Names are trimmed and limited to 100 characters; email addresses are trimmed, lowercased, syntactically checked and limited to 254 characters; uniqueness includes disabled accounts. Admin must be a boolean. Self-demotion and self-deactivation are rejected; at least one active administrator must remain. Repeated deactivation of another already inactive account is a no-op. Settings allow company name (1–150 characters) and contact email only; language tr-TR and currency TRY are fixed. Normal scenarios mutate the in-memory store; non-normal design scenarios do not.

Production authentication must resolve actor identity from a validated session or token, never a client-provided Member object. Identity credentials, role changes, revocation, unique database indexes, atomic protection of the last admin, audit events and settings persistence remain future decisions under OD-01, OD-08, OD-09, OD-10 and OD-12. See [Account Management](account-management.md).

## 7. Request and Response Examples

The examples below define the proposed initial customer payload shapes. All sample data is illustrative. Detailed validation and nullability rules remain subject to OD-02.

### 7.1 Create Customer

**Method:** POST  
**URL:** `/api/customers`  
**Authorization:** Both  
**Related Requirements:** FR-03, NFR-01, NFR-07

#### Request

```http
POST /api/customers
Content-Type: application/json
Cookie: __Host-MiniCrm.Session=<session-cookie>
X-CSRF-TOKEN: <request-token>
```

```json
{
  "name": "Ahmet Yılmaz",
  "companyName": "Example Software",
  "email": "ahmet@example.com",
  "phone": "+905551234567"
}
```

| Field         | JSON Type | Description             |
| ------------- | --------- | ----------------------- |
| `name`        | String    | Customer name.          |
| `companyName` | String    | Customer company name.  |
| `email`       | String    | Customer email address. |
| `phone`       | String    | Customer phone number.  |

The backend shall validate the submitted data independently of frontend validation. The request does not control `id`, `isArchived`, or `createdAt`.

#### Response — 201 Created

```http
HTTP/1.1 201 Created
Content-Type: application/json
Location: /api/customers/e2a3c15d-62e1-4a72-a31d-30ea487d6201
```

```json
{
  "id": "e2a3c15d-62e1-4a72-a31d-30ea487d6201",
  "name": "Ahmet Yılmaz",
  "companyName": "Example Software",
  "email": "ahmet@example.com",
  "phone": "+905551234567",
  "isArchived": false,
  "createdAt": "2026-11-24T10:00:00Z"
}
```

| Field         | JSON Type              | Description                               |
| ------------- | ---------------------- | ----------------------------------------- |
| `id`          | String (UUID)          | Backend-generated customer identifier.    |
| `name`        | String                 | Customer name.                            |
| `companyName` | String                 | Customer company name.                    |
| `email`       | String                 | Customer email address.                   |
| `phone`       | String                 | Customer phone number.                    |
| `isArchived`  | Boolean                | Customer archival state; initially false. |
| `createdAt`   | String (UTC timestamp) | Backend-generated creation timestamp.     |

#### Expected Status Codes

| Code | Condition                               |
| ---- | --------------------------------------- |
| 201  | Customer created successfully.          |
| 400  | Request data is invalid.                |
| 401  | Authentication is missing or invalid.   |
| 403  | The user lacks the required permission. |
| 500  | An unexpected server error occurs.      |

### 7.2 Get Customers

**Method:** GET  
**URL:** `/api/customers`  
**Authorization:** Both  
**Related Requirements:** FR-03, FR-04, NFR-02

#### Request

```http
GET /api/customers?search=Ahmet&isArchived=false&page=1&pageSize=20
Cookie: __Host-MiniCrm.Session=<session-cookie>
```

No request body is required.

#### Response — 200 OK

```json
{
  "items": [
    {
      "id": "e2a3c15d-62e1-4a72-a31d-30ea487d6201",
      "name": "Ahmet Yılmaz",
      "companyName": "Example Software",
      "email": "ahmet@example.com",
      "phone": "+905551234567",
      "isArchived": false,
      "createdAt": "2026-11-24T10:00:00Z"
    }
  ],
  "page": 1,
  "pageSize": 20,
  "totalCount": 1,
  "totalPages": 1
}
```

| Field        | JSON Type | Description                                               |
| ------------ | --------- | --------------------------------------------------------- |
| `items`      | Array     | Customer records returned for the requested page.         |
| `page`       | Integer   | Requested page number.                                    |
| `pageSize`   | Integer   | Page size used for the request.                           |
| `totalCount` | Integer   | Total accessible records matching the search and filters. |
| `totalPages` | Integer   | Total pages calculated from totalCount and pageSize.      |

#### Response — 200 OK (Empty Result)

```json
{
  "items": [],
  "page": 1,
  "pageSize": 20,
  "totalCount": 0,
  "totalPages": 0
}
```

An empty list is a successful query, not a missing resource error.

#### Expected Status Codes

| Code | Condition                                        |
| ---- | ------------------------------------------------ |
| 200  | Customer list returned, including empty results. |
| 400  | A query parameter is invalid.                    |
| 401  | Authentication is missing or invalid.            |
| 403  | The user lacks the required permission.          |
| 500  | An unexpected server error occurs.               |

## 8. HTTP Status Codes

| Code | Meaning               | Usage                                                                         |
| ---- | --------------------- | ----------------------------------------------------------------------------- |
| 200  | OK                    | Successful retrieval, login, content update, or status update.                |
| 201  | Created               | A customer or quotation was created.                                          |
| 204  | No Content            | Successful logout or archiving without a response body.                       |
| 400  | Bad Request           | Invalid input, malformed identifiers, or invalid query parameters.            |
| 401  | Unauthorized          | Valid authentication is missing.                                              |
| 403  | Forbidden             | The authenticated user does not have the required permission.                 |
| 404  | Not Found             | A requested resource or required referenced customer does not exist.          |
| 409  | Conflict              | The requested operation conflicts with the resource state or a business rule. |
| 412 | Precondition Failed | The supplied resource version is stale. |
| 428 | Precondition Required | A required If-Match header is missing. |
| 500  | Internal Server Error | An unexpected server-side error occurred.                                     |

Malformed UUIDs in ID routes are documented as `400`; ASP.NET Core routing/model-binding configuration must be aligned with this proposed behavior, since a route constraint may otherwise produce `404`.

### 8.1 Frontend read error policy — Task 29

Task 29 centralizes read-request lifecycle handling in `lib/read-request.ts`: synchronous throws and asynchronous rejections map to safe results, and cleanup suppresses obsolete successes and failures without cancelling the underlying work. Customer/quotation list adapters retain result contracts and map 401/403 to fixed Turkish messages; other errors use feature-specific generic messages. Detail adapters preserve the existing invalid/missing ID policy (400/404 become missing); authorization and unexpected detail errors remain errors. Both directory hooks retain request identity and all-page reads. Multiple-source feedback gives errors priority over loading, retries only currently failed sources, and treats idle, missing and successful reads as ready for page-specific handling. Empty results remain successful reads. No automatic retry or write replay is introduced. Existing mutation handlers and domain validation remain separate.

The 400/404 detail classification is a mock UI decision, not a change to HTTP status semantics. Business API error handling, expired-session integration, cancellation and diagnostics remain subject to the relevant implementation packages and OD-08/OD-09. No HTTP endpoint is implemented or changed by this task. See [Shared Error Handling](shared-error-handling.md).

## 9. Integration and Consistency Review

The frontend may use mock responses conforming to the customer examples while the backend is under development. Detailed contracts shall be agreed before implementing each remaining feature. The backend's OpenAPI description shall be maintained in alignment with the approved contracts once implemented.

| Requirement         | Contract Coverage                                                                                |
| ------------------- | ------------------------------------------------------------------------------------------------ |
| FR-01, FR-02        | Authentication endpoints and authorization conventions.                                          |
| FR-03, FR-04        | Customer endpoints, customer examples, and quotation history filtering.                          |
| FR-05               | Admin-only archive endpoint; associated quotations preserved.                                    |
| FR-06, FR-07, FR-08 | Quotation list, detail, creation and draft-update endpoints; backend-authoritative calculations. |
| FR-09               | Quotation status endpoint and state-transition rules.                                            |
| FR-10               | Dashboard summary endpoint.                                                                      |
| FR-11, FR-12        | Task 28 mock; optional endpoint proposals in Section 6.2, not finalized HTTP contracts.          |
| FR-13, FR-14        | Deferred or optional; no current endpoint contracts.                                             |

### 9.1 Open Decisions

Unresolved decisions are tracked in Section 8 of [requirements.md](requirements.md). In particular, the affected API contracts must be finalized before implementing customer validation (OD-02), record-level access (OD-03), archival behavior (OD-04), reference numbering (OD-05), financial calculations (OD-06), dashboard metrics (OD-07), API conventions (OD-08), and repeated requests/concurrency (OD-09). Optional feature contracts, performance testing details, and initial account provisioning remain tracked under OD-10 through OD-12.

### 9.2 Review Checklist

- [ ] All 14 required endpoints are documented with method, URL, description, authorization, and expected status codes.
- [ ] Authorization rules match the permission matrix in the Requirements Specification.
- [ ] Quotation state changes and content updates match the defined business rules.
- [ ] Customer archiving preserves quotation history and is restricted to Admin.
- [ ] Customer creation and list examples use consistent field names and types.
- [ ] Pagination matches NFR-02 and empty lists return 200.
- [ ] Deferred features and unresolved decisions are explicitly identified.
- [ ] The proposed API contract is reviewed and approved before implementing affected features.

Packages 03 authentication, 04 customers and 05 quotation reads and draft writes are implemented. Remaining endpoints are preliminary.

## Package 03 Authentication Contract

The browser sends the Identity authentication cookie.

GET /api/auth/csrf returns a JSON object containing token.

Unsafe controller requests send X-CSRF-TOKEN.

POST /api/auth/login accepts email and password.

Login and GET /api/auth/me return id, name, email,
admin and active.

POST /api/auth/logout returns 204 on success.

Missing or invalid CSRF validation returns 400.
Rate-limited login requests return 429.

See [Authentication](authentication.md).

## Package 05 Quotation Backend Contract

GET list/detail, POST and PUT are implemented for Admin and SalesEmployee under the shared CrmUser policy. Unsafe requests require CSRF. Writes accept customerId and the complete items array. IDs, references, timestamps, initial status, versions and totals are server-controlled. The selected customer must exist and be active. Historical reads survive archival. Monetary safeguards use decimal arithmetic, per-line rounding and line/aggregate caps. PATCH status is deferred to Package 06.

See [Quotation Backend](quotation-backend.md) for verification and limitations.
