// Private panel: site numbers and the lead pipeline. Talks only to /api/painel/* (session cookie).
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const ETAPAS = { novo: 'Novo', contato: 'Primeiro contato', conversa: 'Em conversa', proposta: 'Proposta enviada', pausado: 'Para depois', fechado: 'Fechado', perdido: 'Perdido' };
  // What must be true to be in each stage (shown as the stage button's tooltip).
  const CRITERIO = {
    novo: 'Chegou pelo site ou está na lista de prospecção, ainda sem mensagem nossa.',
    contato: 'Mandamos a primeira mensagem e ainda não houve resposta.',
    conversa: 'Respondeu. Entendendo necessidade, quem decide, verba e prazo.',
    proposta: 'Recebeu orçamento com escopo, preço e data de retorno.',
    pausado: '"Agora não" de verdade, com data para rever.',
    fechado: 'Aceitou por escrito ou pagou o sinal.',
    perdido: 'Encerrado, com o motivo anotado.',
  };
  const ORIGENS = { site: 'Site', whatsapp: 'WhatsApp', prospeccao: 'Prospecção', indicacao: 'Indicação', instagram: 'Instagram', rede: 'Rede pessoal', outro: 'Outro' };
  const SERVICOS = { '': '—', site: 'Site', automacao: 'Atendimento automático', agente: 'Agente de IA', app: 'Aplicativo', sistema: 'Sistema sob medida', video: 'Vídeo / anúncio', outro: 'Outro' };
  const num = new Intl.NumberFormat('pt-BR');
  const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dataBR = (iso) => iso ? iso.split('-').reverse().join('/') : '';
  const fone = (d) => !d ? '' : d.length === 12 && d.startsWith('55') ? `+55 (${d.slice(2, 4)}) ${d.slice(4, 8)}-${d.slice(8)}` : d.length === 13 ? `+${d.slice(0, 2)} (${d.slice(2, 4)}) ${d.slice(4, 9)}-${d.slice(9)}` : d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : d;
  const zap = (d) => d ? `https://wa.me/${d}` : '';
  const hoje = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);

  async function api(path, opts = {}) {
    const r = await fetch('/api/painel/' + path, { headers: { 'content-type': 'application/json' }, ...opts });
    if (r.status === 401 && path !== 'login') { mostrar(false); throw new Error('Sessão expirada. Entre de novo.'); }
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(body.erro || 'Não foi possível concluir. Tente de novo.');
    return body;
  }

  // ---------- Google OAuth session ----------
  function mostrar(logado) {
    $('#entrar').hidden = logado; $('#app').hidden = !logado;
    // This device is the owner's: the public site stops counting its visits and clicks (see site.js).
    if (logado) { try { localStorage.setItem('3r-nao-contar', '1'); } catch (e) { /* storage blocked */ } carregar(); }
  }
  const msgLogin = new URLSearchParams(location.search).get('erro');
  if (msgLogin) $('#msg-entrar').textContent = 'Não foi possível entrar. Tente novamente com a conta autorizada.';
  $('#sair').addEventListener('click', async () => { await api('logout', { method: 'POST' }).catch(() => {}); mostrar(false); });

  // ---------- tabs ----------
  let aba = 'metricas';
  document.querySelectorAll('[data-aba]').forEach(b => b.addEventListener('click', () => {
    aba = b.dataset.aba;
    document.querySelectorAll('[data-aba]').forEach(x => x.toggleAttribute('aria-current', x === b));
    document.querySelectorAll('.aba').forEach(s => { s.hidden = s.id !== aba; });
    carregar();
  }));
  const carregar = () => (aba === 'metricas' ? (antes(), metricas()) : leads());

  // ---------- metrics ----------
  let dias = 30;
  document.querySelectorAll('[data-dias]').forEach(b => b.addEventListener('click', () => {
    dias = +b.dataset.dias;
    document.querySelectorAll('[data-dias]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    metricas();
  }));
  const pct = (a, b) => (b ? (100 * a / b).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%' : '—');
  function tabela(alvo, linhas, cols) {
    $(alvo).innerHTML = !linhas.length ? '<p class="vazio">Ainda sem dados neste período.</p>' :
      `<table><thead><tr>${cols.map(c => `<th${c.n ? ' class="n"' : ''}>${c.t}</th>`).join('')}</tr></thead><tbody>${
        linhas.map(l => `<tr>${cols.map(c => `<td${c.n ? ' class="n"' : ''}>${c.f ? c.f(l) : esc(l[c.k])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }
  function grafico(serie) {
    const mapa = Object.fromEntries(serie.map(d => [d.dia, d]));
    const pts = [];
    for (let i = dias - 1; i >= 0; i--) {
      const dia = new Date(Date.now() - 3 * 3600e3 - i * 86400e3).toISOString().slice(0, 10);
      pts.push({ dia, v: mapa[dia]?.visitas || 0, c: mapa[dia]?.contatos || 0 });
    }
    const max = Math.max(1, ...pts.map(p => p.v));
    $('#grafico').innerHTML = `<div class="barras" style="--n:${pts.length}">${pts.map(p =>
      `<div class="bar" title="${dataBR(p.dia)}: ${p.v} visitas, ${p.c} contatos"><span class="v" style="--h:${(100 * p.v / max).toFixed(1)}%"></span><span class="c" style="--h:${(100 * p.c / max).toFixed(1)}%"></span></div>`).join('')}</div>
      <div class="eixo"><span>${dataBR(pts[0].dia).slice(0, 5)}</span><span>${dataBR(pts[pts.length - 1].dia).slice(0, 5)}</span></div>
      <p class="leg"><span class="lv"></span>Visitas <span class="lc"></span>Contatos (WhatsApp ou e-mail)</p>`;
  }
  async function metricas() {
    let m;
    try { m = await api('metricas?dias=' + dias); } catch (err) { $('#kpis').innerHTML = `<p class="msg">${esc(err.message)}</p>`; return; }
    const abertos = ['novo', 'contato', 'conversa', 'proposta'].reduce((s, e) => s + m.pipeline[e].n, 0);
    const pr = m.prospeccao || { abordados: 0, responderam: 0, a_abordar: 0 };
    $('#kpis').innerHTML = [
      ['Visitas', num.format(m.visitas), `últimos ${m.dias} dias`],
      ['Contatos pelo site', num.format(m.contatos), `${num.format(m.whatsapp)} pelo WhatsApp`],
      ['Visitas que viram contato', pct(m.contatos, m.visitas), 'cliques ÷ visitas'],
      ['Leads em aberto', num.format(abertos), m.pipeline.proposta.valor ? `${brl.format(m.pipeline.proposta.valor / 100)} em proposta` : `${m.pipeline.fechado.n} fechados`],
      ['Respostas da prospecção', pct(pr.responderam, pr.abordados), `${num.format(pr.responderam)} de ${num.format(pr.abordados)} abordados · ${num.format(pr.a_abordar)} na fila`],
    ].map(([t, v, s]) => `<div class="kpi"><p class="kt">${t}</p><p class="kv">${v}</p><p class="ks">${s}</p></div>`).join('');
    grafico(m.porDia);
    const conv = l => `${num.format(l.contatos)} <small>(${pct(l.contatos, l.visitas)})</small>`;
    tabela('#t-fontes', m.fontes, [{ t: 'Fonte', k: 'fonte' }, { t: 'Visitas', n: 1, f: l => num.format(l.visitas) }, { t: 'Contatos', n: 1, f: conv }]);
    tabela('#t-paginas', m.paginas, [{ t: 'Página', k: 'pagina' }, { t: 'Visitas', n: 1, f: l => num.format(l.visitas) }, { t: 'Contatos', n: 1, f: conv }]);
    tabela('#t-botoes', m.botoes, [{ t: 'Botão', k: 'botao' }, { t: 'Página', k: 'pagina' }, { t: 'Cliques', n: 1, f: l => num.format(l.cliques) }]);
    tabela('#t-campanhas', m.campanhas, [{ t: 'Campanha', k: 'campanha' }, { t: 'Fonte', k: 'fonte' }, { t: 'Visitas', n: 1, f: l => num.format(l.visitas) }, { t: 'Contatos', n: 1, f: conv }]);
    $('#b-follow').hidden = !m.followups.length;
    tabela('#t-follow', m.followups, [
      { t: 'Lead', f: l => `<button type="button" class="lk" data-id="${l.id}">${esc(l.nome)}</button>${l.empresa ? ` <small>${esc(l.empresa)}</small>` : ''}` },
      { t: 'Etapa', f: l => ETAPAS[l.etapa] }, { t: 'Quando', f: l => `<span class="${l.proximo < m.hoje ? 'atraso' : ''}">${dataBR(l.proximo)}</span>` }]);
  }
  document.addEventListener('click', e => { const b = e.target.closest('.lk[data-id]'); if (b) abrir(+b.dataset.id); });

  // ---------- before the panel (frozen estimates; loaded once) ----------
  let antesCarregado = false;
  async function antes() {
    if (antesCarregado) return;
    let h;
    try { h = await api('historico'); } catch { return; }
    antesCarregado = true;
    const cf = h.cloudflare, g = h.google;
    if (!cf && !g) return;
    const aprox = n => '≈' + num.format(n);
    const ate = [cf?.periodo?.ate, g?.periodo?.ate].filter(Boolean).sort().pop();
    const de = [cf?.periodo?.de, g?.periodo?.de].filter(Boolean).sort()[0];
    $('#antes-periodo').textContent = de && ate ? `${dataBR(de)} a ${dataBR(ate)}` : '';
    $('#b-cf').hidden = !cf;
    if (cf) {
      $('#cf-resumo').innerHTML = `<b>${aprox(cf.visitas)}</b> visitas · <b>${aprox(cf.paginas_vistas)}</b> páginas vistas · ${num.format(cf.dias_com_visita)} dias com acesso`;
      const col = (t, k, v = 'Visitas') => [{ t, k }, { t: v, n: 1, f: l => aprox(l.visitas) }];
      tabela('#cf-paginas', cf.paginas, col('Página', 'pagina', 'Vistas'));
      tabela('#cf-origens', cf.origens, col('Origem', 'origem'));
      tabela('#cf-aparelhos', cf.aparelhos, col('Aparelho', 'aparelho'));
      tabela('#cf-paises', cf.paises, col('País', 'pais'));
    }
    $('#b-google').hidden = !g;
    if (g) {
      $('#g-resumo').innerHTML = `<b>${num.format(g.totais.cliques)}</b> cliques · <b>${num.format(g.totais.impressoes)}</b> vezes que o site apareceu na busca`;
      tabela('#g-consultas', g.consultas, [{ t: 'Busca', k: 'q' }, { t: 'Cliques', n: 1, f: l => num.format(l.cliques) },
        { t: 'Apareceu', n: 1, f: l => num.format(l.impressoes) }, { t: 'Posição', n: 1, f: l => l.posicao.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) }]);
    }
    $('#antes').hidden = false;
  }

  // ---------- leads ----------
  // One fetch, then search, filters and sorting run in the browser (a few hundred leads at most).
  const SITUACOES = { sem_site: 'Sem site', site_fora: 'Site fora do ar', site_ruim: 'Site lento ou fraco', site_ok: 'Site bom' };
  const TEMP = { quente: 'Quente', morno: 'Morno', frio: 'Frio', cliente: 'Cliente' };
  const ABERTAS = ['novo', 'contato', 'conversa', 'proposta', 'pausado'];
  const RAPIDOS = {
    retorno: ['Retorno hoje ou atrasado', (l, h) => l.proximo && l.proximo <= h && ABERTAS.includes(l.etapa)],
    esperando: ['Esperando sua resposta', l => l.esperando && ABERTAS.includes(l.etapa)],
    quente: ['Quentes', l => l.temperatura === 'quente'],
    respondeu: ['Já responderam', l => !!(l.respondeu || l.ultima_resposta)],
    nunca: ['Nunca contatados', l => !l.toques && l.etapa === 'novo'],
    celular: ['Com celular', l => (l.telefone || '').length === 13],
    wa: ['Autorizou WhatsApp', l => !!l.whatsapp_ok],
  };
  const CHAVE = '3r-painel-filtros';
  const F = Object.assign({ etapa: 'abertos', termo: '', segmento: '', origem: '', site: '', ordem: 'pontos', vista: 'lista', rapidos: [] },
    (() => { try { return JSON.parse(localStorage.getItem(CHAVE) || '{}'); } catch { return {}; } })());
  const guardar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(F)); } catch { /* private mode */ } };
  let base = [], tm;
  const semAcento = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const ha = (ts) => {
    if (!ts) return '';
    const d = Math.floor((Date.now() / 1000 - ts) / 86400);
    return d <= 0 ? 'hoje' : d === 1 ? 'ontem' : `há ${d} dias`;
  };
  const ORDENS = {
    pontos: (a, b) => (b.pontos ?? -1) - (a.pontos ?? -1) || (a.proximo || '9').localeCompare(b.proximo || '9'),
    retorno: (a, b) => (a.proximo || '9').localeCompare(b.proximo || '9') || (b.pontos ?? -1) - (a.pontos ?? -1),
    recente: (a, b) => (b.ultima_interacao || b.atualizado || 0) - (a.ultima_interacao || a.atualizado || 0),
    avaliacoes: (a, b) => (b.avaliacoes || 0) - (a.avaliacoes || 0),
    nome: (a, b) => a.nome.localeCompare(b.nome, 'pt-BR'),
  };
  function filtrar(semEtapa) {
    const h = hoje(), q = semAcento(F.termo), qd = F.termo.replace(/\D/g, '');
    return base.filter(l =>
      (semEtapa || F.etapa === '' || (F.etapa === 'abertos' ? ABERTAS.includes(l.etapa) : l.etapa === F.etapa))
      && (!F.segmento || l.segmento === F.segmento)
      && (!F.origem || l.origem === F.origem)
      && (!F.site || (F.site === '-' ? !l.situacao_site : l.situacao_site === F.site))
      && F.rapidos.every(k => RAPIDOS[k] && RAPIDOS[k][1](l, h))
      && (!q || semAcento([l.nome, l.empresa, l.segmento, l.email, l.endereco, l.ultima_nota].join(' ')).includes(q) || (qd.length >= 4 && (l.telefone || '').includes(qd))));
  }
  function selecao(id, mapa, rotulo) {
    const el = $(id), atual = el.value;
    el.innerHTML = `<option value="">${rotulo}</option>` + Object.entries(mapa).map(([k, t]) => `<option value="${esc(k)}">${esc(t)}</option>`).join('');
    el.value = atual;
  }
  async function leads() {
    try { base = (await api('leads')).leads; } catch (err) { $('#leads').innerHTML = `<li class="msg">${esc(err.message)}</li>`; return; }
    const conta = (k) => base.filter(l => l[k]).reduce((m, l) => (m[l[k]] = (m[l[k]] || 0) + 1, m), {});
    const segs = conta('segmento');
    selecao('#f-segmento', Object.fromEntries(Object.keys(segs).sort((a, b) => segs[b] - segs[a] || a.localeCompare(b)).map(s => [s, `${s} (${segs[s]})`])), 'Todos os segmentos');
    selecao('#f-origem', Object.fromEntries(Object.entries(ORIGENS).filter(([k]) => conta('origem')[k])), 'Todas as origens');
    selecao('#f-site', { ...SITUACOES, '-': 'Sem informação' }, 'Qualquer site');
    $('#f-segmento').value = F.segmento; $('#f-origem').value = F.origem; $('#f-site').value = F.site; $('#f-ordem').value = F.ordem;
    $('#busca').value = F.termo;
    desenhar();
  }
  function desenhar() {
    const h = hoje(), semEtapa = filtrar(true);
    const cont = {}; for (const l of semEtapa) cont[l.etapa] = (cont[l.etapa] || 0) + 1;
    const abertos = ABERTAS.reduce((s, k) => s + (cont[k] || 0), 0);
    $('#funil').innerHTML = [['abertos', 'Em aberto', abertos], ['', 'Todos', semEtapa.length], ...Object.entries(ETAPAS).map(([k, t]) => [k, t, cont[k] || 0])]
      .map(([k, t, n]) => `<button type="button" data-etapa="${k}" aria-pressed="${k === F.etapa}" class="et-${k || 'todos'}"${CRITERIO[k] ? ` title="${esc(CRITERIO[k])}"` : ''}>${t} <b>${n}</b></button>`).join('');
    const lista = filtrar(false).sort(ORDENS[F.ordem] || ORDENS.pontos);
    $('#rapidos').innerHTML = Object.entries(RAPIDOS).map(([k, [t, fn]]) =>
      `<button type="button" data-rapido="${k}" aria-pressed="${F.rapidos.includes(k)}">${t} <b>${filtrar(false).filter(l => fn(l, h)).length}</b></button>`).join('');
    const ativos = F.termo || F.segmento || F.origem || F.site || F.rapidos.length;
    $('#resultado').innerHTML = `${lista.length} de ${base.length} ${base.length === 1 ? 'lead' : 'leads'}${ativos ? ' · <button type="button" class="lk" id="limpar">Limpar filtros</button>' : ''}`;
    document.querySelectorAll('[data-vista]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vista === F.vista)));
    $('#leads').hidden = F.vista !== 'lista'; $('#quadro').hidden = F.vista !== 'quadro';
    if (F.vista === 'lista') {
      $('#leads').innerHTML = !lista.length ? '<li class="vazio">Nenhum lead com esses filtros.</li>' : lista.map(l => cartao(l, h)).join('');
    } else {
      const cols = (F.etapa === 'abertos' ? ABERTAS : F.etapa ? [F.etapa] : Object.keys(ETAPAS));
      $('#quadro').innerHTML = cols.map(k => {
        const ls = lista.filter(l => l.etapa === k), soma = ls.reduce((s, l) => s + (l.valor || 0), 0);
        return `<section class="coluna" aria-label="${ETAPAS[k]}"><h3><span class="tag et-${k}">${ETAPAS[k]}</span> <b>${ls.length}</b>${soma ? ` <small>${brl.format(soma / 100)}</small>` : ''}</h3>
          <ul>${ls.map(l => `<li><button type="button" class="lead mini t-${l.temperatura}" data-id="${l.id}">
            <span class="ln1"><b>${esc(l.nome)}</b>${l.pontos != null ? `<span class="pt-mini" title="Prioridade">${l.pontos}</span>` : ''}</span>
            <span class="ln2">${l.segmento ? `<span>${esc(l.segmento)}</span>` : ''}${prox(l, h)}${l.esperando ? '<span class="hoje">Esperando você</span>' : ''}</span>
          </button></li>`).join('') || '<li class="vazio">—</li>'}</ul></section>`;
      }).join('');
    }
  }
  const prox = (l, h) => l.proximo && ABERTAS.includes(l.etapa) ? `<span class="${l.proximo < h ? 'atraso' : l.proximo === h ? 'hoje' : ''}">Retorno ${l.proximo === h ? 'hoje' : dataBR(l.proximo).slice(0, 5)}</span>` : '';
  function cartao(l, h) {
    const google = l.nota_google != null ? `<span title="Nota e avaliações no Google">★ ${String(l.nota_google).replace('.', ',')}${l.avaliacoes ? ` (${num.format(l.avaliacoes)})` : ''}</span>` : '';
    const sinais = [
      l.esperando && ABERTAS.includes(l.etapa) ? '<span class="hoje">Respondeu e está esperando você</span>' : '',
      prox(l, h),
      l.ultima_interacao ? `<span>WhatsApp ${ha(l.ultima_interacao)}</span>` : '',
      l.toques ? `<span>${l.toques} ${l.toques === 1 ? 'contato' : 'contatos'}</span>` : '',
    ].join('');
    return `<li><button type="button" class="lead t-${l.temperatura}" data-id="${l.id}">
      <span class="placa">${l.pontos != null ? `<b>${l.pontos}</b><small>prioridade</small>` : '<b>✓</b><small>cliente</small>'}</span>
      <span class="corpo">
        <span class="ln1"><b>${esc(l.nome)}</b>${l.empresa ? `<span class="emp">${esc(l.empresa)}</span>` : ''}<span class="tags">${l.optout ? '<span class="tag sair">Não contatar</span>' : ''}${l.temperatura !== 'cliente' && ABERTAS.includes(l.etapa) ? `<span class="temp ${l.temperatura}">${TEMP[l.temperatura]}</span>` : ''}<span class="tag et-${l.etapa}">${ETAPAS[l.etapa]}</span></span></span>
        <span class="ln2">${l.segmento ? `<span>${esc(l.segmento)}</span>` : ''}${google}${l.situacao_site ? `<span>${SITUACOES[l.situacao_site]}</span>` : ''}${l.telefone ? `<span>${esc(fone(l.telefone))}${l.telefone.length === 12 ? ' (fixo)' : ''}</span>` : ''}<span>${ORIGENS[l.origem] || ''}</span>${l.servico ? `<span>${SERVICOS[l.servico]}</span>` : ''}${l.valor ? `<span>${brl.format(l.valor / 100)}</span>` : ''}</span>
        ${sinais ? `<span class="ln2 sinais">${sinais}</span>` : ''}
        ${l.ultima_nota ? `<span class="ln3">${esc(l.ultima_nota.slice(0, 140))}</span>` : ''}
      </span>
    </button></li>`;
  }
  const mudar = (fn) => { fn(); guardar(); desenhar(); };
  $('#funil').addEventListener('click', e => { const b = e.target.closest('[data-etapa]'); if (b) mudar(() => { F.etapa = b.dataset.etapa; }); });
  $('#rapidos').addEventListener('click', e => {
    const b = e.target.closest('[data-rapido]'); if (!b) return;
    mudar(() => { const k = b.dataset.rapido; F.rapidos = F.rapidos.includes(k) ? F.rapidos.filter(x => x !== k) : [...F.rapidos, k]; });
  });
  $('#busca').addEventListener('input', e => { clearTimeout(tm); tm = setTimeout(() => mudar(() => { F.termo = e.target.value.trim(); }), 200); });
  for (const [id, k] of [['#f-segmento', 'segmento'], ['#f-origem', 'origem'], ['#f-site', 'site'], ['#f-ordem', 'ordem']]) $(id).addEventListener('change', e => mudar(() => { F[k] = e.target.value; }));
  document.querySelectorAll('[data-vista]').forEach(b => b.addEventListener('click', () => mudar(() => { F.vista = b.dataset.vista; })));
  $('#resultado').addEventListener('click', e => { if (e.target.id === 'limpar') mudar(() => { Object.assign(F, { termo: '', segmento: '', origem: '', site: '', rapidos: [] }); $('#busca').value = ''; ['#f-segmento', '#f-origem', '#f-site'].forEach(s => { $(s).value = ''; }); }); });
  for (const el of ['#leads', '#quadro']) $(el).addEventListener('click', e => { const b = e.target.closest('.lead'); if (b) abrir(+b.dataset.id); });

  // ---------- lead form ----------
  const dlg = $('#ficha'), form = $('#form-lead');
  const opts = (sel, mapa) => { form[sel].innerHTML = Object.entries(mapa).map(([k, t]) => `<option value="${k}">${t}</option>`).join(''); };
  opts('etapa', ETAPAS); opts('origem', ORIGENS); opts('servico', SERVICOS); opts('situacao_site', { '': '—', ...SITUACOES });
  let atual = null;
  async function abrir(id) {
    atual = id || null;
    form.reset(); $('#msg-lead').textContent = ''; $('#historico').innerHTML = ''; $('#placar').hidden = true;
    form.querySelector('.perfil').open = !id;
    $('#ficha-h').textContent = id ? 'Lead' : 'Novo lead';
    $('#apagar').hidden = !id; $('#zap').hidden = true; $('#toque').hidden = true;
    if (id) {
      let d;
      try { d = await api('leads/' + id); } catch (err) { alert(err.message); return; }
      const l = d.lead;
      for (const k of ['nome', 'empresa', 'email', 'etapa', 'origem', 'proximo', 'motivo', 'segmento', 'site', 'endereco', 'avaliacoes']) form[k].value = l[k] ?? '';
      form.servico.value = l.servico || '';
      form.situacao_site.value = l.situacao_site || '';
      form.nota_google.value = l.nota_google != null ? String(l.nota_google).replace('.', ',') : '';
      form.optout.checked = !!l.optout;
      form.whatsapp_ok.checked = !!l.whatsapp_ok;
      form.telefone.value = fone(l.telefone);
      form.valor.value = l.valor ? (l.valor / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '';
      $('#ficha-h').textContent = l.nome;
      const sinal = (p) => (p > 0 ? `+${p}` : p < 0 ? `−${-p}` : '');
      $('#placar').innerHTML = `<p class="pl1">${l.pontos != null ? `<b>${l.pontos}</b> de prioridade` : '<b>Cliente</b>'}${l.temperatura !== 'cliente' ? ` <span class="temp ${l.temperatura}">${TEMP[l.temperatura]}</span>` : ''}${l.ultima_interacao ? ` <small>Última mensagem no WhatsApp ${ha(l.ultima_interacao)}</small>` : ''}</p>
        <ul>${l.motivos.map(([t, p]) => `<li class="${p < 0 ? 'neg' : ''}"><span>${esc(t)}</span>${p ? `<b>${sinal(p)}</b>` : ''}</li>`).join('')}</ul>`;
      $('#placar').hidden = false;
      if (l.telefone && !l.optout) { $('#zap').href = zap(l.telefone); $('#zap').hidden = false; }
      if (!l.optout && !['fechado', 'perdido'].includes(l.etapa)) {
        $('#toque').hidden = false;
        $('#toque').textContent = l.toques ? `Registrei o ${l.toques + 1}º contato` : 'Registrei o 1º contato';
      }
      $('#historico').innerHTML = d.notas.map(n => `<li><time>${new Date(n.ts * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</time><p>${esc(n.texto)}</p></li>`).join('');
    }
    if (!dlg.open) dlg.showModal();
  }
  $('#novo').addEventListener('click', () => abrir(null));
  $('#fechar').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    const valor = f.valor.trim() ? Math.round(parseFloat(f.valor.replace(/\./g, '').replace(',', '.')) * 100) : null;
    if (f.valor.trim() && !Number.isFinite(valor)) { $('#msg-lead').textContent = 'Valor inválido. Use por exemplo 1.500,00'; return; }
    const body = { ...f, valor, optout: form.optout.checked, whatsapp_ok: form.whatsapp_ok.checked };
    $('#salvar').disabled = true;
    try {
      if (atual) await api('leads/' + atual, { method: 'PATCH', body: JSON.stringify(body) });
      else {
        const r = await api('leads', { method: 'POST', body: JSON.stringify(body) });
        if (r.existente) { atual = r.id; await abrir(r.id); $('#msg-lead').textContent = 'Esse telefone já estava cadastrado: abri o lead existente.'; return; }
      }
      dlg.close(); carregar();
    } catch (err) { $('#msg-lead').textContent = err.message; }
    finally { $('#salvar').disabled = false; }
  });
  $('#toque').addEventListener('click', async () => {
    if (!atual) return;
    const nota = form.nota.value.trim();
    $('#toque').disabled = true;
    try {
      await api('leads/' + atual, { method: 'PATCH', body: JSON.stringify({ toque: true, ...(nota ? { nota } : {}) }) });
      await abrir(atual);
      carregar();
    } catch (err) { $('#msg-lead').textContent = err.message; }
    finally { $('#toque').disabled = false; }
  });
  $('#apagar').addEventListener('click', async () => {
    if (!atual || !confirm('Apagar este lead e todas as anotações?')) return;
    try { await api('leads/' + atual, { method: 'DELETE' }); dlg.close(); carregar(); } catch (err) { $('#msg-lead').textContent = err.message; }
  });

  api('session').then(r => mostrar(r.entrou)).catch(() => mostrar(false));
}());
