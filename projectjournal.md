# Project Journal — APAC Claims Platform (`myclaim`)

A running log of architectural decisions, bugs hit, and lessons learned while building `myclaim` (Spring Boot + PostgreSQL + Angular).

---

## Entry 1: Phase 1 — Backend Foundation, Flyway & CRUD
**Date:** 2026-11-28

### What I Built
- Set up a monorepo (`backend/`, `frontend/`, `docker-compose.yml`) with Java 21, Spring Boot 4.2.0, PostgreSQL 16 (port `5433`), and Flyway.
- Built DB-driven reference tables (`markets`, `lines_of_business`) and the core `claims` table with a PostgreSQL `JSONB` column (`incident_details`) mapped via `@JdbcTypeCode(SqlTypes.JSON)`.
- Implemented full CRUD endpoints (`/api/v1/reference/*`, `/api/v1/claims/*`), externalized CORS configuration via `application.properties`, and centralized error handling with `GlobalExceptionHandler`.

### Issues Hit & Lessons Learned
1. **404 on `localhost:8080` (Port Collision)**
   - *Symptom:* `curl http://localhost:8080/api/v1/reference/markets` returned an HTML 404 from `Apache Tomcat/8.5.24`.
   - *Root Cause:* Another Tomcat service was already occupying port `8080`, while Spring Boot was running on Tomcat 11 at port `8081`.
   - *Takeaway:* Always check the server signature in error responses and verify the active port in startup logs.

2. **Empty Array `[]` from Reference Endpoint (Flyway Naming)**
   - *Symptom:* Endpoint connected to PostgreSQL fine, but `markets` returned `[]`.
   - *Root Cause:* Renaming `V1__init_phase1.sql` to `init_phase1.sql` caused Flyway to silently ignore the migration. Meanwhile, Hibernate `ddl-auto=update` had created empty tables.
   - *Fix:* Restored the `V1__init_phase1.sql` naming convention (strictly `V<num>__<desc>.sql` with a double underscore), reset the Docker volume (`docker compose down -v && docker compose up -d`), and switched Hibernate to `ddl-auto=validate` so Flyway owns schema changes.

3. **Missing Validation Dependency**
   - *Symptom:* Compile failure (`package jakarta.validation does not exist`) on `@Valid` and `@NotBlank`.
   - *Fix:* Added `spring-boot-starter-validation` to `pom.xml`.

4. **Cleaner Exception Payloads**
   - Refactored `GlobalExceptionHandler` from nested `ResponseEntity>` to a Java `record ErrorResponse`, making the code cleaner and less error-prone.

---

## Entry 2: Phase 1 — Angular Frontend & GitHub Monorepo Push
**Date:** 2026-11-28

### What I Built
- Initialized the Angular frontend with Standalone Components, `provideHttpClient()`, Signals (`RoleService`), and `ClaimService`.
- Built the Navbar Role Switcher (`CLAIMANT`, `STAFF`, `MANAGER`) and three working portals wired to the Spring Boot API.

### Issues Hit & Lessons Learned
1. **Modern Angular File Naming & Default Template**
   - *Symptom:* Hit `TS2307` import errors and kept seeing the default `"Hello, frontend"` page even when the URL routed to `/claimant`.
   - *Root Cause:* Newer Angular CLI generates `app.ts` / `app.html` (without `.component`), so editing a separate `app.component.ts` had no effect.
   - *Fix:* Updated `app.ts` directly and aligned component import paths in `app.routes.ts`.

2. **Monorepo `.git` Trap**
   - *Takeaway:* Angular CLI initializes its own `.git` folder inside `frontend/`. Removing `frontend/.git` before committing at the root prevents GitHub from treating `frontend/` as an empty submodule.

3. **GitHub Email Privacy Rejection (`GH007`)**
   - *Symptom:* `git push` was rejected with `GH007: Your push would publish a private email address`.
   - *Takeaway:* GitHub blocks pushes when local Git commits use a private email while privacy protection is enabled. Solved by configuring GitHub's `noreply` email (or adjusting privacy settings) and amending the commit author.

---

## Entry 3: Phase 2 — State Machine & Optimistic Locking
**Date:** 2026-11-29

### What I Built
- Added Flyway migration `V2__add_claim_version.sql` and `@Version` on the `Claim` entity to guard against concurrent officer pick-ups/updates (`409 Conflict`).
- Replaced raw `String` statuses with a `ClaimStatus` enum defining explicit `allowedTransitions()`.
- Enforced transition checks inside `ClaimService` so invalid lifecycle jumps (e.g., `SUBMITTED` → `APPROVED`) fail fast with `400 Bad Request`.

### Key Takeaway
- Enforcing state transitions and optimistic locking at the domain/service layer keeps workflow integrity guaranteed regardless of how the frontend or external API clients call the backend.

---

## Next Up
- Update the Angular Staff Workbench to support the full state machine flow (`Pick Up` → `Start Review` → `Approve` / `Reject` → `Settle`).
- Build dynamic `incidentDetails` inputs per Line of Business (Motor vs. Property).
- Implement the RFI (`PENDING_INFO`) workflow and audit trail.

---

## Entry 4: Phase 2 Completion — RFI, Dynamic Forms, Audit Trail & Tailwind UI
**Date:** 2026-11-29

### What I Built
- Added Flyway `V3` (`information_requests`) and `V4` (`claim_audit_logs`) to support the `PENDING_INFO` RFI loop and full claim lifecycle auditing.
- Built dynamic `incidentDetails` inputs on the Claimant portal (`MOTOR` vs `PROPERTY`) mapped straight to PostgreSQL `JSONB`.
- Styled the Angular Staff Workbench with Tailwind CSS v4, status badges, and an expandable Audit Trail panel.

### Issues Hit & Lessons Learned
1. **TypeScript Strict Index Signature (`TS4111`)**
   - *Symptom:* Binding `[(ngModel)]="incidentDetails.plateNumber"` failed when typed as `Record<string, any>`.
   - *Fix:* Typed `incidentDetails` as `any` (or an explicit interface) for clean template binding, and ensured `Claim` & `InformationRequest` exports remained intact in `claim.model.ts`.
2. **Silent `400 Bad Request` on Form Submit**
   - *Takeaway:* Always wire an `error` callback in Angular `.subscribe({ next, error })` and inspect `HttpErrorResponse.error.details` in DevTools Network to immediately spot which `@Valid` constraint failed on the backend.

   ## 2026-11-29 — Phase 3 Complete: Security, Analytics, Testing & Dockerization

### Pencapaian Utama
- **Keselamatan & RBAC:** Mengaktifkan Spring Security dengan pengesahan JWT (`Bearer` token) dan kawalan akses berasaskan peranan (`CLAIMANT`, `STAFF`, `MANAGER`). Di frontend Angular, `authInterceptor` dan `roleGuard` memastikan setiap portal hanya boleh diakses oleh peranan yang sah.
- **Analitik Pengurusan:** Membina `AnalyticsController` (`GET /api/v1/analytics/summary`) khusus untuk peranan `MANAGER` dan mengintegrasikan 4 kad KPI terus ke dalam `ManagerComponent`.
- **Ujian Automatik:** Menambah `ClaimStatusTest` untuk mengesahkan peraturan State Machine dan `ClaimOptimisticLockTest` untuk mengesahkan perlindungan konkurensi `@Version`.
- **Pakej Deployment:** Menyediakan multi-stage `Dockerfile` untuk backend (Temurin 21) dan frontend (Node 22 + Nginx dengan sokongan SPA routing) serta menguji keseluruhan stack melalui `docker compose up --build -d`.

### Isu Diselesaikan
- Menaik taraf versi Node.js ke v22 melalui `nvm` untuk memenuhi keperluan Angular CLI.
- Menyelesaikan ralat CORS (`403 Forbidden`) dengan menambah bean `CorsConfigurationSource` dalam `SecurityConfig`.
- Memulihkan endpoint `@GetMapping` dalam `ClaimController` dan melengkapkan logik tapisan dalam `ClaimService.getClaims()`.
- Memindahkan fail ujian JUnit daripada `src/main/java` ke `src/test/java` supaya skop kebergantungan `test` berfungsi dengan betul.

### Langkah Seterusnya (Phase 4 — Cadangan)
- Muat naik dokumen bukti tuntutan & RFI.
- Penukaran mata wang serantau APAC (Multi-Currency FX).
- Penjejakan SLA & eskalasi tuntutan tertunggak.

## 2026-11-29 — Phase 4 Complete: APAC Enterprise Features

### Key Achievements
- **Secure Document Management (4.1):** Implemented `claim_documents` storage and REST endpoints (`POST /claims/{id}/documents`, `GET /claims/{id}/documents`, `GET /documents/{docId}/download`). Added `FileValidator` to enforce a 5MB limit, PDF/JPG/PNG allowlists, MIME checks, and magic-byte inspection to block spoofed files. Wired upload/download panels with client-side validation into both the Staff Workbench and Claimant Portal.
- **Multi-Currency FX Reporting (4.2):** Added `fx_rate_to_usd` to `markets` and updated `AnalyticsController` to normalize cross-market reserves and settlements into USD (`totalReserveUsd`, `totalSettledUsd`) for executive reporting.
- **SLA & Escalation Tracking (4.3):** Added `sla_due_at` and `priority` (`LOW`, `NORMAL`, `HIGH`) via Flyway `V6__sla_tracking.sql`. Automated SLA calculation across claim lifecycle transitions, sorted queues by most urgent deadline first, and surfaced live `OVERDUE` / `Due in` badges plus an **Overdue SLA** Manager KPI card.
- **Database-Backed Authentication (4.4):** Migrated demo accounts out of hardcoded memory into PostgreSQL (`V7__users_table.sql`) using `AppUser`, `UserSeeder`, and `BCryptPasswordEncoder` inside `SecurityConfig` and `AuthController`.

### Issues Resolved
- Fixed a Flyway `V5` migration failure (`column "currency_code" already exists`) by making `V5__documents_and_fx.sql` idempotent with `IF NOT EXISTS`.
- Resolved Angular production build errors (`TS2551` / `TS2339`) caused by outdated `totalReserve`/`totalSettled` bindings and template blocks placed outside `@if` / `@for` scopes in `ManagerComponent` and `StaffComponent`.
- Diagnosed local PostgreSQL connection timeouts (`08001`) by verifying Docker port publishing (`5432:5432`) and container health.

### Next Steps
- Add JUnit 5 unit tests for `FileValidator` (valid files, oversized payloads, and spoofed extensions) and SLA calculation logic.
- Optional: Add a Manager-only User Directory view (`GET /api/v1/users`) and finalize `README.md` with architecture diagrams and Docker quick-start instructions.

---

## 2026-12-21 — Phase 5 & 6: Hardening, then the Brainstorm Pain Points

### Phase 5 (built after Phase 4, recorded here)
- **Policies (`V9`):** claims are checked against a real policy: holder, market, line of business and policy period. One error message covers "missing" and "someone else's" so claimants cannot probe policy numbers.
- **Ledger (`V10`):** reserve and payment changes are rows in an append-only `claim_transactions` table (a trigger refuses `UPDATE`/`DELETE`); the claim's totals are running sums. Closing a claim releases any unpaid reserve.
- **Triage (`V11`):** a pure `Triage.score` function with readable reasons; escalation to `HIGH` pulls the SLA in, never out.
- **Sessions & abuse (`V12`–`V14`):** HttpOnly cookies, 15-minute access tokens, refresh tokens stored as SHA-256 hashes, one-time password reset links, and per-minute rate limits counted in PostgreSQL so all instances share them.
- **Also:** claimant e-mails on status changes, a public status page, ClamAV upload scanning, Actuator + Prometheus on a separate port, ECS JSON logs, and the Manager User Directory.

### Phase 6 — the four pain points from `Brainstorm.md`
1. **SLA pause during RFI (`V16`).** `Claim.setStatus` was already the one place every status change goes through, so pause and resume live there: entering `PENDING_INFO` saves the seconds left and clears `sla_due_at`; the reply restores it. Clearing the deadline meant the overdue KPI, the "due soon" filter and the SLA sort all handled paused claims with no changes. An overdue claim stays overdue after the reply.
2. **Idempotency keys (`V17`).** The ledger endpoint requires an `idempotencyKey`; a unique index on `(claim_id, idempotency_key)` backs it. A replay returns the original row even if the claim has moved on since; the same key with a different amount is a `409`. The frontend reuses the key while the same entry is resent.
3. **Market scoping (`V18`).** `users.market_codes` (empty = every market) is read from the database on each request through `MarketScope`, so a change applies at once instead of when the token renews. Out-of-market claims return `404` (ids don't leak); claimants are unaffected.
4. **Kafka (`V19`).** Chose a **transactional outbox** over "send after commit": `AuditService.log` writes the event in the same transaction as the change, and `OutboxRelay` sends it to `claim-events` every second (`FOR UPDATE SKIP LOCKED`, oldest first, stopping at the first failure). Two consumers: `claim-email` (one group, each e-mail sent once) and a per-instance dashboard group that pushes Server-Sent Events to open manager dashboards. With no broker configured, the relay calls the same handlers in-process, so tests and local runs need no Kafka.

### Issues Hit & Lessons Learned
1. **Integration tests without Docker.** In WSL without Docker Desktop integration, every `@SpringBootTest` failed on `Connect timed out`. A throwaway cluster from the installed PostgreSQL 16 binaries (`initdb` + `pg_ctl` on a spare port, `SPRING_DATASOURCE_URL` pointed at it) ran the full suite and verified `V16`–`V19`.
2. **SSE and Spring Security.** An `SseEmitter` finishes with an async dispatch that is authorized again; `JwtAuthFilter` now overrides `shouldNotFilterAsyncDispatch()` to authenticate it from the cookie too.
3. **Test the real Kafka path.** `spring-kafka-test`'s `@EmbeddedKafka` gave an end-to-end test (outbox → relay → topic → both consumers) without a broker.
4. **`crypto.randomUUID()` needs a secure context** (HTTPS or localhost); keep that in mind if the app is ever served over plain HTTP on a LAN address.

### Next Steps
- Officer assignment and market pickers should respect market scope.
- Shorten a paused SLA on escalation to `HIGH`; check incident dates in the market's time zone.
- Revert the temporary `apiBaseUrl` (port 8082) in `frontend/src/environments/environment.ts` before committing.


---

## 2026-12-22 — Next Up cleared: market scope, SLA, time zones, e-mail

### Key Achievements
- **Officer assignment respects market scope.** `ClaimService.assignClaim` checks the officer's markets through `MarketScope.ofOfficer`. It returns `400` for an unknown, disabled or claimant account, and for an officer outside the claim's market.
- **Market pickers show the caller's markets.** `GET /reference/markets?mine=true` filters by `MarketScope`. The manager dashboard and the new-claim form use it. The Users page still lists every market, because managers grant markets to others.
- **Paused SLA shortens on escalation.** If `applyTriage` escalates a claim to `HIGH` while it waits in `PENDING_INFO`, it caps the saved `sla_paused_seconds` at the `HIGH` `IN_REVIEW` window (36h), and never lengthens it. `PENDING_INFO` is only reachable from `IN_REVIEW`, so that stage is fixed.
- **Incident dates in the market's time zone (`V20`).** `markets.time_zone` holds an IANA zone. `validateCoverage` rejects dates after the market's local today, which replaces the old "one day ahead in UTC" allowance. Markets spanning zones use the easternmost one: Indonesia uses `Asia/Jayapura` and Australia uses `Australia/Sydney`.
- **E-mail once per event (`V21`).** `ClaimStatusNotifier` records the outbox event id in `claim_email_sent` (`ON CONFLICT DO NOTHING`, in its own `REQUIRES_NEW` transaction) before sending, so a Kafka redelivery is skipped. `OutboxRelay.purgeSent` drops rows older than 30 days.
- **`apiBaseUrl` reverted** to `http://localhost:8081/api/v1`.
- **`claim-email` starts at `earliest` (`V22`).** A new consumer group no longer misses events sent before it joined. `V22` marks every already-relayed outbox event as e-mailed, so the first replay sends nothing twice.

### Issues Hit & Lessons Learned
1. **Exactly-once e-mail is really "one send attempt per event".** SMTP cannot take part in a transaction, so the id is recorded first. A failed send is logged and not retried, which `Mailer` already did before this change.
2. **`KafkaClaimEventsTest` is flaky in the full suite** (88/89 passed against a throwaway PostgreSQL 16). It passes on its own. The likely cause is that other cached Spring test contexts without Kafka run `OutboxRelay` on the same database and take the event in-process first.
3. **Mocks must cover every market a test touches.** `validateCoverage` now looks up the market, so `PolicyCoverageTest` stubs `MarketRepository.findById` for any code.

### Next Steps
- ~~Fix the flaky `KafkaClaimEventsTest`.~~ Done. The real cause was that both consumer groups start at `auto.offset.reset=latest`, so an event relayed before they owned their partitions was skipped. The test now waits for partition assignment. Scheduling is also off in tests (`SchedulingConfig`, `src/test/resources/config/application.properties`), and only the Kafka test turns it on, with `@DirtiesContext`.
- ~~Check the market pickers, officer assignment and port 8081 in the browser.~~ Done on the rebuilt Docker stack with Playwright: the Users page offers all 7 markets; a MY-only manager's dashboard picker shows only MY; assigning a MY claim to an SG-only officer returns `400`; staff pick-up works; every API call goes to `localhost:8081`.
