/* The portal sign-in details saved from the owner panel. They are kept in KV encrypted (AES-GCM) with a
   key made from SESSION_SECRET, and are never sent back to any browser. */

const KEY_LOGIN = 'portal:login';
const enc = new TextEncoder();

async function aesKey(env) {
  const secret = String(env.SESSION_SECRET || '').trim();
  if (secret.length < 16) return null;
  const hash = await crypto.subtle.digest('SHA-256', enc.encode('portal-login:' + secret));
  return crypto.subtle.importKey('raw', hash, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
const toB64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function saveLogin(env, identifier, password) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(env), enc.encode(JSON.stringify({ identifier, password })));
  await env.LIVE.put(KEY_LOGIN, JSON.stringify({ iv: toB64(iv), data: toB64(data) }));
}

export const removeLogin = (env) => env.LIVE.delete(KEY_LOGIN);

/** {identifier, password} saved in the owner panel, else from the Cloudflare secrets, else null. */
export async function readLogin(env) {
  const saved = await env.LIVE.get(KEY_LOGIN, 'json');
  if (saved) {
    try {
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(saved.iv) }, await aesKey(env), fromB64(saved.data));
      return JSON.parse(new TextDecoder().decode(plain));
    } catch { /* SESSION_SECRET changed: the saved details can no longer be read */ }
  }
  return env.PORTAL_USER && env.PORTAL_PASSWORD ? { identifier: env.PORTAL_USER.trim(), password: env.PORTAL_PASSWORD } : null;
}
