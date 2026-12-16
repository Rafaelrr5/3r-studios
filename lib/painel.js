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
// What the business's own site looks like today (from the prospect list or filled in by hand).
export const SITUACOES = { sem_site: 'Sem site', site_fora: 'Site fora do ar', site_ruim: 'Site lento ou fraco', site_ok: 'Site bom' };

const DIA = 86400;
const fmtNota = (n) => n.toFixed(1).replace('.', ',');
const fmtNum = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
/**
 * Lead priority, computed on every read so it follows the conversation instead of freezing at import time.
 * Profile (up to 60): how much the business needs us and is worth reaching, from the public listing or how it
 * reached us. Interest (up to 40, can go negative): what happened in the conversation. Each part comes with
 * its reason, shown in the panel. Closed leads have no score (client); lost or opted-out leads score 0.
 * Temperature is about the conversation only: hot = answered in the last 14 days or got a proposal.
 */
export function pontuar(l, agoraSeg = Math.floor(Date.now() / 1000)) {
  if (l.etapa === 'fechado') return { pontos: null, temperatura: 'cliente', motivos: [['Cliente', 0]] };
  if (l.optout) return { pontos: 0, temperatura: 'frio', motivos: [['Pediu para não ser contatado', 0]] };
  if (l.etapa === 'perdido') return { pontos: 0, temperatura: 'frio', motivos: [[`Encerrado${l.motivo ? ': ' + l.motivo : ''}`, 0]] };
  const perfil = [], interesse = [];
  const sit = { sem_site: ['Não tem site', 25], site_fora: ['Site fora do ar', 22], site_ruim: ['Site lento ou fraco', 15], site_ok: ['Já tem um site bom', 3] }[l.situacao_site];
  if (sit) perfil.push(sit);
  const av = l.avaliacoes || 0;
  if (av) perfil.push([`${fmtNum(av)} avaliações no Google`, av >= 1000 ? 15 : av >= 300 ? 12 : av >= 100 ? 9 : av >= 30 ? 6 : 3]);
  if (l.nota_google != null && l.nota_google >= 4) perfil.push([`Nota ${fmtNota(l.nota_google)} no Google`, l.nota_google >= 4.7 ? 8 : l.nota_google >= 4.3 ? 5 : 2]);
  const tel = l.telefone || '';
  if (tel.length === 13) perfil.push(['Celular', 7]); else if (tel.length === 12) perfil.push(['Só telefone fixo', 2]);
  const ori = { site: ['Chegou pelo site', 25], whatsapp: ['Chamou no WhatsApp', 20], indicacao: ['Veio por indicação', 20], rede: ['Conhece você', 15], instagram: ['Veio pelo Instagram', 15] }[l.origem];
  if (ori) perfil.push(ori);
  const etp = { conversa: ['Em conversa', 25], proposta: ['Recebeu proposta', 35], pausado: ['Pediu para falar depois', 5] }[l.etapa];
  if (etp) interesse.push(etp);
  const resp = l.ultima_resposta || l.respondeu;
  const diasResp = resp ? Math.floor((agoraSeg - resp) / DIA) : null;
  // The last WhatsApp message in the thread is theirs: they are waiting for us.
  const esperando = resp && l.ultima_interacao && l.ultima_interacao <= resp + 1;
  if (esperando) interesse.push(['Respondeu e está esperando você', 12]);
  else if (resp && !etp) interesse.push(['Já respondeu', 6]);
  if (diasResp != null && diasResp <= 7) interesse.push([diasResp === 0 ? 'Respondeu hoje' : `Respondeu há ${diasResp} ${diasResp === 1 ? 'dia' : 'dias'}`, 8]);
  else if (diasResp != null && diasResp <= 30) interesse.push([`Respondeu há ${diasResp} dias`, 4]);
  if (l.etapa === 'conversa' && (diasResp == null || diasResp > 14)) interesse.push(['Conversa parada há mais de 14 dias', -10]);
  if (l.whatsapp_ok) interesse.push(['Autorizou mensagem no WhatsApp', 5]);
  const semResposta = l.toques && !(resp && resp >= (l.ultimo_toque || 0) - 60) ? l.toques : 0;
  if (semResposta && l.ultimo_toque && agoraSeg - l.ultimo_toque > 3 * DIA) interesse.push([`${semResposta} ${semResposta === 1 ? 'contato' : 'contatos'} sem resposta`, -Math.min(15, 5 * semResposta)]);
  const soma = (xs) => xs.reduce((s, [, p]) => s + p, 0);
  const p = Math.min(60, soma(perfil)), i = Math.max(-20, Math.min(40, soma(interesse)));
  const pontos = Math.max(0, Math.min(100, p + i));
  const quente = l.etapa === 'proposta' || (l.etapa !== 'pausado' && diasResp != null && diasResp <= 14);
  const morno = !quente && (resp || ['conversa', 'pausado'].includes(l.etapa));
  return { pontos, temperatura: quente ? 'quente' : morno ? 'morno' : 'frio', esperando: !!esperando, motivos: [...perfil, ...interesse] };
}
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
  for (const [k, max] of [['empresa', 120], ['email', 160], ['motivo', 200], ['segmento', 80], ['site', 300], ['endereco', 200]]) if (tem(k)) c[k] = texto(b[k], max);
  if (c.site && !/^https?:\/\/[^\s]+$/i.test(c.site)) return { erro: 'O site precisa começar com http:// ou https://' };
  if (tem('situacao_site')) {
    if (b.situacao_site === null || b.situacao_site === '') c.situacao_site = null;
    else if (SITUACOES[b.situacao_site]) c.situacao_site = b.situacao_site; else return { erro: 'Situação do site inválida.' };
  }
  if (tem('nota_google')) {
    if (b.nota_google === null || b.nota_google === '') c.nota_google = null;
    else { const n = Number(String(b.nota_google).replace(',', '.')); if (!(n >= 0 && n <= 5)) return { erro: 'A nota do Google vai de 0 a 5.' }; c.nota_google = Math.round(n * 10) / 10; }
  }
  // Whole numbers: review count, touch count and the WhatsApp sync timestamps (unix seconds).
  for (const [k, max] of [['avaliacoes', 1e7], ['toques', 50], ['respondeu', 4e9], ['ultima_resposta', 4e9], ['ultima_interacao', 4e9], ['ultimo_toque', 4e9]]) {
    if (!tem(k)) continue;
    if (b[k] === null || b[k] === '') { c[k] = k === 'toques' ? 0 : null; continue; }
    const v = Number(b[k]);
    if (!Number.isInteger(v) || v < 0 || v > max) return { erro: `Valor inválido em ${k}.` };
    c[k] = v;
  }
  for (const k of ['optout', 'whatsapp_ok']) if (tem(k)) c[k] = b[k] === true || b[k] === 1 || b[k] === '1' || b[k] === 'on' ? 1 : 0;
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
