// Where the e2e suite points. Defaults are the docker compose ports; override to test other copies:
//   E2E_WEB=http://localhost:4300 E2E_API=http://localhost:8082 npm run e2e
const path = require('path');
const fs = require('fs');

const WEB = process.env.E2E_WEB || 'http://localhost:4200';
const API_ROOT = process.env.E2E_API || 'http://localhost:8081';
const OUT = process.env.E2E_OUT || path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });

// The built app always calls the API at the address in src/environments/environment.ts; send those calls to E2E_API instead.
const BUILT_API = 'http://localhost:8081';
const toApi = url => url.replace(BUILT_API, API_ROOT);
const rewrite = r => r.url().startsWith(BUILT_API) && API_ROOT !== BUILT_API ? r.continue({ url: toApi(r.url()) }) : r.continue();

async function api(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(API_ROOT + '/api/v1' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${method} ${path} answered ${res.status}: ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

const signIn = async user => (await api('/auth/login', { method: 'POST', body: { username: user, password: 'password123' } })).token;

/**
 * Each test brings its own claims instead of trusting what earlier runs left behind: one submitted, one in
 * review and one waiting on the claimant, all through the real API. A fresh database (as in CI) then passes too.
 */
async function seedClaims() {
  const claimant = await signIn('claimant-01');
  const staff = await signIn('staff-01');
  const file = note => api('/claims', { method: 'POST', token: claimant, body: {
    marketCode: 'MY', lobCode: 'MOTOR', policyNumber: 'POL-MY-1001', claimantId: 'claimant-01',
    description: 'e2e seed: ' + note, incidentDate: '2026-12-01', incidentDetails: { plateNumber: 'E2E 1' } } });
  const review = async c => {
    await api(`/claims/${c.id}/assign`, { method: 'PUT', token: staff, body: { officerId: 'staff-01' } });
    return api(`/claims/${c.id}`, { method: 'PUT', token: staff, body: { status: 'IN_REVIEW' } });
  };
  const submitted = await file('submitted');
  const inReview = await review(await file('in review'));
  const pending = await review(await file('pending info'));
  await api(`/claims/${pending.id}/rfis`, { method: 'POST', token: staff, body: { question: 'Please send the police report' } });
  return { submitted, inReview, pending: { ...pending, status: 'PENDING_INFO' }, staff };
}

module.exports = { WEB, API_ROOT, OUT, BUILT_API, toApi, rewrite, api, signIn, seedClaims };
