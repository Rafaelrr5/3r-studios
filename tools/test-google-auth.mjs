// Unit tests for Google-only panel auth. No network calls: Google token and JWKS endpoints are mocked.
import assert from 'node:assert/strict';
import { onRequestGet as login } from '../functions/api/painel/login.js';
import { onRequestGet as callback } from '../functions/api/painel/callback.js';
import { onRequestGet as sessionStatus } from '../functions/api/painel/session.js';
import { onRequestPost as logout } from '../functions/api/painel/logout.js';
import { onRequest as middleware } from '../functions/api/painel/_middleware.js';
import { autorizado } from '../lib/painel.js';

const enc = new TextEncoder();
const b64 = (v) => Buffer.from(v).toString('base64url');
const env = {
  GOOGLE_CLIENT_ID: 'test-client.apps.googleusercontent.com',
  GOOGLE_CLIENT_SECRET: 'local-test-client-secret',
  GOOGLE_REDIRECT_URI: 'https://3rstudios.com.br/api/painel/callback',
  PAINEL_SESSION_SECRET: 'local-only-session-secret-'.padEnd(48, 'x'),
  CRM_TOKEN: 'local-only-crm-token',
};
const issuerKey = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const otherKey = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...await crypto.subtle.exportKey('jwk', issuerKey.publicKey), kid: 'unit-key', use: 'sig', alg: 'RS256' };
let claimsForNextExchange;
let signingKey = issuerKey.privateKey;
let tokenRequests = 0;
let throwJwks = false;
globalThis.fetch = async (url, init = {}) => {
  const u = String(url);
  if (u === 'https://oauth2.googleapis.com/token') {
    tokenRequests++;
    const form = new URLSearchParams(init.body);
    assert.equal(form.get('client_id'), env.GOOGLE_CLIENT_ID);
    assert.equal(form.get('redirect_uri'), env.GOOGLE_REDIRECT_URI);
    assert.equal(form.get('code_verifier')?.length, 64);
    const token = await makeIdToken(claimsForNextExchange, signingKey);
    return Response.json({ id_token: token });
  }
  if (u === 'https://www.googleapis.com/oauth2/v3/certs') {
    if (throwJwks) throw new Error('simulated JWKS network failure');
    return Response.json({ keys: [jwk] });
  }
  throw new Error(`Unexpected outbound request: ${u}`);
};
async function makeIdToken(claims, key = issuerKey.privateKey) {
  const h = b64(JSON.stringify({ alg: 'RS256', kid: 'unit-key', typ: 'JWT' }));
  const p = b64(JSON.stringify(claims));
  const data = `${h}.${p}`;
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(data));
  return `${data}.${b64(sig)}`;
}
function check(name, condition) {
  try { assert.ok(condition, name); console.log(`PASS ${name}`); }
  catch (e) { console.error(`FAIL ${name}: ${e.message}`); process.exitCode = 1; }
}
function cookieValue(header, name) {
  return header?.match(new RegExp(`(?:^|[,\\s])${name}=([^;,\\s]*)`))?.[1];
}
async function begin() {
  return login({ request: new Request('https://3rstudios.com.br/api/painel/login'), env });
}
function tx(start) {
  const dest = new URL(start.headers.get('location'));
  const raw = cookieValue(start.headers.get('set-cookie'), 'painel_oauth');
  return { dest, raw, state: dest.searchParams.get('state'), nonce: dest.searchParams.get('nonce'), cookie: `painel_oauth=${raw}` };
}
function goodClaims(nonce, changes = {}) {
  return { iss: 'https://accounts.google.com', aud: env.GOOGLE_CLIENT_ID, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 300,
    nonce, email: 'faelrribeiro3@gmail.com', email_verified: true, sub: 'google-subject', ...changes };
}
async function finish(claims, opts = {}) {
  const start = await begin(), t = tx(start);
  claimsForNextExchange = typeof claims === 'function' ? claims(t.nonce) : claims;
  signingKey = opts.key || issuerKey.privateKey;
  const state = opts.state ?? t.state;
  const response = await callback({ request: new Request(`https://3rstudios.com.br/api/painel/callback?code=unit-code&state=${encodeURIComponent(state)}`, { headers: { cookie: t.cookie } }), env });
  return { response, start, tx: t, setCookie: response.headers.get('set-cookie') };
}

const start = await begin();
const started = tx(start);
check('login starts Google Authorization Code + PKCE', start.status === 302 && started.dest.hostname === 'accounts.google.com' && started.dest.searchParams.get('response_type') === 'code' && started.dest.searchParams.get('code_challenge_method') === 'S256' && started.dest.searchParams.get('scope') === 'openid email');
check('login transaction cookie is Secure, HttpOnly, Lax and short-lived', /HttpOnly/.test(start.headers.get('set-cookie')) && /Secure/.test(start.headers.get('set-cookie')) && /SameSite=Lax/.test(start.headers.get('set-cookie')) && /Max-Age=600/.test(start.headers.get('set-cookie')));

// Successful owner round-trip.
claimsForNextExchange = goodClaims(started.nonce);
signingKey = issuerKey.privateKey;
const success = await callback({ request: new Request(`https://3rstudios.com.br/api/painel/callback?code=good&state=${started.state}`, { headers: { cookie: started.cookie } }), env });
const session = cookieValue(success.headers.get('set-cookie'), 'painel');
check('valid Google token for the exact owner creates a session', success.status === 303 && success.headers.get('location') === '/painel/' && !!session);
check('session cookie is Secure, HttpOnly, Strict', /HttpOnly/.test(success.headers.get('set-cookie')) && /Secure/.test(success.headers.get('set-cookie')) && /SameSite=Strict/.test(success.headers.get('set-cookie')));
// Browsers need one Set-Cookie header per cookie; a joined header silently drops the session.
const each = success.headers.getSetCookie();
check('callback sends the session as its own Set-Cookie header', each.length === 2 && each.some(c => /^painel=[\w-]+\.[\w-]+; Path=\/;/.test(c)) && each.some(c => /^painel_oauth=; /.test(c)));
const sessionCookie = `painel=${session}`;
const sessionCheck = await sessionStatus({ request: new Request('https://3rstudios.com.br/api/painel/session', { headers: { cookie: sessionCookie } }), env });
check('signed owner session is recognized', (await sessionCheck.json()).entrou === true);
const documentedClaims = await finish((nonce) => goodClaims(nonce, { iss: 'accounts.google.com', email_verified: 'true' }));
check('documented alternate Google issuer and email_verified string are accepted', documentedClaims.response.status === 303 && !!cookieValue(documentedClaims.setCookie, 'painel'));
check('automation bearer token remains valid', await autorizado(new Request('https://3rstudios.com.br/api/painel/leads', { headers: { authorization: `Bearer ${env.CRM_TOKEN}` } }), env));
check('wrong bearer token is rejected', !(await autorizado(new Request('https://3rstudios.com.br/api/painel/leads', { headers: { authorization: 'Bearer wrong' } }), env)));

const invalidCases = [
  ['wrong nonce', (n) => goodClaims('wrong-nonce'), {}],
  ['unverified email', (n) => goodClaims(n, { email_verified: false }), {}],
  ['different Google account', (n) => goodClaims(n, { email: 'other@gmail.com' }), {}],
  ['wrong audience', (n) => goodClaims(n, { aud: 'other-client' }), {}],
  ['wrong issuer', (n) => goodClaims(n, { iss: 'https://evil.example' }), {}],
  ['expired token', (n) => goodClaims(n, { exp: 1 }), {}],
  ['future-issued token', (n) => goodClaims(n, { iat: Math.floor(Date.now() / 1000) + 3600 }), {}],
  ['missing subject', (n) => { const c = goodClaims(n); delete c.sub; return c; }, {}],
  ['invalid signature', (n) => goodClaims(n), { key: otherKey.privateKey }],
];
for (const [name, claims, opts] of invalidCases) {
  const r = await finish(claims, opts);
  check(`${name} denied without panel cookie`, r.response.status === 303 && !cookieValue(r.setCookie, 'painel'));
}
const netStart = await begin(), netTx = tx(netStart);
claimsForNextExchange = goodClaims(netTx.nonce);
signingKey = issuerKey.privateKey;
throwJwks = true;
const netFailure = await callback({ request: new Request(`https://3rstudios.com.br/api/painel/callback?code=x&state=${netTx.state}`, { headers: { cookie: netTx.cookie } }), env });
throwJwks = false;
check('Google key-fetch failure fails closed without a panel cookie', netFailure.status === 303 && !cookieValue(netFailure.headers.get('set-cookie'), 'painel'));
const before = tokenRequests;
const s = await begin(), t = tx(s);
const badState = await callback({ request: new Request(`https://3rstudios.com.br/api/painel/callback?code=x&state=wrong`, { headers: { cookie: t.cookie } }), env });
check('state mismatch denied without panel cookie', badState.status === 303 && !cookieValue(badState.headers.get('set-cookie'), 'painel'));
check('state mismatch stops before Google token exchange', tokenRequests === before);

const noConfig = await login({ request: new Request('https://3rstudios.com.br/api/painel/login'), env: { ...env, GOOGLE_CLIENT_SECRET: '' } });
check('missing OAuth configuration fails closed', noConfig.status === 503 && !noConfig.headers.get('set-cookie'));
check('password POST handler no longer exists', typeof (await import('../functions/api/painel/login.js')).onRequestPost === 'undefined');

const denied = await middleware({ request: new Request('https://3rstudios.com.br/api/painel/leads', { method: 'POST' }), env, next: async () => new Response('next') });
check('unauthenticated CRM write is denied', denied.status === 401);
const csrf = await middleware({ request: new Request('https://3rstudios.com.br/api/painel/leads', { method: 'POST', headers: { cookie: sessionCookie, origin: 'https://evil.example' } }), env, next: async () => new Response('next') });
check('cross-origin cookie write is denied', csrf.status === 403);
const bearer = await middleware({ request: new Request('https://3rstudios.com.br/api/painel/leads', { method: 'POST', headers: { authorization: `Bearer ${env.CRM_TOKEN}` } }), env, next: async () => new Response('next') });
check('bearer automation can write without browser Origin', bearer.status === 200);
const loggedOut = await logout({ request: new Request('https://3rstudios.com.br/api/painel/logout', { method: 'POST', headers: { cookie: sessionCookie, origin: 'https://3rstudios.com.br' } }), env });
check('same-origin logout clears session', loggedOut.status === 200 && /Max-Age=0/.test(loggedOut.headers.get('set-cookie')));

console.log(`\nGoogle auth tests: ${process.exitCode ? 'FAILED' : 'PASS'}`);
