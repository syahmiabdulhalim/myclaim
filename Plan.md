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

## Phase 2: Workflow & Enhancements (Up Next)
- [ ] State machine validation for claim lifecycle transitions
- [ ] Optimistic locking to handle concurrent officer assignments
- [ ] Request for Information (RFI) workflow & audit history
- [ ] Dynamic incident forms per Line of Business & UI polish