# Mini CRM — UI Prototype

## 1. Overview

The Mini CRM UI prototype provides an interactive representation of the application's planned user interface, workflows, business rules, and system states.

The prototype was designed to validate the user experience before implementing routing, authentication, persistent storage, and backend API integration. As of Task 11, URL-based routing and mock authentication are implemented; production authentication and backend integration remain pending.

All displayed records are fictional, and business operations are non-persistent. Only the fictional authenticated user identifier is stored temporarily for session restoration.

## 2. Reviewing the Prototype

From the `frontend/` directory, install dependencies using `npm ci` and start the development server using `npm run dev`.

Open the local URL displayed by Vite.

Without an existing mock session, the application redirects to the login page. Sign in using `selin@example.com` for the administrator or `mert@example.com` for the sales employee. The public demonstration password for both accounts is `Demo123`.

Choose **Tasarım önizlemesi** at the foot of the sidebar or inside the mobile navigation menu.

Select a screen and supported scenario, then choose **Önizlemeyi göster**. The displayed role is derived from the signed-in account. To review a different role, log out and sign in with the corresponding fictional account.

The login screen provides its own preview launcher.

Refreshing the application restores a valid mock session when sessionStorage is available; unsaved business data and preview state are not persisted.

## 3. Requirements Traceability

| Priority and Requirement | Review Surfaces and Interactions                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| Mandatory FR-01          | Login A01, field errors, invalid credentials, password visibility, loading, profile E04, logout                                 |
| Mandatory FR-02          | Role-based navigation, archive visibility, and forbidden F01                                                                    |
| Mandatory FR-03–05       | Customer list C01, details and quotations C02, create/edit C03–04, archive confirmation C05                                     |
| Mandatory FR-06–08       | Quotation list D01, detail D02, new and prefilled draft builder D03–04, add/remove lines, and indicative totals                 |
| Mandatory FR-09          | Status history and confirmations D05, Draft → Sent → Accepted or Rejected                                                       |
| Mandatory FR-10          | Dashboard B01, count and value metrics, monthly activity, status distribution, recent records, quick actions, and empty preview |
| Secondary FR-11–13       | User management E01 with create/edit/deactivate dialogs, company settings E02, and activity history E03                         |
| Supporting               | Profile E04, forbidden F01, missing page F02, general error F03, and retry                                                      |
| Optional FR-14           | PDF export deferred                                                                                                             |

This mapping identifies prototype review surfaces rather than completed production functionality.

## 4. Supported Scenarios

### Authentication

- Normal login with fictional credentials
- Loading state
- Invalid credentials
- Field validation errors
- Password visibility

Error, invalid, and loading scenarios prevent successful login through form submission. In the normal scenario, the mock service rejects unknown accounts, incorrect passwords, and disabled accounts.

### Customer Management

- Customer listing
- Search, filtering, sorting, and pagination
- Empty, loading, and error states
- Customer details
- Quotation history
- Customer creation and editing previews
- Archive confirmation
- Archived customer notices

Archived customers retain their quotation history. Editing an archived customer displays a provisional-policy notice.

### Quotation Management

- Quotation listing
- Search by quotation reference
- Filtering by customer and status
- Sorting and pagination
- Quotation details
- Creation and editing of draft quotation previews
- Adding and removing quotation items
- Indicative quotation totals
- Unsaved changes confirmation
- Status transition confirmation

Open QUO-2026-0034 to review the empty draft send restriction.

Select a populated draft to review quotation item editing.

Sent quotations offer accept and reject actions. Terminal quotations provide read-only details.

### Administration

- Administrator and Sales Employee role-based interfaces
- User management
- Company settings
- Activity history
- User profile
- Restricted navigation
- Forbidden state

Sign in as the Sales Employee and open `/users`, `/settings`, or `/activity` directly to inspect the forbidden state. Role switching through the preview panel is no longer supported.

### Operation Feedback

Form submissions and confirmation dialogs provide preview feedback.

The shared `PreviewNotice` component explicitly informs users that the operation preview has completed and that no data has been saved.

Fictional records retain their original values.

## 5. Source Organization

The frontend follows a feature-based architecture.

`App.tsx` initializes BrowserRouter and AuthProvider before rendering `preview/Preview.tsx`, which manages route composition and scenario selection. The current identity and role are supplied by AuthProvider, while `PreviewScreen.tsx` resolves selected records from URL parameters.

Feature pages receive records and navigation callbacks through props.

### Feature Modules

| File                                                     | Responsibility                                 |
| -------------------------------------------------------- | ---------------------------------------------- |
| `features/auth/LoginPage.tsx`                            | Login interface and mock credential submission |
| `features/dashboard/DashboardPage.tsx`                   | Dashboard metrics and overview                 |
| `features/dashboard/components/QuotationTrendChart.tsx`  | Quotation trend visualization                  |
| `features/dashboard/components/QuotationStatusChart.tsx` | Quotation status distribution                  |
| `features/customers/CustomersPage.tsx`                   | Customer listing                               |
| `features/customers/CustomerDetailsPage.tsx`             | Customer details and quotation history         |
| `features/customers/CustomerFormPage.tsx`                | Shared customer creation and editing form      |
| `features/quotations/QuotationsPage.tsx`                 | Quotation listing                              |
| `features/quotations/QuotationDetailsPage.tsx`           | Quotation details and status preview           |
| `features/quotations/QuotationBuilderPage.tsx`           | Shared quotation creation and editing builder  |
| `features/quotations/components/QuotationTable.tsx`      | Reusable quotation table                       |
| `features/users/UsersPage.tsx`                           | User management                                |
| `features/settings/SettingsPage.tsx`                     | Company settings                               |
| `features/activity/ActivityPage.tsx`                     | Activity history                               |
| `features/profile/ProfilePage.tsx`                       | User profile                                   |
| `features/system/SystemPage.tsx`                         | System and error states                        |

The authentication service, context, provider, hook, and mock accounts are documented in [Mock Authentication](./mock-authentication.md).

### Shared Components

Reusable application components are located in `components/shared/`.

The shadcn/ui primitives remain in `components/ui/`.

The application layout is composed of `layouts/AppShell.tsx`, `layouts/components/AppSidebar.tsx`, and `layouts/components/AppTopbar.tsx`.

Navigation groups and active-section mappings are defined in `app/navigation-config.ts`.

AppShell manages shared layout state and forwards navigation callbacks to the existing Go mechanism backed by React Router.

The prototype remains operational during the transition to functional application services.

The layout refactoring does not introduce production authentication, authorization, persistence, or backend integration.

### TypeScript Models

| File                 | Responsibility                                         |
| -------------------- | ------------------------------------------------------ |
| `types/customer.ts`  | Customer model                                         |
| `types/quotation.ts` | Quotation, quotation item, and quotation status models |
| `types/user.ts`      | User model                                             |
| `types/activity.ts`  | Activity model                                         |

These models represent the current frontend data structures and are not finalized API DTOs.

### Utilities

| File                   | Responsibility                      |
| ---------------------- | ----------------------------------- |
| `lib/utils.ts`         | Shared utility functions            |
| `lib/formatters.ts`    | Currency, date, and name formatting |
| `lib/status-labels.ts` | Quotation status translations       |

### Preview Infrastructure

| File                        | Responsibility                                                       |
| --------------------------- | -------------------------------------------------------------------- |
| `preview/Preview.tsx`       | Route composition and scenario orchestration                         |
| `preview/PreviewScreen.tsx` | Route-to-page adaptation                                             |
| `preview/types.ts`          | Preview-specific scenario types                                      |
| `preview/scenarios.ts`      | Scenario labels and available scenarios                              |
| `preview/fixtures.ts`       | Fictional demonstration data; user records shared with mock accounts |
| `preview/calculations.ts`   | Indicative quotation calculations                                    |
| `preview/PreviewNotice.tsx` | Non-persistent operation feedback                                    |

## 6. Styling Architecture

The original workspace styles are separated according to their responsibilities.

| File                    | Responsibility                                                                     |
| ----------------------- | ---------------------------------------------------------------------------------- |
| `index.css`             | Tailwind CSS and shadcn/ui configuration                                           |
| `styles/tokens.css`     | Application design tokens and theme overrides                                      |
| `styles/layout.css`     | Application shell, sidebar, topbar, and responsive layout                          |
| `styles/components.css` | Shared components, charts, tables, forms, dialogs, and responsive component styles |

The refactoring aims to preserve the original visual identity, typography, spacing, colors, and responsive behavior.

Existing shadcn/ui components, Radix UI dialogs and menus, Lucide icons, Geist typography, and SVG charts remain in use.

## 7. Assumptions and Open Decisions

The original prototype snapshot date is 25 November 2026.

Dates use `tr-TR` and `Europe/Istanbul`, monetary values use TRY, and illustrative references follow the QUO-2026-NNNN format.

Dashboard totals count every fixture across all statuses.

The six-row review page makes pagination visible on a small fixture set. The proposed API default is 20 records.

Customer lists initially include archived customers.

All employees share the same fictional records.

Timeline stages are illustrative and have no asserted event timestamps.

Customer requiredness and uniqueness, editing archived records and their drafts, ownership, final reference format, currency and rounding, and dashboard definitions remain open under OD-02 through OD-07.

OD-01 and OD-08 through OD-12 cover sessions, API conventions, concurrency, optional scope, performance, and provisioning.

Proposed administration fields, activity history, and profile functionality require approved API contracts.

## 8. Integration Handoff

Temporary state-based navigation was replaced with URL-based React Router navigation in Task 10. Task 11 introduces centralized mock authentication. Production authentication and API integration remain pending.

Bind customer listing and detail screens to the approved API contracts, including pagination and quotation history filtering.

The backend will own:

- Authentication and authorization
- Record-level access enforcement
- Customer archival rules
- Quotation status transitions
- Quotation reference generation
- Authoritative financial calculations
- Data integrity
- Concurrent updates

Define field-error and conflict responses before wiring form submissions.

Preserve fixture-based scenarios for future regression testing.

The current refactoring prepares the UI for integration but does not introduce production API communication.

## 9. Quality Assurance

The following checks are required before accepting UI integration changes:

| Check                               | Command or Method                         |
| ----------------------------------- | ----------------------------------------- |
| Formatting                          | `npm run format`                          |
| Formatting verification             | `npm run format:check`                    |
| Static analysis                     | `npm run lint`                            |
| Type checking and production build  | `npm run build`                           |
| Navigation verification             | Manual browser testing                    |
| Responsive behavior                 | Desktop, tablet, and mobile testing       |
| Visual regression                   | Comparison with the original UI prototype |
| Scenario verification               | Review all supported preview scenarios    |
| Mock authentication and role checks | See `docs/mock-authentication.md`         |

The previous UI quality review remains documented in [UI Quality Review](./ui-quality-review.md). Task 11 local verification results are recorded in [Mock Authentication — Verification Results](./mock-authentication.md#14-verification-results).

## 10. Scope and Limitations

The following are outside the scope of the current Task 11 implementation:

- Mock customer API
- Final validation schemas
- Production quotation calculation engine
- Production authentication and backend authorization
- ASP.NET Core backend integration
- Persistent database storage
- Email delivery
- PDF export
- Production deployment

## 11. Integration Status

**Development Stage:** Phase 03 — Frontend Engineering

**Frontend–Backend Integration:** Preparation Only

**Data Source:** Fictional fixtures

**Business Data Persistence:** Not implemented

**Production Authentication:** Not implemented

**Mock Authentication:** Implemented; local verification passed as reported by the developer

**Mock Session Storage:** Fictional user identifier in sessionStorage

**Client-Side Routing:** Implemented using React Router v7

**Route Guards:** Demonstration only

## Routing Integration — Task 10

The original state-based preview navigation was replaced by React Router.

Application routes are defined using centralized URL patterns and nested layout routes.

At the Task 10 stage, Preview.tsx retained temporary session management, role selection, scenario selection, and route composition. Task 11 supersedes the temporary authentication and role-selection mechanism with AuthProvider.

PreviewScreen.tsx connects matched routes and URL parameters to the existing feature components.

The preview layer continues to use fictional data and non-persistent operation feedback. The current preview infrastructure is listed in Section 5.

### Current Preview Limitations

Task 10 originally established an in-memory session without credential validation. Task 11 replaces that mechanism with local fictional credential validation and session restoration.

Administrator route restrictions are simulated for frontend development.

Direct URL access and browser history navigation are supported by the routing implementation and require regression verification.

Missing records display the not-found interface.

Quotation editing is limited to draft quotations at the frontend preview level.

Production authentication, backend authorization, database persistence, and real API integration remain outside the current implementation.

The existing preview mechanisms will be progressively replaced by functional application services.

## UI Prototype Completion and Transition

### Status

The UI/UX prototyping phase has been completed.

The project has entered the Frontend Engineering phase, where the existing interface will gradually become a functional application.

### Transition Strategy

The existing prototype remains temporarily available to preserve visual consistency and demonstration functionality.

Task 08 established the application architecture foundation by:

- Introducing an explicit application root component.
- Separating application navigation contracts from preview-specific types.
- Extracting preview scenario configuration into a dedicated module.
- Improving architectural dependency boundaries.
- Preserving all existing pages and visual behavior.

### Preview Layer Responsibilities

The preview layer temporarily retains responsibility for:

- Demonstration page rendering.
- UI scenario selection.
- Static demonstration data.
- Simulated user interactions.

Authentication state and user roles are now managed by AuthProvider, not the preview layer.

### Planned Replacement

Preview-specific functionality is progressively replaced through:

1. Application layout integration (Task 09).
2. React Router integration (Task 10).
3. Mock authentication (Task 11; local verification passed as reported by the developer).
4. Functional feature implementation.
5. Mock API services.
6. ASP.NET Core REST API integration.

The prototype should not become a permanent application architecture.

New functional features should progressively reduce their dependency on the preview layer.

For more information, see the [Frontend Architecture](./frontend-architecture.md).

## Mock Authentication Integration — Task 11

The previous preview-only authentication mechanism has been replaced by a centralized mock authentication provider.

The preview layer no longer manages independent user identity, signed-in state, or administrator state.

The login interface validates fictional credentials through the mock authentication service.

Role-based navigation and administrative route restrictions are derived from the authenticated fictional account.

The design preview panel continues to support screen selection and visual scenarios, but unrestricted role switching has been removed.

A different role can be reviewed by logging out and signing in with the corresponding fictional account.

The temporary mock session can be restored after refreshing the page when sessionStorage is available.

All customer, quotation, administration, and profile data remain fictional and non-persistent. The stored mock session identifier is not a secure credential.

Production authentication, secure session management, server-side permission enforcement, and REST API integration remain unimplemented.

See [Mock Authentication](./mock-authentication.md) for authentication behavior and security boundaries.

## Customer Service Foundation — Task 12

The original fictional customer seed records now reside in `features/customers/customer-seed.ts`. Preview fixtures derive their customer snapshot from this source, preserving identifiers and existing quotation references.

A standalone asynchronous customer service provides typed list, detail, creation, update, and archive operations using independent in-memory storage and simulated permission checks. At the Task 12 stage the service was not connected to preview views. Task 13 connects the customer list; form submissions and dialogs retain non-persistent preview behavior.

The UI does not yet reflect service mutations, and business data is not persisted across refreshes. Production authentication, authorization, and REST API integration remain pending. See [Customer Service Foundation](./customer-service.md).

Task 12 local verification passed as reported by the developer: 24/24 service tests, 4/4 standard quality checks, successful development server startup, and 9/9 browser regression checks. The browser results are developer-reported. Existing preview behavior was preserved at the Task 12 stage; Task 13 adds functional list binding. See [Verification Results](./customer-service.md#verification-results).

## Customer List Integration — Task 13

The customer list now obtains records and pagination metadata from the shared mock customer service. The existing table, search, archival status, date ordering, pagination and navigation controls are retained. Search, filtering and sorting execute in the service.

Normal list loading and service failures use the new request lifecycle. The existing forced loading and error previews continue to be rendered by PreviewScreen. The forced empty preview does not query or mutate the store. Returning to the normal scenario restores the service-backed list.

Customer details, edit and create forms, dashboard and quotation-dependent customer views still use fixture snapshots or preview-only interactions. Writes are not enabled. Task 13 local verification passed as reported by the developer: 32/32 automated tests (24 service and 8 loader tests), 4/4 standard quality checks, successful development server startup, and 13/13 browser regression checks. Automated results have terminal evidence; browser results are developer-reported. See [Task 13 verification](./customer-list.md#local-verification-results).

## Functional customer creation — Task 15

The existing Turkish customer form and shared Field, Panel, Header and Button components are retained. Normal creation now validates the four editable fields and saves to the shared mock service, showing submission errors or a success notice with navigation actions. Design preview scenarios do not save records. Edit and archive remain non-mutating previews. Customer details, dashboard and quotation selectors read the current shared directory, while existing quotation/activity fixtures remain fictional. Full reload resets created customer records. Task 15 local verification: 54/54 automated tests passed before the submit-handler fix (terminal evidence), all 4/4 standard quality checks passed after the fix (terminal evidence), development server startup succeeded, and 10/10 manual regression checks passed as reported by the developer. The fixed commit has not yet been verified on GitHub. The non-blocking Vite chunk-size warning remains. See [Task 15 verification](./customer-creation.md#local-verification-results).
