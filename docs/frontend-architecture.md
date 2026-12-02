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
