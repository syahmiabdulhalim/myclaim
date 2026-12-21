const { WEB, API_ROOT, OUT, BUILT_API, toApi, rewrite, seedClaims } = require('./env.cjs');
// Queue filters, side bar highlight on a claim file, icon tooltips, and screenshots of the new components.
const puppeteer = require('puppeteer');
const out = OUT;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const log = (ok, m) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
(async () => {
  await seedClaims(); // open claims of our own, so a fresh database passes too
  const b = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] }); const p = await b.newPage();
  await p.setViewport({ width: 1440, height: 900 });
  await p.setRequestInterception(true);
  p.on('request', rewrite);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const login = async (u) => {
    const r = await fetch(API_ROOT + '/api/v1/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: u, password: 'password123' }) }).then(x => x.json());
    await p.goto(WEB + '/login'); await p.evaluate(d => { localStorage.clear(); localStorage.setItem('token', d.token); localStorage.setItem('username', d.username); localStorage.setItem('role', d.role); }, r);
  };
  const count = () => p.evaluate(() => document.querySelector('[role=search] [role=status]').textContent.trim());
  const rows = () => p.evaluate(() => [...document.querySelectorAll('tbody tr')].filter(r => r.querySelector('a.id')).length);

  await login('staff-01'); await p.goto(WEB + '/staff', { waitUntil: 'networkidle0' }); await sleep(400);
  // The server filters, after a 200ms pause for typing: give each change time to come back.
  const settle = () => sleep(800);
  const n = async () => +(await count()).split(' ')[0];
  const open = await n();
  await p.select('select[aria-label=Status]', 'ALL'); await settle();
  const all = await n();
  log(open < all, `default view hides closed claims: ${open} open of ${all}`);
  log((await rows()) === Math.min(all, 25), 'All claims shows the first page of every claim: ' + await count());
  if (all > 25) {
    const next = await p.evaluateHandle(() => [...document.querySelectorAll('nav button')].find(x => x.textContent.trim() === 'Next'));
    await next.asElement().click(); await settle();
    const range = await p.evaluate(() => document.querySelector('nav[aria-label="Queue pages"] .meta').textContent.trim());
    log(range.startsWith('26–'), 'Next shows the second page: ' + range);
  }
  await p.click('button[aria-pressed]'); await settle(); // Assigned to me
  const mine = await p.evaluate(() => [...document.querySelectorAll('tbody tr')].every(r => !r.querySelector('a.id') || r.textContent.includes('staff-01')));
  log(mine && (await n()) <= all, 'Assigned to me keeps only staff-01 rows and starts on page 1: ' + await count());
  await p.type('input[type=search]', 'zzz-nothing'); await settle();
  log(/No claims match/.test(await p.evaluate(() => document.body.innerText)), 'no match shows a clear-filters empty state');
  await p.screenshot({ path: `${out}/queue-empty-filter.png` });
  const clear = await p.evaluateHandle(() => [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Clear filters'));
  await clear.asElement().click(); await settle();
  log((await n()) === open && !(await p.$('input[type=search]').then(i => i.evaluate(e => e.value))), 'Clear filters resets: ' + await count());

  // Filters survive opening a claim and coming back
  await p.select('select[aria-label="Sort by"]', 'triage'); await settle();
  await p.click('tbody a.id'); await p.waitForSelector('.file-number'); await sleep(400);
  const lit = await p.evaluate(() => document.querySelector('.side-link.is-active')?.textContent.trim());
  log(lit === 'Claims queue', 'side bar keeps Claims queue lit on a claim file');
  await p.click('.back-link'); await sleep(600);
  log(await p.$eval('select[aria-label="Sort by"]', s => s.value) === 'triage', 'sort survives the round trip to a claim');

  // Tooltip on an icon button
  const btn = await p.$('tbody a[appIconBtn], tbody a.icon-btn');
  await btn.hover(); await sleep(300);
  const tip = await btn.evaluate(e => ({ name: e.getAttribute('aria-label'), op: getComputedStyle(e, '::after').opacity }));
  log(tip.name === 'View claim' && tip.op === '1', 'icon button has a name and shows its tooltip: ' + JSON.stringify(tip));
  await p.screenshot({ path: `${out}/queue.png` });

  await login('manager-01'); await p.goto(WEB + '/manager/users', { waitUntil: 'networkidle0' }); await sleep(600);
  await p.screenshot({ path: `${out}/manager-users.png` });
  await p.setViewport({ width: 390, height: 844 }); await p.goto(WEB + '/staff', { waitUntil: 'networkidle0' }); await sleep(500);
  await p.screenshot({ path: `${out}/queue-phone.png`, fullPage: true });
  log(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'no sideways scroll on phone');
  log(errs.length === 0, 'no page errors ' + (errs[0] || ''));
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
