# APAC Claims Platform

[![APAC Claims Platform CI](https://github.com/syahmiabdulhalim/myclaim/actions/workflows/ci.yml/badge.svg)](https://github.com/syahmiabdulhalim/myclaim/actions/workflows/ci.yml)

A full-stack enterprise insurance claims management platform built for multi-market Asia-Pacific operations (`MY`, `SG`, `TH`, `ID`) across **Motor** and **Property** lines of business. Engineered with **Spring Boot 3 / Java 21**, **Angular 17+ (standalone)**, **PostgreSQL 16**, **Docker Compose**, and **GitHub Actions CI**.

---

## Architecture & Tech Stack

### Architecture Overview
The system follows a containerized client-server architecture with Flyway-managed schema migrations, role-aware REST endpoints, and an Angular single-page frontend:

* **Backend API (`backend/`):** Monolithic Spring Boot 3 service using Spring Security + JWT, Spring Data JPA / Hibernate, Flyway migrations (`V1`–`V7`), multi-layer document validation, FX normalization, and SLA calculation.
* **Frontend SPA (`frontend/`):** Angular 17+ standalone components styled with Tailwind CSS, serving role-tailored views for Claimants, Claims Staff, and Managers behind Nginx in production containers.
* **Database & Runtime (`docker-compose.yml`):** Orchestrates `postgres:16-alpine`, `backend`, and `frontend` with healthchecks and persistent volumes.

### Tech Stack
* **Backend:** Java 21, Spring Boot 3, Spring Security (JWT & `@PreAuthorize`), Spring Data JPA / Hibernate, Flyway, JUnit 5, Mockito
* **Frontend:** Angular 17+ (Standalone Components, Signals), TypeScript, Tailwind CSS, Nginx
* **Database & Infrastructure:** PostgreSQL 16 (Alpine), Docker & Docker Compose, GitHub Actions CI

---

## Key Features Across Phases 1–4

* **Phases 1–3 — Core Domain, Workflows & Auditability:**
  * Multi-market claims (`MY`, `SG`, `TH`, `ID`) and LOB-specific incident fields (`MOTOR` vehicle/workshop details and `PROPERTY` address/damage details).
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

1. **Clone and start all services:**
   ```bash
   git clone [https://github.com/](https://github.com/)syahmiabdulhalim/myclaim.git
   cd <your-repo-name>
   docker compose up --build -d