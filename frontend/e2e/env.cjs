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

module.exports = { WEB, API_ROOT, OUT, BUILT_API, toApi, rewrite };
