# APAC Claims Platform (`myclaim`) — Roadmap

A modular monolith claims management system built with Spring Boot and Angular, designed with dynamic database-driven configuration for multi-market support.

## Tech Stack
- **Backend:** Java 21, Spring Boot, Spring Data JPA, Flyway, PostgreSQL (Docker), Apache Kafka (claim events)
- **Frontend:** Angular (Standalone Components, Signals)

## Phase 1: Core Foundation (Completed)
- [x] Monorepo setup with local PostgreSQL via Docker Compose & Flyway migrations
- [x] Dynamic reference data API (Markets & Lines of Business)
- [x] Core Claims CRUD API with flexible `JSONB` incident details
- [x] Angular frontend with Role Switcher (`Claimant`, `Staff`, `Manager`)

## Phase 2: Workflow & Enhancements (Completed)
- [x] State machine validation for claim lifecycle transitions
- [x] Optimistic locking (`@Version`) to handle concurrent officer assignments
- [x] Request for Information (RFI) workflow & Audit Trail history (`V3` & `V4`)
- [x] Dynamic incident forms per Line of Business & Tailwind CSS UI polish

## Phase 3: Security, Analytics & Production Packaging
- [x] **Backend Security (JWT & RBAC):** Spring Security filter chain, `JwtAuthFilter`, `AuthController`, dan `@PreAuthorize` bagi peranan `CLAIMANT`, `STAFF`, dan `MANAGER`.
- [x] **CORS & API Stabilization:** Konfigurasi `CorsConfigurationSource` untuk `http://localhost:4200` serta lengkapkan endpoint `GET /api/v1/claims` dengan tapisan `marketCode`, `claimantId`, dan `status`.
- [x] **Frontend Auth & Route Guards:** Skrin `/login`, `AuthService`, `authInterceptor` (JWT Bearer token), dan `roleGuard` untuk melindungi laluan `/claimant`, `/staff`, dan `/manager`.
- [x] **Manager Analytics & KPI Dashboard:** Endpoint `GET /api/v1/analytics/summary` dan paparan 4 kad KPI (*Total Claims*, *Open / In Progress*, *Total Reserve*, *Total Settled*) pada `ManagerComponent`.
- [x] **Automated Testing (JUnit 5):** Unit test untuk transisi State Machine (`ClaimStatusTest`) dan integration test untuk `@Version` Optimistic Locking (`ClaimOptimisticLockTest`).
- [x] **Full-Stack Docker Compose:** `Dockerfile` (multi-stage) untuk Spring Boot backend dan Angular + Nginx frontend, disatukan dalam `docker-compose.yml` bersama PostgreSQL.

## Phase 4: APAC Enterprise Features
- [x] **4.1 Document & Evidence Upload:** Flyway `V5__documents_and_fx.sql`, `MultipartFile` upload/download API (`ClaimDocumentController`), 4-layer backend `FileValidator` (size, extension, MIME, magic-byte signature verification), and collapsible attachment panels in both `StaffComponent` and `ClaimantComponent`.
- [x] **4.2 Multi-Currency & FX Conversion:** Market-level currency codes (`MYR`, `SGD`, `THB`, `IDR`) with `fx_rate_to_usd` normalization in `AnalyticsController`, plus USD-normalized Reserve and Settled KPI cards in `ManagerComponent`.
- [x] **4.3 SLA & Escalation Tracker:** Flyway `V6__sla_tracking.sql`, automated `sla_due_at` and `priority` calculation in `ClaimService`, urgency-first queue sorting, red/amber/emerald SLA badges in Staff & Manager tables, and an **Overdue SLA** KPI card.
- [x] **4.4 Database User Management:** Flyway `V7__users_table.sql`, `AppUser` entity, `UserSeeder` with `BCryptPasswordEncoder`, and database-backed JWT authentication in `AuthController`.

## Phase 5: Hardening & Claims Operations (Completed)
- [x] **5.1 Policies & Coverage Check:** Flyway `V9__policies.sql`; a claim is accepted only if the policy belongs to the claimant, matches the market and line of business, and covers the incident date.
- [x] **5.2 Reserve & Payment Ledger:** Flyway `V10__claim_ledger.sql`, an append-only `claim_transactions` table (enforced by a DB trigger) whose rows drive the claim's reserve and settled totals. Payments only on `APPROVED` claims, never above the outstanding reserve or the sum insured.
- [x] **5.3 Rule-Based Triage:** Flyway `V11__triage_score.sql`, a `Triage` score with readable reasons; `HIGH` priority shortens the SLA.
- [x] **5.4 Session Security:** HttpOnly cookie sessions with short access tokens and hashed refresh tokens (`V12`), password reset by e-mail link (`V13`), and DB-backed rate limiting on failed logins and the public status check (`V14`).
- [x] **5.5 Claimant Notifications & Public Status:** E-mail on every status change (Mailpit locally) and a public claim status page (`/status`) by claim number and policy number.
- [x] **5.6 Upload Virus Scanning:** ClamAV `INSTREAM` scan before a file is stored (`docker compose --profile scan`).
- [x] **5.7 Operations:** Actuator health/readiness and Prometheus metrics on a separate management port, structured (ECS) JSON logs, and a Manager-only User Directory (`/manager/users`).

## Phase 6: Brainstorm Pain Points (Completed)
- [x] **6.1 SLA Pause during RFI:** Flyway `V16__sla_pause_on_rfi.sql`; `PENDING_INFO` stops the SLA clock and the claimant's reply resumes it with the time that was left.
- [x] **6.2 Payment Idempotency Keys:** Flyway `V17__ledger_idempotency_key.sql`; each reserve/payment entry carries a client key, so a retried request returns the original entry instead of posting money twice.
- [x] **6.3 Market Scoping:** Flyway `V18__user_market_scope.sql`; staff and managers see only the markets set on their account (empty = every market), enforced on the queue, claim file, actions and KPIs, and editable from the User Directory.
- [x] **6.4 Kafka Claim Events:** Flyway `V19__claim_event_outbox.sql`; a transactional outbox feeds the `claim-events` topic, consumed by the claimant e-mailer and by a live (SSE) manager dashboard filtered by market.

## Next Up
- [ ] Block assigning a claim to an officer who does not work in its market.
- [ ] Show only the caller's markets in the dashboard and new-claim market pickers.
- [ ] Shorten a paused SLA if the claim is escalated to `HIGH` while waiting on the claimant.
- [ ] Check incident dates in the market's time zone (`ClaimService.validateCoverage` allows one day ahead for now).
- [ ] Make e-mails exactly-once (Kafka delivery is at-least-once, so a rare duplicate e-mail is possible).
