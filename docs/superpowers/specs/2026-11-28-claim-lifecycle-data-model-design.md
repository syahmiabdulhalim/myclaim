# Claim Lifecycle & Data Model — Design

Date: 2026-11-28
Scope: backend (`backend/`, Spring Boot 4.2 / Java 21 / PostgreSQL / Flyway / Kafka). The Angular app is out of scope here.

## Intent

A client processes motor and property claims across six markets (MY, SG, ID, TH, VN, PH). Today claims arrive by phone/email, staff work from shared inboxes and spreadsheets, and managers wait for weekend Excel compilations. This design defines the claim lifecycle and the data model that fix that:

1. **Less manual work** — claimants submit straight into the system; status changes drive dashboard updates and notifications automatically; an SLA clock runs and pauses itself while waiting on the customer (RFI).
2. **Manager visibility** — a real-time per-market summary (open claims, SLA breaches, exposure in local currency and USD).
3. **No duplicate data** — PostgreSQL is the single source of truth; optimistic locking stops two staff acting on the same claim; idempotency keys stop duplicate submissions and payments.
4. **One system, six markets** — market rules live in config rows, not code; users only see the markets they are assigned. Adding a 7th market is a data change.

## Goals

- A claim lifecycle with explicit, enforced transitions, including manager approval above a per-market limit.
- A Postgres schema (Flyway migrations) supporting the lifecycle, RFI, documents, payments, audit, and market config.
- Reliable propagation of every status change to Kafka (no lost events), feeding a dashboard summary table and notifications.

## Non-goals

- Angular UI.
- Authentication mechanism (login, tokens, identity provider) — needs its own design. This design only assumes the backend knows the current user's id, role, and `assigned_markets`.
- Fraud detection, reinsurance, partial/multiple settlements, claim reopening.
- Live FX feeds — rates are config values updated manually.
- File storage backend choice (only a `storage_key` is stored).
- A real payment provider. Settlement is a stub: creating a payment marks it `SUCCEEDED` immediately and the claim moves to `SETTLED` in the same transaction.

## Anti-goals (would count as failure even if it "works")

- Dashboard numbers that silently disagree with the database.
- Market-specific behaviour hardcoded in Java (`if (market == "MY")`).
- A user seeing or acting on claims outside their assigned markets.
- A claim or payment created twice because a request was retried.

## Roles

| Role | Can see | Can do |
|---|---|---|
| `CLAIMANT` | Own claims only | Submit claim, answer RFI, upload documents, view decisions |
| `HANDLER` | Claims in `assigned_markets` | Pick up, review, raise RFI, approve (≤ limit), reject, submit for approval (> limit), trigger settlement |
| `MARKET_MANAGER` | Claims in `assigned_markets` (one market) | Everything a handler can, plus approve/reject/send back `PENDING_APPROVAL` claims of their own market |
| `REGIONAL_MANAGER` | All markets (`assigned_markets` = all six) | Read-only: dashboards and claims across markets. Cannot approve. *(Builder's call recorded here; revisit if the business wants regional approval.)* |

Approval rule: `role == MARKET_MANAGER && claim.market_code ∈ user.assigned_markets && user.id != claim.assignee_id` (four-eyes: the assessor cannot approve their own claim).

Single-manager edge case: if the only market manager is the assignee of a `PENDING_APPROVAL` claim, they reassign it to a handler, who re-submits it for approval. No extra rule; the regional manager stays read-only.

## Claim lifecycle

```
SUBMITTED → ASSIGNED → UNDER_REVIEW ⇄ AWAITING_INFO (SLA paused)
                          │
          amount ≤ market limit ──► APPROVED → SETTLED
          amount > market limit ──► PENDING_APPROVAL
                                      ├─ manager approves → APPROVED
                                      ├─ manager rejects  → REJECTED
                                      └─ sends back       → UNDER_REVIEW
          handler rejects ──────────► REJECTED
```

Allowed transitions (anything else is rejected with HTTP 409):

| From | To | Who | Notes |
|---|---|---|---|
| — | `SUBMITTED` | Claimant | SLA clock starts: `sla_due_at = submitted_at + market.sla_hours` |
| `SUBMITTED` | `ASSIGNED` | Handler | Pick-up; optimistic lock means only one handler wins |
| `ASSIGNED` | `UNDER_REVIEW` | Assignee | |
| `UNDER_REVIEW` | `AWAITING_INFO` | Assignee | Creates an `info_request`; SLA paused |
| `AWAITING_INFO` | `UNDER_REVIEW` | Claimant (by answering) | SLA resumes; `sla_due_at` pushed out by the paused duration |
| `UNDER_REVIEW` | `APPROVED` | Assignee | Only if `assessed_amount ≤ market.approval_limit` |
| `UNDER_REVIEW` | `PENDING_APPROVAL` | Assignee | Required if `assessed_amount > market.approval_limit` |
| `UNDER_REVIEW` | `REJECTED` | Assignee | Reason required |
| `PENDING_APPROVAL` | `APPROVED` / `REJECTED` / `UNDER_REVIEW` | Market manager of that market | Reason required for reject / send back |
| `APPROVED` | `SETTLED` | System, when payment succeeds | |
| any of `ASSIGNED` … `PENDING_APPROVAL` | same status, new `assignee_id` | Market manager of that market | **Reassignment** — not a status change; writes a `claim_event` (`from_status = to_status`, note = "reassigned to X") and notifies the new assignee. *(Builder's call.)* |

`REJECTED` and `SETTLED` are terminal.

SLA rules:
- Clock runs in every non-terminal status **except** `AWAITING_INFO`.
- It keeps running during `PENDING_APPROVAL` (internal delay must stay visible).
- On entering `AWAITING_INFO`: set `sla_paused_since = now`. On leaving: `sla_due_at += now − sla_paused_since`, clear `sla_paused_since`.
- A claim is breached when `sla_paused_since IS NULL AND now > sla_due_at` and status is not `APPROVED`, `REJECTED` or `SETTLED`.
- The SLA clock stops at a decision (`APPROVED` or `REJECTED`). `APPROVED → SETTLED` (payment) is not covered by the claim SLA.

## Data model (PostgreSQL, Flyway)

All ids are `uuid`. All timestamps are `timestamptz` (UTC). Money is `numeric(18,2)` in the market's local currency.

### `market_configs`
| Column | Type | Notes |
|---|---|---|
| `code` | `varchar(2)` PK | MY, SG, ID, TH, VN, PH |
| `name` | text | |
| `currency` | `char(3)` | MYR, SGD, IDR, THB, VND, PHP |
| `fx_rate_to_usd` | `numeric(18,8)` | 1 unit local = x USD; updated manually |
| `timezone` | text | e.g. `Asia/Kuala_Lumpur`, for display |
| `sla_hours` | int | |
| `approval_limit` | `numeric(18,2)` | Local currency |
| `form_schema` | jsonb | Field definitions per claim type, e.g. `{"MOTOR": {...}, "PROPERTY": {...}}` |

Seeded by a Flyway migration with the six markets.

### `app_user`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `email` | text unique | |
| `full_name` | text | |
| `role` | text | `CLAIMANT`, `HANDLER`, `MARKET_MANAGER`, `REGIONAL_MANAGER` |
| `assigned_markets` | `text[]` | Empty for claimants |

### `claim`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `reference` | text unique | Human-readable, e.g. `MY-2026-000123` |
| `market_code` | FK → `market_configs` | |
| `type` | text | `MOTOR`, `PROPERTY` |
| `status` | text | Lifecycle status |
| `claimant_id` | FK → `app_user` | |
| `assignee_id` | FK → `app_user`, nullable | |
| `incident_date` | date | |
| `description` | text | |
| `details` | jsonb | Type-specific fields, validated against `market_configs.form_schema` |
| `claimed_amount` | numeric | What the claimant asks for |
| `assessed_amount` | numeric, nullable | Set by handler; drives approval limit check |
| `reserve_amount` | numeric | Current estimated liability; feeds exposure. Initially `claimed_amount`, then `assessed_amount` once set, 0 when terminal |
| `decision_reason` | text, nullable | |
| `decided_at` | timestamptz, nullable | Set on entering `APPROVED` or `REJECTED`; used for performance metrics |
| `submitted_at` | timestamptz | |
| `sla_due_at` | timestamptz | |
| `sla_paused_since` | timestamptz, nullable | Non-null only while `AWAITING_INFO` |
| `idempotency_key` | text unique | From the claimant's `Idempotency-Key` header; a retried submit returns the existing claim |
| `version` | bigint | JPA `@Version` — optimistic locking |
| `created_at`, `updated_at` | timestamptz | |

Indexes: `(market_code, status)`, `(assignee_id, status)`, `(claimant_id)`.

### `claim_event` (audit + outbox)
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | Also the Kafka event id (consumers dedupe on it) |
| `claim_id` | FK → `claim` | |
| `from_status` | text, nullable | Null for the first `SUBMITTED` event |
| `to_status` | text | |
| `actor_id` | FK → `app_user` | |
| `note` | text, nullable | Reason / comment |
| `payload` | jsonb | Snapshot sent to Kafka: market, type, reserve_amount, sla_due_at, etc. |
| `occurred_at` | timestamptz | |
| `published_at` | timestamptz, nullable | Null = not yet sent to Kafka |

Index: partial index on `occurred_at WHERE published_at IS NULL`.

### `info_request`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `claim_id` | FK | |
| `question` | text | |
| `requested_by` | FK → `app_user` | |
| `requested_at` | timestamptz | |
| `answer` | text, nullable | |
| `answered_at` | timestamptz, nullable | |

At most one open (unanswered) request per claim.

### `document`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `claim_id` | FK | |
| `info_request_id` | FK, nullable | Set when uploaded to answer an RFI |
| `uploaded_by` | FK → `app_user` | |
| `filename` | text | |
| `content_type` | text | |
| `storage_key` | text | Pointer into whatever file store is chosen |
| `uploaded_at` | timestamptz | |

### `payment`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `claim_id` | FK | Partial unique index on `claim_id WHERE status <> 'FAILED'`: at most one live/successful payment per claim. A failed payment can be retried by creating a new row with a new idempotency key. *(Builder's call.)* |
| `amount` | numeric | = `assessed_amount` |
| `currency` | char(3) | |
| `idempotency_key` | text unique | Prevents a retried settle call from creating a second payment |
| `status` | text | `PENDING`, `SUCCEEDED`, `FAILED` |
| `created_at`, `completed_at` | timestamptz | |

When a payment reaches `SUCCEEDED`, the claim moves `APPROVED → SETTLED`.

### `market_exposure_summary` (read model, written only by the Kafka consumer)
| Column | Type | Notes |
|---|---|---|
| `market_code` | PK, FK | |
| `open_count` | int | Claims in non-terminal statuses |
| `pending_approval_count` | int | |
| `exposure_local` | numeric | Sum of `reserve_amount` of open + approved-not-settled claims |
| `updated_at` | timestamptz | |

USD is computed at read time: `exposure_local × market_configs.fx_rate_to_usd`, so a rate change never leaves stale USD numbers.

SLA breach counts are time-dependent (a claim breaches with no event), so they are **not** stored here; the dashboard query computes them from `claim` using the SLA rule above.

### `processed_event`
| Column | Type | Notes |
|---|---|---|
| `event_id` | uuid | |
| `consumer` | text | e.g. `exposure-summary`, `notifications` |
| PK | `(event_id, consumer)` | Lets each consumer skip duplicates |

## Event flow (Approach A: outbox)

```
ClaimService (one DB transaction)
   ├─ update claim (status, sla fields, version++)
   └─ insert claim_event (published_at = null)
        │
OutboxPublisher (@Scheduled, every ~1s)
   └─ select unpublished events (FOR UPDATE SKIP LOCKED, ordered by occurred_at)
      → send to Kafka topic `claim-events`, key = claim_id
      → set published_at
        │
Kafka `claim-events`
   ├─ ExposureSummaryConsumer → recomputes that market's row in market_exposure_summary
   └─ NotificationConsumer    → notifies claimant / assignee / market manager
```

- Key = `claim_id` keeps all events for a claim in order on one partition.
- Delivery is at-least-once. Each consumer inserts into `processed_event` in the same transaction as its work and skips events already recorded.
- `ExposureSummaryConsumer` recomputes the market's row from `claim` (a `SELECT ... GROUP BY`) rather than applying deltas. That makes it self-correcting and makes duplicate or out-of-order events harmless.

## Team workload & performance

Plain SQL queries on `claim`, no Kafka read model (the numbers are per-person and time-windowed, and volume is small). Visible to `HANDLER`, `MARKET_MANAGER` and `REGIONAL_MANAGER`, scoped to the viewer's `assigned_markets`, grouped by assignee:

- **Workload:** count of open claims per status (`ASSIGNED`, `UNDER_REVIEW`, `AWAITING_INFO`, `PENDING_APPROVAL`).
- **Performance (last 30 days):** claims decided (`decided_at` in window), average `decided_at − submitted_at`, and SLA breaches (decided after `sla_due_at`, plus open claims currently breached).

## Concurrency & idempotency

- **Pick-up race:** two handlers pick the same `SUBMITTED` claim; the second update fails on `@Version` → HTTP 409 "already taken".
- **Any concurrent edit** on a claim gets the same 409; the client reloads and retries.
- **Submit retry:** `POST /claims` requires an `Idempotency-Key` header. If a claim with that key exists for the same claimant, return it (HTTP 200) instead of creating a new one.
- **Payment retry:** `payment.idempotency_key` is unique; a retried settle call returns the existing payment.

## Market scoping

- Every staff query filters `claim.market_code = ANY(:assigned_markets)`. Claimant queries filter `claimant_id = :me`.
- Enforced in the service/repository layer for every read and write, not only in the UI.
- Requests for a claim outside scope return 404 (don't reveal it exists).

## Approaches considered

| | Approach | Trade-off | Decision |
|---|---|---|---|
| **A** | Enum + transition map in `ClaimService`; outbox table + scheduled publisher | ~1s dashboard delay, small publisher job, consumers must dedupe. No lost events; `claim_event` doubles as audit. | **Chosen** — smallest option that keeps dashboard and DB in agreement |
| B | Spring Statemachine library + outbox | Same reliability as A, extra dependency and config for ~8 statuses | Rejected — overkill |
| C | Enum + transition map; publish to Kafka directly after commit | Least code, near-instant, but an event is lost if the app dies between commit and send → dashboard silently wrong | Rejected — violates the "dashboard must match DB" anti-goal |
| — | Debezium CDC | Extra service to run | Rejected |

## Decided by the user

- Lifecycle shape, including RFI pause and manager approval above a per-market limit.
- Each market manager approves only their own market; the regional manager sees all.
- Market config holds currency, FX rate to USD, SLA hours, dynamic form schema (jsonb).
- `assigned_markets` scoping for staff.
- Optimistic locking (`@Version`), idempotency keys for submission and payment.
- `market_exposure_summary` updated by a Kafka consumer; exposure shown in USD.
- Approach A (outbox).
- Payment is a stub (no real provider).
- Team workload & performance is in scope, built as SQL queries on `claim`.
- Four-eyes approval: approver must not be the assignee; single-manager markets resolve it by reassigning (option a).

## Builder's calls (made during design; can be revisited)

- Regional manager is read-only (cannot approve).
- `approval_limit` is in local currency.
- SLA keeps running during `PENDING_APPROVAL`.
- USD exposure computed at read time, not stored.
- `assigned_markets` as `text[]` rather than a join table.
- Motor/property specific fields in `claim.details jsonb`, validated against `form_schema`.
- Out-of-scope claim access returns 404.
- APPROVED claims are excluded from SLA breach counts (the clock stops at the decision).
- Market managers can reassign claims in their market without changing status.
- A FAILED payment can be retried with a new payment row and key; the claim stays `APPROVED` until one succeeds.

## Left to the builder

- Package/module layout inside `claim/`, DTOs, endpoint paths.
- Outbox poll interval and batch size.
- Reference number format and generation.
- Exact `form_schema` JSON format and validation library (or hand-written check).
- Notification channel (email/SMS) and templates.
- Local dev setup (Docker Compose for Postgres + Kafka).
