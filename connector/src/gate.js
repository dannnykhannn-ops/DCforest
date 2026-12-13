/* Access gate. Everything is decided here on the server: the site's page and its live numbers are only
   sent to a browser that holds a valid session. Nothing about the PIN or the passes is in the site's code.

   - Visitor: enters a one-time pass -> the pass is used up -> that browser gets a session (GUEST_SESSION_MINUTES, 30 by default).
   - Owner:   clicks the infinity box, enters the PIN -> can create / cancel passes, open the site to
              everyone, or sign everyone out.
   Secrets: ADMIN_PIN, SESSION_SECRET.  State: KV key "gate:config". */

import { GATE_PAGE } from './gate-page.js';
import { tokenInfo, fetchFleetSnapshot, loginToPortal } from './portal.js';
import { saveLogin, readLogin, removeLogin } from './creds.js';

const CFG_KEY = 'gate:config';
const COOKIE = 'dcf_s';
const MAX_FAILS = 5;                      // wrong tries before a lock
const LOCK_MS = 30 * 60 * 1000;           // lock length
const PASS_TTL_MS = 7 * 86400000;         // an unused pass expires after 7 days
const ADMIN_HOURS = 12;
const REVIEWER_DAYS = 30;
const STAFF_DAYS = 180;
/* Temporary no-PIN preview of the Command Chief page and the Command Centre, for approval.
   Only the SHA-256 of the link's secret is kept here; it stops working at PREVIEW_UNTIL. Set PREVIEW_HASH = '' to end it early. */
export const PREVIEW_HASH = '98e33a04998d7375778890fa7b4c83016026aa8e7c9e16fa90b22edbe5e36335';
export const PREVIEW_UNTIL = Date.parse('2026-12-06T18:59:00Z');   // 6 Dec 2026, 11:59 pm Pakistan time
const CHIEF_DAYS = 30;                    // the DCF's device stays signed in this long
export const CHIEF_NAME = 'Majid Shamrez';                   // a staff phone stays linked this long (until the owner cancels it)                 // a used reviewer pass keeps that device signed in this long
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // no I, L, O, 0, 1: easy to read out
const PUBLIC = [/^\/assets\//, /^\/manifest\.webmanifest$/, /^\/sw\.js$/];   // images, icons, video only

const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => atob(s.replace(/-/g, '+').replace(/_/g, '/'));

async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', key, enc.encode(msg)));
}
function same(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const secretOf = (env, name) => String(env[name] || '').trim();
const configured = (env) => secretOf(env, 'ADMIN_PIN').length >= 4 && secretOf(env, 'SESSION_SECRET').length >= 16;

async function loadCfg(env) {
  const c = (await env.LIVE.get(CFG_KEY, 'json')) || {};
  return { open: c.open === true, gen: c.gen || 1, passes: Array.isArray(c.passes) ? c.passes : [], fails: c.fails || {},
    reviewers: Array.isArray(c.reviewers) ? c.reviewers : [], staffPasses: Array.isArray(c.staffPasses) ? c.staffPasses : [],
    chief: c.chief && c.chief.pin ? c.chief : null };
}
const saveCfg = (env, cfg) => env.LIVE.put(CFG_KEY, JSON.stringify(cfg));

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra } });
}
function page(status) {
  return new Response(GATE_PAGE, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } });
}

const guestMinutes = (env) => Number(env.GUEST_SESSION_MINUTES) || 30;
async function makeCookie(env, role, gen, minutes, id, extra) {
  const body = b64u(enc.encode(JSON.stringify({ r: role, g: gen, e: Date.now() + minutes * 60000, ...(id ? { i: id } : {}), ...(extra || {}) })));
  const sig = await hmac(secretOf(env, 'SESSION_SECRET'), body);
  return `${COOKIE}=${body}.${sig}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${Math.round(minutes * 60)}`;
}
const clearCookie = `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;

async function readSession(request, env, cfg) {
  if (!configured(env)) return null;
  const m = new RegExp('(?:^|;\\s*)' + COOKIE + '=([^;]+)').exec(request.headers.get('Cookie') || '');
  if (!m) return null;
  const [body, sig] = m[1].split('.');
  if (!body || !sig || !same(sig, await hmac(secretOf(env, 'SESSION_SECRET'), body))) return null;
  try {
    const s = JSON.parse(unb64u(body));
    if (s.g !== cfg.gen || !(s.e > Date.now())) return null;
    if (s.r === 'guest' || s.r === 'admin') return s;
    if (s.r === 'preview') return PREVIEW_HASH && Date.now() < PREVIEW_UNTIL ? s : null;
    // A reviewer session ends as soon as the owner cancels that reviewer's pass.
    if (s.r === 'chief') return cfg.chief && s.k === cfg.chief.k ? s : null;   // a new chief PIN signs the old devices out
    if (s.r === 'reviewer') { const rv = cfg.reviewers.find((x) => x.id === s.i); return rv ? { ...s, name: rv.name } : null; }
    // A staff phone is linked to one bike; it stops working as soon as the owner cancels that pass.
    if (s.r === 'staff') { const sp = cfg.staffPasses.find((x) => x.id === s.i); return sp ? { ...s, name: sp.name, reg: sp.reg } : null; }
    return null;
  } catch { return null; }
}

/* Wrong-try limiter. Once locked, further tries are refused without touching storage. */
function lockedFor(cfg, bucket, now) {
  const f = cfg.fails[bucket];
  return f && f.until > now ? Math.ceil((f.until - now) / 60000) : 0;
}
function noteFail(cfg, bucket, now) {
  const f = cfg.fails[bucket] && cfg.fails[bucket].until <= now ? { n: cfg.fails[bucket].n || 0, until: 0 } : { n: 0, until: 0 };
  f.n++;
  if (f.n >= MAX_FAILS) { f.n = 0; f.until = now + LOCK_MS; }
  cfg.fails[bucket] = f;
}

function prune(cfg, now) {
  const unused = cfg.passes.filter((p) => !p.usedAt && now - Date.parse(p.createdAt) < PASS_TTL_MS);
  const used = cfg.passes.filter((p) => p.usedAt).slice(-20);
  cfg.passes = [...used, ...unused];
  // an unused reviewer pass also expires after PASS_TTL_MS; a used one stays until the owner cancels it
  cfg.reviewers = cfg.reviewers.filter((r) => r.usedAt || now - Date.parse(r.createdAt) < PASS_TTL_MS);
}
function newCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}
const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const publicState = (cfg, env) => ({
  open: cfg.open,
  guestMinutes: guestMinutes(env),
  passes: cfg.passes.map((p) => ({ code: p.code, createdAt: p.createdAt, usedAt: p.usedAt || null })),
  reviewers: cfg.reviewers.map((r) => ({ id: r.id, name: r.name, code: r.usedAt ? null : r.code, createdAt: r.createdAt, usedAt: r.usedAt || null })),
  chiefPinSet: !!cfg.chief,
  chiefOwnPin: !!(cfg.chief && !cfg.chief.starting),
  chiefPinAt: cfg.chief ? cfg.chief.setAt : null,
  staffPasses: cfg.staffPasses.map((r) => ({ id: r.id, name: r.name, reg: r.reg, code: r.usedAt ? null : r.code, createdAt: r.createdAt, usedAt: r.usedAt || null })),
});

export const isPublic = (pathname) => PUBLIC.some((re) => re.test(pathname));

/* Design for THIS browser only: 'new' once the owner picks it in the owner panel on this device,
   otherwise 'classic'. Visitors never get the cookie, so they always see the classic site. */
const THEME_COOKIE = 'dcf_theme';
export function themeFor(request) {
  const m = new RegExp('(?:^|;\\s*)' + THEME_COOKIE + '=(new|classic)').exec(request.headers.get('Cookie') || '');
  return m && m[1] === 'new' ? 'new' : 'classic';
}
const themeCookie = (theme) => `${THEME_COOKIE}=${theme}; Path=/; Secure; SameSite=Lax; Max-Age=${theme === 'new' ? 31536000 : 0}`;

/** True only for a valid owner session. Opening the site to everyone does not change this. */
export async function isOwner(request, env) {
  const s = await readSession(request, env, await loadCfg(env));
  return !!(s && s.r === 'admin');
}
/** Owner or reviewer: who may open the owner pages and their data (reviewers cannot change settings). */
export async function viewer(request, env) {
  const s = await readSession(request, env, await loadCfg(env));
  if (s && s.r === 'admin') return { role: 'owner', id: 'owner', name: 'Owner' };
  if (s && s.r === 'reviewer') return { role: 'reviewer', id: s.i, name: s.name };
  if (s && s.r === 'chief') return { role: 'chief', id: 'chief', name: CHIEF_NAME };
  if (s && s.r === 'preview') return { role: 'preview', id: 'preview', name: 'Preview' };
  return null;
}
/** /preview/<secret>?to=chief|command: a view-only session for those two screens, until PREVIEW_UNTIL. */
export async function previewLink(request, env, url) {
  const m = /^\/preview\/([A-Za-z0-9_-]{16,64})$/.exec(url.pathname);
  if (!m || !PREVIEW_HASH || Date.now() >= PREVIEW_UNTIL || !configured(env)) return page(401);
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(m[1])))].map((b) => b.toString(16).padStart(2, '0')).join('');
  if (!same(h, PREVIEW_HASH)) return page(401);
  const cfg = await loadCfg(env), to = url.searchParams.get('to') === 'command' ? '/command' : '/chief';
  const cookie = await makeCookie(env, 'preview', cfg.gen, Math.max(1, Math.floor((PREVIEW_UNTIL - Date.now()) / 60000)));
  // A normal page that moves on by itself (not a redirect): an older copy of the site's service worker
  // on the device cannot hand a redirect to the browser, but it passes this through.
  const html = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">' +
    '<meta http-equiv="refresh" content="0;url=' + to + '"><title>DC Forest</title><body style="background:#04140c;color:#f2c94c;font:600 16px system-ui;display:grid;place-items:center;height:100vh;margin:0">' +
    '<a href="' + to + '" style="color:#f2c94c">Opening…</a><script>location.replace(' + JSON.stringify(to) + ')</script>';
  return new Response(html, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Set-Cookie': cookie, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex' } });
}
export async function canView(request, env) { const v = await viewer(request, env); return !!v && v.role !== 'preview'; }   // the preview link sees only its two screens
/** A staff member's phone: { id, reg, name } or null. */
export async function staffOf(request, env) {
  const s = await readSession(request, env, await loadCfg(env));
  return s && s.r === 'staff' ? { id: s.i, reg: s.reg, name: s.name } : null;
}
/** Staff passes (for naming people in the field alerts). */
export async function staffPasses(env) { return (await loadCfg(env)).staffPasses; }
/** Entry page for an owner-only address (the owner signs in with the PIN there). */
export const ownerPage = () => page(401);

/** Returns null when the request may proceed, otherwise the response to send instead. */
export async function guard(request, env, pathname) {
  const cfg = await loadCfg(env);
  if (cfg.open) return null;
  if (await readSession(request, env, cfg)) return null;
  return pathname.startsWith('/api/') ? json({ error: 'locked' }, 401) : page(401);
}

/** Handles /gate and /api/gate/*. Returns null for any other path. */
export async function route(request, env, url) {
  const p = url.pathname;
  if (p === '/gate') return page(200);
  if (!p.startsWith('/api/gate/')) return null;
  const action = p.slice('/api/gate/'.length);
  const now = Date.now();
  const cfg = await loadCfg(env);

  if (action === 'me' && request.method === 'GET') {
    const s = await readSession(request, env, cfg);
    return json({ role: s ? (s.r === 'admin' ? 'owner' : s.r === 'reviewer' ? 'reviewer' : s.r === 'staff' ? 'staff' : s.r === 'chief' ? 'chief' : 'guest') : (cfg.open ? 'visitor' : null),
      name: s && (s.r === 'reviewer' || s.r === 'staff') ? s.name : s && s.r === 'chief' ? CHIEF_NAME : undefined, theme: themeFor(request) });
  }
  if (action === 'state' && request.method === 'GET') {
    const s = await readSession(request, env, cfg);
    if (s && s.r === 'reviewer') return json({ reviewer: true, name: s.name, theme: themeFor(request) });
    if (s && s.r === 'staff') return json({ staff: true, name: s.name, reg: s.reg });
    if (s && s.r === 'chief') return json({ chief: true, name: CHIEF_NAME, theme: themeFor(request), choosePin: !!(cfg.chief && cfg.chief.starting) });
    if (!(s && s.r === 'admin')) return json({ error: 'forbidden' }, 403);
    const [latest, status] = await Promise.all([env.LIVE.get('live:latest', 'json'), env.LIVE.get('live:status', 'json')]);
    const exp = latest && latest.authExpiresAt, failing = status && latest && Date.parse(status.lastAttemptAt) > Date.parse(latest.fetchedAt);
    const auto = !!(await readLogin(env));
    return json({ ...publicState(cfg, env), theme: themeFor(request), portal: { auto, expiresAt: auto ? null : exp || null, lastSync: latest ? latest.fetchedAt : null, error: failing ? status.lastError : null } });
  }
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  if (action === 'leave') return json({ ok: true }, 200, { 'Set-Cookie': clearCookie });
  if (!configured(env)) return json({ error: 'not-configured' }, 503);

  let body = {};
  try { body = await request.json(); } catch {}

  if (action === 'enter') {
    const wait = lockedFor(cfg, 'code', now);
    if (wait) return json({ error: 'locked', minutes: wait }, 429);
    const code = cleanCode(body.code);
    prune(cfg, now);
    const rv = code.length === 6 ? cfg.reviewers.find((x) => !x.usedAt && x.code && same(x.code, code)) : null;
    const sp = code.length === 6 ? cfg.staffPasses.find((x) => !x.usedAt && x.code && same(x.code, code)) : null;
    if (sp) {                                     // staff pass: links this phone to that person's bike
      sp.usedAt = new Date(now).toISOString(); delete sp.code; delete cfg.fails.code;
      await saveCfg(env, cfg);
      return json({ ok: true, staff: true }, 200, { 'Set-Cookie': await makeCookie(env, 'staff', cfg.gen, STAFF_DAYS * 1440, sp.id) });
    }
    if (rv) {                                     // reviewer pass: this device gets reviewer access for REVIEWER_DAYS
      rv.usedAt = new Date(now).toISOString(); delete rv.code; delete cfg.fails.code;
      await saveCfg(env, cfg);
      return json({ ok: true, reviewer: true }, 200, { 'Set-Cookie': await makeCookie(env, 'reviewer', cfg.gen, REVIEWER_DAYS * 1440, rv.id) });
    }
    const pass = code.length === 6 ? cfg.passes.find((x) => !x.usedAt && same(x.code, code)) : null;
    if (!pass) { noteFail(cfg, 'code', now); await saveCfg(env, cfg); return json({ error: 'invalid' }, 401); }
    pass.usedAt = new Date(now).toISOString();
    delete cfg.fails.code;
    await saveCfg(env, cfg);
    return json({ ok: true }, 200, { 'Set-Cookie': await makeCookie(env, 'guest', cfg.gen, guestMinutes(env)) });
  }

  if (action === 'chief') {                      // the DCF signs in with the PIN the owner set for him
    const wait = lockedFor(cfg, 'chief', now);
    if (wait) return json({ error: 'locked', minutes: wait }, 429);
    const pin = String(body.pin || '').trim();
    if (!cfg.chief || !pin || !same(await hmac(secretOf(env, 'SESSION_SECRET'), 'chief:' + pin), cfg.chief.pin)) {
      noteFail(cfg, 'chief', now); await saveCfg(env, cfg);
      return json({ error: cfg.chief ? 'invalid' : 'not-set' }, 401);
    }
    if (cfg.fails.chief) { delete cfg.fails.chief; await saveCfg(env, cfg); }
    return json({ ok: true, chief: true }, 200, { 'Set-Cookie': await makeCookie(env, 'chief', cfg.gen, CHIEF_DAYS * 1440, null, { k: cfg.chief.k }) });
  }

  if (action === 'admin') {
    const wait = lockedFor(cfg, 'pin', now);
    if (wait) return json({ error: 'locked', minutes: wait }, 429);
    if (!same(String(body.pin || '').trim(), secretOf(env, 'ADMIN_PIN'))) {
      noteFail(cfg, 'pin', now); await saveCfg(env, cfg);
      return json({ error: 'invalid' }, 401);
    }
    if (cfg.fails.pin) { delete cfg.fails.pin; await saveCfg(env, cfg); }
    return json({ ok: true, ...publicState(cfg, env), theme: themeFor(request) }, 200, { 'Set-Cookie': await makeCookie(env, 'admin', cfg.gen, ADMIN_HOURS * 60) });
  }

  const s = await readSession(request, env, cfg);
  if (action === 'theme' && s && (s.r === 'reviewer' || s.r === 'chief')) {
    const theme = body.theme === 'new' ? 'new' : 'classic';
    return json({ ok: true, reviewer: true, name: s.name, theme }, 200, { 'Set-Cookie': themeCookie(theme) });
  }

  if (action === 'chief-own-pin' && s && s.r === 'chief') {   // the DCF chooses his own PIN; nobody else ever sees it
    const wait = lockedFor(cfg, 'chief', now);
    if (wait) return json({ error: 'locked', minutes: wait }, 429);
    const cur = String(body.current || '').trim(), pin = String(body.pin || '').trim();
    if (!same(await hmac(secretOf(env, 'SESSION_SECRET'), 'chief:' + cur), cfg.chief.pin)) { noteFail(cfg, 'chief', now); await saveCfg(env, cfg); return json({ error: 'current' }, 401); }
    if (!/^\d{4,12}$/.test(pin)) return json({ error: 'pin' }, 400);
    if (same(pin, cur)) return json({ error: 'same' }, 400);
    if (same(pin, secretOf(env, 'ADMIN_PIN'))) return json({ error: 'pin' }, 400);
    cfg.chief = { pin: await hmac(secretOf(env, 'SESSION_SECRET'), 'chief:' + pin), k: b64u(crypto.getRandomValues(new Uint8Array(6))), setAt: new Date(now).toISOString(), starting: false };
    delete cfg.fails.chief; await saveCfg(env, cfg);
    // a new PIN signs his other devices out; this one gets a fresh sign-in
    return json({ ok: true }, 200, { 'Set-Cookie': await makeCookie(env, 'chief', cfg.gen, CHIEF_DAYS * 1440, null, { k: cfg.chief.k }) });
  }

  // Everything below needs an owner session.
  if (!s || s.r !== 'admin') return json({ error: 'forbidden' }, 403);
  prune(cfg, now);

  if (action === 'pass') {
    if (cfg.passes.filter((x) => !x.usedAt).length >= 20) return json({ error: 'too-many' }, 400);
    const code = newCode();
    cfg.passes.push({ code, createdAt: new Date(now).toISOString(), usedAt: null });
    await saveCfg(env, cfg);
    return json({ ok: true, code, ...publicState(cfg, env) });
  }
  if (action === 'reviewer-pass') {
    const name = String(body.name || '').replace(/[<>]/g, '').trim().slice(0, 40);
    if (!name) return json({ error: 'name' }, 400);
    if (cfg.reviewers.length >= 20) return json({ error: 'too-many' }, 400);
    const code = newCode(), id = b64u(crypto.getRandomValues(new Uint8Array(9)));
    cfg.reviewers.push({ id, name, code, createdAt: new Date(now).toISOString(), usedAt: null });
    await saveCfg(env, cfg);
    return json({ ok: true, code, ...publicState(cfg, env) });
  }
  if (action === 'portal-token') {                // owner pastes a fresh portal login token; checked live before it is kept
    let tok = String(body.token || '').trim().replace(/^"|"$/g, '');
    const m = /"token"\s*:\s*"([^"]+)"/.exec(tok); if (m) tok = m[1];       // the whole /auth/me reply pasted is fine too
    if (tok.length < 20 || tok.length > 4000) return json({ error: 'token' }, 400);
    const info = tokenInfo(tok);
    if (info && info.expiresAt && info.expiresAt <= now) return json({ error: 'expired' }, 400);
    try { const r = await fetchFleetSnapshot(tok); if (!r.items || !r.items.length) throw new Error('empty'); }
    catch (e) { return json({ error: 'rejected', detail: String(e && e.message || e).slice(0, 80) }, 400); }
    await env.LIVE.put('portal:token', tok);
    return json({ ok: true, expiresAt: info && info.expiresAt ? new Date(info.expiresAt).toISOString() : null });
  }
  if (action === 'portal-login') {               // owner saves the portal sign-in once; tried for real before it is kept
    const identifier = String(body.identifier || '').trim(), password = String(body.password || '');
    if (!identifier || !password || identifier.length > 200 || password.length > 200) return json({ error: 'login' }, 400);
    let tok;
    try {
      tok = await loginToPortal(identifier, password);
      const r = await fetchFleetSnapshot(tok); if (!r.items || !r.items.length) throw new Error('validation: empty');
    } catch (e) {
      const why = String(e && e.message || e);
      return json({ error: why.startsWith('auth:') ? 'refused' : 'unreachable', detail: why.slice(0, 120) }, 400);
    }
    await saveLogin(env, identifier, password);
    await env.LIVE.put('portal:token', tok);
    await env.LIVE.delete('portal:loginRefused');
    return json({ ok: true });
  }
  if (action === 'portal-login-off') { await removeLogin(env); return json({ ok: true }); }
  if (action === 'chief-pin') {                  // owner sets or changes the DCF's PIN (stored only as a keyed hash)
    const pin = String(body.pin || '').trim();
    if (!/^\d{4,12}$/.test(pin)) return json({ error: 'pin' }, 400);
    if (same(pin, secretOf(env, 'ADMIN_PIN'))) return json({ error: 'same-as-owner' }, 400);
    cfg.chief = { pin: await hmac(secretOf(env, 'SESSION_SECRET'), 'chief:' + pin), k: b64u(crypto.getRandomValues(new Uint8Array(6))), setAt: new Date(now).toISOString(), starting: true };
    await saveCfg(env, cfg);
    return json({ ok: true, ...publicState(cfg, env) });
  }
  if (action === 'chief-off') { cfg.chief = null; await saveCfg(env, cfg); return json({ ok: true, ...publicState(cfg, env) }); }
  if (action === 'staff-pass') {
    const name = String(body.name || '').replace(/[<>]/g, '').trim().slice(0, 60), reg = String(body.reg || '').trim().slice(0, 20);
    if (!name || !reg) return json({ error: 'name' }, 400);
    if (cfg.staffPasses.length >= 120) return json({ error: 'too-many' }, 400);
    cfg.staffPasses = cfg.staffPasses.filter((x) => !(x.reg === reg && !x.usedAt));   // one waiting pass per bike
    const code = newCode(), id = b64u(crypto.getRandomValues(new Uint8Array(9)));
    cfg.staffPasses.push({ id, name, reg, code, createdAt: new Date(now).toISOString(), usedAt: null });
    await saveCfg(env, cfg);
    return json({ ok: true, code, ...publicState(cfg, env) });
  }
  if (action === 'staff-revoke') {
    cfg.staffPasses = cfg.staffPasses.filter((x) => x.id !== String(body.id || ''));
    await saveCfg(env, cfg);
    return json({ ok: true, ...publicState(cfg, env) });
  }
  if (action === 'reviewer-revoke') {
    cfg.reviewers = cfg.reviewers.filter((x) => x.id !== String(body.id || ''));
    await saveCfg(env, cfg);
    return json({ ok: true, ...publicState(cfg, env) });
  }
  if (action === 'revoke') {
    const code = cleanCode(body.code);
    cfg.passes = cfg.passes.filter((x) => x.usedAt || x.code !== code);
    await saveCfg(env, cfg);
    return json({ ok: true, ...publicState(cfg, env) });
  }
  if (action === 'open') {
    cfg.open = body.open === true;
    await saveCfg(env, cfg);
    return json({ ok: true, ...publicState(cfg, env) });
  }
  if (action === 'theme') {                      // this device only: stored in a cookie, not on the server
    const theme = body.theme === 'new' ? 'new' : 'classic';
    if (cfg.theme) { delete cfg.theme; await saveCfg(env, cfg); }   // drop the old site-wide setting
    return json({ ok: true, ...publicState(cfg, env), theme }, 200, { 'Set-Cookie': themeCookie(theme) });
  }
  if (action === 'signout') {
    cfg.gen++;                                    // every existing session (visitors and owner) stops working
    await saveCfg(env, cfg);
    return json({ ok: true }, 200, { 'Set-Cookie': clearCookie });
  }
  return json({ error: 'unknown' }, 404);
}
