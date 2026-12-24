// Run separately with node --test tests/frontend/coverage.test.mjs.
// The Select smoke test leaves Nav untouched even when other suites cover it.
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

test('frontend coverage reports unimported files at zero and excludes main.tsx', (t) => {
  const report = mkdtempSync('coverage-check-');
  t.after(() => rmSync(report, { recursive: true, force: true }));

  const output = execSync(
    `npm run test:coverage -- tests/frontend/setup.test.tsx --coverage.reportsDirectory=${report}`,
    { encoding: 'utf8', env: { ...process.env, FORCE_COLOR: '0' } },
  );

  assert.match(output, /^\s*Select\.tsx\s*\|\s*[1-9]/m);
  assert.match(output, /^\s*Nav\.tsx\s*\|(?:\s*0(?:\.0+)?\s*\|){4}/m);
  assert.doesNotMatch(output, /^\s*main\.tsx\s*\|/m);
  assert.ok(existsSync(join(report, 'index.html')));
});
