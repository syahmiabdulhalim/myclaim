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

## Phase 3: Security, Analytics & Production Readiness (Planned)
- [ ] Spring Security & JWT authentication with role-based access control (`@PreAuthorize`)
- [ ] Angular `AuthInterceptor` and route guards replacing the mock Role Switcher
- [ ] Manager analytics summary endpoint & KPI dashboard cards
- [ ] Automated unit and integration tests (State Machine & Optimistic Locking)
- [ ] Full-stack Docker Compose setup (`backend` + `frontend` + `postgres`)