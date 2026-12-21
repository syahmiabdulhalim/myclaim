const { WEB, API_ROOT, OUT, BUILT_API, toApi, rewrite, seedClaims } = require('./env.cjs');
const puppeteer = require('puppeteer');
const out = OUT;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const log = (ok, m) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
(async () => {
  await seedClaims(); // open claims of our own, so a fresh database passes too
  const b = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] }); const p = await b.newPage();
  await p.setViewport({ width: 1440, height: 900 });
  let mode = 'normal';
  await p.setRequestInterception(true);
  p.on('request', async r => {
    const u = r.url();
    if (!u.startsWith(BUILT_API)) return r.continue();
    const isList = /\/claims\/queue|\/claims(\?|$)/.test(u);
    const isFile = /\/claims\/[0-9a-f-]{36}$/.test(u);
    if (isList || (isFile && mode === 'file-fail')) {
      if (mode === 'file-fail') return r.abort();
      if (mode === 'slow') await sleep(2500);
      if (mode === 'fail') return r.abort();
    }
    r.continue({ url: toApi(u) });
  });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const tok = await fetch(API_ROOT + '/api/v1/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'staff-01', password: 'password123' }) }).then(x => x.json());
  await p.goto(WEB + '/login'); await p.screenshot({ path: `${out}/login.png` });
  await p.evaluate(d => { localStorage.setItem('token', d.token); localStorage.setItem('username', d.username); localStorage.setItem('role', d.role); }, tok);

  mode = 'slow'; await p.goto(WEB + '/staff'); await sleep(700);
  log(await p.$$eval('.skeleton-row', r => r.length) === 5, 'loading: five skeleton rows');
  log(/No claims/.test(await p.evaluate(() => document.querySelector('tbody').innerText)) === false, 'loading never says "No claims"');
  await p.screenshot({ path: `${out}/skeleton.png` });
  for (let i = 0; i < 20 && await p.$$eval('.skeleton-row', r => r.length); i++) await sleep(250); console.log('skeleton rows left:', await p.$$eval('.skeleton-row', r => r.length), 'rows:', await p.$$eval('tbody a.id', r => r.length));
  log(await p.$$eval('.skeleton-row', r => r.length) === 0 && await p.$$eval('tbody a.id', r => r.length) > 0, 'rows replace the skeleton');

  mode = 'fail'; await p.goto(WEB + '/staff'); await sleep(1000);
  const t = await p.evaluate(() => document.querySelector('tbody').innerText);
  log(/Could not load claims/.test(t), 'error: load failure says so, not "No claims"');
  await p.screenshot({ path: `${out}/error.png` });
  mode = 'normal';
  const retry = await p.evaluateHandle(() => [...document.querySelectorAll('tbody button')].find(x => x.textContent.trim() === 'Try again'));
  await retry.asElement().click(); await sleep(1000);
  log(await p.$$eval('tbody a.id', r => r.length) > 0, 'Try again loads the rows');

  await p.setOfflineMode(true); await sleep(300);
  log(/You are offline/.test(await p.evaluate(() => document.body.innerText)), 'offline: banner shows');
  await p.screenshot({ path: `${out}/offline.png` });
  await p.setOfflineMode(false); await sleep(300);
  log(!/You are offline/.test(await p.evaluate(() => document.body.innerText)), 'banner leaves when back online');

  const brand = await p.evaluate(() => ({ name: document.querySelector('.shell-mark').textContent.trim(), bg: getComputedStyle(document.querySelector('.shell-bar')).backgroundColor, title: document.title }));
  log(/GaMaWorks/.test(brand.name) && /GaMaWorks/.test(brand.title), 'brand: ' + JSON.stringify(brand));
  await p.screenshot({ path: `${out}/queue.png` });
  // Tooltip sits above the button, clear of the button beside it
  const pick = await p.$('tbody button.is-next');
  if (pick) {
    const view = await p.evaluateHandle(b => b.closest('td').querySelector('a.icon-btn'), pick);
    await view.asElement().hover(); await sleep(300);
    const clear = await p.evaluate((v, b) => {
      // The tip is positioned from its button's bottom edge; where it ends must be above the neighbour's top.
      const tip = getComputedStyle(v, '::after'), r = v.getBoundingClientRect(), o = b.getBoundingClientRect();
      const tipBottom = r.bottom - parseFloat(tip.bottom);
      return tip.bottom !== 'auto' && tipBottom <= o.top;
    }, view, pick);
    log(clear, 'View tooltip sits above, not over Pick up');
  }

  // Claim file: a failed load says so and retries, instead of showing "not found"
  const fileUrl = await p.$eval('tbody a.id', a => a.href);
  mode = 'file-fail'; await p.goto(fileUrl); await sleep(1000);
  log(/Could not load this claim/.test(await p.evaluate(() => document.body.innerText)), 'claim file: network failure shows a retry, not "not found"');
  mode = 'normal';
  const again = await p.evaluateHandle(() => [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Try again'));
  await again.asElement().click(); await sleep(1200);
  log(!!(await p.$('.file-number')), 'Try again opens the claim');

  await p.goto(WEB + '/', { waitUntil: 'networkidle0' }); await sleep(4200);
  const cta = await p.evaluate(() => [...document.querySelectorAll('.btn-primary')].map(b => b.textContent.trim()));
  log(cta.includes('Go to the claims queue') && !cta.includes('Sign in'), 'about page, signed in: ' + cta.join(', '));
  await p.screenshot({ path: `${out}/about.png` });
  log(errs.length === 0, 'no page errors ' + (errs[0] || ''));
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
