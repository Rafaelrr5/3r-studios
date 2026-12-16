// End-to-end check of the panel API against a running `wrangler pages dev dist` (local D1, .dev.vars secrets).
// Usage: CRM_TOKEN from local test environment; node tools/test-painel-api.mjs http://127.0.0.1:8799
const [base] = process.argv.slice(2);
const token = process.env.CRM_TOKEN || '';
if (!base || !token) throw new Error('Pass the local API URL and set CRM_TOKEN in the test process.');
let authenticated = false;
let ok = 0, fail = 0;
const t = (name, cond, extra = '') => { cond ? ok++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${cond ? '' : ' ' + extra}`); };
const O = { origin: base, 'content-type': 'application/json' };
const req = (p, o = {}) => fetch(base + p, { ...o, headers: { ...O, ...(authenticated && p.startsWith('/api/painel/') ? { authorization: `Bearer ${token}` } : {}), ...(o.headers || {}) } });
const ua = { 'user-agent': 'Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile' };

// counter
let r = await req('/api/e', { method: 'POST', headers: ua, body: JSON.stringify({ t: 'view', p: '/sites', r: 'https://www.google.com/search?q=x', us: 'Instagram', um: 'bio', uc: 'Dez', d: 'celular', l: 'pt-BR' }) });
t('view stored -> 204', r.status === 204, r.status);
r = await req('/api/e', { method: 'POST', headers: ua, body: JSON.stringify({ t: 'whatsapp', p: '/sites', b: 'Fale conosco', us: 'instagram', d: 'celular' }) });
t('whatsapp click -> 204', r.status === 204, r.status);
r = await req('/api/e', { method: 'POST', headers: ua, body: JSON.stringify({ t: 'hack', p: '/x' }) });
t('bad type -> 400', r.status === 400, r.status);
r = await req('/api/e', { method: 'POST', headers: ua, body: JSON.stringify({ t: 'view', p: 'https://evil' }) });
t('non-path page -> 400', r.status === 400, r.status);
r = await req('/api/e', { method: 'POST', headers: { 'user-agent': 'Googlebot/2.1' }, body: JSON.stringify({ t: 'view', p: '/' }) });
t('bot ignored -> 204', r.status === 204, r.status);

// Auth wall and Google-only login
r = await req('/api/painel/leads');
t('leads without login -> 401', r.status === 401, r.status);
r = await req('/api/painel/metricas', { headers: { authorization: 'Bearer wrong' } });
t('wrong token -> 401', r.status === 401, r.status);
r = await req('/api/painel/login', { method: 'POST', body: JSON.stringify({ senha: 'legacy-password' }) });
t('password login endpoint removed -> 405', r.status === 405 && !r.headers.get('set-cookie'), r.status);
r = await req('/api/painel/login');
const loginLocation = r.headers.get('location') || '';
t('Google login starts or fails closed when OAuth is unconfigured', (r.status === 302 && loginLocation.startsWith('https://accounts.google.com/')) || r.status === 503, r.status);
authenticated = true;
const C = { authorization: `Bearer ${token}` };
r = await req('/api/painel/leads', { method: 'POST', headers: { ...C, origin: 'https://evil.example' }, body: JSON.stringify({}) });
t('bearer request reaches validation despite browser Origin', r.status === 400, r.status);

// metrics
r = await req('/api/painel/metricas?dias=7', { headers: C });
const m = await r.json();
t('metrics counts view + click', m.visitas >= 1 && m.whatsapp >= 1, JSON.stringify(m).slice(0, 200));
t('utm lowercased as source', m.fontes.some(f => f.fonte === 'instagram'), JSON.stringify(m.fontes));
t('referrer host only', !JSON.stringify(m).includes('search?q'));
r = await req('/api/e', { method: 'POST', headers: { ...ua, ...C }, body: JSON.stringify({ t: 'view', p: '/teste-do-dono', d: 'computador' }) });
const mDono = await (await req('/api/painel/metricas?dias=7', { headers: C })).json();
t('owner/automation visit -> 204, not counted', r.status === 204 && mDono.visitas === m.visitas, `${r.status} ${m.visitas}->${mDono.visitas}`);

// CRM
r = await req('/api/painel/leads', { method: 'POST', headers: C, body: JSON.stringify({ nome: 'Padaria Teste', telefone: '(32) 99999-0000', origem: 'site', servico: 'site', valor: 150000, proximo: '2026-12-01', nota: 'Pediu orçamento' }) });
const novo = await r.json();
t('create lead -> 201', r.status === 201 && novo.id, r.status);
r = await req('/api/painel/leads', { method: 'POST', headers: { authorization: `Bearer ${token}`, origin: '' }, body: JSON.stringify({ nome: 'Outro nome', telefone: '32999990000', origem: 'whatsapp', nota: 'Mandou mensagem de novo' }) });
const dup = await r.json();
t('token upsert by phone: no duplicate', dup.existente === true && dup.id === novo.id, JSON.stringify(dup));
r = await req('/api/painel/leads', { method: 'POST', headers: C, body: JSON.stringify({ nome: 'Mesmo, digitado com DDI', telefone: '+55 32 99999-0000' }) });
t('phone with/without country code is the same lead', (await r.json()).id === novo.id);
r = await req('/api/painel/leads', { method: 'POST', headers: C, body: JSON.stringify({ nome: 'Pelo WhatsApp', telefone: '553299990000' }) });
t('WhatsApp ID without the leading 9 is the same lead', (await r.json()).id === novo.id);
r = await req('/api/painel/leads', { method: 'POST', headers: C, body: JSON.stringify({ nome: 'Fixo', telefone: '(32) 3215-0000' }) });
const fixo = await r.json();
t('landline keeps 8 digits (no 9 added)', r.status === 201 && (await (await req(`/api/painel/leads/${fixo.id}`, { headers: C })).json()).lead.telefone === '553232150000');
await req(`/api/painel/leads/${fixo.id}`, { method: 'DELETE', headers: C });
r = await req(`/api/painel/leads/${novo.id}`, { headers: C });
const d = await r.json();
t('lead has 2 notes, newest first', d.notas.length === 2 && d.notas[0].texto.startsWith('Mandou'), JSON.stringify(d.notas));
r = await req(`/api/painel/leads/${novo.id}`, { method: 'PATCH', headers: C, body: JSON.stringify({ etapa: 'proposta', nota: 'Proposta enviada' }) });
t('patch stage -> 200', r.status === 200, r.status);
r = await req(`/api/painel/leads/${novo.id}`, { method: 'PATCH', headers: C, body: JSON.stringify({ etapa: 'ganho' }) });
t('invalid stage -> 400', r.status === 400, r.status);
r = await req('/api/painel/leads', { method: 'POST', headers: C, body: JSON.stringify({ nome: '' }) });
t('empty name -> 400', r.status === 400, r.status);
r = await req('/api/painel/leads?etapa=proposta&q=99999', { headers: C });
t('filter by stage + phone search', (await r.json()).leads.some(l => l.id === novo.id));
r = await req('/api/painel/leads?q=%25', { headers: C });
t('LIKE wildcard is escaped', (await r.json()).leads.length === 0);
r = await req('/api/painel/metricas?dias=30', { headers: C });
const m2 = await r.json();
t('pipeline + overdue follow-up', m2.pipeline.proposta.n >= 1 && m2.pipeline.proposta.valor >= 150000 && m2.followups.some(f => f.id === novo.id), JSON.stringify(m2.pipeline));
r = await req(`/api/painel/leads/${novo.id}`, { method: 'DELETE', headers: C });
r = await req(`/api/painel/leads/${novo.id}`, { headers: C });
t('delete -> then 404', r.status === 404, r.status);

// Funnel: touches advance the cadence, stage changes are logged, lost needs a reason, opt-out blocks touches.
const dia = (n) => new Date(Date.now() - 10800e3 + n * 86400e3).toISOString().slice(0, 10);
const patch = (id, body) => req(`/api/painel/leads/${id}`, { method: 'PATCH', headers: C, body: JSON.stringify(body) });
r = await req('/api/painel/leads', { method: 'POST', headers: C, body: JSON.stringify({ nome: 'Oficina Teste', telefone: '32988880000', origem: 'prospeccao', servico: 'site',
  segmento: 'Oficina mecânica', situacao_site: 'sem_site', nota_google: '4,8', avaliacoes: 1200, site: 'https://exemplo.com.br' }) });
const p = (await r.json()).id;
let L = (await (await req(`/api/painel/leads/${p}`, { headers: C })).json());
t('profile stored and priority computed with reasons', L.lead.segmento === 'Oficina mecânica' && L.lead.nota_google === 4.8 && L.lead.pontos === 55
  && L.lead.temperatura === 'frio' && L.lead.motivos.some(([t, n]) => t === 'Não tem site' && n === 25), JSON.stringify(L.lead));
t('list carries the computed priority', (await (await req('/api/painel/leads', { headers: C })).json()).leads.find(l => l.id === p)?.pontos === 55);
for (const [k, v] of [['situacao_site', 'otimo'], ['nota_google', '6'], ['avaliacoes', -1], ['site', 'javascript:alert(1)'], ['toques', 'x']]) {
  r = await req('/api/painel/leads', { method: 'POST', headers: C, body: JSON.stringify({ nome: 'X', [k]: v }) });
  t(`invalid ${k} -> 400`, r.status === 400, r.status);
}
r = await patch(p, { ultima_resposta: Math.floor(Date.now() / 1000) - 3600, respondeu: Math.floor(Date.now() / 1000) - 3600, ultima_interacao: Math.floor(Date.now() / 1000) - 3600 });
L = (await (await req(`/api/painel/leads/${p}`, { headers: C })).json());
t('a fresh reply waiting for us makes it hot and raises the score', r.status === 200 && L.lead.temperatura === 'quente' && L.lead.esperando === true && L.lead.pontos === 55 + 12 + 8, JSON.stringify(L.lead.motivos));
await patch(p, { ultima_resposta: null, respondeu: null, ultima_interacao: null });
r = await patch(p, { toque: true });
L = (await (await req(`/api/painel/leads/${p}`, { headers: C })).json());
t('touch 1: stage novo -> contato, follow-up in 3 days', r.status === 200 && L.lead.etapa === 'contato' && L.lead.toques === 1 && L.lead.proximo === dia(3), JSON.stringify(L.lead));
t('touch and stage change are logged as notes', L.notas.some(n => n.texto.startsWith('Contato 1')) && L.notas.some(n => n.texto.startsWith('Etapa: Novo → Primeiro contato')), JSON.stringify(L.notas));
await patch(p, { toque: true });
L = (await (await req(`/api/painel/leads/${p}`, { headers: C })).json());
t('touch 2: follow-up in 7 days', L.lead.toques === 2 && L.lead.proximo === dia(7), JSON.stringify(L.lead));
await patch(p, { toque: true });
L = (await (await req(`/api/painel/leads/${p}`, { headers: C })).json());
t('touch 3: no more follow-up', L.lead.toques === 3 && L.lead.proximo === null, JSON.stringify(L.lead));
r = await patch(p, { etapa: 'perdido' });
t('lost without a reason -> 400', r.status === 400, r.status);
r = await patch(p, { etapa: 'conversa' });
L = (await (await req(`/api/painel/leads/${p}`, { headers: C })).json());
t('reply stamps respondeu', r.status === 200 && L.lead.respondeu > 0, JSON.stringify(L.lead));
r = await req('/api/painel/metricas?dias=7', { headers: C });
let pr = (await r.json()).prospeccao;
t('outreach reply rate counts the answer', pr.abordados >= 1 && pr.responderam >= 1, JSON.stringify(pr));
await patch(p, { proximo: dia(-1) });
r = await patch(p, { optout: true });
L = (await (await req(`/api/painel/leads/${p}`, { headers: C })).json());
t('opt-out: closed as lost with reason, no follow-up', L.lead.optout === 1 && L.lead.etapa === 'perdido' && L.lead.motivo && L.lead.proximo === null, JSON.stringify(L.lead));
t('opt-out keeps only name, number and date (history cleared)', L.lead.optout_em > 0 && L.lead.segmento === null && L.lead.avaliacoes === null && L.notas.length === 2 && L.notas.every(n => /não receber|Etapa:/.test(n.texto)), JSON.stringify(L.notas));
r = await patch(p, { toque: true });
t('touch on opted-out lead -> 409', r.status === 409, r.status);
r = await req('/api/painel/leads', { method: 'POST', headers: C, body: JSON.stringify({ nome: 'Reimport', telefone: '32988880000', origem: 'prospeccao' }) });
L = (await (await req(`/api/painel/leads/${p}`, { headers: C })).json());
t('re-import by phone keeps the opt-out', (await r.json()).existente === true && L.lead.optout === 1);
r = await req('/api/painel/metricas?dias=7', { headers: C });
t('opted-out lead is not in follow-ups', !(await r.json()).followups.some(f => f.id === p));
await req(`/api/painel/leads/${p}`, { method: 'DELETE', headers: C });

// Pre-panel snapshots: private, and shaped as { cloudflare, google } (each null when not loaded).
r = await fetch(base + '/api/painel/historico');
t('history without login -> 401', r.status === 401, r.status);
r = await req('/api/painel/historico', { headers: C });
const hist = await r.json().catch(() => ({}));
t('history returns both sources', r.status === 200 && 'cloudflare' in hist && 'google' in hist, JSON.stringify(hist).slice(0, 120));

console.log(`\n${ok} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
