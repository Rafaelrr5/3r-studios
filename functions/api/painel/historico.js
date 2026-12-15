// Traffic from before the panel: GET /api/painel/historico (frozen snapshots, auth via _middleware).
import { json } from '../../../lib/painel.js';

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare('SELECT fonte, dados FROM historico').all();
  const out = { cloudflare: null, google: null };
  for (const r of results) {
    if (!(r.fonte in out)) continue;
    try { out[r.fonte] = JSON.parse(r.dados); } catch { /* a bad snapshot shows as missing */ }
  }
  return json(out);
}
