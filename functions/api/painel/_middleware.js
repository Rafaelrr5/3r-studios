// Every /api/painel/* route needs the owner's session cookie or the automation bearer token,
// except the login route itself.
import { autorizado, erro } from '../../../lib/painel.js';

export async function onRequest(ctx) {
  const path = new URL(ctx.request.url).pathname;
  if (path === '/api/painel/login') return ctx.next();
  if (!(await autorizado(ctx.request, ctx.env))) return erro('Entre com a senha do painel.', 401);
  // Cookie sessions only accept writes from the panel's own origin (bearer-token automations are exempt).
  const r = ctx.request;
  if (r.method !== 'GET' && !(r.headers.get('authorization') || '').startsWith('Bearer ')
      && r.headers.get('origin') !== new URL(r.url).origin) return erro('Origem não permitida.', 403);
  const res = await ctx.next();
  res.headers.set('cache-control', 'no-store');
  return res;
}
