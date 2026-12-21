// Runs every *.e2e.cjs in order and fails if any of them does. Pass names to run some: npm run e2e -- status users
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const only = process.argv.slice(2);
const files = fs.readdirSync(__dirname).filter(f => f.endsWith('.e2e.cjs'))
  .filter(f => !only.length || only.includes(f.replace('.e2e.cjs', '')));
const failed = [];
for (const f of files) {
  console.log(`\n== ${f}`);
  const r = spawnSync(process.execPath, [path.join(__dirname, f)], { stdio: 'inherit' });
  if (r.status !== 0) failed.push(f);
}
console.log(failed.length ? `\n${failed.length} of ${files.length} failed: ${failed.join(', ')}` : `\nAll ${files.length} passed`);
process.exit(failed.length ? 1 : 0);
