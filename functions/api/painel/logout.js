import { json, erro, autorizado, cookieSessao } from '../../../lib/painel.js';
export async function onRequestPost({ request, env }) {
  if (new URL(request.url).origin !== request.headers.get('origin')) return erro('Origem não permitida.', 403);
  if (!await autorizado(request, env)) return erro('Sessão inválida.', 401);
  return json({ ok: true }, 200, { 'set-cookie': cookieSessao('', 0) });
}
