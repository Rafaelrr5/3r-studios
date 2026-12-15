// End-to-end check of the panel API against a running `wrangler pages dev dist` (local D1, .dev.vars secrets).
// Usage: node tools/test-painel-api.mjs http://127.0.0.1:8799 <password> <crm_token>
const [base, senha, token] = process.argv.slice(2);
let ok = 0, fail = 0;
const t = (name, cond, extra = '') => { cond ? ok++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${cond ? '' : ' ' + extra}`); };
const O = { origin: base, 'content-type': 'application/json' };
const req = (p, o = {}) => fetch(base + p, { ...o, headers: { ...O, ...(o.headers || {}) } });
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

// auth wall
r = await req('/api/painel/leads');
t('leads without login -> 401', r.status === 401, r.status);
r = await req('/api/painel/metricas', { headers: { authorization: 'Bearer wrong' } });
t('wrong token -> 401', r.status === 401, r.status);
r = await req('/api/painel/login', { method: 'POST', headers: { origin: 'https://evil.example' }, body: JSON.stringify({ senha }) });
t('login from other origin -> 403', r.status === 403, r.status);
r = await req('/api/painel/login', { method: 'POST', body: JSON.stringify({ senha: 'errada' }) });
t('wrong password -> 401', r.status === 401, r.status);
r = await req('/api/painel/login', { method: 'POST', body: JSON.stringify({ senha }) });
const cookie = (r.headers.get('set-cookie') || '').split(';')[0];
t('right password -> 200 + HttpOnly cookie', r.status === 200 && /HttpOnly/.test(r.headers.get('set-cookie')) && /SameSite=Strict/.test(r.headers.get('set-cookie')), r.status);
const C = { cookie };
r = await req('/api/painel/login', { headers: C });
t('session recognised', (await r.json()).entrou === true);
r = await req('/api/painel/leads', { method: 'POST', headers: { cookie, origin: 'https://evil.example' }, body: JSON.stringify({ nome: 'x' }) });
t('cookie write from other origin -> 403', r.status === 403, r.status);
r = await req('/api/painel/leads', { headers: { cookie: cookie.replace(/.$/, c => (c === 'A' ? 'B' : 'A')) } });
t('tampered cookie -> 401', r.status === 401, r.status);

// metrics
r = await req('/api/painel/metricas?dias=7', { headers: C });
const m = await r.json();
t('metrics counts view + click', m.visitas >= 1 && m.whatsapp >= 1, JSON.stringify(m).slice(0, 200));
t('utm lowercased as source', m.fontes.some(f => f.fonte === 'instagram'), JSON.stringify(m.fontes));
t('referrer host only', !JSON.stringify(m).includes('search?q'));

// CRM
r = await req('/api/painel/leads', { method: 'POST', headers: C, body: JSON.stringify({ nome: 'Padaria Teste', telefone: '(32) 99999-0000', origem: 'site', servico: 'site', valor: 150000, proximo: '2026-12-01', nota: 'Pediu orçamento' }) });
const novo = await r.json();
t('create lead -> 201', r.status === 201 && novo.id, r.status);
r = await req('/api/painel/leads', { method: 'POST', headers: { authorization: `Bearer ${token}`, origin: '' }, body: JSON.stringify({ nome: 'Outro nome', telefone: '32999990000', origem: 'whatsapp', nota: 'Mandou mensagem de novo' }) });
const dup = await r.json();
t('token upsert by phone: no duplicate', dup.existente === true && dup.id === novo.id, JSON.stringify(dup));
r = await req('/api/painel/leads', { method: 'POST', headers: C, body: JSON.stringify({ nome: 'Mesmo, digitado com DDI', telefone: '+55 32 99999-0000' }) });
t('phone with/without country code is the same lead', (await r.json()).id === novo.id);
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

// lockout (5 wrong in a row reach the limit)
for (let i = 0; i < 5; i++) await req('/api/painel/login', { method: 'POST', body: JSON.stringify({ senha: 'x' }) });
r = await req('/api/painel/login', { method: 'POST', body: JSON.stringify({ senha }) });
t('6th attempt within 15 min -> 429 even with right password', r.status === 429, r.status);
console.log(`\n${ok} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
