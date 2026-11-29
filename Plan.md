# APAC Claims Platform (`myclaim`) — Roadmap

A modular monolith claims management system built with Spring Boot and Angular, designed with dynamic database-driven configuration for multi-market support.

## Tech Stack
- **Backend:** Java 21, Spring Boot, Spring Data JPA, Flyway, PostgreSQL (Docker)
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