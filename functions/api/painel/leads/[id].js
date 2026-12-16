// One lead: GET (with notes), PATCH (any field, plus optional `nota` and `toque: true`), DELETE.
// PATCH also keeps the funnel honest: a touch advances the follow-up cadence, a stage change and an
// opt-out are logged as notes, a lost lead needs a reason, and an opted-out lead can't get a touch.
import { json, erro, agora, lerLead, hojeBR, CADENCIA, RESPONDEU, ETAPA_NOME, pontuar } from '../../../../lib/painel.js';

const idDe = (params) => (/^\d{1,12}$/.test(params.id) ? +params.id : null);

export async function onRequestGet({ params, env }) {
  const id = idDe(params); if (!id) return erro('Lead não encontrado.', 404);
  const lead = await env.DB.prepare('SELECT * FROM leads WHERE id = ?').bind(id).first();
  if (!lead) return erro('Lead não encontrado.', 404);
  const { results } = await env.DB.prepare('SELECT id, ts, texto FROM notas WHERE lead_id = ? ORDER BY ts DESC, id DESC').bind(id).all();
  return json({ lead: { ...lead, ...pontuar(lead) }, notas: results });
}

export async function onRequestPatch({ params, request, env }) {
  const id = idDe(params); if (!id) return erro('Lead não encontrado.', 404);
  let b;
  try { b = await request.json(); } catch { return erro('Corpo inválido.'); }
  const { campos, erro: e } = lerLead(b || {}, true);
  if (e) return erro(e);
  const antes = await env.DB.prepare('SELECT etapa, toques, optout, motivo, respondeu FROM leads WHERE id = ?').bind(id).first();
  if (!antes) return erro('Lead não encontrado.', 404);
  const t = agora();
  const notas = [];
  const ops = [];
  if (b.toque === true) {
    if (campos.optout ?? antes.optout) return erro('Este lead pediu para não ser contatado.', 409);
    const n = antes.toques + 1, dias = CADENCIA[n];
    campos.toques = n;
    campos.ultimo_toque = t;
    if (!('etapa' in campos) && antes.etapa === 'novo') campos.etapa = 'contato';
    if (!('proximo' in campos)) campos.proximo = dias ? hojeBR(dias) : null;
    notas.push(dias ? `Contato ${n} registrado. Próximo retorno em ${dias} dias.`
      : `Contato ${n} registrado, fim da sequência. Se não responder, feche como Perdido (sem resposta).`);
  }
  if (campos.optout === 1 && !antes.optout) {
    // Data minimization (privacy page): after an opt-out only the name, the number and the date stay.
    campos.proximo = null;
    campos.optout_em = t;
    campos.email = null;
    campos.valor = null;
    campos.empresa = null;
    campos.servico = null;
    campos.pontos = null;
    for (const k of ['segmento', 'site', 'situacao_site', 'nota_google', 'avaliacoes', 'endereco', 'respondeu', 'ultima_resposta', 'ultima_interacao']) campos[k] = null;
    campos.whatsapp_ok = 0;
    ops.push(env.DB.prepare('DELETE FROM notas WHERE lead_id = ?').bind(id));
    if (!('etapa' in campos) && ['novo', 'contato', 'conversa'].includes(antes.etapa)) {
      campos.etapa = 'perdido';
      campos.motivo = campos.motivo || 'Pediu para não ser contatado';
    }
    notas.push('Pediu para não receber mais contato.');
  } else if (campos.optout === 0 && antes.optout) {
    campos.optout_em = null;
    notas.push('Voltou a aceitar contato.');
  }
  if (campos.etapa && campos.etapa !== antes.etapa) {
    const motivo = 'motivo' in campos ? campos.motivo : antes.motivo;
    if (campos.etapa === 'perdido' && !motivo) return erro('Informe o motivo da perda.');
    if (RESPONDEU.includes(campos.etapa) && !antes.respondeu) campos.respondeu = t;
    notas.push(`Etapa: ${ETAPA_NOME[antes.etapa]} → ${ETAPA_NOME[campos.etapa]}${campos.etapa === 'perdido' ? ` (${motivo})` : ''}.`);
  }
  const nota = typeof b.nota === 'string' ? b.nota.trim().slice(0, 4000) : '';
  if (nota) notas.push(nota); // last, so the owner's own note shows on top
  const cols = Object.keys(campos);
  ops.push(env.DB.prepare(`UPDATE leads SET ${cols.map(k => `${k} = ?, `).join('')}atualizado = ? WHERE id = ?`).bind(...cols.map(k => campos[k]), t, id));
  for (const texto of notas) ops.push(env.DB.prepare('INSERT INTO notas (lead_id, ts, texto) SELECT id, ?, ? FROM leads WHERE id = ?').bind(t, texto, id));
  try {
    const res = await env.DB.batch(ops);
    const u = res[ops.length - notas.length - 1];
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
