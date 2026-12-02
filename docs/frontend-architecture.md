# Frontend Architecture

## 1. Architecture Overview

The Mini CRM frontend is built with React, TypeScript, and Vite.

The project has transitioned from the UI/UX prototyping phase to the Frontend Engineering phase.

The architecture follows the separation of concerns principle to improve maintainability, scalability, and future backend integration.

## 2. Application Entry Point

### main.tsx

The application entry point is responsible for initializing React and mounting the root application component.

### App.tsx

The App component serves as the application composition root.

It currently renders the temporary Preview component and provides a foundation for future integration of:

- Application routing
- Global providers
- Authentication
- Application-level configuration

## 3. Directory Responsibilities

| Directory   | Responsibility                                           |
| ----------- | -------------------------------------------------------- |
| app/        | Application-level configuration and navigation contracts |
| components/ | Shared and reusable UI components                        |
| features/   | Feature-specific components and functionality            |
| layouts/    | Application layout components                            |
| lib/        | Shared utilities and helper functions                    |
| types/      | Shared TypeScript definitions                            |
| styles/     | Styling and design-related resources                     |
| preview/    | Temporary UI prototype and demonstration logic           |

## 4. Navigation Contracts

The `app/navigation.ts` module defines:

- `pageNames`: Application page identifiers and display names.
- `Page`: A type-safe union of supported page identifiers.
- `Go`: The temporary application navigation function contract.

These definitions are separated from the preview layer because they represent application-level concerns.

The current navigation contract is transitional and will eventually be replaced by React Router.

## 5. Dependency Rules

- Application navigation contracts belong to the `app/` directory.
- Shared components should remain independent of preview-specific configuration whenever possible.
- Preview-specific types and configuration must remain inside the `preview/` directory.
- Feature modules should use application-level navigation contracts.
- Circular dependencies should be avoided.
- Type-only imports should use the TypeScript `import type` syntax.

## 6. Preview Architecture

The Preview component temporarily manages page rendering, role switching, and demonstration scenarios.

The preview layer contains:

- `Preview.tsx`: Preview state management and rendering.
- `types.ts`: Preview-specific scenario definitions.
- `scenarios.ts`: Scenario labels and available scenario configuration.
- `fixtures.ts`: Demonstration data.
- `calculations.ts`: Preview-specific calculations.
- `PreviewNotice.tsx`: Preview-related notices.

Preview-specific responsibilities will be progressively replaced with functional application features.

## 7. Future Integration

The application foundation supports the following planned implementation stages:

| Task     | Planned Integration                       |
| -------- | ----------------------------------------- |
| 08       | Application architecture foundation       |
| 09       | Application layout and navigation         |
| 10       | React Router and protected routes         |
| 11       | Mock authentication and role-based UI     |
| 12+      | Mock API services and functional features |
| Phase 05 | ASP.NET Core REST API integration         |

No backend connection is introduced in Task 08.

## 8. Known Technical Debt

The following temporary dependencies remain:

- Preview-based page rendering.
- Temporary navigation function contracts.
- Preview-specific scenarios used by existing features.
- Static demonstration data.
- Simulated authentication and role switching.

These dependencies are intentionally retained to preserve existing functionality during the gradual transition to a functional application.

## 9. Validation

The architecture changes must preserve:

- Existing visual design.
- All 16 application pages.
- Navigation behavior.
- Role switching.
- Preview scenarios.

Validation commands:

```bash
npm run format:check
npm run lint
npm run build
```

Manual verification is also required.

## 10. Scope

Task 08 introduces architectural improvements without changing existing application behavior or adding unnecessary dependencies.

## 11. Application Layout and Navigation

### Overview

Task 09 separates the existing application shell into focused layout components while preserving the approved visual design, responsive behavior, and temporary preview navigation.

The implementation follows component composition, separation of concerns, typed component contracts, and centralized navigation configuration.

No additional frontend dependencies are introduced.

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

The existing navigation contract remains transitional until React Router is introduced in Task 10.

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

Task 09 does not introduce:

- React Router.
- URL-based navigation.
- Production authentication.
- Protected route enforcement.
- Mock API services.
- Backend REST API integration.
- Database persistence.

The preview layer remains responsible for page selection, demonstration data, simulated roles, and preview scenarios.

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

Task 10 will introduce React Router, nested routes, URL-based navigation, and the foundation for protected routes.

Task 11 will introduce mock authentication and connect role-based interface behavior to temporary application authentication state.
