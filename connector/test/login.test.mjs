import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loginToPortal } from '../src/portal.js';
import { sync } from '../src/worker.js';

const reply = (status, body, cookies = []) => ({ status, ok: status < 300, json: async () => body,
  headers: { getSetCookie: () => cookies } });
const kv = () => { const m = new Map(); return { get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); } }; };

test('automatic login sends the details, keeps the cookie and returns the token', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => { calls.push({ url, init });
    return url.endsWith('/auth/login') ? reply(200, {}, ['sid=abc; Path=/; HttpOnly']) : reply(200, { token: 'T1' }); };
  assert.equal(await loginToPortal('a@b.c', 'pw', { fetchImpl }), 'T1');
  assert.deepEqual(JSON.parse(calls[0].init.body), { identifier: 'a@b.c', password: 'pw' });
  assert.equal(calls[1].init.headers.Cookie, 'sid=abc');
});

test('a refused login is reported as auth and is not retried at once', async () => {
  const real = globalThis.fetch; let tries = 0;
  globalThis.fetch = async () => { tries++; return reply(401, { error: 'no' }); };
  try {
    const env = { LIVE: kv(), PORTAL_USER: 'a@b.c', PORTAL_PASSWORD: 'bad' };
    assert.equal((await sync(env)).error, 'auth');
    assert.equal((await sync(env)).error, 'auth');
    assert.equal(tries, 1);
  } finally { globalThis.fetch = real; }
});
