# Cloud Deployment Plan

## 1. Deployment Target

- Application: Mini CRM
- Public domain: https://crm.mferhan.com
- Application hosting: Render Free
- Database hosting: Neon Free
- Target recurring hosting cost: USD 0
- Deployment method: Docker
- Source repository: GitHub
- Status: Planned for Package 13

## 2. Architecture

The React frontend and ASP.NET Core backend will remain in a single Docker container. PostgreSQL will be hosted separately on Neon.

The existing local production Docker Compose configuration will remain supported independently of cloud deployment.

## 3. Cloud Configuration Requirements

- Bind the application to the port provided by Render.
- Support TLS termination at the hosting platform.
- Configure trusted forwarded headers.
- Preserve secure authentication and antiforgery cookies.
- Use encrypted PostgreSQL connections.
- Store encrypted Data Protection keys in persistent PostgreSQL storage.
- Store certificates and credentials using protected environment configuration.
- Provide an explicit and secure database initialization procedure.
- Disable development account seeding.
- Preserve same-origin frontend and API hosting.

## 4. Public Demo Security

- Use synthetic demonstration data only.
- Never expose the private administrator credentials.
- Restrict public demonstration accounts.
- Prevent public users from modifying administrative accounts.
- Establish appropriate write restrictions and data reset procedures.
- Review abuse prevention and rate limiting.

## 5. Free Hosting Constraints

Free hosting may introduce cold starts, resource limitations and service interruptions.

Current free-tier quotas, database availability, custom domain support and deployment restrictions must be verified before provisioning.

No paid subscription or paid resource may be activated without explicit approval.

## 6. Implementation Schedule

Cloud deployment will be implemented in Package 13 after the local release and final documentation are completed.

Local production verification does not constitute cloud deployment verification.
