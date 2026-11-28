# APAC Claims Platform (`myclaim`)

A modular monolith claims management platform built with Spring Boot and Angular, supporting multi-market operations with database-driven configuration and flexible `JSONB` incident data.

## Tech Stack
- **Backend:** Java 21, Spring Boot, Spring Data JPA, Flyway, PostgreSQL 16
- **Frontend:** Angular (Standalone Components, Signals)
- **Infrastructure:** Docker Compose

## Project Structure
```text
myclaim/
├── backend/            # Spring Boot REST API
├── frontend/           # Angular web application
└── docker-compose.yml  # Local PostgreSQL setup

A Client processes motor and property claims across six markets. 

Today the process is fragmented: 
- Claimants submit by phone or email and wait with no visibility into what is happening. 
- Claims staff manage incoming work from shared inboxes and spreadsheets, with no consolidated view of their workload.
- Managers have no real-time picture of outstanding claims or liability exposure.

# My task is to build the platform.

- Claimants need to be able to report an incident, track their claim, provide additional information
when asked, and receive decisions.

- Claims staff need to be able to pick up incoming claims, review and assess them, progress
claims to settlement or rejection, and see their teams workload and performance.

- Both user types access the same Angular application.