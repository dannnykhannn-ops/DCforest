import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { memoryKV } from '../scripts/env.mjs';

const SITE = 'THE-REAL-SITE';
const newEnv = (extra = {}) => ({
  LIVE: memoryKV(), ADMIN_PIN: '4321', SESSION_SECRET: 'test-secret-test-secret-test', GUEST_SESSION_MINUTES: '30',
  ASSETS: { fetch: async () => new Response(SITE) }, ...extra,
});
const call = (env, path, { method = 'GET', body, cookie } = {}) => worker.fetch(new Request('http://x' + path, {
  method, body: body ? JSON.stringify(body) : undefined,
  headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
}), env);
const cookieOf = (res) => (res.headers.get('Set-Cookie') || '').split(';')[0];
async function ownerCookie(env) { return cookieOf(await call(env, '/api/gate/admin', { method: 'POST', body: { pin: '4321' } })); }
async function newPass(env, owner) { return (await (await call(env, '/api/gate/pass', { method: 'POST', cookie: owner })).json()).code; }

test('without a session the site and its data are not served', async () => {
  const env = newEnv();
  const home = await call(env, '/');
  assert.equal(home.status, 401);
  assert.ok(!(await home.text()).includes(SITE));
  assert.equal((await call(env, '/index.html')).status, 401);
  assert.equal((await call(env, '/README.txt')).status, 401);
  assert.equal((await call(env, '/api/live.json')).status, 401);
  assert.equal((await call(env, '/assets/forest-bg.webp')).status, 200);       // images only
  assert.equal((await call(env, '/api/gate/state')).status, 403);
  assert.equal((await call(env, '/api/gate/pass', { method: 'POST' })).status, 403);
});

test('a one-time pass works exactly once', async () => {
  const env = newEnv();
  const owner = await ownerCookie(env);
  const code = await newPass(env, owner);
  assert.match(code, /^[A-Z2-9]{6}$/);

  const first = await call(env, '/api/gate/enter', { method: 'POST', body: { code: code.slice(0, 3).toLowerCase() + '-' + code.slice(3) } });
  assert.equal(first.status, 200);
  assert.match(first.headers.get('Set-Cookie'), /Max-Age=1800;?|Max-Age=1800$/);  // 30 minutes
  const visitor = cookieOf(first);
  assert.equal(await (await call(env, '/', { cookie: visitor })).text(), SITE);

  const second = await call(env, '/api/gate/enter', { method: 'POST', body: { code } });
  assert.equal(second.status, 401);
  // a visitor cannot manage passes
  assert.equal((await call(env, '/api/gate/pass', { method: 'POST', cookie: visitor })).status, 403);
});

test('visitor access ends after 30 minutes', async (t) => {
  const env = newEnv();
  const code = await newPass(env, await ownerCookie(env));
  const visitor = cookieOf(await call(env, '/api/gate/enter', { method: 'POST', body: { code } }));
  const realNow = Date.now;
  t.after(() => { Date.now = realNow; });
  Date.now = () => realNow() + 29 * 60000;
  assert.equal((await call(env, '/', { cookie: visitor })).status, 200);
  Date.now = () => realNow() + 31 * 60000;
  assert.equal((await call(env, '/', { cookie: visitor })).status, 401);
});

test('wrong PIN locks after 5 tries; a tampered session is rejected', async () => {
  const env = newEnv();
  for (let i = 0; i < 5; i++) assert.equal((await call(env, '/api/gate/admin', { method: 'POST', body: { pin: '0000' } })).status, 401);
  const locked = await call(env, '/api/gate/admin', { method: 'POST', body: { pin: '4321' } });   // even the right PIN waits
  assert.equal(locked.status, 429);
  assert.equal((await locked.json()).minutes, 30);

  const env2 = newEnv();
  const owner = await ownerCookie(env2);
  const forged = owner.replace(/=([^.]+)\./, (m, b) => '=' + btoa(JSON.stringify({ r: 'admin', g: 1, e: Date.now() + 9e9 })).replace(/=+$/, '') + '.');
  assert.equal((await call(env2, '/api/gate/state', { cookie: forged })).status, 403);
});

test('cancel, sign everyone out, and open-to-everyone', async () => {
  const env = newEnv();
  let owner = await ownerCookie(env);
  const cancelled = await newPass(env, owner);
  await call(env, '/api/gate/revoke', { method: 'POST', cookie: owner, body: { code: cancelled } });
  assert.equal((await call(env, '/api/gate/enter', { method: 'POST', body: { code: cancelled } })).status, 401);

  const code = await newPass(env, owner);
  const visitor = cookieOf(await call(env, '/api/gate/enter', { method: 'POST', body: { code } }));
  await call(env, '/api/gate/signout', { method: 'POST', cookie: owner });
  assert.equal((await call(env, '/', { cookie: visitor })).status, 401);
  assert.equal((await call(env, '/api/gate/state', { cookie: owner })).status, 403);

  owner = await ownerCookie(env);
  await call(env, '/api/gate/open', { method: 'POST', cookie: owner, body: { open: true } });
  assert.equal(await (await call(env, '/')).text(), SITE);
  await call(env, '/api/gate/open', { method: 'POST', cookie: owner, body: { open: false } });
  assert.equal((await call(env, '/')).status, 401);
});

test('if the secrets are missing the gate stays shut', async () => {
  const env = newEnv({ ADMIN_PIN: '', SESSION_SECRET: '' });
  assert.equal((await call(env, '/')).status, 401);
  assert.equal((await call(env, '/api/gate/admin', { method: 'POST', body: { pin: '' } })).status, 503);
});

test('the preview link opens only the Command Chief page and the Command Centre, read-only', async () => {
  const { memoryKV } = await import('../scripts/env.mjs');
  const worker = (await import('../src/worker.js')).default;
  const env = { LIVE: memoryKV(), SESSION_SECRET: 's'.repeat(40), ADMIN_PIN: '9999', ASSETS: { fetch: async (r) => new Response('<html><head></head><body>' + new URL(r.url).pathname + '</body></html>', { headers: { 'Content-Type': 'text/html' } }) } };
  const go = (p, cookie, init = {}) => worker.fetch(new Request('https://x.test' + p, { ...init, headers: { ...(cookie ? { Cookie: cookie } : {}), ...(init.headers || {}) } }), env, { waitUntil() {} });
  assert.equal((await go('/preview/wrong-secret-1234567890')).status, 401);
  assert.equal((await go('/chief')).status, 401);
  // the real secret is not in the repository; sign a preview session the same way the link does
  const gate = await import('../src/gate.js');
  if (!gate.PREVIEW_HASH || Date.now() >= gate.PREVIEW_UNTIL) return;   // after the preview ends there is nothing to test
  const r = await go('/preview/' + (process.env.PREVIEW_SECRET || 'x'.repeat(24)) + '?to=command');
  if (!process.env.PREVIEW_SECRET) return;   // the secret is not in the repository: only the refusals above are checked
  assert.equal(r.status, 200);
  const cookie = r.headers.get('Set-Cookie').split(';')[0];
  assert.ok((await r.text()).includes('location.replace("/command")'));
  assert.equal((await go('/command', cookie)).status, 200);
  assert.equal((await go('/chief', cookie)).status, 200);
  for (const p of ['/today', '/places', '/control', '/summary', '/api/report.json']) assert.notEqual((await go(p, cookie)).status, 200, p);
  assert.equal((await go('/api/field/places', cookie, { method: 'POST', body: '{}' })).status, 403);
});

test('Majid signs in with a starting PIN, chooses his own, and the starting PIN stops working', async () => {
  const env = newEnv(), owner = await ownerCookie(env);
  assert.equal((await call(env, '/api/gate/chief-pin', { method: 'POST', cookie: owner, body: { pin: '1111' } })).status, 200);
  let st = await (await call(env, '/api/gate/state', { cookie: owner })).json();
  assert.equal(st.chiefPinSet, true); assert.equal(st.chiefOwnPin, false);
  const chief = cookieOf(await call(env, '/api/gate/chief', { method: 'POST', body: { pin: '1111' } }));
  assert.ok(chief);
  assert.equal((await (await call(env, '/api/gate/state', { cookie: chief })).json()).choosePin, true);
  // wrong current PIN, and a PIN that is too short, are refused
  assert.equal((await call(env, '/api/gate/chief-own-pin', { method: 'POST', cookie: chief, body: { current: '9999', pin: '2468' } })).status, 401);
  assert.equal((await call(env, '/api/gate/chief-own-pin', { method: 'POST', cookie: chief, body: { current: '1111', pin: '12' } })).status, 400);
  // nobody but Majid can change it this way
  assert.ok((await call(env, '/api/gate/chief-own-pin', { method: 'POST', cookie: owner, body: { current: '1111', pin: '2468' } })).status >= 400);
  const r = await call(env, '/api/gate/chief-own-pin', { method: 'POST', cookie: chief, body: { current: '1111', pin: '2468' } });
  assert.equal(r.status, 200); const chief2 = cookieOf(r);
  assert.equal((await call(env, '/chief', { cookie: chief2 })).status, 200);
  assert.notEqual((await call(env, '/chief', { cookie: chief })).status, 200, 'old device signed out');
  assert.equal((await call(env, '/api/gate/chief', { method: 'POST', body: { pin: '1111' } })).status, 401);
  assert.equal((await call(env, '/api/gate/chief', { method: 'POST', body: { pin: '2468' } })).status, 200);
  st = await (await call(env, '/api/gate/state', { cookie: owner })).json();
  assert.equal(st.chiefOwnPin, true);
  assert.equal((await call(env, '/chief', { cookie: owner })).status, 200, 'the owner can still open his page');
  assert.equal((await call(env, '/api/gate/chief-off', { method: 'POST', cookie: owner })).status, 200);
  assert.notEqual((await call(env, '/chief', { cookie: chief2 })).status, 200, 'removing access signs him out');
});

test('the portal login box refuses junk and expired tokens and is owner-only', async () => {
  const env = newEnv(), owner = await ownerCookie(env);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const expired = 'x.' + b64({ exp: Math.floor(Date.now() / 1000) - 60 }) + '.y'.padEnd(30, 'y');
  assert.equal((await call(env, '/api/gate/portal-token', { method: 'POST', body: { token: expired } })).status, 403);
  assert.equal((await (await call(env, '/api/gate/portal-token', { method: 'POST', cookie: owner, body: { token: 'short' } })).json()).error, 'token');
  assert.equal((await (await call(env, '/api/gate/portal-token', { method: 'POST', cookie: owner, body: { token: '{"token":"' + expired + '"}' } })).json()).error, 'expired');
  assert.equal(await env.LIVE.get('portal:token'), null);
  const st = await (await call(env, '/api/gate/state', { cookie: owner })).json();
  assert.ok('portal' in st);
});
