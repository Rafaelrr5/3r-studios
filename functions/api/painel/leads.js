// Leads: GET list (?q= text, ?etapa=), POST create. A POST whose phone already exists does not
// duplicate the lead: it appends the note (if any) to the existing one and answers { id, existente: true }.
import { json, erro, agora, lerLead, ETAPAS, pontuar } from '../../../lib/painel.js';

export async function onRequestGet({ request, env }) {
  const u = new URL(request.url).searchParams;
  const where = [], args = [];
  const etapa = u.get('etapa');
  if (etapa && ETAPAS.includes(etapa)) { where.push('etapa = ?'); args.push(etapa); }
  const q = (u.get('q') || '').trim().slice(0, 80);
  if (q) {
    where.push("(nome LIKE ? ESCAPE '\\' OR empresa LIKE ? ESCAPE '\\' OR telefone LIKE ? ESCAPE '\\' OR email LIKE ? ESCAPE '\\')");
    const like = `%${q.replace(/[%_\\]/g, '\\$&')}%`;
    args.push(like, like, q.replace(/\D/g, '') ? `%${q.replace(/\D/g, '')}%` : like, like);
  }
  const sql = `SELECT l.*, (SELECT texto FROM notas WHERE lead_id = l.id ORDER BY ts DESC, id DESC LIMIT 1) AS ultima_nota
    FROM leads l ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY (proximo IS NULL), proximo, atualizado DESC LIMIT 2000`;
  const { results } = await env.DB.prepare(sql).bind(...args).all();
  const t = agora();
  return json({ leads: results.map(l => ({ ...l, ...pontuar(l, t) })) });
}

export async function onRequestPost({ request, env }) {
  let b;
  try { b = await request.json(); } catch { return erro('Corpo inválido.'); }
  const { campos, erro: e } = lerLead(b || {});
  if (e) return erro(e);
  const nota = typeof b.nota === 'string' ? b.nota.trim().slice(0, 4000) : '';
  const t = agora();
  if (campos.telefone) {
    const ja = await env.DB.prepare('SELECT id FROM leads WHERE telefone = ?').bind(campos.telefone).first();
    if (ja) {
      if (nota) await env.DB.batch([
        env.DB.prepare('INSERT INTO notas (lead_id, ts, texto) VALUES (?,?,?)').bind(ja.id, t, nota),
        env.DB.prepare('UPDATE leads SET atualizado = ? WHERE id = ?').bind(t, ja.id),
      ]);
      return json({ id: ja.id, existente: true });
    }
  }
  const cols = Object.keys(campos);
  const r = await env.DB.prepare(
    `INSERT INTO leads (${cols.join(',')}, criado, atualizado) VALUES (${cols.map(() => '?').join(',')}, ?, ?) RETURNING id`
  ).bind(...cols.map(k => campos[k]), t, t).first();
  if (nota) await env.DB.prepare('INSERT INTO notas (lead_id, ts, texto) VALUES (?,?,?)').bind(r.id, t, nota).run();
  return json({ id: r.id, existente: false }, 201);
}
