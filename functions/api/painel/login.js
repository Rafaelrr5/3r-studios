import { erro, novaSessao, cookieSessao, OWNER_EMAIL, agora, iguais } from '../../../lib/painel.js';
const CALLBACK_PATH = '/api/painel/callback';
const b64 = (v) => btoa(String.fromCharCode(...new Uint8Array(v))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const random = (n = 32) => b64(crypto.getRandomValues(new Uint8Array(n)));
const hash = async (s) => b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const config = (env) => env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.GOOGLE_REDIRECT_URI && env.PAINEL_SESSION_SECRET?.length >= 32;
const cookie = (name, value, age) => `${name}=${value}; Path=/api/painel; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
const getCookie = (r, name) => {
  for (const part of (r.headers.get('cookie') || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim() || undefined;
  }
};
async function verifyIdToken(token, env, nonce) {
  const parts = token.split('.'); if (parts.length !== 3) return false;
  let header, claims;
  try { header = JSON.parse(new TextDecoder().decode(unb64(parts[0]))); claims = JSON.parse(new TextDecoder().decode(unb64(parts[1]))); } catch { return false; }
  if (header.alg !== 'RS256' || !header.kid) return false;
  const response = await fetch('https://www.googleapis.com/oauth2/v3/certs'); if (!response.ok) return false;
  const jwks = await response.json(), jwk = jwks.keys?.find(k => k.kid === header.kid && k.use === 'sig' && k.alg === 'RS256');
  if (!jwk) return false;
  let key; try { key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']); } catch { return false; }
  const signature = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, unb64(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  return signature
    && ['https://accounts.google.com', 'accounts.google.com'].includes(claims.iss)
    && claims.aud === env.GOOGLE_CLIENT_ID
    && (!claims.azp || claims.azp === env.GOOGLE_CLIENT_ID)
    && Number.isFinite(claims.iat) && claims.iat <= agora() + 60
    && Number.isFinite(claims.exp) && claims.exp > agora()
    && claims.nonce === nonce
    && (claims.email_verified === true || claims.email_verified === 'true')
    && typeof claims.sub === 'string' && claims.sub.length > 0 && claims.sub.length <= 255
    && typeof claims.email === 'string'
    && await iguais(claims.email.toLowerCase(), OWNER_EMAIL);
}
export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  if (url.pathname.endsWith('/callback')) return callback(request, env);
  if (!config(env)) return erro('O login do painel não está configurado.', 503);
  let canonical; try { canonical = new URL(env.GOOGLE_REDIRECT_URI); } catch { return erro('Configuração de retorno inválida.', 503); }
  if (canonical.pathname !== CALLBACK_PATH || !['https://3rstudios.com.br', 'https://www.3rstudios.com.br'].includes(canonical.origin) || url.origin !== canonical.origin) return erro('Configuração de retorno inválida.', 503);
  const state = random(), nonce = random(), verifier = random(48), target = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  target.search = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: canonical.href, response_type: 'code', scope: 'openid email', state, nonce, code_challenge: await hash(verifier), code_challenge_method: 'S256', prompt: 'select_account' });
  return new Response(null, { status: 302, headers: { location: target.href, 'cache-control': 'no-store', 'set-cookie': cookie('painel_oauth', `${state}.${nonce}.${verifier}`, 600) } });
}
async function callback(request, env) {
  const url = new URL(request.url), saved = getCookie(request, 'painel_oauth')?.split('.'), state = url.searchParams.get('state') || '', clear = cookie('painel_oauth', '', 0);
  const fail = () => new Response(null, { status: 303, headers: { location: '/painel/?erro=oauth', 'set-cookie': clear, 'cache-control': 'no-store' } });
  if (!config(env) || !saved || saved.length !== 3 || !(await iguais(saved[0], state)) || !url.searchParams.get('code')) return fail();
  let tokenResponse;
  try { tokenResponse = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code: url.searchParams.get('code'), client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: env.GOOGLE_REDIRECT_URI, grant_type: 'authorization_code', code_verifier: saved[2] }) }); } catch { return fail(); }
  let token = null;
  try { token = tokenResponse.ok ? await tokenResponse.json() : null; } catch { return fail(); }
  let valid = false;
  try { valid = !!token?.id_token && await verifyIdToken(token.id_token, env, saved[1]); } catch { return fail(); }
  if (!valid) return fail();
  const headers = new Headers({ location: '/painel/', 'cache-control': 'no-store' });
  headers.append('set-cookie', clear);
  headers.append('set-cookie', cookieSessao(await novaSessao(env)));
  return new Response(null, { status: 303, headers });
}
