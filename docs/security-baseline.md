# Security and Quality Baseline

## Scope

- Package: 10 — Testing and Security
- Stage: 10.01 — Baseline and Dependency Audit
- Base branch: main
- Base commit: 10946f404bb7fba8f226ab51bb5c84c04468b16b
- Feature branch: feature/testing-security

The purpose of this stage is to establish a reproducible
security and quality baseline before security hardening.

## Quality Gates

| Check                     | Expected Result      | Actual Result |
| ------------------------- | -------------------- | ------------- |
| Backend Release Build     | Success              | Pending       |
| Pending Model Changes     | None                 | Pending       |
| Frontend Regression       | 334 passing tests    | Pending       |
| ESLint                    | No errors            | Pending       |
| Prettier                  | All files formatted  | Pending       |
| Frontend Production Build | Success              | Pending       |
| Git Diff Check            | No whitespace errors | Pending       |

## Dependency Audit

| Check                           | Result  |
| ------------------------------- | ------- |
| NuGet direct dependencies       | Pending |
| NuGet transitive dependencies   | Pending |
| npm dependency audit            | Pending |
| npm production dependency audit | Pending |

Dependency findings must be evaluated according to
severity, applicability, and available remediation.

Forced dependency upgrades are not permitted without
reviewing compatibility and regression results.

## Configuration Review

The following files were reviewed at the base commit:

- .gitignore
- frontend/.gitignore
- backend/MiniCrm.Api/appsettings.json
- backend/MiniCrm.Api/appsettings.Development.json
- docker-compose.yml
- frontend/package.json

Observed controls:

- The tracked default connection string is empty.
- Docker Compose requires environment variables.
- PostgreSQL is bound to the loopback interface.
- Local environment files are excluded from Git.
- Development configuration contains no visible credentials
  in the reviewed files.

## Secrets Review

| Check                             | Result  |
| --------------------------------- | ------- |
| Tracked sensitive filenames       | Pending |
| Current tracked content screening | Pending |
| Historical filename screening     | Pending |

The screening performed in this stage is preliminary.
It does not establish that the complete Git history
is free of exposed credentials.

Secret values must never be included in this document.

## Known Deferred Findings

| ID     | Finding                                    | Planned Stage |
| ------ | ------------------------------------------ | ------------- |
| SEC-01 | Authentication logout and refresh race     | 10.02         |
| SEC-02 | Missing quotation response no-store policy | 10.03         |
| BUG-01 | Profile refresh after page navigation      | 10.02         |
| SEC-03 | API authorization verification             | 10.03         |
| SEC-04 | CSRF and protected field verification      | 10.03         |
| SEC-05 | Concurrency and persistence verification   | 10.03         |
| SEC-06 | Frontend response validation               | 10.04         |
| SEC-07 | Browser end-to-end verification            | 10.05         |

These findings include confirmed code-level defects and
verification tasks. They must not all be interpreted as
confirmed exploitable vulnerabilities.

## Changes

- Extend Git ignore rules for local secrets.
- Exclude browser test artifacts.
- Resolve existing frontend formatting violations if present.
- Establish the security and quality baseline.

No business features, database migrations, or new runtime
dependencies are introduced by this stage.

## Conclusion

Status: Pending local verification.

The baseline must be updated with actual command results
before this stage is approved.
