# Browser tests

Five end-to-end checks driven with Puppeteer against a running app and API:

- `file`: one claim from filing to settlement, as claimant, staff and manager
- `ui`: queue search, filters and sort, side bar, icon tooltips, phone width
- `users`: the manager's Users page, add, disable and enable, access by role
- `status`: the public status check and what it does not reveal
- `states`: skeleton, load error with retry, offline strip, brand

**They write to the database** (new claims, payments, a new user each run). Point them at a scratch database, never at data you want to keep.

```bash
cd frontend/e2e
npm install                       # once; downloads Chrome for Puppeteer
npm run e2e                       # against docker compose: web 4200, API 8081
npm run e2e -- status users       # only some
E2E_WEB=http://localhost:4300 E2E_API=http://localhost:8082 npm run e2e   # another copy
```

Screenshots go to `e2e/out/` (ignored by git). Signs in with the seeded demo accounts (`password123`).
`status` makes five public status checks. The API allows 10 a minute per IP, so running it twice within a minute can hit the limit.
