// Owner login (POST {senha}) and logout (DELETE). Five wrong passwords from one IP within
// 15 minutes lock that IP out until the window passes.
import { json, erro, agora, senhaConfere, novaSessao, cookieSessao, autorizado } from '../../../lib/painel.js';

const JANELA = 15 * 60, LIMITE = 5;

export async function onRequestPost({ request, env }) {
  if (!env.PAINEL_SENHA_HASH || !env.PAINEL_SEGREDO) return erro('O painel ainda não foi configurado.', 503);
  if (new URL(request.url).origin !== request.headers.get('origin')) return erro('Origem não permitida.', 403);
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  const t = agora();
  await env.DB.prepare('DELETE FROM tentativas WHERE ts < ?').bind(t - 86400).run();
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM tentativas WHERE ip = ? AND ts > ?').bind(ip, t - JANELA).first();
  if (n >= LIMITE) return erro('Muitas tentativas. Espere 15 minutos e tente de novo.', 429);
  let senha = '';
  try { senha = String((await request.json()).senha || ''); } catch { /* empty body */ }
  if (!senha || senha.length > 200 || !(await senhaConfere(senha, env.PAINEL_SENHA_HASH))) {
    await env.DB.prepare('INSERT INTO tentativas (ip, ts) VALUES (?, ?)').bind(ip, t).run();
    return erro('Senha incorreta.', 401);
  }
  await env.DB.prepare('DELETE FROM tentativas WHERE ip = ?').bind(ip).run();
  return json({ ok: true }, 200, { 'set-cookie': cookieSessao(await novaSessao(env)) });
}

export async function onRequestGet({ request, env }) {
  return json({ entrou: await autorizado(request, env) });
}

export function onRequestDelete() {
  return json({ ok: true }, 200, { 'set-cookie': cookieSessao('', 0) });
}
