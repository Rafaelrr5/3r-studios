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

// Pre-panel snapshots: private, and shaped as { cloudflare, google } (each null when not loaded).
r = await fetch(base + '/api/painel/historico');
t('history without login -> 401', r.status === 401, r.status);
r = await req('/api/painel/historico', { headers: C });
const hist = await r.json().catch(() => ({}));
t('history returns both sources', r.status === 200 && 'cloudflare' in hist && 'google' in hist, JSON.stringify(hist).slice(0, 120));

console.log(`\n${ok} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
