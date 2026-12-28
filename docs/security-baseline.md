# Security and Quality Baseline

## 1. Scope

- Package: 10 — Testing and Security
- Stage: 10.01 — Baseline and Dependency Audit
- Base branch: main
- Base commit: 10946f404bb7fba8f226ab51bb5c84c04468b16b
- Feature branch: feature/testing-security
- Verification date: 2026-12-27

The purpose of this stage is to establish a reproducible
security and quality baseline before security hardening.

## 2. Quality Gates

| Check                         | Result         |
| ----------------------------- | -------------- |
| Backend Release Build         | Passed         |
| Pending Model Changes         | None           |
| Frontend Regression           | 334/334 passed |
| ESLint                        | Passed         |
| Prettier                      | Passed         |
| Frontend Production Build     | Passed         |
| Clean Dependency Installation | Passed         |
| Git Ignore Verification       | 6/6 passed     |
| Git Diff Check                | Passed         |

Results are based on local developer execution logs.
They have not been independently reproduced by CI.

## 3. Dependency Audit

| Check                         | Result                      |
| ----------------------------- | --------------------------- |
| NuGet direct dependencies     | No reported vulnerabilities |
| NuGet transitive dependencies | No reported vulnerabilities |
| Initial npm audit             | 5 reported vulnerabilities  |
| Final npm audit               | 0 reported vulnerabilities  |
| Final npm production audit    | 0 reported vulnerabilities  |

### Initial Findings

| Dependency       | Reported Severity |
| ---------------- | ----------------- |
| cross-spawn      | Critical          |
| minimatch        | Moderate          |
| @ts-morph/common | Moderate          |
| ts-morph         | Moderate          |
| shadcn           | Moderate          |

### Remediation

The developer executed npm audit fix with the force option.

The resulting dependency changes were reviewed through
the package manifest, dependency tree, and lockfile status.

No direct dependency declarations were changed.

A clean installation using npm ci completed successfully.

Post-remediation verification:

- npm audit: 0 reported vulnerabilities.
- npm audit --omit=dev: 0 reported vulnerabilities.
- Frontend regression: 334/334 passed.
- ESLint: passed.
- Prettier: passed.
- Production build: passed.

Forced dependency upgrades should not be used routinely.
Future updates require compatibility and regression review.

Audit results reflect known advisories available at the
time of execution and do not guarantee vulnerability-free
dependencies.

## 4. Configuration Review

Reviewed files:

- .gitignore
- frontend/.gitignore
- backend/MiniCrm.Api/appsettings.json
- backend/MiniCrm.Api/appsettings.Development.json
- docker-compose.yml
- frontend/package.json

Observed controls:

- The tracked default connection string is empty.
- Docker Compose uses environment variables.
- PostgreSQL is bound to the loopback interface.
- Local environment files are excluded from Git.
- No visible credentials were identified in the reviewed
  configuration files.

## 5. Secrets Screening

| Check                          | Result             |
| ------------------------------ | ------------------ |
| Tracked sensitive filenames    | .env.example only  |
| Historical sensitive filenames | .env.example only  |
| Current content screening      | 16 candidate files |
| Confirmed exposed credentials  | None established   |
| Full historical content scan   | Not performed      |
| Git ignore verification        | 6/6 passed         |

Candidate files require manual inspection to distinguish
real credentials from configuration names, documentation,
and development or test values.

The developer subsequently confirmed manual review of
all sixteen candidate files, with no real credentials
identified.

This confirmation applies to the reviewed candidates
and does not constitute a complete historical secrets scan.

This preliminary screening does not establish that the
entire repository or its Git history is free of secrets.

Secret values must never be included in this document.

## 6. Known Deferred Findings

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

These findings include code-level defects and verification
tasks. They are not all confirmed exploitable vulnerabilities.

## 7. Changes

- Remediate reported npm dependency vulnerabilities.
- Update the frontend dependency lockfile.
- Extend Git ignore rules for local secrets.
- Exclude browser test artifacts.
- Protect nested Playwright authentication state.
- Establish the security and quality baseline.

No business features, database migrations, architecture
changes, or new direct dependencies were introduced.

## 8. Conclusion

The local quality gates and dependency audits passed.

The preliminary secrets screening has been completed,
with manual candidate review remaining to be confirmed.

The baseline is suitable for subsequent security hardening
once the remaining candidate review is completed.

The preliminary secrets screening and subsequent manual
candidate review have been completed.

No real credentials were reported in the reviewed
candidate files.

The baseline was accepted for subsequent security hardening.
