// Shared helpers for the private panel API. OAuth and session secrets are Pages environment bindings.
const enc = new TextEncoder();
export const COOKIE = 'painel';
const SESSION_DAYS = 30;
export const OWNER_EMAIL = 'faelrribeiro3@gmail.com';
export const ETAPAS = ['novo', 'contato', 'conversa', 'proposta', 'fechado', 'perdido'];
export const ORIGENS = ['site', 'whatsapp', 'prospeccao', 'indicacao', 'instagram', 'outro'];
export const SERVICOS = ['site', 'automacao', 'agente', 'app', 'video', 'outro'];
export const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
export const erro = (msg, status = 400) => json({ erro: msg }, status);
export const agora = () => Math.floor(Date.now() / 1000);
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const decode = (s) => JSON.parse(new TextDecoder().decode(unb64(s)));
async function hmac(secret, value) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64(await crypto.subtle.sign('HMAC', key, enc.encode(value)));
}
export function cookieSessao(value, maxAge = SESSION_DAYS * 86400) { return `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`; }
export async function novaSessao(env) {
  if (!env.PAINEL_SESSION_SECRET || env.PAINEL_SESSION_SECRET.length < 32) throw new Error('Session secret unavailable');
  const payload = b64(enc.encode(JSON.stringify({ email: OWNER_EMAIL, exp: agora() + SESSION_DAYS * 86400 })));
  return `${payload}.${await hmac(env.PAINEL_SESSION_SECRET, payload)}`;
}
export async function autorizado(request, env) {
  const auth = request.headers.get('authorization') || '';
  if (auth.startsWith('Bearer ') && env.CRM_TOKEN) return iguais(auth.slice(7), env.CRM_TOKEN);
  if (!env.PAINEL_SESSION_SECRET || env.PAINEL_SESSION_SECRET.length < 32) return false;
  const m = (request.headers.get('cookie') || '').match(/(?:^|; )painel=([\w-]+)\.([\w-]+)/);
  if (!m || !(await iguais(m[2], await hmac(env.PAINEL_SESSION_SECRET, m[1])))) return false;
  try { const p = decode(m[1]); return p.email === OWNER_EMAIL && Number.isInteger(p.exp) && p.exp >= agora(); } catch { return false; }
}
export async function iguais(a, b) {
  const x = enc.encode(String(a)), y = enc.encode(String(b));
  if (x.length !== y.length) return false;
  let diff = 0; for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
const texto = (v, max) => (v == null ? null : String(v).trim().slice(0, max) || null);
export function soDigitos(v) {
  const d = v == null ? '' : String(v).replace(/\D/g, '').slice(0, 15);
  return !d ? null : (d.length === 10 || d.length === 11) && d[0] !== '0' ? '55' + d : d;
}
export function lerLead(b, parcial = false) {
  const c = {}, tem = (k) => Object.prototype.hasOwnProperty.call(b, k);
  if (!parcial || tem('nome')) { c.nome = texto(b.nome, 120); if (!c.nome) return { erro: 'Informe o nome.' }; }
  for (const [k, max] of [['empresa', 120], ['email', 160]]) if (tem(k)) c[k] = texto(b[k], max);
  if (tem('telefone')) c.telefone = soDigitos(b.telefone);
  for (const [k, lista] of [['origem', ORIGENS], ['servico', SERVICOS], ['etapa', ETAPAS]]) {
    if (!tem(k)) continue;
    if (k === 'servico' && (b[k] === null || b[k] === '')) { c.servico = null; continue; }
    if (!lista.includes(b[k])) return { erro: `Valor inválido em ${k}.` };
    c[k] = b[k];
  }
  if (tem('valor')) {
    if (b.valor === null || b.valor === '') c.valor = null;
    else { const v = Math.round(Number(b.valor)); if (!Number.isFinite(v) || v < 0 || v > 1e10) return { erro: 'Valor inválido.' }; c.valor = v; }
  }
  if (tem('proximo')) {
    if (!b.proximo) c.proximo = null;
    else if (/^\d{4}-\d{2}-\d{2}$/.test(b.proximo)) c.proximo = b.proximo; else return { erro: 'Data inválida.' };
  }
  if (c.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email)) return { erro: 'E-mail inválido.' };
  return { campos: c };
}
