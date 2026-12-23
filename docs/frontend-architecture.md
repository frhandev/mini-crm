# Frontend Architecture

> Package 03 introduces a real authentication provider.
> The mock authentication architecture described below is
> preserved for explicit development preview mode.
> See [Authentication](authentication.md).

## 1. Architecture Overview

The Mini CRM frontend is built with React, TypeScript, and Vite.

The project has transitioned from the UI/UX prototyping phase to the Frontend Engineering phase.

The architecture follows the separation of concerns principle to improve maintainability, scalability, and future backend integration.

**Current status (Task 30 release candidate snapshot):** customer and quotation operations use shared in-memory services; quotation items use schema-backed dynamic forms and shared fixed-point monetary calculations. Dashboard derives KPIs, current date, dynamic periods and recent records from those services. User management, company settings and the current profile now use shared account state. Shared read handling and UI feedback now use common utilities and nested error boundaries. Task 30 adds route-driven lazy feature screens, Suspense, explicit reload recovery, route titles and responsive refinements. See Section 32 for the latest verification. Earlier task sections document their historical implementation and verification state, not outstanding work in the current version.

## 2. Application Entry Point

### main.tsx

The application entry point is responsible for initializing React and mounting the root application component.

### App.tsx

The App component serves as the application composition root.

It initializes BrowserRouter and AuthProvider before rendering the transitional Preview component, inside the application-level ErrorBoundary introduced in Task 29.

AuthProvider manages the current authenticated user, login, logout, and mock session restoration. Since Task 28, it tracks the account ID and subscribes to the shared user store for current identity and role.

Preview manages route composition and demonstration scenarios without owning independent authentication or role state.

The URL is the source of truth for the active page and selected record.

Production authentication and API integration remain pending.

## 3. Directory Responsibilities

| Directory   | Responsibility                                                                         |
| ----------- | -------------------------------------------------------------------------------------- |
| app/        | Application-level configuration, navigation contracts, route guards, and access policy |
| components/ | Shared and reusable UI components                                                      |
| features/   | Feature-specific components and functionality, including mock authentication           |
| layouts/    | Application layout components                                                          |
| lib/        | Shared utilities and helper functions                                                  |
| types/      | Shared TypeScript definitions                                                          |
| styles/     | Styling and design-related resources                                                   |
| preview/    | Temporary demonstration scenarios, fixtures, and route-to-page adapters                |

## 4. Navigation Contracts

The `app/navigation.ts` module defines:

- `pageNames`: Application page identifiers and display names.
- `Page`: A type-safe union of supported page identifiers.
- `Go`: The transitional application navigation function contract.

These definitions are separated from the preview layer because they represent application-level concerns.

The current Go contract is backed by React Router and retained as a compatibility mechanism for existing feature components.

## 5. Dependency Rules

- Application navigation contracts belong to the `app/` directory.
- Shared components should remain independent of preview-specific configuration whenever possible.
- Preview-specific types and configuration must remain inside the `preview/` directory.
- Feature modules should use application-level navigation contracts.
- Circular dependencies should be avoided.
- Type-only imports should use the TypeScript `import type` syntax.

## 6. Preview Architecture

The Preview component manages route composition and demonstration scenarios. Current user identity and role are supplied by AuthProvider.

The preview layer contains:

- `Preview.tsx`: Route composition and preview scenario management.
- `PreviewScreen.tsx`: Route-to-page adaptation, shared customer and quotation service reads, and remaining demonstration fixtures.
- `types.ts`: Preview-specific scenario definitions.
- `scenarios.ts`: Scenario labels and available scenario configuration.
- `fixtures.ts`: Demonstration data; fictional user records are imported from the mock account module.
- `calculations.ts`: Legacy preview adapter delegating to `features/quotations/quotation-money.ts`; functional quotation readers use the shared monetary module directly.
- `PreviewNotice.tsx`: Preview-related notices.

Preview-specific responsibilities will be progressively replaced with functional application features.

## 7. Future Integration

The application foundation supports the following implementation stages:

| Task     | Integration                               |
| -------- | ----------------------------------------- |
| 08       | Application architecture foundation       |
| 09       | Application layout and navigation         |
| 10       | React Router and protected routes         |
| 11       | Mock authentication and role-based UI     |
| 12+      | Mock API services and functional features |
| Phase 05 | ASP.NET Core REST API integration         |

Tasks 08–11 introduce no backend connection. Task 11 local verification is complete as reported by the developer (4/4 quality checks and 22/22 authentication and regression checks). See [Mock Authentication — Verification Results](./mock-authentication.md#14-verification-results).

## 8. Known Technical Debt

The following temporary dependencies remain:

- Preview-based page rendering.
- Temporary navigation function contracts.
- Preview-specific scenarios used by existing features.
- Static demonstration data.
- Local mock authentication and session restoration instead of production authentication.

These dependencies are intentionally retained to preserve existing functionality during the gradual transition to a functional application.

## 9. Validation

The architecture changes must preserve:

- Existing visual design.
- All 17 application page identifiers.
- Navigation behavior.
- Role-based access and interface behavior.
- Preview scenarios.

Validation commands:

```bash
npm run format:check
npm run lint
npm run build
```

Manual verification is also required.

## 10. Scope

Task 08 introduced architectural improvements without changing existing application behavior or adding unnecessary dependencies.

Sections 11 and 12 describe the historical Task 09 and Task 10 implementations. Section 13 describes the current Task 11 authentication architecture and supersedes the earlier temporary session and role-switching behavior.

## 11. Application Layout and Navigation

### Overview

Task 09 separates the existing application shell into focused layout components while preserving the approved visual design, responsive behavior, and temporary preview navigation.

The implementation follows component composition, separation of concerns, typed component contracts, and centralized navigation configuration.

No additional frontend dependencies are introduced by Task 09.

### Layout Structure

| File                                    | Responsibility                                                                      |
| --------------------------------------- | ----------------------------------------------------------------------------------- |
| `src/layouts/AppShell.tsx`              | Layout composition, shared layout state, and page content                           |
| `src/layouts/components/AppSidebar.tsx` | Primary navigation, administration links, account information, and preview controls |
| `src/layouts/components/AppTopbar.tsx`  | Topbar, breadcrumbs, account dropdown, and sidebar controls                         |
| `src/app/navigation.ts`                 | Page identifiers, labels, and navigation contracts                                  |
| `src/app/navigation-config.ts`          | Navigation groups, icons, and active-section mapping                                |

### Component Composition

AppShell composes the sidebar, topbar, mobile navigation drawer, and main content area.

Feature pages are supplied through the React `children` property.

The existing application layout CSS and responsive breakpoints remain unchanged.

AppSidebar renders navigation content without an additional layout wrapper, allowing the same component to be reused in both the desktop sidebar and mobile navigation drawer.

### Navigation Configuration

Navigation items are centrally defined in `src/app/navigation-config.ts`.

The configuration contains:

- Primary workspace navigation.
- Administrator navigation.
- Typed page identifiers.
- Corresponding Lucide icons.
- Active-section mappings.

The `getActiveSection` function maps customer and quotation subpages to their corresponding parent navigation sections.

### Layout State Management

AppShell owns the following shared UI states:

- `collapsed`: Controls desktop sidebar expansion.
- `mobile`: Controls mobile navigation drawer visibility.

Child components receive the required values and callbacks through typed props.

This maintains a single source of truth for shared layout state.

### Navigation Flow

Navigation actions are communicated through callbacks.

AppSidebar and AppTopbar do not directly manage the active application page.

AppShell forwards navigation requests to the existing `Go` function supplied by the preview layer.

Mobile navigation closes when a navigation or preview action is selected.

Task 09 retained the transitional navigation contract for integration with React Router in Task 10.

### Role-Based Navigation

Administrator navigation items are displayed when the supplied member has administrator privileges.

Sales employees receive primary workspace navigation without administrator-only menu items.

These conditions control interface visibility only and do not constitute secure authorization.

Actual permissions must be enforced by the backend.

### Accessibility

The layout preserves:

- Skip-navigation links.
- Semantic layout landmarks.
- Keyboard navigation.
- Radix dialog and dropdown interactions.
- Accessible navigation labels.

Sidebar controls expose their expanded state through ARIA attributes.

Navigation items communicate the current page or active section.

Decorative icons are hidden from assistive technologies where appropriate.

Runtime accessibility behavior must be verified through manual regression testing.

### Integration Boundaries

Task 09 did not introduce:

- React Router.
- URL-based navigation.
- Production authentication.
- Protected route enforcement.
- Mock API services.
- Backend REST API integration.
- Database persistence.

At that stage, the preview layer remained responsible for page selection, demonstration data, simulated roles, and preview scenarios.

### Validation

The refactoring must preserve existing visual identity, responsive navigation, account menus, role-based menu visibility, active navigation sections, and preview interactions.

Required quality checks:

```bash
npm run format:check
npm run lint
npm run build
```

Manual browser regression testing is required before merging.

### Next Development Stage

Task 10 introduced React Router, nested routes, URL-based navigation, and the foundation for protected routes.

Task 11 connects role-based interface behavior to centralized mock authentication state.

## 12. Application Routing and Protected Routes

### Overview

Task 10 replaced temporary state-based navigation with URL-based client-side routing using React Router v7 in Declarative Mode.

The existing application layout, feature pages, shared components, and design system are preserved.

The application continues to use fictional fixture data while preparing for functional frontend services and ASP.NET Core REST API integration.

### Routing Architecture

| File                            | Responsibility                                                                                                      |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `src/App.tsx`                   | Initializes BrowserRouter and, since Task 11, AuthProvider                                                          |
| `src/app/navigation.ts`         | Defines page identifiers, labels, and navigation contracts                                                          |
| `src/app/navigation-config.ts`  | Defines navigation groups and active-section mappings                                                               |
| `src/app/route-paths.ts`        | Defines URL patterns, route matching, URL generation, and return URL validation                                     |
| `src/app/access-policy.ts`      | Classifies administrator-only routes independently of navigation menus (Task 11)                                    |
| `src/app/RouteGuards.tsx`       | Provides session and administrator route guards                                                                     |
| `src/preview/Preview.tsx`       | Defines nested routes and manages demonstration scenarios; authentication is supplied by AuthProvider since Task 11 |
| `src/preview/PreviewScreen.tsx` | Connects matched routes and URL parameters to existing feature pages                                                |
| `src/layouts/AppShell.tsx`      | Provides the shared application layout                                                                              |

### Route Inventory

| Route                  | Page                  | Access        |
| ---------------------- | --------------------- | ------------- |
| `/`                    | Redirect to dashboard | Redirect      |
| `/login`               | Login                 | Public        |
| `/dashboard`           | Dashboard             | Signed-in     |
| `/customers`           | Customer list         | Signed-in     |
| `/customers/new`       | Create customer       | Signed-in     |
| `/customers/:id`       | Customer details      | Signed-in     |
| `/customers/:id/edit`  | Edit customer         | Signed-in     |
| `/quotations`          | Quotation list        | Signed-in     |
| `/quotations/new`      | Create quotation      | Signed-in     |
| `/quotations/:id`      | Quotation details     | Signed-in     |
| `/quotations/:id/edit` | Edit draft quotation  | Signed-in     |
| `/users`               | User management       | Administrator |
| `/settings`            | Company settings      | Administrator |
| `/activity`            | Activity history      | Administrator |
| `/profile`             | User profile          | Signed-in     |
| `/403`                 | Access denied         | Signed-in     |
| `/404`                 | Resource not found    | Signed-in     |
| `/error`               | General error         | Signed-in     |
| `*`                    | Unknown route         | Signed-in     |

The route inventory preserves all 17 application page identifiers.

### Nested Routes

Protected application routes are nested under the session guard and shared application shell.

The administrator routes are additionally nested under the administrator guard.

React Router's Outlet renders the matched child route inside the application layout.

The login route remains outside the authenticated application shell.

### Navigation Contracts

The existing Go navigation callback is preserved to avoid unnecessary modifications to feature components.

Navigation requests are converted into URLs through the getPagePath function and executed using React Router's useNavigate hook.

The active page is derived from the current location instead of independent React page state.

The existing navigation configuration remains responsible for active parent-section highlighting.

The Go callback is a transitional compatibility mechanism. Declarative links may be introduced during subsequent frontend improvements.

### Dynamic Route Parameters

Customer and quotation identifiers are represented as dynamic URL parameters.

The PreviewScreen component uses useParams to obtain record identifiers and locate the corresponding fictional records.

Unknown record identifiers redirect to the not-found page instead of displaying an unrelated default record.

### Query Parameters

The quotation creation route supports an optional customerId query parameter.

Example:

`/quotations/new?customerId=00000000-0000-4000-8000-000000001000`

A valid active customer is preselected when opening the quotation builder.

Unknown customer identifiers redirect to the not-found page.

Archived customers are not preselected for new quotations.

### Quotation Editing Restrictions

The quotation editing route only renders the builder for quotations in Draft status.

Attempts to edit Sent, Accepted, or Rejected quotations redirect to the corresponding quotation details page.

This behavior represents a frontend preview rule, not authoritative backend enforcement.

### Protected Routes

RequireSession redirects visitors without a mock session to the login page.

The requested internal URL is retained in navigation state for return navigation after demonstration login.

RequireAdmin redirects non-administrator users attempting to access administrative routes to the forbidden page.

Task 10 originally derived administrative routes from the management navigation configuration. Task 11 replaces this coupling with the independent access policy.

### Temporary Preview Session (Task 10 — Historical)

At the Task 10 stage, the application started without a signed-in session.

Submitting the existing login form in its normal scenario established an in-memory demonstration session.

No credentials were validated, transmitted, or persisted at that stage.

Logging out cleared the temporary session.

Reloading the application reset the temporary session. The requested internal route could be restored after demonstration login.

The preview role selector was available for testing administrator and sales employee scenarios.

Access to workspace preview pages required a demonstration session.

This mechanism has been superseded by the mock authentication architecture in Section 13.

### Security Boundaries

Client-side route guards do not provide production security.

All sensitive data access and business operations must be protected by server-side authentication and authorization.

Tasks 10 and 11 do not implement JWT, real credentials, secure token storage, or backend permission enforcement.

### Preview Scenarios

Existing loading, empty, error, invalid, success, and unsaved-change scenarios remain available where applicable.

Scenario state is associated with the current browser history entry to avoid applying a selected scenario to an unrelated route.

The existing quotation cancellation confirmation remains available. Global navigation blocking for unsaved changes is not introduced in this task.

### Browser History

The application is designed to support browser Back and Forward navigation, direct URL access, and client-side route transitions.

The shared layout remains mounted during ordinary workspace navigation.

### Deployment Considerations

Production hosting must support SPA history fallback so that direct requests to frontend routes serve the application's index.html.

API routes and static asset requests must not be incorrectly rewritten to the frontend application.

Production deployment configuration will be finalized during the deployment phase.

### Verification

Required quality checks:

- Formatting verification.
- ESLint.
- TypeScript compilation.
- Vite production build.
- Manual navigation and browser history testing.
- Dynamic and query parameter testing.
- Unknown route and unknown record testing.
- Temporary session and administrator guard testing.
- Existing responsive layout and preview scenario regression testing.

Actual verification results must be recorded after executing these checks.

### Remaining Technical Debt

- Authentication is temporary and demonstration-only.
- Fixture data is not persistent.
- Existing pages retain preview-specific dependencies.
- Production API services and validation remain unimplemented.
- Formal route-level integration tests will be introduced in the frontend testing phase.
- Global unsaved-change navigation protection remains unimplemented.

### Next Development Stage

Task 11 establishes mock authentication, shared authentication state, simulated user identities, and role-based application behavior.

The existing route guards are connected to that architecture.

## 13. Mock Authentication and Role-Based UI

Task 11 introduces centralized mock authentication through AuthProvider and AuthContext.

The application composition root initializes BrowserRouter and AuthProvider before rendering the application routes.

The authentication provider is responsible for the current user, authentication state, role derivation, login, logout, and temporary session restoration.

The useAuth custom hook provides access to the authentication context.

Fictional user records are shared between the authentication service and the existing preview fixtures.

The current user identity is supplied to the existing layout and feature components without duplicating authentication state.

### Authentication State

AuthProvider maintains a single current-user state.

Authentication status and administrator status are derived from that user.

The Preview component no longer maintains independent signed-in and administrator state.

### Route Guards and Access Policy

RequireSession and RequireAdmin consume the authentication context directly.

Administrator-only page classification is maintained independently in `app/access-policy.ts`.

Navigation configuration remains responsible for interface presentation rather than access policy.

### Session Restoration

The mock authentication service stores only a fictional user identifier in sessionStorage.

The current user is restored from the fictional account records when AuthProvider initializes, provided the stored identifier refers to an active account.

Passwords, real access tokens, and refresh tokens are not persisted.

### Integration Boundaries

The authentication service remains local and synchronous.

No ASP.NET Core authentication request is performed.

The existing client-side route guards provide demonstration restrictions only.

Production authentication and server-side authorization remain future development requirements.

For account information, session behavior, security limitations, and integration preparation, see [Mock Authentication](./mock-authentication.md).

## 14. Customer Service Foundation — Task 12

The frontend introduces a typed, asynchronous CustomerService contract and an independent mock service implementation. The existing Customer and Member models remain unchanged. Generic pagination and ApiError are reusable foundations for subsequent modules.

The customer seed module is the single definition of the original fictional customer records. The preview fixtures retain a transitional snapshot while the shared runtime service owns its private in-memory store. Tests use independent service instances.

The service checks the supplied mock actor, performs search, archival filtering, deterministic ordering and pagination, and implements create, update, and administrator-only archive operations. System-managed customer fields cannot be changed by request payloads. All permissions and data constraints remain subject to authoritative backend enforcement.

At the Task 12 stage the service was not yet connected to the UI. Task 13 connects the customer list to the service. Before enabling mutations, integrate affected screens with the shared runtime service and eliminate stale snapshot reads. No production API or database connection is introduced.

See [Customer Service Foundation](./customer-service.md) for contracts, provisional decisions, and integration boundaries. Task 12 local verification passed as reported by the developer: 24/24 service tests and 4/4 quality checks (terminal evidence), successful development server startup, and 9/9 browser regression checks (developer-reported). See [Verification Results](./customer-service.md#verification-results). Task 13 introduces service-backed list integration as described in Section 15.

## 15. Customer List Integration — Task 13

CustomersPage calls useCustomers with the current list query and obtains the current actor through the existing authentication context. The hook owns request identity, derived loading state and retry. The framework-independent customer-list-loader starts a service request, maps errors to user-safe messages, and ignores outcomes after cleanup. It does not abort network requests.

The list consumes service response items and pagination metadata directly. Existing controls remain usable, with a six-record page size and a reset to page one when search, filter or ordering changes. The service remains the only list filtering and ordering implementation. Existing preview loading and error scenarios continue through PreviewScreen; the empty preview bypasses the list request without changing stored records.

Only the customer list is connected to the shared runtime store. Other customer-dependent views still read fixture snapshots. No write operation is enabled through the UI in this task. Before enabling writes, migrate all affected readers or provide a shared refresh mechanism.

See [Customer List Integration](./customer-list.md) for implementation boundaries and verification. Task 13 local verification passed as reported by the developer: 32/32 automated tests (24 service and 8 loader tests), 4/4 standard quality checks, successful development server startup, and 13/13 browser regression checks. Automated results have terminal evidence; browser results are developer-reported. See [Task 13 verification](./customer-list.md#local-verification-results). Task 14 refines the existing query flow rather than reimplementing list operations.


## 16. Customer List Query Refinement — Task 14

CustomersPage uses a single typed reducer for raw search input, committed search, archival status, sort order and requested page. The query helper converts these controls into the existing CustomerListQuery contract. A cancellable 300 ms search timer commits meaningful search changes; the existing useCustomers hook pauses requests during a pending search while retaining its request-identity and cleanup logic. Reset restores all list defaults, and a recovery action returns an out-of-range page to the last valid page or page one for an empty result. No duplicate filtering or pagination is added to the view.

See [Customer List Query Refinement](./customer-list.md#8-query-controls-refinement--task-14) for policies, integration boundaries, preparation tests and local verification. Task 14 local verification passed as reported by the developer: 44/44 automated tests (24 service, 8 loader and 12 query), 4/4 standard quality checks, successful development server startup, and 9/9 manual regression checks. Automated checks have terminal evidence; manual results are developer-reported. See [Task 14 verification](./customer-list.md#local-verification-results--task-14). The service-backed list remains the only customer view integrated with the shared runtime source. No mutation or backend integration is enabled in this task.

## 17. Customer Creation & Validation — Task 15

React Hook Form and Zod are introduced for the normal customer creation form. The existing CustomerService remains authoritative for the local business operation and mock permissions. A successful submission displays a confirmation and links to details or the list; duplicate submissions are prevented within the mounted form. Edit and archive stay preview-only.

The route adapter now reads the shared service-backed directory for dependent screens, while the customer list retains its paginated hook. The directory follows the existing service page limit and uses route remounts to refresh data. Static customer fixtures remain for historical quote/activity seeds and preview sample IDs, not current record reads. This is a transitional in-memory solution, not a production query cache or server aggregation design. See [Customer Creation & Validation](./customer-creation.md) for dependency instructions, scope, limitations, and verification. Task 15 local verification: 54/54 automated tests passed before the submit-handler fix (terminal evidence), all 4/4 standard quality checks passed after the fix (terminal evidence), development server startup succeeded, and 10/10 manual regression checks passed as reported by the developer. The fixed commit has not yet been verified on GitHub. The non-blocking Vite chunk-size warning remains. See [Task 15 verification](./customer-creation.md#local-verification-results).

## 18. Customer Details & Quotation History — Task 16

The route adapter enables `useCustomerDetails` on customer and editCustomer routes and disables the full directory there. The direct reader invokes the existing `getCustomerById` operation on the shared service; request identity, cleanup and retry follow the existing async pattern. Invalid/missing identifiers use the existing 404 route; other failures show the generic error screen. The detail view preserves its tabs and archive preview, extracting a pure customer-ID history selector with deterministic newest-first ordering. The quotation data remains fixtures. Dashboard and quotation-dependent routes retain the directory; customer listing retains its paginated reader. No new dependency or mutation is introduced. See [Customer Details & Quotation History](./customer-details.md) for scope and verification. Task 16 local verification: 64/64 automated tests passed (terminal evidence), all 4/4 standard quality checks passed, and the development server started successfully. All 8/8 manual regression checks passed as confirmed by the developer on 8 December 2026; no independent browser execution is claimed. The existing non-blocking Vite chunk-size warning remains. See [Task 16 verification](./customer-details.md#local-verification-results--task-16).

## 19. Edit Customer & Form State Management — Task 17

The existing CustomerForm becomes a unified create/edit form. A small framework-independent helper selects editable defaults and the existing createCustomer/updateCustomer operation; both use the same Zod schema and service. React Hook Form owns form values, validation, dirty and submission state. The existing Modal protects dirty cancellation, reset restores defaults and successful save resets to returned values before offering detail/list navigation. Existing direct detail and directory readers refresh on route remount. No global navigation guard, new dependencies, real API, concurrency handling, audit event or persistent storage is introduced. See [Edit Customer & Form State Management](./customer-editing.md) for scope, provisional policies and verification. Task 17 local verification: 73/73 automated tests passed (terminal evidence), 4/4 standard quality checks passed, and development server startup succeeded. All 10/10 manual regression checks passed as confirmed by the developer on 8 December 2026. The existing non-blocking Vite chunk-size warning remains. No independent browser execution is claimed. See [Task 17 verification](./customer-editing.md#local-verification-results--task-17).

## 20. Customer Archive Workflow — Task 18

Task 18 activates administrator-only customer archival on the existing detail page. The existing Modal, archiveCustomer operation, and shared store are reused. The detail component displays a route-local archived snapshot only after service success; subsequent navigation rereads the authoritative mock service. Record identity, contact fields, creation time, quotation relationships and total customer count remain unchanged. The existing archive filter and new-quotation selection guard consume updated data. No restoration, deletion, audit write, real HTTP or persistent storage is introduced. See [Customer Archive Workflow](./customer-archive.md). Task 18 local verification: 82/82 automated tests passed (terminal evidence), 4/4 standard quality checks passed, and development server startup succeeded. All 9/9 manual regression checks passed as confirmed by the developer. No independent browser execution is claimed. The existing non-blocking Vite chunk-size warning remains. See [Task 18 verification](./customer-archive.md#local-verification-results--task-18).

## 21. Customer Module Testing & Refinement — Task 19

Task 19 adds two cross-feature integration tests and the dependency-free `npm test` command. Customer creation, list/query, detail, editing and administrator archive use one shared in-memory service. No application component, service, API contract, CSS or dependency is changed. Task 19 local verification: 84/84 automated tests passed via `npm test` (terminal evidence), 4/4 standard quality checks passed, and development server startup succeeded. All 4/4 final manual acceptance checks passed as confirmed by the developer on 9 December 2026. No independent browser execution or CI result is claimed. The existing non-blocking Vite chunk-size warning remains. Final documentation repository review is pending. See [Customer Module Testing & Refinement](./customer-module.md).

See [Task 19 local verification](./customer-module.md#local-verification-results--task-19).

## 22. Quotation Types, Contracts & Mock Service — Task 20

Task 20 introduces a shared mock quotation service and its typed DTOs. The original 36-record quotation seed is extracted without changing its data. The factory uses the existing customer service for live eligibility checks, and supports reference search, filters, pagination, draft writes and guarded state transitions. The current UI still consumes a separate read-only preview snapshot; functional readers must be migrated before UI writes. Sixteen new service tests and 78 prior non-Zod tests passed in isolation (94/94). The preparation target was 100 tests, including six Zod tests not run in isolation. Monetary precision, archived draft/reassignment policy, reference format, access, pagination and concurrency decisions remain provisional. See [Quotation Service Foundation](./quotation-service.md).

Task 20 local verification: 100/100 automated tests passed via `npm test` (terminal evidence), including all 84 prior tests and 16 new quotation service tests. All 4/4 standard quality checks passed, and the development server started successfully. All 4/4 manual regression checks passed as confirmed by the developer. No independent browser execution, CI result or exact tested local SHA is claimed. Final documentation repository review is pending. The existing non-blocking Vite chunk-size warning remains. See [Task 20 local verification](./quotation-service.md#local-verification-results--task-20).

## 23. Quotation List, Search & Filtering — Task 21

Task 21 connects only the quotation list to the shared `quotationService` via `useQuotations` and a cancellable-result loader. Reference search is debounced by 300 ms; status/customer filters and newest/oldest ordering reset pagination. Six records per page are requested from the service; filtering and sorting precede slicing. `sortOrder` is a mock-only OD-08 extension, not a finalized HTTP parameter. The existing table, toolbar, customer directory, pagination and empty-state components remain in use. Archived customers remain available as historical quotation filters. Loading, safe errors, retry, empty results and out-of-range recovery are supported. Details, customer history, dashboard and draft editors still use their previous quotation snapshot until Task 22; UI mutations remain disabled. Ten new automated tests passed in isolation; combined non-Zod regression 104/104. Full local target: 110 tests. See [Quotation List](./quotation-list.md).

Task 21 local verification: 110/110 automated tests passed via `npm test` (terminal evidence), including all 100 previous tests and 10 new quotation list tests. All 4/4 standard quality checks passed, and the development server started successfully. All 6/6 manual acceptance checks passed as confirmed by the developer. No independent browser execution, CI result or exact tested local SHA is claimed. Final documentation repository review is pending. The existing non-blocking Vite chunk-size warning remains. See [Task 21 local verification](./quotation-list.md#local-verification-results--task-21).

## 24. Quotation Details & History — Task 22

Task 22 migrates quotation details, draft editor, customer history and Dashboard to the existing shared quotation service. Direct detail requests use the route ID; history uses the canonical customer filter and Dashboard reads the full paginated directory. Existing list, layout and mock mutation rules remain unchanged. Only design-review sample navigation still uses quotation fixture IDs; no functional screen reads quotation content from fixtures. Eight new tests and 104 previous non-Zod tests passed in isolation (112/112); full local target is 118 tests. UI quotation writes remain previews until Tasks 23–26. Dynamic dashboard periods, monetary precision and production persistence/authorization remain future work. See [Quotation Details & History](./quotation-details.md).


### Task 22 — Repository Review

The Task 22 implementation was reviewed at commit `be7a51a8b20ca948ccc1b59346933c4000e76011`.

Quotation list, details, customer history, Dashboard and draft editor use the shared quotation service. Functional quotation fixture reads were removed from PreviewScreen. Existing feature boundaries, visual components and service mutation rules remain unchanged.

All eight new automated test definitions were verified. Local testing was reported as successful by the developer; the exact full-suite result was not independently verified.

Static implementation review passed and Task 22 was approved for merge. Subsequent Task 23 and Task 24 regression logs confirm that all eight QD tests pass. The earlier standalone run count and timing are not independently verified.

See [Task 22 repository review](./quotation-details.md#6-final-repository-review--task-22).

## 25. Quotation Creation & Customer Selection — Task 23

Task 23 introduces functional quotation creation through the existing shared quotation service.

The quotation builder supports active customer selection, empty drafts, valid initial items, duplicate submission protection, safe error handling and navigation to the created quotation's details.

The existing architecture and visual components are preserved. Design preview scenarios and existing draft editing remain non-mutating.

Local verification passed: 126/126 automated tests, 7/7 developer-reported manual acceptance checks and 4/4 quality checks.

The implementation was reviewed on main at commit `a40229875d746d0bc85a1a7353e6fbe938c95664`.

See [Quotation Creation & Customer Selection](./quotation-creation.md).

## 26. Quotation Items & Dynamic Form Arrays — Task 24

Task 24 refactors the quotation builder to React Hook Form, useFieldArray, useWatch and Zod. Registered nested item fields, stable UI-only identifiers, per-field validation and isDirty replace manual item state and manual keys. Current customer and item values drive the existing live total previews. The form accepts empty drafts, preserves preselection and existing draft defaults, and calls the existing shared creation helper. The submission lock covers validation and creation; existing draft updates and design previews remain non-mutating.

Local verification passed: 8/8 targeted tests (311.0451 ms), 134/134 full regression tests (1352.1939 ms), 7/7 developer-reported manual acceptance checks, 4/4 quality checks, production build and development startup. No failed, skipped, cancelled or todo tests. Static implementation review: approved, 97/100. Reviewed implementation: `2409df0cdc44ef603a9e6701be15cb5605464bbf`. Independent test execution, browser automation, CI results and exact tested working-tree equivalence are not claimed. Monetary precision and validation consolidation remain Task 25 scope; existing draft writes and status transitions remain Task 26 scope.

See [Quotation Items & Dynamic Form Arrays](./quotation-items.md).

## 27. Monetary Calculations & Validation — Task 25

Task 24 was approved (98/100) and merged at `628f516da143ac15552cbbc2ddac174bd0976243`. Task 25 centralizes amount validation, rounding, summation and TRY formatting in `features/quotations/quotation-money.ts`. The schema, old creation helper and authoritative mock service reuse numeric checks; the service validates untrusted runtime inputs independently and calculates response totals. The existing numeric DTO is preserved at the boundary. Builder live totals, details, shared list/history table, Dashboard cards and trend labels use the same engine; the legacy preview adapter delegates. Portfolio sums remain BigInt, with Number conversion only for approximate chart geometry and the bounded quotation response. Input locking starts before asynchronous validation, and submission is blocked while the discard confirmation is open.

The Task 25 mock MVP uses TRY only; quantity is 0.001–999,999.999 with up to three decimal places, and unit price is 0–999,999,999.99 TRY with up to two decimal places. Each line total and quotation total is capped at 999,999,999.99 TRY. Round each non-negative line to the nearest kuruş using half-up, then sum rounded line amounts. Empty drafts and zero-price items are allowed. Invalid precision, invalid numeric values and overflow are rejected rather than silently normalized. Portfolio totals sum valid quotations without the single-quotation cap. No tax, discount or currency conversion is introduced. Production approval of OD-06 and decimal enforcement in ASP.NET Core/PostgreSQL remain pending.

Local verification: 7/7 monetary unit tests (290.898 ms), 5/5 monetary integration tests (406.3811 ms), 146/146 full regression tests (1322.0559 ms), 8/8 developer-reported manual acceptance checks and 4/4 quality checks passed. Production build and development startup succeeded. No failed, cancelled, skipped or todo tests. Reviewed implementation: `966c8c44d398644b0cb9650efd21c6fd9a90818b`. Static code review: approved (97/100), with documentation verification and merge pending at the review snapshot. Full-suite execution and manual browser verification were developer-performed; independent full execution, CI results and exact tested working-tree equivalence are not claimed.

See [Monetary Calculations & Validation](./quotation-money.md).

## 28. Edit Draft & Status Transitions — Task 26

Task 25 was approved (98/100) and merged at `090f7300d74e0024eed1c54edec8273d0f35f96d`.

The existing `quotationService` is the only quotation store. `quotation-mutations.ts` maps draft updates to `updateQuotation(actor, id, { customerId, items })` and status changes to `changeQuotationStatus(actor, id, { status })`, bypassing writes in all non-normal scenarios. It provides UI transition guidance and safe operation-specific errors; the service independently validates the live record, actor, customer and monetary rules. The builder retains React Hook Form, Zod, fixed-point calculations, dirty-cancel confirmation and synchronous submission locking. On successful update it navigates to the same quotation ID. The details page renders the returned snapshot only after success, guards repeated confirmation, and retains the dialog on failure. The shared Modal supports an optional `busy` flag (default false) that disables close and prevents escape/outside dismissal during the request. Route remounts refresh readers when navigating; this is not a real-time subscription. The status timeline is derived from the current state, not an audit log.

The mock UI and service allow both active roles to edit Draft quotations, including empty drafts, and to replace the customer with an existing active customer. An archived customer cannot remain the selected customer when saving a normal draft update, and a draft associated with an archived customer cannot be sent. Draft -> Sent requires at least one valid line and valid monetary amounts. Sent -> Accepted or Rejected remains possible after customer archival. Sent and terminal quotations cannot be edited; repeated, reverse and otherwise disallowed transitions return 409 in the mock. Marking Sent does not send email. OD-04 and OD-09 production approval, transaction boundaries, stale-client versioning and distributed concurrency remain open.

Local verification: 12/12 targeted mutation tests (188.5451 ms), 158/158 full regression tests (1978.3039 ms), 10/10 developer-reported manual acceptance checks and 4/4 quality checks passed. No failed, cancelled, skipped or todo tests. Vite 8.3.8 production build and development startup succeeded. Reviewed implementation: `afcb5052844a3ee9256293328903b65be098bd6b`. Static code review: approved (97/100); documentation review and merge pending at this snapshot. The complete local suite and manual checks were developer-performed; independent full execution, CI, browser automation and exact tested working-tree equivalence are not claimed.

See [Edit Draft & Status Transitions](./quotation-mutations.md).

## 29. Dashboard Integration — Task 27

Task 26 was approved (98/100) and merged at `4c8fea9af32c77f14cf4677c4f7c75fc81d3c37b`.

The existing `useCustomerDirectory` and `useQuotationDirectory` hooks load all pages of the shared mock services on route entry. `PreviewScreen` disables both reads in the empty Dashboard preview and passes no fixture activity records to Dashboard. `dashboard-metrics.ts` derives all-time KPIs, status rows, sorted recent records and year-aware trend points. Dashboard captures one `Date` at mount; the date and chart share that clock. Monetary totals reuse `quotation-money.ts` and stay as BigInt minor units; invalid amounts remain null, displayed as a dash or chart error. SVG coordinates and axis ticks alone use approximate Number conversion. Zero quotation data is handled without division by zero. Existing shared components, styles, services and DTOs remain unchanged; standalone Activity History still uses fixtures. Navigation refreshes shared store reads, not a subscription or a transactionally consistent production snapshot.

Task 27 mock OD-07 policy: customer totals include archived records; active customer count excludes archived records. Quotation count, status distribution and total quotation value include all statuses and all creation dates; accepted count and value include only currently Accepted quotations. Recent records are sorted by creation timestamp descending with ascending ID tie-break; show up to five quotations and three customers, including archived customers. The 3/6-month selector affects only the quotation trend. Calendar months use Europe/Istanbul, include the current month through the screen clock snapshot, distinguish years and fill missing months with zero. Future and invalid timestamps are excluded from the trend; invalid timestamps are excluded from recent lists. The trend groups current quotation values by creation date, not historical snapshots, payments or acceptance dates. Accepted quotation value is not collected revenue. The recent customer list is not an audit log. Production metric approval, aggregation, precision-safe response serialization and performance verification remain open.

Local verification: 12/12 targeted Dashboard tests (229.0587 ms), 170/170 full regression tests (1539.0323 ms), 10/10 developer-reported manual acceptance checks and 4/4 quality checks passed. No failed, cancelled, skipped or todo tests. Vite 8.3.8 production build and development startup succeeded. The local full suite and manual checks were developer-performed. The delivered source package was inspected when the remote Task 27 branch was unavailable. Subsequent repository verification confirmed the clean Task 27 merge via PR #26 at `30dc6084693859df743e1f842f0ca094ea374c93`. All 15 changed files matched their pre-conflict-resolution versions by Git blob SHA; the current main retains this merge in its ancestry. Task 27 is closed and merged. No repeat test run was required solely for the cherry-pick and merge; the recorded local test evidence is unchanged. Independent full execution, CI, browser automation and exact tested working-tree equivalence are not claimed.

See [Dashboard Integration](./dashboard-integration.md).

## 30. Users, Settings & Profile — Task 28

Authentication and user management use the same `userService` singleton. `AuthProvider` stores the current account ID and uses `useSyncExternalStore` with stable frozen snapshots to resolve current user identity and role. Store updates notify subscribers synchronously. Successful profile-related edits refresh the header/sidebar and route authorization through AuthContext. Login resolves active users by normalized email; session restoration resolves an active ID from the current store. The session key remains `mini-crm:mock-session:v1`; only the ID is stored. Invalid or inactive restored IDs are removed when storage permits. The profile reads AuthContext and is read-only. The settings service receives a `requireAdmin` capability from the same user service. The user list and settings forms refresh local state after successful writes. Existing route guards remain unchanged. No new dependencies or CSS modifications are required.

Task 28 mock account policy: active administrators can list, create, update and deactivate users and read/update company settings. Sales employees can view their own read-only profile but cannot manage accounts or settings. The shared user store is seeded from fictional accounts and resolves the current actor by ID for administrative operations; inactive, unknown or absent actors are rejected, and a current non-admin is denied even if a stale actor claims Admin. New users receive a generated UUID and active status; edits preserve ID and active status. Names are trimmed and limited to 100 characters; email addresses are trimmed, lowercased, syntactically checked and limited to 254 characters; uniqueness includes disabled accounts. Admin must be a boolean. Self-demotion and self-deactivation are rejected; at least one active administrator must remain. Repeated deactivation of another already inactive account is a no-op. Settings allow company name (1–150 characters) and contact email only; language tr-TR and currency TRY are fixed. Normal scenarios mutate the in-memory store; non-normal design scenarios do not.

This is development-only behavior: all accounts use the existing public demonstration password, and full reload resets the user and company settings stores. A newly created account cannot restore a session after that reset; a seeded account can revert to its original role, email and active state. No cross-tab synchronization, durable storage, real password provisioning, account reactivation, credential recovery, audit log, HTTP endpoints, JWT or production authorization is implemented. A caller can forge a mock actor ID; the existing customer and quotation services still use their existing actor-snapshot checks and are not centralized production authorization boundaries. Production Identity, credential policies, session invalidation, record access, uniqueness constraints and concurrency remain open. The standalone Activity History is still fixture-based.

Local verification on 11 December 2026: 14/14 targeted account-management tests (241.3325 ms); 184/184 full regression tests (2217.4089 ms); 11/11 developer-reported manual acceptance checks; 4/4 formatting/lint/build quality checks passed. Zero failed, cancelled, skipped or todo tests. Vite 8.3.8 build and development startup succeeded. Reviewed implementation `bf638cb8559c8faf6094d3aa0799eb2514cc61dd` on `main` (12 source/test files), compared with pre-task main `4345493b152a71f88653c9c49744e4c2ebeb2c16`. Static review found no mandatory fix within the mock scope. Task 28 was finally approved (97/100), with all 11 documentation files verified on main at `fadd08f910ca31df31240c12a4993614015d034c`; no additional merge was required. The full runtime tests and manual acceptance were developer-performed, not independently rerun; CI, browser automation and exact tested working-tree equivalence are not claimed.

See [Account Management](./account-management.md).

## 31. Shared Loading & Error Handling — Task 29

Task 29 centralizes read-request lifecycle handling in `lib/read-request.ts`: synchronous throws and asynchronous rejections map to safe results, and cleanup suppresses obsolete successes and failures without cancelling the underlying work. Customer/quotation list adapters retain result contracts and map 401/403 to fixed Turkish messages; other errors use feature-specific generic messages. Detail adapters preserve the existing invalid/missing ID policy (400/404 become missing); authorization and unexpected detail errors remain errors. Both directory hooks retain request identity and all-page reads. Multiple-source feedback gives errors priority over loading, retries only currently failed sources, and treats idle, missing and successful reads as ready for page-specific handling. Empty results remain successful reads. No automatic retry or write replay is introduced. Existing mutation handlers and domain validation remain separate.

Shared LoadingState, ErrorState, RetryButton and Empty components retain the existing CSS and Turkish labels; loading/empty states expose role=status, errors use role=alert, decorative icons are hidden from accessibility trees and retry buttons are type=button. App wraps the router/authentication tree in an ErrorBoundary; PreviewScreen wraps ScreenContent in a separate page boundary. A page failure can be retried or left by navigation while the shell remains available. Retry resets the boundary and normal preview scenario; remounting can discard unsaved local form state. Application-level retry remounts its subtree; persistent faults may recur. React boundaries handle descendant render/lifecycle failures, not arbitrary event-handler or asynchronous failures, nor errors in their own fallback. The deliberate Dashboard renderError scenario is only selectable and throwable in Vite DEV mode. This is a development test path, not a production error simulation API.

Local verification on 11 December 2026: 14/14 targeted shared-read tests (268.6404 ms), 198/198 full regression tests (1666.8678 ms), 11/11 developer-reported manual acceptance checks, and 4/4 standard quality checks passed. No failed, cancelled, skipped or todo tests. Vite 8.3.8 production build and development server startup succeeded. Production preview and page boundary recovery are covered by the developer-reported manual checks, not a separate preview terminal log or independent browser automation. Reviewed implementation `65243573c8e150661a2f1cee7f80d4679da0680f` on main, one commit ahead of Task 28 documentation baseline `fadd08f910ca31df31240c12a4993614015d034c`, with exactly 18 source/test files changed. No mandatory source fix identified within the mock scope. Task 29 was finally approved (97/100), with implementation `65243573c8e150661a2f1cee7f80d4679da0680f` and all ten documentation files verified on main at `16faf41ca946a6f9a83a69c8c33823e4fe8f7da4`; no additional merge was required. The complete local suite and browser checks were developer-performed; exact tested working-tree equivalence and CI results are not claimed.

See [Shared Error Handling](./shared-error-handling.md).

## 32. Frontend Release v0.1.0 — Task 30

Task 30 declares eleven stable module-level React.lazy wrappers for Dashboard, customer list/details/form, quotation list/details/builder, users, settings, profile and activity. Named exports are adapted to default exports without changing feature modules. Login, shell, system pages, routing, and shared read/service dependencies remain eager. The existing page ErrorBoundary wraps Suspense with shared LoadingState; the application boundary is retained. Read failures still use Task 29 feedback. Failed dynamic imports may remain cached: the fallback offers explicit page reload as well as retry and warns that reload resets mock data. No automatic reload or mutation replay is introduced. RouteTitle updates the Turkish browser tab title from the matched URL. release.css adds constrained long-text wrapping, narrow viewport layout and focus refinements without redesign. Vite manifest is enabled; no warning limit override or new dependencies are introduced.

Developer local verification on 11 December 2026: 12/12 targeted bundle tests (123.2404 ms), 210/210 full regression tests (1650.6681 ms), 15/15 developer-reported manual checks and 4/4 standard quality checks passed. Zero failed, cancelled, skipped or todo tests. Vite 8.3.8 built 2433 modules in 1.15 s. The real build budget passed: initial static JavaScript 428.05 kB (141.26 kB gzip), all emitted JavaScript 613.18 kB, largest chunk 378.67 kB, initial reduction 28.96%, deferred modules 11/11. No chunk-size warning is present in the supplied build output. The complete local build and browser checks were developer-performed; independent full build, CI, browser automation, exact tested working-tree equivalence and real-user load-time improvement are not claimed.

The Task 30 implementation is on main at `4c4b02a7d4cc68966194ae345a2b761272b114a1`. All nine source/test/config files were statically reviewed; seven match the delivered package by Git blob SHA, and the remaining two have formatting changes consistent with the local Prettier output. The package and lockfile still declare 0.0.0 at that commit. Final closure requires version metadata 0.1.0, verification of this documentation, final main build/budget confirmation, and a verified tag and GitHub pre-release. No tag or publication is claimed.

See [Frontend Release](frontend-release.md).
