// Shared helpers for the private panel API. OAuth and session secrets are Pages environment bindings.
const enc = new TextEncoder();
export const COOKIE = 'painel';
const SESSION_DAYS = 30;
export const OWNER_EMAIL = 'faelrribeiro3@gmail.com';
export const ETAPAS = ['novo', 'contato', 'conversa', 'proposta', 'pausado', 'fechado', 'perdido'];
export const ETAPA_NOME = { novo: 'Novo', contato: 'Primeiro contato', conversa: 'Em conversa', proposta: 'Proposta enviada', pausado: 'Para depois', fechado: 'Fechado', perdido: 'Perdido' };
export const ORIGENS = ['site', 'whatsapp', 'prospeccao', 'indicacao', 'instagram', 'rede', 'outro'];
export const SERVICOS = ['site', 'automacao', 'agente', 'app', 'sistema', 'video', 'outro'];
// Stages that mean the lead answered us (used for the outreach reply rate).
export const RESPONDEU = ['conversa', 'proposta', 'pausado', 'fechado'];
// Follow-up cadence for outreach touches: days until the next follow-up after touch n (none after the 3rd).
export const CADENCIA = { 1: 3, 2: 7 };
// Today in Brazil time (UTC-3, no daylight saving since 2019), optionally shifted by whole days.
export const hojeBR = (dias = 0) => new Date(Date.now() - 10800e3 + dias * 86400e3).toISOString().slice(0, 10);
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
  let d = v == null ? '' : String(v).replace(/\D/g, '').slice(0, 15);
  if ((d.length === 10 || d.length === 11) && d[0] !== '0') d = '55' + d;
  // Brazilian mobiles have 9 digits after the area code, but WhatsApp IDs of older accounts drop the leading 9:
  // put it back so the same person is one lead whether the number came from WhatsApp or from a listing.
  if (d.length === 12 && d.startsWith('55') && '6789'.includes(d[4])) d = d.slice(0, 4) + '9' + d.slice(4);
  return d || null;
}
export function lerLead(b, parcial = false) {
  const c = {}, tem = (k) => Object.prototype.hasOwnProperty.call(b, k);
  if (!parcial || tem('nome')) { c.nome = texto(b.nome, 120); if (!c.nome) return { erro: 'Informe o nome.' }; }
  for (const [k, max] of [['empresa', 120], ['email', 160], ['motivo', 200]]) if (tem(k)) c[k] = texto(b[k], max);
  if (tem('pontos')) {
    if (b.pontos === null || b.pontos === '') c.pontos = null;
    else { const p = Number(b.pontos); if (!Number.isInteger(p) || p < 0 || p > 100) return { erro: 'Prioridade vai de 0 a 100.' }; c.pontos = p; }
  }
  if (tem('optout')) c.optout = b.optout === true || b.optout === 1 || b.optout === '1' || b.optout === 'on' ? 1 : 0;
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
