# GaMaWorks Insurance claims

[![GaMaWorks Insurance claims CI](https://github.com/syahmiabdulhalim/myclaim/actions/workflows/ci.yml/badge.svg)](https://github.com/syahmiabdulhalim/myclaim/actions/workflows/ci.yml)

A full-stack enterprise insurance claims management platform built for multi-market Asia-Pacific operations (`MY`, `SG`, `TH`, `ID`) across **Motor** and **Property** lines of business. Engineered with **Spring Boot 4 / Java 21**, **Angular 22 (standalone, signals)**, **PostgreSQL 16**, **Docker Compose**, and **GitHub Actions CI**.

---

## Architecture & Tech Stack

### Architecture Overview
The system follows a containerized client-server architecture with Flyway-managed schema migrations, role-aware REST endpoints, and an Angular single-page frontend:

* **Backend API (`backend/`):** Monolithic Spring Boot 4 service using Spring Security + JWT, Spring Data JPA / Hibernate, Flyway migrations (`V1`–`V11`), multi-layer document validation, FX normalization, and SLA calculation.
* **Frontend SPA (`frontend/`):** Angular 22 standalone components styled with Tailwind CSS 4, serving role-tailored views for Claimants, Claims Staff, and Managers behind Nginx in production containers.
* **Database & Runtime (`docker-compose.yml`):** Orchestrates `postgres:16-alpine`, `backend`, and `frontend` with healthchecks and persistent volumes.

### Tech Stack
* **Backend:** Java 21, Spring Boot 4, Spring Security (JWT & `@PreAuthorize`), Spring Data JPA / Hibernate, Flyway, JUnit 5, Mockito
* **Frontend:** Angular 22 (Standalone Components, Signals), TypeScript, Tailwind CSS 4, Nginx
* **Database & Infrastructure:** PostgreSQL 16 (Alpine), Docker & Docker Compose, GitHub Actions CI

---

## Key Features

* **Phases 1–3 — Core Domain, Workflows & Auditability:**
  * Multi-market claims (`MY`, `SG`, `TH`, `ID`, `PH`, `AU`, `GM`) and LOB-specific incident fields (`MOTOR` vehicle/workshop details and `PROPERTY` address/damage details).
  * Role-based workflows across **Claimant**, **Staff**, and **Manager** views, including claim assignment, status transitions, Request for Information (`RFI`) replies, and immutable audit trails.
* **Phase 4.1 — Secure Document & Evidence Handling:**
  * Upload, list, and download endpoints for claim evidence (`claim_documents`).
  * `FileValidator` enforcing a 5MB size cap, allowed extensions/MIME types (`PDF`, `JPG`, `PNG`), magic-byte signature inspection to reject disguised executables (such as `.exe` renamed to `.pdf`), and path-traversal guards.
  * Collapsible document upload/download panels in both the Claimant Portal and Staff Workbench.
* **Phase 4.2 — Multi-Currency FX Normalization:**
  * Market currency codes (`MYR`, `SGD`, `THB`, `IDR`) and `fx_rate_to_usd` normalization in analytics reporting so Managers view consolidated **Total Reserve (USD)** and **Total Settled (USD)** KPIs.
* **Phase 4.3 — SLA & Escalation Tracker:**
  * Automated `sla_due_at` and `priority` (`LOW`, `NORMAL`, `HIGH`) tracking via Flyway `V6__sla_tracking.sql` and `ClaimService`.
  * Claims queues sorted by urgency, visual `OVERDUE` / `Due in` / remaining-days badges, and a dedicated **Overdue SLA** KPI card on the Manager dashboard.
* **Phase 4.4 — Database User Management & Admin Controls:**
  * PostgreSQL `users` table (`V7__users_table.sql`), `AppUser` entity, `UserSeeder`, and `BCryptPasswordEncoder` authentication in `AuthController`.
  * Manager-only User Directory (`GET /api/v1/users`), account creation (`POST /api/v1/users`), enable/disable status toggling (`PATCH /api/v1/users/{id}/toggle-enabled`), and self-lockout protection.

* **Phase 5 — Claim file, money and the public:**
  * One claim file page (`/claims/:id`) shared by claimant, staff and manager, each seeing what their role allows.
  * Policy coverage check on filing (`V9`), an append-only reserve and payment ledger (`V10`): a claim cannot be approved without a reserve or settled without a payment.
  * Triage score and reasons on every claim (`V11`), and a queue with server-side search, filters, sort and pages.
  * Manager Users page (`/manager/users`).
  * Public status check (`/status`, `POST /api/v1/public/claim-status`): claim number and policy number must both match, the answer is the stage and dates only, limited to 10 checks a minute per IP.
  * Skeleton, load error and offline states; GaMaWorks Insurance brand.

* **Phase 6 — Sessions, mail, scanning and operations:**
  * Sign-in sets two HttpOnly, `SameSite=Strict` cookies: a 15-minute access token and a 7-day refresh token (`V12`) that rotates on every use. A refresh token used twice more than 30 seconds apart signs that user out everywhere. Disabling an account or resetting its password ends its sessions.
  * Sign-in is limited to 10 wrong passwords a minute per IP and per account.
  * Forgot and reset password (`/forgot-password`, `V13`): a single-use link valid for 30 minutes, e-mailed to the address on the account. The form answers the same whether or not the account exists.
  * The claimant is e-mailed each time their claim changes status, after the change is saved.
  * Uploads are scanned by ClamAV before they are stored (`app.clamav.host`). Set `app.clamav.required=true` in production to refuse uploads while the scanner is down.
  * Rate limits are counted in PostgreSQL (`V14`), so every backend instance shares one count.
  * Health (`/actuator/health`, with liveness and readiness) and Prometheus metrics (`/actuator/prometheus`) on the management port 8091, which is not published.
  * Gambia market (`GM`, dalasi, `V15`).

---

## Demo Credentials

Seeded automatically on startup for local testing (default password: `password123`):

| Username | Role | Access Scope |
| :--- | :--- | :--- |
| `claimant-01` | `CLAIMANT` | Submit claims, reply to RFIs, manage claim evidence |
| `staff-01` | `STAFF` | Pick up claims, advance statuses, issue RFIs, review/upload evidence, view SLA badges |
| `manager-01` | `MANAGER` | View cross-market analytics, USD FX totals, Overdue SLA KPIs, audit trails, and User Directory |

Demo policies for `claimant-01` (seeded by `V9__policies.sql`). A claim is accepted only when the policy belongs to the claimant, the market and line of business match, and the incident date is within the policy period:

| Policy | Market / LOB | Period | Sum insured |
| :--- | :--- | :--- | :--- |
| `POL-MY-1001` | MY / MOTOR | 2026-01-01 to 2027-12-31 | MYR 80,000 |
| `POL-SG-2001` | SG / PROPERTY | 2026-01-01 to 2027-12-31 | SGD 500,000 |
| `POL-MY-0999` | MY / MOTOR | 2024 (expired, for testing rejection) | MYR 60,000 |

---

## Quick Start with Docker Compose

```bash
git clone https://github.com/syahmiabdulhalim/myclaim.git
cd myclaim
docker compose up --build -d
```

| Service | URL |
| :--- | :--- |
| Web app | http://localhost:4200 |
| API | http://localhost:8081/api/v1 |
| PostgreSQL | localhost:5432 (`myclaim` / `postgres` / `password`) |
| Mailpit (e-mails the app sends) | http://localhost:8025 |

To scan uploads for viruses, start ClamAV as well: `docker compose --profile scan up -d`. It needs about 1 GB of memory, and its first start takes a few minutes to download signatures. Without it, uploads are stored unscanned and a warning is logged.

In production also set `APP_COOKIES_SECURE=true` (HTTPS only), `APP_JWT_SECRET`, `APP_CLAMAV_REQUIRED=true`, and `SPRING_MAIL_*` for your mail server.

Flyway applies every migration on start. **Back up an existing database before pulling new migrations**: they change data in place and are not rolled back.

## Tests

```bash
cd backend && ./mvnw test                 # unit and integration tests (integration needs PostgreSQL)
cd frontend && npx ng test --watch=false  # frontend unit tests
cd frontend/e2e && npm install && npm run e2e   # browser tests against a running app, see frontend/e2e/README.md
```

The e2e tests write claims, payments and users. Run them against a scratch database, never one you want to keep. CI runs all three on every pull request.

## Behind a proxy

The public status limit (10 checks a minute) counts per caller IP, taken from the connection itself.

* **Local Docker Desktop:** every caller reaches the containers as the Docker gateway (`172.17.0.1`, checked on 2026-12-21), so everyone on that machine shares one quota. Harmless for development; nothing to change.
* **Production behind a load balancer or reverse proxy:** set `SERVER_FORWARD_HEADERS_STRATEGY=native` on the backend so the client address from `X-Forwarded-For` is counted. Set it only when a proxy you control is the sole way in: Tomcat trusts that header from private addresses (10.x, 172.16–31.x, 192.168.x), so without a proxy in front a caller could forge it and dodge the limit.
* **More than one backend instance:** the counts are kept in PostgreSQL, so every instance shares them and a restart forgets nothing.
