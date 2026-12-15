// Shared helpers for the private panel API (functions/api/painel/*): JSON replies, the signed session
// cookie, password check and the lead field rules. Secrets come from the Pages project:
// PAINEL_SENHA_HASH (pbkdf2$<iterations>$<salt b64>$<hash b64>), PAINEL_SEGREDO (cookie signing key),
// CRM_TOKEN (bearer token for Hermes automations).
const enc = new TextEncoder();
export const COOKIE = 'painel';
const SESSION_DAYS = 30;

export const ETAPAS = ['novo', 'contato', 'conversa', 'proposta', 'fechado', 'perdido'];
export const ORIGENS = ['site', 'whatsapp', 'prospeccao', 'indicacao', 'instagram', 'outro'];
export const SERVICOS = ['site', 'automacao', 'agente', 'app', 'video', 'outro'];

export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
export const erro = (msg, status = 400) => json({ erro: msg }, status);
export const agora = () => Math.floor(Date.now() / 1000);

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64(await crypto.subtle.sign('HMAC', k, enc.encode(data)));
}
// Constant-time comparison of two strings (compares their HMACs, so lengths leak nothing either).
export async function iguais(a, b, key = 'cmp') {
  const [x, y] = await Promise.all([hmac(key, String(a)), hmac(key, String(b))]);
  let d = 0; for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0 && x.length === y.length;
}

export async function senhaConfere(senha, guardado) {
  const [alg, it, salt, hash] = String(guardado || '').split('$');
  if (alg !== 'pbkdf2' || !hash) return false;
  const k = await crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(salt), iterations: +it }, k, 256);
  return iguais(b64(bits), hash);
}

export async function novaSessao(env) {
  const exp = agora() + SESSION_DAYS * 86400;
  return `${exp}.${await hmac(env.PAINEL_SEGREDO, 'sessao.' + exp)}`;
}
export function cookieSessao(valor, maxAge = SESSION_DAYS * 86400) {
  return `${COOKIE}=${valor}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}
export async function autorizado(request, env) {
  if (!env.PAINEL_SEGREDO) return false;
  const auth = request.headers.get('authorization') || '';
  if (env.CRM_TOKEN && auth.startsWith('Bearer ')) return iguais(auth.slice(7), env.CRM_TOKEN);
  const m = (request.headers.get('cookie') || '').match(new RegExp(`(?:^|; )${COOKIE}=(\\d+)\\.([\\w-]+)`));
  if (!m || +m[1] < agora()) return false;
  return iguais(m[2], await hmac(env.PAINEL_SEGREDO, 'sessao.' + m[1]));
}

const texto = (v, max) => (v == null ? null : String(v).trim().slice(0, max) || null);
// Phones are stored as digits with the country code, the way WhatsApp numbers come: a Brazilian number
// typed without it (10 or 11 digits, area code first) gets 55, so the same person never becomes two leads.
export function soDigitos(v) {
  const d = v == null ? '' : String(v).replace(/\D/g, '').slice(0, 15);
  return !d ? null : (d.length === 10 || d.length === 11) && d[0] !== '0' ? '55' + d : d;
}

// Validates a lead body. `parcial` = PATCH (only present fields). Returns { campos } or { erro }.
export function lerLead(b, parcial = false) {
  const c = {};
  const tem = (k) => Object.prototype.hasOwnProperty.call(b, k);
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
