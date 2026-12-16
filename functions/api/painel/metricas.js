// Site and pipeline numbers for the panel: GET /api/painel/metricas?dias=7|30|90
import { json, agora, ETAPAS } from '../../../lib/painel.js';

export async function onRequestGet({ request, env }) {
  const dias = [7, 30, 90].includes(+new URL(request.url).searchParams.get('dias')) ? +new URL(request.url).searchParams.get('dias') : 30;
  const desde = agora() - dias * 86400;
  const q = (sql, ...a) => env.DB.prepare(sql).bind(desde, ...a);
  // Brazil time (UTC-3, no daylight saving since 2019) for the per-day series.
  const DIA = "date(ts - 10800, 'unixepoch')";
  const CONTATO = "tipo IN ('whatsapp','email')";
  const fonte = "COALESCE(utm_source, origem, 'direto')";
  const hoje = new Date(Date.now() - 10800e3).toISOString().slice(0, 10);
  const [tot, porDia, paginas, fontes, botoes, aparelhos, campanhas, etapas, followups, prosp] = await env.DB.batch([
    q(`SELECT SUM(tipo='view') AS visitas, SUM(${CONTATO}) AS contatos, SUM(tipo='whatsapp') AS whatsapp FROM eventos WHERE ts >= ?`),
    q(`SELECT ${DIA} AS dia, SUM(tipo='view') AS visitas, SUM(${CONTATO}) AS contatos FROM eventos WHERE ts >= ? GROUP BY dia ORDER BY dia`),
    q(`SELECT pagina, SUM(tipo='view') AS visitas, SUM(${CONTATO}) AS contatos FROM eventos WHERE ts >= ? GROUP BY pagina ORDER BY visitas DESC LIMIT 12`),
    q(`SELECT ${fonte} AS fonte, SUM(tipo='view') AS visitas, SUM(${CONTATO}) AS contatos FROM eventos WHERE ts >= ? GROUP BY fonte ORDER BY visitas DESC LIMIT 12`),
    q(`SELECT pagina, COALESCE(botao,'(sem rótulo)') AS botao, COUNT(*) AS cliques FROM eventos WHERE ts >= ? AND ${CONTATO} GROUP BY pagina, botao ORDER BY cliques DESC LIMIT 12`),
    q(`SELECT aparelho, SUM(tipo='view') AS visitas FROM eventos WHERE ts >= ? GROUP BY aparelho`),
    q(`SELECT utm_campaign AS campanha, utm_source AS fonte, SUM(tipo='view') AS visitas, SUM(${CONTATO}) AS contatos FROM eventos WHERE ts >= ? AND utm_campaign IS NOT NULL GROUP BY campanha, fonte ORDER BY visitas DESC LIMIT 12`),
    env.DB.prepare('SELECT etapa, COUNT(*) AS n, SUM(valor) AS valor FROM leads GROUP BY etapa'),
    env.DB.prepare("SELECT id, nome, empresa, telefone, etapa, proximo FROM leads WHERE proximo IS NOT NULL AND proximo <= ? AND etapa NOT IN ('fechado','perdido') AND optout = 0 ORDER BY proximo LIMIT 20").bind(hoje),
    // Outreach since the start (small numbers; a window would hide them): touched, answered, opted out, still to contact.
    env.DB.prepare(`SELECT COALESCE(SUM(toques > 0), 0) AS abordados, COALESCE(SUM(toques > 0 AND respondeu IS NOT NULL), 0) AS responderam,
      COALESCE(SUM(optout), 0) AS sairam, COALESCE(SUM(toques = 0 AND etapa = 'novo' AND optout = 0 AND origem = 'prospeccao'), 0) AS a_abordar FROM leads`),
  ]);
  const t = tot.results[0] || {};
  const pipeline = Object.fromEntries(ETAPAS.map(e => [e, { n: 0, valor: 0 }]));
  for (const r of etapas.results) if (pipeline[r.etapa]) pipeline[r.etapa] = { n: r.n, valor: r.valor || 0 };
  return json({
    dias, visitas: t.visitas || 0, contatos: t.contatos || 0, whatsapp: t.whatsapp || 0,
    porDia: porDia.results, paginas: paginas.results, fontes: fontes.results, botoes: botoes.results,
    aparelhos: aparelhos.results, campanhas: campanhas.results, pipeline, followups: followups.results, prospeccao: prosp.results[0], hoje,
  });
}
