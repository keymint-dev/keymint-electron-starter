// Tests which answers lock a license (dist/main/license.js) against a local
// stand-in for the Keymint API.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let answer;
const server = createServer((req, res) => {
  req.resume();
  res.writeHead(answer.status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(answer.body));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

const home = mkdtempSync(join(tmpdir(), 'keymint-starter-'));
process.env.HOME = process.env.USERPROFILE = home; // where the SDK saves the installation ID
process.env.KEYMINT_CLIENT_API_KEY = 'km_live_unit_test_placeholder';
process.env.KEYMINT_PRODUCT_ID = 'prod_1';
process.env.KEYMINT_BASE_URL = `http://127.0.0.1:${server.address().port}`;
const { activateLicense, checkLicenseHealth, getHostId } = createRequire(import.meta.url)('../dist/main/license.js');

after(() => {
  server.close();
  rmSync(home, { recursive: true, force: true });
});

const error = (status, errorCode) => ({ status, body: { message: 'refused', code: 1, errorCode } });

test('the host ID stays the same', () => {
  assert.equal(getHostId(), getHostId());
});

test('a valid license passes', async () => {
  answer = { status: 200, body: { code: 0, message: 'License valid' } };
  assert.equal(await checkLicenseHealth('KEY'), 'valid');
  assert.equal((await activateLicense('KEY')).success, true);
});

test('an explicit rejection locks the license', async () => {
  for (const [status, code] of [
    [401, 'license_invalid_or_forbidden'],
    [403, 'activation_limit_reached'],
    [402, 'subscription_required'],
    [404, 'product_not_found'],
  ]) {
    answer = error(status, code);
    assert.equal(await checkLicenseHealth('KEY'), 'rejected', code);
  }
});

test('a problem with the API key or the server keeps the license', async () => {
  for (const [status, code] of [
    [401, 'api_key_invalid'],
    [403, 'ip_not_allowed'],
    [429, 'rate_limited'],
    [503, 'service_unavailable'],
    [403, undefined],
  ]) {
    answer = error(status, code);
    assert.equal(await checkLicenseHealth('KEY'), 'unknown', code);
  }
});
