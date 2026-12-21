const { WEB, API_ROOT, OUT, BUILT_API, toApi, rewrite } = require('./env.cjs');
// Walks one claim from filing to settlement through the claim file page, as all three roles.
const puppeteer = require('puppeteer');
const fs = require('fs');
const out = OUT;
const APP = WEB + '';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const log = (ok, msg) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + msg); };
const pdf = out + '/evidence.pdf';
fs.writeFileSync(pdf, '%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');

(async () => {
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.setRequestInterception(true);
  page.on('request', rewrite);
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => m.type() === 'error' && !/status of (400|404)/.test(m.text()) && errs.push(m.text()));
  const el = (sel, label) => page.evaluateHandle((s, l) => [...document.querySelectorAll(s)].find(b => b.textContent.trim() === l), sel, label);
  const click = async (label, sel = 'button, a') => { const b = (await el(sel, label)).asElement(); if (!b) throw new Error('missing: ' + label); await b.click(); await sleep(1000); };
  const text = () => page.evaluate(() => document.body.innerText);
  const status = () => page.evaluate(() => document.querySelector('header .tag')?.textContent.trim());

  async function signIn(user) {
    await page.goto(APP + '/login', { waitUntil: 'networkidle0' });
    await page.evaluate(() => localStorage.clear());
    await page.goto(APP + '/login', { waitUntil: 'networkidle0' });
    await click({ 'claimant-01': 'Claimant', 'staff-01': 'Staff', 'manager-01': 'Manager' }[user]);
    await click('Sign in', 'button'); await sleep(600);
  }
  // The staff queue is paged: where there is a search box, look the claim up first, as an officer would.
  const findInQueue = async (no) => {
    const box = await page.$('input[type=search]');
    if (box) { await box.evaluate(e => { e.value = ''; }); await box.type(no); await sleep(900); }
  };
  const openClaim = async (no) => { await findInQueue(no); await click(no, 'a'); await page.waitForSelector('.file-number'); await sleep(500); };

  // 1. Claimant files, opens the file, uploads evidence
  await signIn('claimant-01');
  const nav = await page.evaluate(() => [...document.querySelectorAll('.side-link')].map(a => a.textContent.trim()));
  log(nav.join() === "My claims,Check a claim's status,About the platform", 'claimant side nav: ' + nav.join(', '));
  log(!(await page.$('dialog[open]')), 'filing form stays closed until asked for');
  await click('File a claim', 'button');
  log(!!(await page.$('dialog[open] select[name=marketCode]')), 'File a claim opens the form in a pop-up');
  // Markets and lines load after sign-in; on a cold server that can trail the page, so wait for the options.
  await page.waitForSelector('select[name=lobCode] option[value=MOTOR]', { timeout: 15000 });
  await page.waitForSelector('select[name=marketCode] option[value=MY]', { timeout: 15000 });
  await page.select('select[name=marketCode]', 'MY'); await page.select('select[name=lobCode]', 'MOTOR');
  await page.evaluate(() => document.querySelector('select[name=lobCode]').dispatchEvent(new Event('change')));
  await page.type('input[name=policyNumber]', 'POL-MY-1001');
  await page.$eval('input[name=incidentDate]', e => { e.value = '2026-12-10'; e.dispatchEvent(new Event('input')); });
  await page.type('textarea[name=description]', 'Hit from behind at a junction in Petaling Jaya');
  await page.type('input[name=plateNumber]', 'WXY 2288');
  await click('Submit claim', 'button'); await sleep(500);
  const no = (await text()).match(/Claim (CLM-\S+) is filed/)?.[1];
  log(!!no, 'filed ' + no);
  log(!(await page.$('dialog[open]')), 'the pop-up closes once the claim is filed');
  const firstRow = await page.evaluate(() => document.querySelector('tbody a.id')?.textContent.trim());
  log(firstRow === no, 'claimant list is newest first: the new claim is the top row');
  await openClaim(no);
  log(page.url().includes('/claims/'), 'row link opens the claim file');
  log(await status() === 'Submitted' && /Plate number\s*WXY 2288/.test(await text()), 'file shows Submitted and the plate number');
  log(!(await text()).includes('Reserve and payments'), 'claimant does not see the reserve ledger');
  const input = await page.$('input[type=file]'); await input.uploadFile(pdf); await sleep(1200);
  log((await text()).includes('evidence.pdf'), 'claimant uploads evidence on the file page');
  await page.setViewport({ width: 390, height: 844 }); await sleep(300);
  await page.screenshot({ path: `${out}/claimant-file-phone.png`, fullPage: true });
  await page.setViewport({ width: 1440, height: 900 });

  // 2. Staff picks up in the queue, then works the file
  await signIn('staff-01');
  await page.screenshot({ path: `${out}/staff-queue.png`, fullPage: true });
  await findInQueue(no);
  const row = await page.evaluateHandle(n => [...document.querySelectorAll('tr')].find(r => r.textContent.includes(n)), no);
  await (await row.asElement().$('button')).click(); await sleep(1000);
  log((await page.evaluate(n => [...document.querySelectorAll('tr')].find(r => r.textContent.includes(n)).textContent, no)).includes('Assigned'), 'pick up from the queue row');
  await openClaim(no);
  await click('Start review', 'button'); log(await status() === 'In review', 'start review');
  await click('Approve', 'button'); log(/Set a reserve before approving/.test(await text()) && await status() === 'In review', 'approve without reserve is blocked with the reason shown');
  await page.type('input[name=amount]', '5000'); await page.type('input[name=note]', 'Workshop estimate'); await click('Add entry', 'button');
  log(/Outstanding\s*5,000\.00/.test(await text()), 'reserve posted, outstanding 5,000.00');
  await page.type('textarea[name=question]', 'Please upload the police report'); await click('Send request', 'button');
  log(await status() === 'Pending info', 'request info moves the claim to Pending info');

  // 3. Claimant replies from the file
  await signIn('claimant-01');
  const replyLink = await page.evaluateHandle(n => [...document.querySelectorAll('tr')].find(r => r.textContent.includes(n))?.querySelector('a.btn'), no);
  log((await page.evaluate(a => a?.textContent.trim(), replyLink)) === 'Reply needed', 'claimant list shows Reply needed on this claim');
  await replyLink.asElement().click(); await sleep(1000); await page.waitForSelector('.file-number'); await sleep(400);
  await page.type('input[aria-label="Your reply"]', 'Police report uploaded'); await click('Send reply', 'button');
  log(await status() === 'In review', 'reply returns the claim to In review');
  log(/Police report uploaded/.test(await text()) && /Claimant replied by claimant-01/.test(await text()), 'reply shows on the request and in History');

  // 4. Staff approves, pays and settles
  await signIn('staff-01'); await openClaim(no);
  await click('Approve', 'button'); log(await status() === 'Approved', 'approve');
  await page.select('select[name=type]', 'PAYMENT'); await page.type('input[name=amount]', '4200'); await click('Add entry', 'button');
  await click('Settle', 'button'); log(await status() === 'Approved' && !!(await el('button', 'Confirm settle')).asElement(), 'settle asks for confirmation');
  await click('Confirm settle', 'button'); log(await status() === 'Settled', 'settled');
  log(/Outstanding\s*0\.00/.test(await text()), 'unpaid reserve released, outstanding 0.00');
  await page.screenshot({ path: `${out}/staff-file.png`, fullPage: true });

  // 5. Manager, and a claim that does not exist
  await signIn('manager-01');
  const mnav = await page.evaluate(() => [...document.querySelectorAll('.side-link')].map(a => a.textContent.trim()));
  log(mnav.join() === "Overview,Claims queue,Users,Check a claim's status,About the platform", 'manager side nav: ' + mnav.join(', '));
  await page.screenshot({ path: `${out}/manager.png`, fullPage: true });
  // The overview is paged by deadline and a settled claim has none, so it sits on the last page: find it in the queue instead.
  await click('Claims queue', 'a'); await page.select('select[aria-label=Status]', 'ALL'); await sleep(900);
  await openClaim(no); log((await text()).includes('Back to Overview'), 'manager opens a file, back link goes to Overview');
  await page.goto(APP + '/claims/00000000-0000-0000-0000-000000000000', { waitUntil: 'networkidle0' }); await sleep(500);
  log((await text()).includes('Claim not found'), 'unknown claim shows Claim not found');

  log(errs.length === 0, 'console clean' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await browser.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
