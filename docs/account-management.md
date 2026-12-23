# Mini CRM — Users, Settings & Profile (Task 28)

> Historical frontend mock account management documentation.
> Real authentication is implemented in Package 03.
> Real account management and company settings integration
> remain deferred to Package 09.

## 1. Scope and review baseline

| Property | Value |
|---|---|
| Phase | Frontend Engineering |
| Review date | 11 December 2026 |
| Repository | `frhandev/mini-crm` |
| Task 27 closure | PR #26, `30dc6084693859df743e1f842f0ca094ea374c93` |
| Pre-task main | `4345493b152a71f88653c9c49744e4c2ebeb2c16` |
| Reviewed implementation | `bf638cb8559c8faf6094d3aa0799eb2514cc61dd` |
| Actual branch | `main` (implementation committed directly) |
| Prior regression baseline | 170 tests |
| Scope | FR-11, FR-12, profile; mock integration only |

Task 28 connects the user list, account creation/edit/deactivation, settings and profile to the existing authentication architecture. No production backend, database, audit log or new dependency is introduced. Task 27 is closed after resolving the old branch ancestry conflict using a clean branch. The final Task 27 merge is an ancestor of the current main. No remote write is performed by this review.

## 2. Requirements and provisional decisions

| Requirement | Coverage |
|---|---|
| FR-01 | Shared active-account lookup and mock session restoration |
| FR-02 | Admin-only management and current-role checks |
| FR-11 | Admin list, create, edit, deactivate and role management |
| FR-12 | Admin company settings read/update |
| FR-13 | Not implemented; standalone activity remains fixture-based |
| NFR-01 | Mock-only protection; production security is not satisfied |
| OD-10 / OD-12 | Mock feature selection and fictional account provisioning; production decisions open |

Task 28 mock account policy: active administrators can list, create, update and deactivate users and read/update company settings. Sales employees can view their own read-only profile but cannot manage accounts or settings. The shared user store is seeded from fictional accounts and resolves the current actor by ID for administrative operations; inactive, unknown or absent actors are rejected, and a current non-admin is denied even if a stale actor claims Admin. New users receive a generated UUID and active status; edits preserve ID and active status. Names are trimmed and limited to 100 characters; email addresses are trimmed, lowercased, syntactically checked and limited to 254 characters; uniqueness includes disabled accounts. Admin must be a boolean. Self-demotion and self-deactivation are rejected; at least one active administrator must remain. Repeated deactivation of another already inactive account is a no-op. Settings allow company name (1–150 characters) and contact email only; language tr-TR and currency TRY are fixed. Normal scenarios mutate the in-memory store; non-normal design scenarios do not.

## 3. Architecture and source files

Authentication and user management use the same `userService` singleton. `AuthProvider` stores the current account ID and uses `useSyncExternalStore` with stable frozen snapshots to resolve current user identity and role. Store updates notify subscribers synchronously. Successful profile-related edits refresh the header/sidebar and route authorization through AuthContext. Login resolves active users by normalized email; session restoration resolves an active ID from the current store. The session key remains `mini-crm:mock-session:v1`; only the ID is stored. Invalid or inactive restored IDs are removed when storage permits. The profile reads AuthContext and is read-only. The settings service receives a `requireAdmin` capability from the same user service. The user list and settings forms refresh local state after successful writes. Existing route guards remain unchanged. No new dependencies or CSS modifications are required.

| File (relative to frontend) | Responsibility |
|---|---|
| `src/features/users/user-contracts.ts` | Typed member inputs and service capabilities |
| `src/features/users/mock-user-service.ts` | Shared Map, immutable snapshots, validation and authorization |
| `src/features/users/UsersPage.tsx` | List, search, role filter, edit/create/deactivation dialogs |
| `src/features/settings/mock-company-settings-service.ts` | Isolated company store and live admin checks |
| `src/features/settings/SettingsPage.tsx` | Editable company fields, reset, feedback |
| `src/features/auth/mock-auth-service.ts` | Login and storage adapters using live user service |
| `src/features/auth/AuthProvider.tsx` | ID-based external-store subscription and current role |
| `src/features/profile/ProfilePage.tsx` | Current account details from AuthContext |
| `src/lib/account-policy.ts` | Runtime validators, safe error mapping, preview bypass |
| `src/preview/PreviewScreen.tsx` | Routes use services instead of members fixture |
| `src/preview/scenarios.ts` | User/settings loading, error, invalid and success scenarios |
| `tests/account-management.test.mjs` | Fourteen service, authentication and settings tests |

```mermaid
flowchart TD
    Seed[Fictional seed accounts] --> Store[Shared userService]
    Users[Users page] --> Store
    Store --> Auth[AuthProvider / current identity]
    Login[Login and session restoration] --> Store
    Auth --> Profile[Read-only profile and layout]
    Auth --> Guards[Existing route guards]
    Settings[Company settings service] -->|requireAdmin| Store
```

## 4. Permission matrix

| Operation | Active Admin | Active Sales |
|---|---|---|
| Login with valid demo credentials | Yes | Yes |
| View own profile | Yes | Yes |
| List/create/edit users | Yes | No |
| Change another user's role | Yes | No |
| Deactivate another user | Yes | No |
| Remove own Admin role / deactivate self | No | No |
| Read and update company settings | Yes | No |
| Change language or currency | No | No |

Unknown, inactive and absent actors cannot invoke management operations. The service checks the stored current role independently of route visibility. These checks do not authenticate a real network client.

## 5. Data contracts and validation

```typescript
// Existing Member remains compatible with the layout and business modules.
type Member = { id: string; name: string; email: string; admin: boolean; active: boolean };
type MemberInput = Pick<Member, 'name' | 'email' | 'admin'>;
type CompanySettings = { companyName: string; contactEmail: string; language: 'tr-TR'; currency: 'TRY' };
type CompanySettingsInput = Pick<CompanySettings, 'companyName' | 'contactEmail'>;
```

The mock validates runtime inputs before writes. It trims text, normalizes email using lowercase, checks its simple syntax and length, and prevents duplicate user emails even for inactive records. Protected input fields are ignored by explicit field mapping. UUID syntax is checked for update/deactivate; valid but unknown IDs return 404. Invalid requests leave the store unchanged. The public demonstration password is not added to Member or settings responses.

| Error | Meaning |
|---|---|
| 400 | Invalid input, email, role or identifier |
| 401 | Absent, unknown or inactive actor |
| 403 | Current actor lacks Admin role |
| 404 | Target user not found |
| 409 | Duplicate email, self-demotion/deactivation or remaining-admin invariant |
| 500 / unexpected | Generic safe feedback, no raw internal details |

## 6. Workflows

### 6.1 Account creation and login

1. Administrator opens the new-user modal and supplies name, email and role.
2. The normal scenario validates and creates an active record with a generated UUID.
3. The table refreshes from the shared store; search and role filters operate on the refreshed records.
4. The user can log in with the normalized email and public demo password without a full page reload.

### 6.2 Editing and deactivation

The existing user ID and active flag are retained during edits. Self-role selection is disabled in the UI and rejected by the service if bypassed. A successful current-user edit publishes a new frozen snapshot, updating profile and layout. Deactivation requires confirmation, preserves the record, is repeat-safe for another inactive account, and blocks subsequent login and administrative checks against that account. No reactivation operation exists.

### 6.3 Company settings

Settings are read from the admin-only service when entering the page. Name and contact email are controlled fields; save validates the entire proposed update before replacing the stored snapshot. Cancel restores the last saved values. Language and currency remain fixed, including when unexpected fields are passed directly to the service. Feedback distinguishes successful writes from preview actions and validation failures.

### 6.4 Session and preview behavior

The current account ID is stored in sessionStorage when possible. AuthProvider derives identity from the current active snapshot; logout clears storage and in-memory identity. A full reload resets stores to seeds. Newly created accounts disappear, and modified seed accounts return to their original values. All non-normal account mutation scenarios bypass the write callback. Loading/error design screens are rendered by the existing route adapter; invalid scenario shows validation feedback and success is a non-mutating preview. No audit trail is manufactured.

## 7. Automated verification

Run in `frontend`:

```bash
node --test tests/account-management.test.mjs
npm test
npm run format
npm run format:check
npm run lint
npm run build
npm run dev
```

| ID | Coverage | Local result |
|---|---|---|
| ACC-01 | Seed, response and instance isolation | Passed |
| ACC-02 | Anonymous, inactive, unknown and Sales management rejection | Passed |
| ACC-03 | Normalized creation, protected metadata and demo login | Passed |
| ACC-04 | Invalid input and duplicate email atomic rejection | Passed |
| ACC-05 | Identity/role updates and live authorization | Passed |
| ACC-06 | Self-demotion/deactivation rejection; stable current-user snapshot | Passed |
| ACC-07 | Record-preserving repeat-safe deactivation and login denial | Passed |
| ACC-08 | Malformed and missing ID rejection | Passed |
| ACC-09 | Successful snapshot notifications and unsubscribe | Passed |
| ACC-10 | Live session restoration and rejection of inactive/reset accounts | Passed |
| ACC-11 | Seed credentials, generic failures and unavailable storage | Passed |
| ACC-12 | Company settings persistence and protected fields | Passed |
| ACC-13 | Atomic invalid settings and non-normal preview isolation | Passed |
| ACC-14 | Safe error mapping | Passed |

Targeted run: 14/14 passed in 241.3325 ms. Full regression: 184/184 in 2217.4089 ms; zero failed, cancelled, skipped or todo.

| Suite | Passed |
|---|---:|
| Customer | 84 |
| Quotation service | 16 |
| Quotation list | 10 |
| Quotation details | 8 |
| Quotation creation | 8 |
| Quotation items | 8 |
| Monetary calculations | 12 |
| Quotation mutations | 12 |
| Dashboard | 12 |
| Account management | 14 |
| Total | 184 |

## 8. Manual acceptance

The developer confirmed all eleven checks. This is not an independent browser automation run.

| ID | Acceptance | Result |
|---|---|---|
| ACC-M01 | Admin access to users, settings and profile | Passed |
| ACC-M02 | Sales restrictions, including direct URL access | Passed |
| ACC-M03 | Create account and use search/role filter | Passed |
| ACC-M04 | Reject duplicate/invalid email and blank name | Passed |
| ACC-M05 | New account login without full reload | Passed |
| ACC-M06 | Update name, email and role; login and permissions reflect changes | Passed |
| ACC-M07 | Deactivate user and reject login | Passed |
| ACC-M08 | Current admin self-protection and profile/sidebar update | Passed |
| ACC-M09 | Settings save/revisit; fixed currency and language | Passed |
| ACC-M10 | Non-mutating preview scenarios | Passed |
| ACC-M11 | Customer, quotation, Dashboard, logout and reload regression | Passed |

## 9. Quality checks and build evidence

| Command | Result |
|---|---|
| `npm run format` | Passed |
| `npm run format:check` | Passed |
| `npm run lint` | Passed |
| `npm run build` | Passed |
| `npm run dev` | Started successfully |

| Metric | Task 27 | Task 28 |
|---|---:|---:|
| Vite | 8.3.8 | 8.3.8 |
| Modules | 2424 | 2427 |
| Build duration | 1.19 s | 1.64 s |
| JavaScript | 595.28 kB | 601.90 kB |
| JS gzip | 189.51 kB | 191.65 kB |
| CSS | 44.20 kB | 44.20 kB |
| CSS gzip | 9.70 kB | 9.70 kB |
| Dev startup | 365 ms | 817 ms |

The Vite warning for a chunk exceeding 500 kB is non-blocking. Review route-level code splitting at Task 30 rather than simply increasing the warning threshold. Local build times are not production performance measurements.

## 10. Limitations and deferred production work

This is development-only behavior: all accounts use the existing public demonstration password, and full reload resets the user and company settings stores. A newly created account cannot restore a session after that reset; a seeded account can revert to its original role, email and active state. No cross-tab synchronization, durable storage, real password provisioning, account reactivation, credential recovery, audit log, HTTP endpoints, JWT or production authorization is implemented. A caller can forge a mock actor ID; the existing customer and quotation services still use their existing actor-snapshot checks and are not centralized production authorization boundaries. Production Identity, credential policies, session invalidation, record access, uniqueness constraints and concurrency remain open. The standalone Activity History is still fixture-based.

## 11. Repository review and closure status

Local verification on 11 December 2026: 14/14 targeted account-management tests (241.3325 ms); 184/184 full regression tests (2217.4089 ms); 11/11 developer-reported manual acceptance checks; 4/4 formatting/lint/build quality checks passed. Zero failed, cancelled, skipped or todo tests. Vite 8.3.8 build and development startup succeeded. Reviewed implementation `bf638cb8559c8faf6094d3aa0799eb2514cc61dd` on `main` (12 source/test files), compared with pre-task main `4345493b152a71f88653c9c49744e4c2ebeb2c16`. Static review found no mandatory fix within the mock scope. Task 28 was finally approved (97/100), with all 11 documentation files verified on main at `fadd08f910ca31df31240c12a4993614015d034c`; no additional merge was required. The full runtime tests and manual acceptance were developer-performed, not independently rerun; CI, browser automation and exact tested working-tree equivalence are not claimed.

The implementation commit is already on main, not on `feature/account-management`. Do not replay it or reset main to recreate the missing feature branch. The subsequent documentation commit is also on main and has been verified; this task is closed. Previous formatting changes listed in the developer terminal output do not establish an exact tested commit SHA.

Suggested documentation commit:

```text
docs(accounts): finalize task 28 verification and task 27 closure
```

## 12. Next stage

Task 29 — Shared Loading & Error Handling is implemented and locally verified; see [Shared Error Handling](shared-error-handling.md). Task 30 — Frontend Release v0.1.0 remains next after Task 29 closure. Task 28 is fully approved and integrated.
