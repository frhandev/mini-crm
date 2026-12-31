# Engineering Decisions

## 1. Purpose

This document records the principal engineering
decisions made during Mini CRM development.

The project prioritizes maintainability,
security, simplicity and reproducible execution.

## 2. Modular Monolith

Decision:

Use a single backend application with
separated domain, application, infrastructure
and API responsibilities.

Rationale:

The current scope does not justify
microservice infrastructure or distributed
transaction complexity.

Trade-off:

Application modules share a deployment lifecycle.

## 3. Same-Origin Production Hosting

Decision:

Serve the compiled React application
through ASP.NET Core in production.

Rationale:

Reduce deployment complexity and simplify
cookie authentication and API communication.

Trade-off:

Frontend and backend releases are coupled.

## 4. Identity Cookie Authentication

Decision:

Use ASP.NET Core Identity with secure
HTTP-only authentication cookies.

Rationale:

The application is a browser-based,
same-origin CRM system.

Trade-off:

Unsafe requests require antiforgery
protection and careful session management.

## 5. PostgreSQL and EF Core

Decision:

Use PostgreSQL as the relational database
and Entity Framework Core for persistence.

Rationale:

Provide relational constraints, transactions,
schema migrations and maintainable data access.

Trade-off:

The application depends on PostgreSQL
for persistent operations.

## 6. Customer Archival

Decision:

Archive customers instead of permanently
deleting them through the application.

Rationale:

Preserve historical quotations and
relational integrity.

Trade-off:

Archived records require explicit filtering
and eligibility checks.

## 7. Optimistic Concurrency

Decision:

Use conditional HTTP requests and ETags
for customer and quotation mutations.

Rationale:

Reduce accidental lost updates without
locking records during user interaction.

Trade-off:

Clients must handle stale-resource conflicts.

Customer content-based ETags retain an
accepted ABA limitation.

## 8. Explicit Database Initialization

Decision:

Apply production migrations and create
the first administrator through an explicit
initialization command.

Rationale:

Avoid uncontrolled schema changes during
normal application startup.

Trade-off:

Deployment requires a separate
initialization procedure.

## 9. Persistent Data Protection

Decision:

Persist encrypted ASP.NET Core Data
Protection keys outside the application
container filesystem.

Rationale:

Preserve authentication and antiforgery
continuity after container recreation.

Trade-off:

Persistent key storage and certificate
management are operational requirements.

## 10. Isolated Integration Testing

Decision:

Use temporary databases and isolated
Docker projects for integration testing.

Rationale:

Prevent automated tests from modifying
existing development or production data.

Trade-off:

Integration tests require Docker and
additional execution time.

## 11. Restricted MVP Scope

The following features are intentionally
outside the current MVP:

- Multi-tenant organization isolation.
- Distributed microservices.
- Advanced reporting infrastructure.
- Automated email notifications.
- Self-service password recovery.
- Automated database backup infrastructure.

Additional functionality should be introduced
only when justified by project requirements.

## 12. Cloud Hosting

Decision:

Use Render and Neon free-tier services
for the planned public demonstration.

Rationale:

Minimize recurring hosting costs and
operational maintenance.

Trade-off:

Free hosting may introduce cold starts,
resource constraints and service interruptions.

Status:

Approved for Package 13.

Cloud deployment has not yet been verified.
