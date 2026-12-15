// One lead: GET (with notes), PATCH (any field, plus optional `nota`), DELETE.
import { json, erro, agora, lerLead } from '../../../../lib/painel.js';

const idDe = (params) => (/^\d{1,12}$/.test(params.id) ? +params.id : null);

export async function onRequestGet({ params, env }) {
  const id = idDe(params); if (!id) return erro('Lead não encontrado.', 404);
  const lead = await env.DB.prepare('SELECT * FROM leads WHERE id = ?').bind(id).first();
  if (!lead) return erro('Lead não encontrado.', 404);
  const { results } = await env.DB.prepare('SELECT id, ts, texto FROM notas WHERE lead_id = ? ORDER BY ts DESC, id DESC').bind(id).all();
  return json({ lead, notas: results });
}

export async function onRequestPatch({ params, request, env }) {
  const id = idDe(params); if (!id) return erro('Lead não encontrado.', 404);
  let b;
  try { b = await request.json(); } catch { return erro('Corpo inválido.'); }
  const { campos, erro: e } = lerLead(b || {}, true);
  if (e) return erro(e);
  const nota = typeof b.nota === 'string' ? b.nota.trim().slice(0, 4000) : '';
  const t = agora();
  const cols = Object.keys(campos);
  const ops = [env.DB.prepare(`UPDATE leads SET ${cols.map(k => `${k} = ?, `).join('')}atualizado = ? WHERE id = ?`).bind(...cols.map(k => campos[k]), t, id)];
  if (nota) ops.push(env.DB.prepare('INSERT INTO notas (lead_id, ts, texto) SELECT id, ?, ? FROM leads WHERE id = ?').bind(t, nota, id));
  try {
    const [u] = await env.DB.batch(ops);
    if (!u.meta.changes) return erro('Lead não encontrado.', 404);
  } catch (err) {
    if (/UNIQUE/.test(String(err))) return erro('Já existe outro lead com esse telefone.', 409);
    throw err;
  }
  return json({ ok: true });
}

export async function onRequestDelete({ params, env }) {
  const id = idDe(params); if (!id) return erro('Lead não encontrado.', 404);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM notas WHERE lead_id = ?').bind(id),
    env.DB.prepare('DELETE FROM leads WHERE id = ?').bind(id),
  ]);
  return json({ ok: true });
}
