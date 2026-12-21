const { WEB, API_ROOT, OUT, BUILT_API, toApi, rewrite } = require('./env.cjs');
const puppeteer = require('puppeteer');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const log = (ok, m) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
const API = API_ROOT + '/api/v1';
(async () => {
  const tok = (await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'staff-01', password: 'password123' }) }).then(x => x.json())).token;
  const claims = await fetch(API + '/claims', { headers: { Authorization: 'Bearer ' + tok } }).then(x => x.json());
  const pending = claims.find(c => c.status === 'PENDING_INFO'), review = claims.find(c => c.status === 'IN_REVIEW');
  const post = body => fetch(API + '/public/claim-status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  const ok = await post({ claimNumber: review.claimNumber.toLowerCase(), policyNumber: review.policyNumber }).then(async r => [r.status, await r.json()]);
  log(ok[0] === 200 && ok[1].status === 'IN_REVIEW', 'API answers without a token, case-insensitive');
  log(!('estimatedReserve' in ok[1]) && !('assignedOfficerId' in ok[1]) && !('description' in ok[1]), 'API returns no money, officer or incident: ' + Object.keys(ok[1]).join(','));
  log((await post({ claimNumber: review.claimNumber, policyNumber: 'POL-XX-0000' })).status === 404, 'wrong policy is 404');
  log((await fetch(API + '/claims/' + review.id)).status === 401 || (await fetch(API + '/claims/' + review.id)).status === 403, 'the rest of the API still needs a token');

  const b = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] }); const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 800 });
  await p.setRequestInterception(true);
  p.on('request', rewrite);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
  await p.goto(WEB + '/'); await p.evaluate(() => localStorage.clear());
  await p.goto(WEB + '/', { waitUntil: 'networkidle0' });
  const link = await p.evaluateHandle(() => [...document.querySelectorAll('header a, .shell-bar a')].find(a => a.textContent.trim() === 'Check a claim'));
  await link.asElement().click(); await sleep(500);
  log(p.url().endsWith('/status'), 'header link opens /status signed out');

  const fill = async (n, pol) => {
    await p.$eval('input[name=claimNumber]', e => e.value = ''); await p.$eval('input[name=policyNumber]', e => e.value = '');
    await p.type('input[name=claimNumber]', n); await p.type('input[name=policyNumber]', pol);
    await p.click('button[type=submit]'); await sleep(800);
  };
  await fill(review.claimNumber, 'POL-XX-0000');
  log(/No claim matches/.test(await p.evaluate(() => document.body.innerText)), 'wrong policy shows the no-match message');
  await fill(pending.claimNumber, pending.policyNumber);
  const t = await p.evaluate(() => document.body.innerText);
  log(t.includes(pending.claimNumber) && /Pending info/.test(t) && /We need more information/.test(t), 'pending claim shows its stage and the ask to sign in');
  log(await p.evaluate(() => document.querySelector('.path-step.is-now')?.textContent.trim()) === 'In review', 'path marks In review for pending info');
  await p.screenshot({ path: require('path').join(OUT, 'status.png') });
  await p.setViewport({ width: 390, height: 844 }); await sleep(300);
  await p.screenshot({ path: require('path').join(OUT, 'status-phone.png'), fullPage: true });
  log(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'no sideways scroll on phone');
  log(errs.length === 0, 'no page errors ' + (errs[0] || ''));
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
