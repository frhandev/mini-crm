# Mini CRM — Frontend

The frontend application of Mini CRM, a customer and quotation management system designed for small and medium-sized businesses.

## Overview

The frontend is responsible for providing the user interface, handling user interactions, managing application state, and preparing for integration with the backend REST API.

The application follows a feature-based architecture with reusable components, separated TypeScript models, and organized styling.

## Technology Stack

| Category             | Technology      |
| -------------------- | --------------- |
| Framework            | React           |
| Programming Language | TypeScript      |
| Build Tool           | Vite            |
| Styling              | Tailwind CSS v4 |
| UI Components        | shadcn/ui       |
| UI Primitives        | Radix UI        |
| Icons                | Lucide React    |
| Typography           | Geist           |
| Linting              | ESLint          |
| Formatting           | Prettier        |
| Routing              | React Router v7 |
| Form Management      | React Hook Form |
| Validation           | Zod             |

## Current Implementation

The interactive UI prototype covers the following modules:

- Authentication screens
- Dashboard and analytics
- Customer management
- Quotation management
- User management
- Company settings
- Activity history
- User profile
- System and error states
- Responsive application layout

The application uses URL-based navigation through React Router, centralized mock authentication with session restoration through sessionStorage, and a shared in-memory customer service initialized with fictional seed data. Customer listing, search, details, creation, editing and administrator archival are functional against that service. The quotation list, details, customer history, Dashboard and draft editor now read the shared mock quotation service. Normal quotation creation is functional, including empty drafts and schema-validated dynamic items. Shared fixed-point calculations enforce the Task 25 TRY mock monetary policy across the service, builder, list, details, customer history and Dashboard. Normal draft updates and permitted quotation status transitions now write to the same shared mock store; all non-normal quotation design scenarios remain non-mutating. Dashboard now derives all KPIs, dynamic reporting periods and recent customer/quotation lists from shared service records. User management and company settings now use shared in-memory services; login and the read-only profile resolve the same current user store. Standalone Activity History remains fixture-based; no production API or durable storage is implemented.

## Frontend Architecture

The application is organized using a feature-based architecture to improve maintainability, modularity, and component reusability.

### Project Structure

| Directory                 | Responsibility                                                                         |
| ------------------------- | -------------------------------------------------------------------------------------- |
| `src/components/ui/`      | shadcn/ui primitives                                                                   |
| `src/components/shared/`  | Reusable application components                                                        |
| `src/features/`           | Feature-specific pages and components                                                  |
| `src/types/`              | Shared TypeScript models                                                               |
| `src/lib/`                | General utilities, formatters, and status labels                                       |
| `src/styles/`             | Design tokens, layout styles, and component styles                                     |
| `src/app/`                | Application routing, route guards, and access policy                                   |
| `src/layouts/`            | Shared application layout                                                              |
| `src/layouts/components/` | Sidebar and topbar components                                                          |
| `src/preview/`            | Demonstration scenarios, fixtures, indicative calculations, and route-to-page adapters |

### Feature Modules

| Module        | Responsibility                                                                        |
| ------------- | ------------------------------------------------------------------------------------- |
| `auth/`       | Mock authentication, session restoration, authentication context, and login interface |
| `dashboard/`  | Business metrics and quotation charts                                                 |
| `customers/`  | Customer listing, details, creation, and editing                                      |
| `quotations/` | Quotation listing, details, creation, and editing                                     |
| `users/`      | User management                                                                       |
| `settings/`   | Company settings                                                                      |
| `activity/`   | Activity history                                                                      |
| `profile/`    | User profile                                                                          |
| `system/`     | Error and access-related screens                                                      |

## Shared Components

Reusable application components are separated from feature-specific pages.

These include:

- Brand
- Header
- Panel
- Table
- Field
- StatusBadge
- SearchBox
- Empty
- Pages
- Modal

The quotation table is reused across the dashboard, quotation list, and customer quotation history.

Customer creation and editing share a single form component. Quotation creation and editing share a single builder component.

## Styling Architecture

| File                        | Responsibility                                             |
| --------------------------- | ---------------------------------------------------------- |
| `src/index.css`             | Tailwind CSS and shadcn/ui configuration                   |
| `src/styles/tokens.css`     | Design tokens and application theme overrides              |
| `src/styles/layout.css`     | Application shell and responsive layout                    |
| `src/styles/components.css` | Tables, charts, forms, dialogs, and other component styles |

The styling architecture preserves the original UI prototype's visual identity.

## Prototype Limitations

- All displayed records are fictional.
- Normal customer creation, editing and administrator archival, and normal quotation creation, draft updates and permitted status transitions update the shared in-memory mock stores. Normal user create/edit/deactivate and company settings saves also update in-memory stores. Non-normal quotation and account scenarios do not write to these stores. No business data survives a full page reload.
- Authentication and authorization are simulated for frontend development and testing.
- Quotation calculations implement the Task 25 fixed-point mock policy; production decimal enforcement and business approval of OD-06 remain pending.
- Navigation is URL-based, but authentication and application data remain demonstration-only.
- Mock sessions are restored using sessionStorage when browser storage is available.
- Application business data remains non-persistent.
- Client-side guards do not enforce backend security.
- No production API integration is implemented.
- Final validation and business rules will be implemented in subsequent development tasks.

## Available Scripts

| Command                | Description                          |
| ---------------------- | ------------------------------------ |
| `npm ci`               | Install project dependencies         |
| `npm test`             | Run all Node test files              |
| `npm run dev`          | Start the development server         |
| `npm run build`        | Type-check and build the application |
| `npm run preview`      | Preview the production build         |
| `npm run lint`         | Run ESLint checks                    |
| `npm run format`       | Format files using Prettier          |
| `npm run format:check` | Check code formatting                |

## Getting Started

Install dependencies:

`npm ci`

Start the development server:

`npm run dev`

Open the local URL displayed by Vite.

## Documentation

- [Getting Started](../README.md#getting-started)
- [Requirements Specification](../docs/requirements.md)
- [API Contracts](../docs/api-contracts.md)
- [UI Prototype](../docs/ui-prototype.md)
- [Mock Authentication](../docs/mock-authentication.md)
- [Customer Service Foundation](../docs/customer-service.md)
- [Customer List Integration](../docs/customer-list.md)
- [Customer Creation & Validation](../docs/customer-creation.md)
- [Customer Details & Quotation History](../docs/customer-details.md)
- [Edit Customer & Form State Management](../docs/customer-editing.md)
- [Customer Archive Workflow](../docs/customer-archive.md)
- [Customer Module Testing & Refinement](../docs/customer-module.md)
- [Quotation Service Foundation](../docs/quotation-service.md)
- [Quotation List](../docs/quotation-list.md)
- [Quotation Details & History](../docs/quotation-details.md)
- [Quotation Creation & Customer Selection](../docs/quotation-creation.md)
- [Quotation Items & Dynamic Form Arrays](../docs/quotation-items.md)
- [Monetary Calculations & Validation](../docs/quotation-money.md)
- [Edit Draft & Status Transitions](../docs/quotation-mutations.md)
- [Dashboard Integration](../docs/dashboard-integration.md)
- [Account Management](../docs/account-management.md)
- [Shared Error Handling](../docs/shared-error-handling.md)
- [Frontend Release](../docs/frontend-release.md)
- [Changelog](../CHANGELOG.md)

## Project Status

**Status:** In Development

**Current Stage:** Phase 03 — Frontend Engineering

**Frontend–Backend Integration:** Preparation Only

The frontend uses feature-based architecture, URL-based routing and mock authentication. Customer workflows are complete at mock frontend scope. All functional quotation readers use the shared mock service. Task 21 was approved and merged at `2a4f1d2489e240ed7f0d2ec9ec513179fc2495c2`; Task 22 integrated remaining readers, Task 23 creation and Task 24 dynamic forms. Task 24 was approved (98/100) and merged at `628f516da143ac15552cbbc2ddac174bd0976243`. Task 25 implements shared fixed-point TRY calculations and consistent precision/limit validation, and was approved (98/100) and merged at `090f7300d74e0024eed1c54edec8273d0f35f96d`. Task 26 activates normal draft updates and status changes and was approved (98/100) and merged at `4c8fea9af32c77f14cf4677c4f7c75fc81d3c37b`. Task 27 integrates dynamic Dashboard metrics and periods, with 170 passing local tests, and was approved and merged at `30dc6084693859df743e1f842f0ca094ea374c93`. Task 28 integrates shared account management and settings, with 184 passing tests; implementation is on main at `bf638cb8559c8faf6094d3aa0799eb2514cc61dd` and verified documentation at `fadd08f910ca31df31240c12a4993614015d034c` (approved 97/100). Task 29 was finally approved (97/100), with implementation `65243573c8e150661a2f1cee7f80d4679da0680f` and all ten documentation files verified on main at `16faf41ca946a6f9a83a69c8c33823e4fe8f7da4`; no additional merge was required. The Task 30 release candidate is implemented and locally verified. Production backend integration remains in development.

Earlier task sections below are historical implementation and verification records. The current status is defined here and in the latest task section.

## Application Architecture and Integration

The Mini CRM frontend follows a modular, feature-oriented architecture built with React, TypeScript, and Vite.

### Development Status

- UI/UX Design: Completed
- UI Component Organization: Completed
- Frontend Engineering: All 23 tasks implemented; release closure pending
- Backend Integration: Planned
- Task 11 Mock Authentication: Implemented; local verification passed as reported by the developer
- Task 12 Customer Service: Implemented; local verification passed as reported by the developer (24/24 service tests, 4/4 quality checks, 9/9 browser regression checks)
- Task 13 Customer List: Implemented; local verification passed as reported by the developer (32/32 automated tests, 4/4 quality checks, 13/13 browser regression checks)
- Task 14 Customer List Query: Implemented; local verification passed as reported by the developer (44/44 automated tests, 4/4 quality checks, 9/9 manual regression checks)
- Task 15 Customer Creation: Approved and merged (54/54 automated tests before fix, 4/4 quality checks after fix, 10/10 developer-reported manual checks)
- Task 16 Customer Details: Approved; 64/64 automated tests and 4/4 quality checks passed; 8/8 developer-reported manual regression checks passed
- Task 17 Customer Editing: Approved and merged (73/73 automated tests, 4/4 quality checks, 10/10 developer-reported manual checks)
- Task 18 Customer Archive: Implemented; local verification passed (82/82 automated tests, 4/4 quality checks, 9/9 developer-reported manual checks)
- Task 19 Customer Module: 84/84 automated tests passed; 4/4 quality checks and 4/4 developer-reported manual checks passed
- Task 20 Quotation Service: 100/100 automated tests passed; 4/4 quality checks and 4/4 developer-reported manual checks passed
- Task 21 Quotation List: Approved and merged; 110/110 automated tests, 4/4 quality checks and 6/6 developer-reported manual checks passed
- Task 22 Quotation Details: Approved and integrated; all eight QD tests pass in later regression evidence
- Task 23 Quotation Creation: Approved and merged; 126/126 automated tests, 4/4 quality checks and 7/7 developer-reported manual checks passed
- Task 24 Dynamic Quotation Items: Approved (98/100) and merged; 134/134 automated tests, 4/4 quality checks and 7/7 developer-reported manual checks passed.
- Task 25 Monetary Calculations: Approved (98/100) and merged; 146/146 automated tests, 4/4 quality checks and 8/8 developer-reported manual checks passed.
- Task 26 Edit Draft & Status Transitions: Approved (98/100) and merged; 158/158 automated tests, 4/4 quality checks and 10/10 developer-reported manual checks passed.
- Task 27 Dashboard Integration: 170/170 automated tests, 4/4 quality checks and 10/10 developer-reported manual checks passed locally; approved and merged at `30dc6084693859df743e1f842f0ca094ea374c93`.
- Task 28 Account Management: 184/184 automated tests, 4/4 quality checks and 11/11 developer-reported manual checks passed; approved (97/100), implementation and documentation on main.
- Task 29 Shared Loading & Error Handling: 198/198 automated tests, 4/4 quality checks and 11/11 developer-reported manual checks passed; approved (97/100), implementation and documentation on main.

- Task 30 Frontend Release candidate: 210/210 automated tests, 15/15 manual checks, 4/4 quality checks and bundle budget passed locally; final release gates pending.

### Application Foundation

The application uses an explicit root component in `App.tsx`, which initializes BrowserRouter and AuthProvider.

Application-level navigation contracts are defined in `src/app/navigation.ts`, independently of preview-specific configuration.

The temporary preview layer remains responsible for demonstration scenarios, route composition, shared service read adapters and remaining fixture-based screens. Authentication state is managed by AuthProvider.

### Application Layout and Navigation

The application layout is composed of AppShell, AppSidebar, and AppTopbar.

AppShell manages desktop sidebar expansion, mobile drawer visibility, and page content composition.

Navigation items and active-section mappings are centralized in `src/app/navigation-config.ts`.

The sidebar and topbar communicate navigation actions through typed callbacks.

The application layout is integrated with React Router through typed navigation callbacks.

Role-based menu visibility remains a presentation concern and does not constitute secure authorization.

The Task 09 layout refactoring introduced no additional dependencies or backend integration.

### Application Routing

The application uses React Router v7 in Declarative Mode.

BrowserRouter is initialized in App.tsx. Route paths and navigation utilities are centralized in `src/app/route-paths.ts`.

Nested routes reuse the existing application shell through Outlet.

Customer and quotation pages support dynamic record identifiers. The quotation creation page supports an optional customerId query parameter.

Unknown routes and record identifiers display the not-found interface.

Session and administrator route guards consume the authentication context and provide demonstration-only navigation restrictions. Administrator-only route classification is independent of navigation menus.

## Mock Authentication

The frontend uses centralized mock authentication through React Context.

### Development Accounts

| Email             | Password | Role           | Status   |
| ----------------- | -------- | -------------- | -------- |
| selin@example.com | Demo123  | Admin          | Active   |
| mert@example.com  | Demo123  | Sales Employee | Active   |
| ayca@example.com  | Demo123  | Sales Employee | Disabled |

These accounts are fictional and intended only for local development.

Login attempts with incorrect credentials or inactive accounts are rejected.

The temporary session is restored after a page refresh using sessionStorage when the stored ID exists and is active in the reset seed store. In-memory account changes are not persisted; newly created users cannot restore after reload.

Only the fictional user identifier is stored.

To test another role, log out and sign in with the corresponding development account.

### Security Notice

The mock authentication service is not suitable for production.

Client-side route guards, role-based menu visibility, and browser storage do not provide backend security.

Production authentication and authorization will be implemented during the ASP.NET Core development phase.

See [Mock Authentication](../docs/mock-authentication.md) for the complete architecture and implementation details.

### Direct URL Access

Frontend routes can be opened directly in the browser. Protected routes require a demonstration session before their content is displayed.

Production hosting must provide SPA history fallback for frontend routes.

### Security Limitations

The current route guards are not production authentication or authorization mechanisms.

Real authentication, server-side permission enforcement, API integration, and persistent storage will be introduced in subsequent tasks.

### Architectural Principles

- Separation of concerns
- Type-safe navigation
- Reusable UI components
- Modular feature organization
- Clear dependency boundaries
- Gradual replacement of prototype functionality

### Architecture Documentation

For detailed information about the frontend architecture, directory responsibilities, dependency rules, and future integration plans, see:

[Frontend Architecture](../docs/frontend-architecture.md)

## Customer Service Foundation — Task 12

The existing Customer model is reused with typed request DTOs and generic pagination. The mock service implements list, details, create, update, and archive operations with simulated API errors and role checks. Customer seed records preserve their original identifiers. The customer list reads the shared service (Task 13); Task 15 enables creation and connects dependent customer readers to the shared directory. See [Customer Service Foundation](../docs/customer-service.md) for the contracts, provisional policies, and verification instructions.

Run the service tests with Node 22.18+ or Node 24 LTS from `frontend/`:

```bash
node --test tests/customer-service.test.mjs
```

For Node 22.12–22.17 use `node --experimental-strip-types --test tests/customer-service.test.mjs`.

Task 12 local verification on Node.js 24.18.0 is documented in [Customer Service — Verification Results](../docs/customer-service.md#verification-results). The service tests and build checks have terminal evidence; the nine browser regression results are developer-reported.

## Customer List Integration — Task 13

The existing CustomersPage table reads a paginated result through useCustomers and the shared customer service. The list loader maps errors and ignores obsolete responses. No new dependencies or production API calls are introduced. The six-row table, search, archive filter, ordering and navigation remain available. Only the list reads the runtime service; customer mutations remain preview-only.

Run the existing and new service/loader tests from `frontend/` with Node.js 24 LTS:

```bash
node --test tests/customer-service.test.mjs tests/customer-list-loader.test.mjs
```

Task 13 local verification passed as reported by the developer: 32/32 automated tests (24 service and 8 loader tests), 4/4 standard quality checks, successful development server startup, and 13/13 browser regression checks. Automated results have terminal evidence; browser results are developer-reported. See [Customer List Integration](../docs/customer-list.md) for verification and scope.

## Customer List Query Refinement — Task 14

The existing service-backed customer list uses typed query controls, a 300 ms search debounce, reset and out-of-range page recovery. The service still owns filtering, ordering and pagination. No dependencies were added. See [Customer List Query Refinement](../docs/customer-list.md#8-query-controls-refinement--task-14).

Run all customer tests from `frontend/` using Node 24 LTS:

```bash
node --test tests/customer-service.test.mjs tests/customer-list-loader.test.mjs tests/customer-list-query.test.mjs
```

Task 14 local verification passed as reported by the developer: 44/44 automated tests (24 service, 8 loader and 12 query), 4/4 standard quality checks, successful development server startup, and 9/9 manual regression checks. Automated checks have terminal evidence; manual results are developer-reported. See [Task 14 verification](../docs/customer-list.md#local-verification-results--task-14). Existing Task 13 verification remains unchanged.

## Customer Creation & Validation — Task 15

Install the new form dependencies from `frontend/`:

```bash
npm install react-hook-form@7 zod@4 @hookform/resolvers@5
```

Commit the resulting package.json and package-lock.json. Normal customer creation uses schema validation and the existing shared service. Customer details, dashboard and quotation-dependent views read the current service directory; edit and archive remain previews. Records are in memory until full reload. Run the combined suite:

```bash
node --test tests/customer-service.test.mjs tests/customer-list-loader.test.mjs tests/customer-list-query.test.mjs tests/customer-directory.test.mjs tests/customer-schema.test.mjs
```

Task 15 local verification: 54/54 automated tests passed before the submit-handler fix (terminal evidence), all 4/4 standard quality checks passed after the fix (terminal evidence), development server startup succeeded, and 10/10 manual regression checks passed as reported by the developer. The Task 15 fix was subsequently approved and merged; see the Task 16 integration note in the customer creation document. The non-blocking Vite chunk-size warning remains. See [Task 15 verification](../docs/customer-creation.md#local-verification-results).

## Customer Details & Quotation History — Task 16

Details and edit preview now use a direct `getCustomerById` read rather than fetching the full customer directory. The existing detail tabs display matching quotation fixtures, newest first; invalid or missing IDs use the existing 404 route, and other service failures offer retry. Creation, list, dashboard and quotation selection retain their previous behavior. No new dependencies. See [Customer Details & Quotation History](../docs/customer-details.md).

Run the complete customer suite from `frontend/` (64 tests expected):

```bash
node --test tests/customer-service.test.mjs tests/customer-list-loader.test.mjs tests/customer-list-query.test.mjs tests/customer-directory.test.mjs tests/customer-schema.test.mjs tests/customer-details.test.mjs
```

Task 16 local verification: 64/64 automated tests passed (terminal evidence), all 4/4 standard quality checks passed, and the development server started successfully. All 8/8 manual regression checks passed as confirmed by the developer on 8 December 2026; no independent browser execution is claimed. The existing non-blocking Vite chunk-size warning remains. See [Task 16 verification](../docs/customer-details.md#local-verification-results--task-16).

## Edit Customer & Form State Management — Task 17

The unified customer form uses existing React Hook Form and Zod dependencies for both creation and editing. Normal edit saves via updateCustomer, preserves metadata and relationships, and displays updated data through existing shared readers. Dirty cancel confirmation is limited to the form cancel action; reset restores edit defaults. Archive and quotation writes remain previews. See [Edit Customer & Form State Management](../docs/customer-editing.md).

Run the complete customer suite from `frontend/` (73 tests expected):

```bash
node --test tests/customer-service.test.mjs tests/customer-list-loader.test.mjs tests/customer-list-query.test.mjs tests/customer-directory.test.mjs tests/customer-schema.test.mjs tests/customer-details.test.mjs tests/customer-form.test.mjs
```

Task 17 local verification: 73/73 automated tests passed (terminal evidence), 4/4 standard quality checks passed, and development server startup succeeded. All 10/10 manual regression checks passed as confirmed by the developer on 8 December 2026. The existing non-blocking Vite chunk-size warning remains. No independent browser execution is claimed. See [Task 17 verification](../docs/customer-editing.md#local-verification-results--task-17).

## Customer Archive Workflow — Task 18

The existing customer detail dialog invokes `archiveCustomer` for active administrators. The operation preserves the customer record, fields, identifier and quotation history. The successful service response updates the route-local view; later routes reload the shared store. New quotation selection excludes archived customers. Existing draft editing/sending policy remains provisional (OD-04). No new dependency or production API integration is introduced. See [Customer Archive Workflow](../docs/customer-archive.md).

Run the complete customer suite from `frontend/` (82 tests expected):

```bash
node --test tests/customer-service.test.mjs tests/customer-list-loader.test.mjs tests/customer-list-query.test.mjs tests/customer-directory.test.mjs tests/customer-schema.test.mjs tests/customer-details.test.mjs tests/customer-form.test.mjs tests/customer-archive.test.mjs
```

Task 18 local verification: 82/82 automated tests passed (terminal evidence), 4/4 standard quality checks passed, and development server startup succeeded. All 9/9 manual regression checks passed as confirmed by the developer. No independent browser execution is claimed. The existing non-blocking Vite chunk-size warning remains. See [Task 18 verification](../docs/customer-archive.md#local-verification-results--task-18).

## Customer Module Testing & Refinement — Task 19

Task 19 adds two cross-feature integration tests and the dependency-free `npm test` command. Customer creation, list/query, detail, editing and administrator archive use one shared in-memory service. No application component, service, API contract, CSS or dependency is changed. Task 19 local verification: 84/84 automated tests passed via `npm test` (terminal evidence), 4/4 standard quality checks passed, and development server startup succeeded. All 4/4 final manual acceptance checks passed as confirmed by the developer on 9 December 2026. No independent browser execution or CI result is claimed. The existing non-blocking Vite chunk-size warning remains. Final documentation repository review is pending. See [Customer Module Testing & Refinement](../docs/customer-module.md).

Run the full frontend suite from `frontend/` with Node 24 LTS:

```bash
npm test
```

Local result: 84/84 tests passed, including all 82 existing tests and two lifecycle integration tests. Older task sections are historical verification records, not the current feature status.

See [Task 19 local verification](../docs/customer-module.md#local-verification-results--task-19).

## Quotation Types, Contracts & Mock Service — Task 20

Task 20 introduces a shared mock quotation service and its typed DTOs. The original 36-record quotation seed is extracted without changing its data. The factory uses the existing customer service for live eligibility checks, and supports reference search, filters, pagination, draft writes and guarded state transitions. The current UI still consumes a separate read-only preview snapshot; functional readers must be migrated before UI writes. Sixteen new service tests and 78 prior non-Zod tests passed in isolation (94/94). The preparation target was 100 tests, including six Zod tests not run in isolation. Monetary precision, archived draft/reassignment policy, reference format, access, pagination and concurrency decisions remain provisional. See [Quotation Service Foundation](../docs/quotation-service.md).

```bash
npm test
```

Task 20 local verification: 100/100 automated tests passed via `npm test` (terminal evidence), including all 84 prior tests and 16 new quotation service tests. All 4/4 standard quality checks passed, and the development server started successfully. All 4/4 manual regression checks passed as confirmed by the developer. No independent browser execution, CI result or exact tested local SHA is claimed. Final documentation repository review is pending. The existing non-blocking Vite chunk-size warning remains. See [Task 20 local verification](../docs/quotation-service.md#local-verification-results--task-20).

## Quotation List, Search & Filtering — Task 21

Task 21 connects only the quotation list to the shared `quotationService` via `useQuotations` and a cancellable-result loader. Reference search is debounced by 300 ms; status/customer filters and newest/oldest ordering reset pagination. Six records per page are requested from the service; filtering and sorting precede slicing. `sortOrder` is a mock-only OD-08 extension, not a finalized HTTP parameter. The existing table, toolbar, customer directory, pagination and empty-state components remain in use. Archived customers remain available as historical quotation filters. Loading, safe errors, retry, empty results and out-of-range recovery are supported. Details, customer history, dashboard and draft editors still use their previous quotation snapshot until Task 22; UI mutations remain disabled. Ten new automated tests passed in isolation; combined non-Zod regression 104/104. Full local target: 110 tests. See [Quotation List](../docs/quotation-list.md).

Task 21 local verification: 110/110 automated tests passed via `npm test` (terminal evidence), including all 100 previous tests and 10 new quotation list tests. All 4/4 standard quality checks passed, and the development server started successfully. All 6/6 manual acceptance checks passed as confirmed by the developer. No independent browser execution, CI result or exact tested local SHA is claimed. Final documentation repository review is pending. The existing non-blocking Vite chunk-size warning remains. See [Task 21 local verification](../docs/quotation-list.md#local-verification-results--task-21).

## Quotation Details & History — Task 22

Task 22 migrates quotation details, draft editor, customer history and Dashboard to the existing shared quotation service. Direct detail requests use the route ID; history uses the canonical customer filter and Dashboard reads the full paginated directory. Existing list, layout and mock mutation rules remain unchanged. Only design-review sample navigation still uses quotation fixture IDs; no functional screen reads quotation content from fixtures. Eight new tests and 104 previous non-Zod tests passed in isolation (112/112); full local target is 118 tests. UI quotation writes remain previews until Tasks 23–26. Dynamic dashboard periods, monetary precision and production persistence/authorization remain future work. See [Quotation Details & History](../docs/quotation-details.md).

### Task 22 — Review Status

- Static implementation review: Approved.
- Shared quotation reader integration: Completed.
- New automated test definitions: 8.
- Expected full automated test count: 118.
- Local testing: Passed, developer-reported.
- Independent test execution: Not performed.
- Task 22 closure: Approved and integrated into main; all eight QD tests pass in the subsequent full regression suites.
- Quotation creation workflow: Implemented in Task 23.

Reviewed implementation: `be7a51a8b20ca948ccc1b59346933c4000e76011`.

See [Task 22 repository review](../docs/quotation-details.md#6-final-repository-review--task-22).

## Quotation Creation & Customer Selection — Task 23

Functional quotation creation is implemented using the existing shared mock quotation service.

- Active customer selection and preselection.
- Empty draft creation.
- Valid initial quotation items.
- Duplicate submission protection.
- Safe validation and service error messages.
- Navigation to the created quotation's details.
- Consistent quotation data across functional readers.
- Non-mutating design previews.

Verification results:

- Automated tests: 126/126 passed.
- Manual acceptance: 7/7 passed, developer-reported.
- Quality checks: 4/4 passed.
- Production build: Passed.
- Static code review: Approved.

Implementation commit: `a40229875d746d0bc85a1a7353e6fbe938c95664`.

Existing draft updates and quotation status transitions remain planned for Task 26.

See [Quotation Creation & Customer Selection](../docs/quotation-creation.md).

## Quotation Items & Dynamic Form Arrays — Task 24

The existing quotation builder uses React Hook Form, useFieldArray, useWatch and Zod for dynamic item management and customer selection. Stable identifiers preserve React row identity. Numeric conversion, nested errors, live totals, default values, dirty-state tracking, duplicate submission protection and normal creation are supported. Existing draft edit submissions and design previews do not mutate data.

Verification results:

- Targeted automated tests: 8/8 passed (311.0451 ms).
- Full automated regression: 134/134 passed (1352.1939 ms).
- Manual acceptance: 7/7 passed, developer-reported.
- Quality checks: 4/4 passed.
- Production build: Passed (Vite 8.3.8, 1.51 s, 2422 modules).
- JavaScript: 588.69 kB (187.55 kB gzip).
- CSS: 43.69 kB (9.64 kB gzip).
- Development startup: 690 ms.
- Static code review: Approved, 97/100.

Reviewed implementation: `2409df0cdc44ef603a9e6701be15cb5605464bbf`.

No new dependencies, service contract changes or stylesheets were introduced. The existing Vite chunk-size warning is non-blocking. Independent execution, browser automation and CI verification are not claimed. Merge was pending at the review snapshot.

See [Quotation Items & Dynamic Form Arrays](../docs/quotation-items.md).

## Monetary Calculations & Validation — Task 25

The Task 25 mock MVP uses TRY only; quantity is 0.001–999,999.999 with up to three decimal places, and unit price is 0–999,999,999.99 TRY with up to two decimal places. Each line total and quotation total is capped at 999,999,999.99 TRY. Round each non-negative line to the nearest kuruş using half-up, then sum rounded line amounts. Empty drafts and zero-price items are allowed. Invalid precision, invalid numeric values and overflow are rejected rather than silently normalized. Portfolio totals sum valid quotations without the single-quotation cap. No tax, discount or currency conversion is introduced. Production approval of OD-06 and decimal enforcement in ASP.NET Core/PostgreSQL remain pending.

The shared `quotation-money.ts` module performs exact scaled-integer arithmetic using BigInt. The form schema and mock service enforce common numeric rules independently. The builder, details, shared table (including customer history), Dashboard cards and chart labels use exact minor-unit totals and Turkish TRY formatting. SVG geometry is approximate only. The legacy preview adapter delegates to the shared calculator. No new dependency or DTO shape is introduced.

Local verification: 7/7 monetary unit tests (290.898 ms), 5/5 monetary integration tests (406.3811 ms), 146/146 full regression tests (1322.0559 ms), 8/8 developer-reported manual acceptance checks and 4/4 quality checks passed. Production build and development startup succeeded. No failed, cancelled, skipped or todo tests. Reviewed implementation: `966c8c44d398644b0cb9650efd21c6fd9a90818b`. Static code review: approved (97/100), with documentation verification and merge pending at the review snapshot. Full-suite execution and manual browser verification were developer-performed; independent full execution, CI results and exact tested working-tree equivalence are not claimed.

Build: Vite 8.3.8; 2422 modules; 1.64 s; JavaScript 590.36 kB (188.20 kB gzip); CSS 43.72 kB (9.65 kB gzip); dev startup 374 ms. Existing non-blocking chunk-size warning remains deferred.

See [Monetary Calculations & Validation](../docs/quotation-money.md).

## Edit Draft & Status Transitions — Task 26

The existing `quotationService` is the only quotation store. `quotation-mutations.ts` maps draft updates to `updateQuotation(actor, id, { customerId, items })` and status changes to `changeQuotationStatus(actor, id, { status })`, bypassing writes in all non-normal scenarios. It provides UI transition guidance and safe operation-specific errors; the service independently validates the live record, actor, customer and monetary rules. The builder retains React Hook Form, Zod, fixed-point calculations, dirty-cancel confirmation and synchronous submission locking. On successful update it navigates to the same quotation ID. The details page renders the returned snapshot only after success, guards repeated confirmation, and retains the dialog on failure. The shared Modal supports an optional `busy` flag (default false) that disables close and prevents escape/outside dismissal during the request. Route remounts refresh readers when navigating; this is not a real-time subscription. The status timeline is derived from the current state, not an audit log.

The mock UI and service allow both active roles to edit Draft quotations, including empty drafts, and to replace the customer with an existing active customer. An archived customer cannot remain the selected customer when saving a normal draft update, and a draft associated with an archived customer cannot be sent. Draft -> Sent requires at least one valid line and valid monetary amounts. Sent -> Accepted or Rejected remains possible after customer archival. Sent and terminal quotations cannot be edited; repeated, reverse and otherwise disallowed transitions return 409 in the mock. Marking Sent does not send email. OD-04 and OD-09 production approval, transaction boundaries, stale-client versioning and distributed concurrency remain open.

Local verification: 12/12 targeted mutation tests (188.5451 ms), 158/158 full regression tests (1978.3039 ms), 10/10 developer-reported manual acceptance checks and 4/4 quality checks passed. No failed, cancelled, skipped or todo tests. Vite 8.3.8 production build and development startup succeeded. Reviewed implementation: `afcb5052844a3ee9256293328903b65be098bd6b`. Static code review: approved (97/100); documentation review and merge pending at this snapshot. The complete local suite and manual checks were developer-performed; independent full execution, CI, browser automation and exact tested working-tree equivalence are not claimed.

Build: Vite 8.3.8; 2423 modules; 1.73 s; JavaScript 593.24 kB (188.87 kB gzip); CSS 44.20 kB (9.70 kB gzip); dev startup 361 ms. Existing non-blocking chunk-size warning remains deferred.

See [Edit Draft & Status Transitions](../docs/quotation-mutations.md). Earlier task sections retain historical scope and results.

## Dashboard Integration — Task 27

The existing `useCustomerDirectory` and `useQuotationDirectory` hooks load all pages of the shared mock services on route entry. `PreviewScreen` disables both reads in the empty Dashboard preview and passes no fixture activity records to Dashboard. `dashboard-metrics.ts` derives all-time KPIs, status rows, sorted recent records and year-aware trend points. Dashboard captures one `Date` at mount; the date and chart share that clock. Monetary totals reuse `quotation-money.ts` and stay as BigInt minor units; invalid amounts remain null, displayed as a dash or chart error. SVG coordinates and axis ticks alone use approximate Number conversion. Zero quotation data is handled without division by zero. Existing shared components, styles, services and DTOs remain unchanged; standalone Activity History still uses fixtures. Navigation refreshes shared store reads, not a subscription or a transactionally consistent production snapshot.

Task 27 mock OD-07 policy: customer totals include archived records; active customer count excludes archived records. Quotation count, status distribution and total quotation value include all statuses and all creation dates; accepted count and value include only currently Accepted quotations. Recent records are sorted by creation timestamp descending with ascending ID tie-break; show up to five quotations and three customers, including archived customers. The 3/6-month selector affects only the quotation trend. Calendar months use Europe/Istanbul, include the current month through the screen clock snapshot, distinguish years and fill missing months with zero. Future and invalid timestamps are excluded from the trend; invalid timestamps are excluded from recent lists. The trend groups current quotation values by creation date, not historical snapshots, payments or acceptance dates. Accepted quotation value is not collected revenue. The recent customer list is not an audit log. Production metric approval, aggregation, precision-safe response serialization and performance verification remain open.

Local verification: 12/12 targeted Dashboard tests (229.0587 ms), 170/170 full regression tests (1539.0323 ms), 10/10 developer-reported manual acceptance checks and 4/4 quality checks passed. No failed, cancelled, skipped or todo tests. Vite 8.3.8 production build and development startup succeeded. The local full suite and manual checks were developer-performed. The delivered source package was inspected when the remote Task 27 branch was unavailable. Subsequent repository verification confirmed the clean Task 27 merge via PR #26 at `30dc6084693859df743e1f842f0ca094ea374c93`. All 15 changed files matched their pre-conflict-resolution versions by Git blob SHA; the current main retains this merge in its ancestry. Task 27 is closed and merged. No repeat test run was required solely for the cherry-pick and merge; the recorded local test evidence is unchanged. Independent full execution, CI, browser automation and exact tested working-tree equivalence are not claimed.

Build: Vite 8.3.8; 2424 modules; 1.19 s; JavaScript 595.28 kB (189.51 kB gzip); CSS 44.20 kB (9.70 kB gzip); dev startup 365 ms. The existing non-blocking chunk-size warning remains; consider code splitting during Task 30.

See [Dashboard Integration](../docs/dashboard-integration.md). Earlier task sections retain historical scope and results.

## Users, Settings & Profile — Task 28

Authentication and user management use the same `userService` singleton. `AuthProvider` stores the current account ID and uses `useSyncExternalStore` with stable frozen snapshots to resolve current user identity and role. Store updates notify subscribers synchronously. Successful profile-related edits refresh the header/sidebar and route authorization through AuthContext. Login resolves active users by normalized email; session restoration resolves an active ID from the current store. The session key remains `mini-crm:mock-session:v1`; only the ID is stored. Invalid or inactive restored IDs are removed when storage permits. The profile reads AuthContext and is read-only. The settings service receives a `requireAdmin` capability from the same user service. The user list and settings forms refresh local state after successful writes. Existing route guards remain unchanged. No new dependencies or CSS modifications are required.

Task 28 mock account policy: active administrators can list, create, update and deactivate users and read/update company settings. Sales employees can view their own read-only profile but cannot manage accounts or settings. The shared user store is seeded from fictional accounts and resolves the current actor by ID for administrative operations; inactive, unknown or absent actors are rejected, and a current non-admin is denied even if a stale actor claims Admin. New users receive a generated UUID and active status; edits preserve ID and active status. Names are trimmed and limited to 100 characters; email addresses are trimmed, lowercased, syntactically checked and limited to 254 characters; uniqueness includes disabled accounts. Admin must be a boolean. Self-demotion and self-deactivation are rejected; at least one active administrator must remain. Repeated deactivation of another already inactive account is a no-op. Settings allow company name (1–150 characters) and contact email only; language tr-TR and currency TRY are fixed. Normal scenarios mutate the in-memory store; non-normal design scenarios do not.

Local verification on 11 December 2026: 14/14 targeted account-management tests (241.3325 ms); 184/184 full regression tests (2217.4089 ms); 11/11 developer-reported manual acceptance checks; 4/4 formatting/lint/build quality checks passed. Zero failed, cancelled, skipped or todo tests. Vite 8.3.8 build and development startup succeeded. Reviewed implementation `bf638cb8559c8faf6094d3aa0799eb2514cc61dd` on `main` (12 source/test files), compared with pre-task main `4345493b152a71f88653c9c49744e4c2ebeb2c16`. Static review found no mandatory fix within the mock scope. Task 28 was finally approved (97/100), with all 11 documentation files verified on main at `fadd08f910ca31df31240c12a4993614015d034c`; no additional merge was required. The full runtime tests and manual acceptance were developer-performed, not independently rerun; CI, browser automation and exact tested working-tree equivalence are not claimed.

Build: Vite 8.3.8; 2427 modules; 1.64 s; JavaScript 601.90 kB (191.65 kB gzip); CSS 44.20 kB (9.70 kB gzip); dev startup 817 ms. Non-blocking chunk-size warning remains; address code splitting at Task 30.

This is development-only behavior: all accounts use the existing public demonstration password, and full reload resets the user and company settings stores. A newly created account cannot restore a session after that reset; a seeded account can revert to its original role, email and active state. No cross-tab synchronization, durable storage, real password provisioning, account reactivation, credential recovery, audit log, HTTP endpoints, JWT or production authorization is implemented. A caller can forge a mock actor ID; the existing customer and quotation services still use their existing actor-snapshot checks and are not centralized production authorization boundaries. Production Identity, credential policies, session invalidation, record access, uniqueness constraints and concurrency remain open. The standalone Activity History is still fixture-based.

See [Account Management](../docs/account-management.md).

## Shared Loading & Error Handling — Task 29

Task 29 centralizes read-request lifecycle handling in `lib/read-request.ts`: synchronous throws and asynchronous rejections map to safe results, and cleanup suppresses obsolete successes and failures without cancelling the underlying work. Customer/quotation list adapters retain result contracts and map 401/403 to fixed Turkish messages; other errors use feature-specific generic messages. Detail adapters preserve the existing invalid/missing ID policy (400/404 become missing); authorization and unexpected detail errors remain errors. Both directory hooks retain request identity and all-page reads. Multiple-source feedback gives errors priority over loading, retries only currently failed sources, and treats idle, missing and successful reads as ready for page-specific handling. Empty results remain successful reads. No automatic retry or write replay is introduced. Existing mutation handlers and domain validation remain separate.

Shared LoadingState, ErrorState, RetryButton and Empty components retain the existing CSS and Turkish labels; loading/empty states expose role=status, errors use role=alert, decorative icons are hidden from accessibility trees and retry buttons are type=button. App wraps the router/authentication tree in an ErrorBoundary; PreviewScreen wraps ScreenContent in a separate page boundary. A page failure can be retried or left by navigation while the shell remains available. Retry resets the boundary and normal preview scenario; remounting can discard unsaved local form state. Application-level retry remounts its subtree; persistent faults may recur. React boundaries handle descendant render/lifecycle failures, not arbitrary event-handler or asynchronous failures, nor errors in their own fallback. The deliberate Dashboard renderError scenario is only selectable and throwable in Vite DEV mode. This is a development test path, not a production error simulation API.

Local verification on 11 December 2026: 14/14 targeted shared-read tests (268.6404 ms), 198/198 full regression tests (1666.8678 ms), 11/11 developer-reported manual acceptance checks, and 4/4 standard quality checks passed. No failed, cancelled, skipped or todo tests. Vite 8.3.8 production build and development server startup succeeded. Production preview and page boundary recovery are covered by the developer-reported manual checks, not a separate preview terminal log or independent browser automation. Reviewed implementation `65243573c8e150661a2f1cee7f80d4679da0680f` on main, one commit ahead of Task 28 documentation baseline `fadd08f910ca31df31240c12a4993614015d034c`, with exactly 18 source/test files changed. No mandatory source fix identified within the mock scope. Task 29 was finally approved (97/100), with implementation `65243573c8e150661a2f1cee7f80d4679da0680f` and all ten documentation files verified on main at `16faf41ca946a6f9a83a69c8c33823e4fe8f7da4`; no additional merge was required. The complete local suite and browser checks were developer-performed; exact tested working-tree equivalence and CI results are not claimed.

See [Shared Error Handling](../docs/shared-error-handling.md).

## Frontend Release v0.1.0 — Task 30

Task 30 declares eleven stable module-level React.lazy wrappers for Dashboard, customer list/details/form, quotation list/details/builder, users, settings, profile and activity. Named exports are adapted to default exports without changing feature modules. Login, shell, system pages, routing, and shared read/service dependencies remain eager. The existing page ErrorBoundary wraps Suspense with shared LoadingState; the application boundary is retained. Read failures still use Task 29 feedback. Failed dynamic imports may remain cached: the fallback offers explicit page reload as well as retry and warns that reload resets mock data. No automatic reload or mutation replay is introduced. RouteTitle updates the Turkish browser tab title from the matched URL. release.css adds constrained long-text wrapping, narrow viewport layout and focus refinements without redesign. Vite manifest is enabled; no warning limit override or new dependencies are introduced.

Developer local verification on 11 December 2026: 12/12 targeted bundle tests (123.2404 ms), 210/210 full regression tests (1650.6681 ms), 15/15 developer-reported manual checks and 4/4 standard quality checks passed. Zero failed, cancelled, skipped or todo tests. Vite 8.3.8 built 2433 modules in 1.15 s. The real build budget passed: initial static JavaScript 428.05 kB (141.26 kB gzip), all emitted JavaScript 613.18 kB, largest chunk 378.67 kB, initial reduction 28.96%, deferred modules 11/11. No chunk-size warning is present in the supplied build output. The complete local build and browser checks were developer-performed; independent full build, CI, browser automation, exact tested working-tree equivalence and real-user load-time improvement are not claimed.

The Task 30 implementation is on main at `4c4b02a7d4cc68966194ae345a2b761272b114a1`. All nine source/test/config files were statically reviewed; seven match the delivered package by Git blob SHA, and the remaining two have formatting changes consistent with the local Prettier output. The package and lockfile still declare 0.0.0 at that commit. Final closure requires version metadata 0.1.0, verification of this documentation, final main build/budget confirmation, and a verified tag and GitHub pre-release. No tag or publication is claimed.

Run from `frontend/` using the existing locked dependency versions:

```bash
npm ci
npm test
npm run format:check
npm run lint
npm run build
node scripts/check-bundle.mjs
npm run preview
```

The bundle verifier must run after a fresh build. See [Frontend Release](../docs/frontend-release.md) for the full release gate and [Changelog](../CHANGELOG.md) for the candidate notes.
