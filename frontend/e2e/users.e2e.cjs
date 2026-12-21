const { WEB, API_ROOT, OUT, BUILT_API, toApi, rewrite, signInPage } = require('./env.cjs');
const puppeteer = require('puppeteer');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const log = (ok, m) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
(async () => {
  const b = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] }); const p = await b.newPage();
  await p.setViewport({ width: 1440, height: 900 });
  await p.setRequestInterception(true);
  p.on('request', rewrite);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const login = u => signInPage(p, u);
  const text = () => p.evaluate(() => document.body.innerText);
  const nav = () => p.evaluate(() => [...document.querySelectorAll('.side-link')].map(a => (a.classList.contains('is-active') ? '*' : '') + a.textContent.trim()).join(', '));

  await login('manager-01'); await p.goto(WEB + '/manager', { waitUntil: 'networkidle0' }); await sleep(300);
  log((await nav()) === "*Overview, Claims queue, Users, Check a claim's status, About the platform", 'manager side bar: ' + await nav());
  log(!(await text()).includes('Hide users') && !(await text()).includes('Add a user'), 'overview no longer carries the users panel');
  const users = await p.evaluateHandle(() => [...document.querySelectorAll('.side-link')].find(a => a.textContent.trim() === 'Users'));
  await users.asElement().click(); await sleep(900);
  log(p.url().endsWith('/manager/users') && (await nav()).includes('*Users'), 'Users opens /manager/users and is lit');

  const name = 'staff-' + Date.now().toString().slice(-5);
  const open = await p.evaluateHandle(() => [...document.querySelectorAll('main button')].find(x => x.textContent.trim() === 'Add user' && !x.closest('dialog')));
  await open.asElement().click(); await sleep(300);
  log(!!(await p.$('dialog[open] input[name=username]')), 'Add user opens the form in a pop-up');
  await p.keyboard.press('Escape'); await sleep(200);
  log(!(await p.$('dialog[open]')), 'Esc closes the pop-up');
  await open.asElement().click(); await sleep(300);
  await p.type('input[name=username]', name); await p.type('input[name=fullName]', 'Test Officer');
  await p.type('input[name=email]', name + '@example.test');
  await p.type('input[name=password]', 'secret123');
  await p.click('dialog[open] button[type=submit]'); await sleep(1000);
  log(!(await p.$('dialog[open]')), 'the pop-up closes once the user is added');
  log((await text()).includes(`Added ${name} as staff`) && (await text()).includes(name), 'add user shows the new account');

  await p.type('input[type=search]', name); await sleep(200);
  log(await p.evaluate(() => document.querySelectorAll('tbody tr td.id').length) === 1, 'search narrows to the new account');
  await p.click(`tbody button[aria-label="Disable ${name}"]`); await sleep(900);
  log((await p.evaluate(() => document.querySelector('tbody tr').innerText)).includes('Disabled'), 'disable marks the account Disabled');
  await p.click(`tbody button[aria-label="Enable ${name}"]`); await sleep(900);
  log((await p.evaluate(() => document.querySelector('tbody tr').innerText)).includes('Active'), 'enable brings it back');
  await p.evaluate(() => { const i = document.querySelector('input[type=search]'); i.value = ''; i.dispatchEvent(new Event('input')); }); await sleep(200);
  const self = await p.$('tbody button[aria-label="You cannot disable your own account"]');
  log(!!self && await self.evaluate(e => e.disabled), 'own account cannot be disabled');
  await p.screenshot({ path: require('path').join(OUT, 'users.png') });

  await login('staff-01'); await p.goto(WEB + '/manager/users', { waitUntil: 'networkidle0' }); await sleep(300);
  log(p.url().endsWith('/staff'), 'staff sent away from /manager/users to ' + p.url());
  log(errs.length === 0, 'no page errors ' + (errs[0] || ''));
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
