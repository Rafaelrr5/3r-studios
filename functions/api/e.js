// Public, cookieless event counter for the site (sent by site.js with sendBeacon).
// Stores no IP, cookie or identifier: one row per page view or contact click.
import { autorizado } from '../../lib/painel.js';

const TIPOS = new Set(['view', 'whatsapp', 'email']);
const ROBO = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp|telegram|curl|wget|python|axios|node-fetch/i;
const cut = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);

export async function onRequestPost({ request, env }) {
  const nada = new Response(null, { status: 204 });
  if (ROBO.test(request.headers.get('user-agent') || '')) return nada;
  // The owner (panel session cookie) and the automation token are tests, not visitors.
  if (await autorizado(request, env)) return nada;
  const len = +(request.headers.get('content-length') || 0);
  if (len > 2048) return new Response(null, { status: 413 });
  let b;
  try { b = JSON.parse((await request.text()).slice(0, 2048)); } catch { return new Response(null, { status: 400 }); }
  const pagina = cut(b.p, 200);
  if (!b || !TIPOS.has(b.t) || !pagina || !pagina.startsWith('/')) return new Response(null, { status: 400 });
  let origem = cut(b.r, 120);
  // Only the referrer's host is kept; our own pages are not a source.
  try { origem = origem ? new URL(origem).hostname.replace(/^www\./, '') : null; } catch { origem = null; }
  const host = new URL(request.url).hostname.replace(/^www\./, '');
  if (origem === host || origem?.endsWith('.3r-studios.pages.dev')) origem = null;
  await env.DB.prepare(
    'INSERT INTO eventos (ts, tipo, pagina, botao, origem, utm_source, utm_medium, utm_campaign, aparelho, pais, idioma) VALUES (?,?,?,?,?,?,?,?,?,?,?)'
  ).bind(Math.floor(Date.now() / 1000), b.t, pagina, cut(b.b, 80), origem,
    cut(b.us, 60)?.toLowerCase() ?? null, cut(b.um, 60)?.toLowerCase() ?? null, cut(b.uc, 80)?.toLowerCase() ?? null,
    b.d === 'celular' ? 'celular' : 'computador', cut(request.cf?.country, 2), cut(b.l, 8)).run();
  return nada;
}
