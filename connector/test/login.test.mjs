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

test('the owner can save the sign-in once; it is encrypted, renews by itself and is owner-only', async () => {
  const { default: worker } = await import('../src/worker.js');
  const { memoryKV } = await import('../scripts/env.mjs');
  const { readLogin } = await import('../src/creds.js');
  const realFetch = globalThis.fetch, RealWS = globalThis.WebSocket;
  const zipped = await new Response(new Blob([JSON.stringify({ type: 'snapshot_all', count: 1, items: [{ imei: '1', data: {} }] })])
    .stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer();
  globalThis.fetch = async (url) => url.endsWith('/auth/login') ? reply(200, {}, ['sid=abc']) : reply(200, { token: 'T'.repeat(40) });
  globalThis.WebSocket = class extends EventTarget {
    constructor() { super(); setTimeout(() => this.dispatchEvent(Object.assign(new Event('message'), { data: zipped })), 1); }
    close() {}
  };
  try {
    const env = { LIVE: memoryKV(), ADMIN_PIN: '4321', SESSION_SECRET: 'test-secret-test-secret-test' };
    const post = (path, body, cookie) => worker.fetch(new Request('http://x/api/gate/' + path, { method: 'POST', body: JSON.stringify(body), headers: cookie ? { Cookie: cookie } : {} }), env);
    const details = { identifier: 'a@b.c', password: 'secret-pass' };
    assert.equal((await post('portal-login', details)).status, 403);
    const cookie = (await post('admin', { pin: '4321' })).headers.get('Set-Cookie').split(';')[0];
    assert.equal((await post('portal-login', details, cookie)).status, 200);
    assert.ok(!(await env.LIVE.get('portal:login')).includes('secret-pass'), 'not stored in plain text');
    assert.deepEqual(await readLogin(env), details);
    assert.equal(await env.LIVE.get('portal:token'), 'T'.repeat(40));
    assert.equal((await post('portal-login-off', {}, cookie)).status, 200);
    assert.equal(await readLogin(env), null);
  } finally { globalThis.fetch = realFetch; globalThis.WebSocket = RealWS; }
});
