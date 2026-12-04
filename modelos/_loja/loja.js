/* Loja demo 3R Studios: motor compartilhado (catálogo, busca, sacola, frete, checkout, Pix, pedidos, assistente, painel).
   Cada estilo define window.STORE (dados + home()) e o próprio CSS. Nada aqui depende de servidor. */
(() => {
  'use strict';
  const S = window.STORE;
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const e = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const brl = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ');
  const digits = (s) => String(s || '').replace(/\D/g, '');
  const key = (k) => `loja:${S.id}:${k}`;
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(key(k))) ?? d; } catch { return d; } };
  const save = (k, v) => localStorage.setItem(key(k), JSON.stringify(v));
  const byId = Object.fromEntries(S.products.map((p) => [p.id, p]));
  const bySlug = Object.fromEntries(S.products.map((p) => [p.slug, p]));
  const catName = (id) => (S.cats.find((c) => c.id === id) || {}).name || id;
  const pixPrice = (v) => Math.round(v * (1 - S.pixDiscount) * 100) / 100;
  const installments = (v) => { let n = S.maxInstallments; while (n > 1 && v / n < S.minInstallment) n--; return n; };
  const img = (p, cls = '') => `<img class="${cls}" src="${e(p.img)}" alt="${e(p.name)}" loading="lazy" width="600" height="600">`;
  const pct = (p) => (p.old ? Math.round((1 - p.price / p.old) * 100) : 0);

  /* ---------------- busca ---------------- */
  const stem = (w) => (w.length > 4 && w.endsWith('s') ? w.slice(0, -1) : w);
  const index = S.products.map((p) => ({
    p,
    name: norm(p.name).split(/\s+/).map(stem),
    meta: norm([catName(p.cat), (p.tags || []).join(' '), (p.colors || []).map((c) => c.name).join(' ')].join(' ')).split(/\s+/).map(stem),
    desc: norm(p.desc).split(/\s+/).map(stem),
  }));
  const STOP = new Set('a o as os um uma uns umas de da do das dos e em no na nos nas pra para por com sem que tem tenho quero queria procuro procurando preciso gostaria voce voces vcs vc ai algum alguma alguns algumas me mostra mostrar ver tipo isso esse essa meu minha qual quais oi ola bom dia boa'.split(' '));
  function search(q, opts = {}) {
    const toks = norm(q).split(/\s+/).filter((t) => t.length > 1 && !STOP.has(t)).map(stem);
    const score = (r, any) => {
      let s = 0;
      for (const t of toks) {
        const hit = (arr) => arr.some((w) => w === t || (t.length >= 3 && w.startsWith(t)));
        if (hit(r.name)) s += 3; else if (hit(r.meta)) s += 2; else if (hit(r.desc)) s += 1; else if (!any) return null;
      }
      return s ? { p: r.p, s } : null;
    };
    let rows = toks.length ? index.map((r) => score(r, false)).filter(Boolean) : index.map((r) => ({ p: r.p, s: 1 }));
    if (!rows.length && toks.length > 1) rows = index.map((r) => score(r, true)).filter(Boolean);
    if (opts.cat) rows = rows.filter((r) => r.p.cat === opts.cat);
    if (opts.max) rows = rows.filter((r) => r.p.price <= opts.max);
    if (opts.cor) rows = rows.filter((r) => (r.p.colors || []).some((c) => norm(c.name) === norm(opts.cor)));
    if (opts.promo) rows = rows.filter((r) => r.p.old);
    const ord = opts.ord || 'rel';
    rows.sort((a, b) => ord === 'menor' ? a.p.price - b.p.price : ord === 'maior' ? b.p.price - a.p.price : ord === 'desconto' ? pct(b.p) - pct(a.p) : b.s - a.s || (b.p.rank || 0) - (a.p.rank || 0));
    return rows.map((r) => r.p);
  }

  /* ---------------- sacola ---------------- */
  let cart = load('cart', []);
  const cartSave = () => { save('cart', cart); paintCartCount(); };
  const lineKey = (l) => `${l.id}|${l.opt || ''}|${l.color || ''}`;
  function addToCart(id, qty = 1, opt = '', color = '') {
    const p = byId[id];
    const k = lineKey({ id, opt, color });
    const l = cart.find((x) => lineKey(x) === k);
    const have = l ? l.qty : 0;
    const q = Math.min(p.stock, have + qty);
    if (l) l.qty = q; else cart.push({ id, opt, color, qty: q });
    cartSave();
    toast(`${p.name} na sacola`, 'Ver sacola', () => openDrawer());
    if (have + qty > p.stock) toast(`Só temos ${p.stock} em estoque`);
  }
  const subtotal = () => cart.reduce((s, l) => s + byId[l.id].price * l.qty, 0);
  const weight = () => cart.reduce((s, l) => s + (byId[l.id].weight || 300) * l.qty, 0);
  const count = () => cart.reduce((s, l) => s + l.qty, 0);
  function paintCartCount() { $$('[data-cart-count]').forEach((el) => { el.textContent = count(); el.hidden = !count(); }); }

  /* ---------------- frete ---------------- */
  const UF_BY_CEP = [[1000, 19999, 'SP'], [20000, 28999, 'RJ'], [29000, 29999, 'ES'], [30000, 39999, 'MG'], [40000, 48999, 'BA'], [49000, 49999, 'SE'], [50000, 56999, 'PE'], [57000, 57999, 'AL'], [58000, 58999, 'PB'], [59000, 59999, 'RN'], [60000, 63999, 'CE'], [64000, 64999, 'PI'], [65000, 65999, 'MA'], [66000, 68899, 'PA'], [68900, 68999, 'AP'], [69000, 69299, 'AM'], [69300, 69399, 'RR'], [69400, 69899, 'AM'], [69900, 69999, 'AC'], [70000, 73699, 'DF'], [72800, 76799, 'GO'], [76800, 76999, 'RO'], [77000, 77999, 'TO'], [78000, 78899, 'MT'], [79000, 79999, 'MS'], [80000, 87999, 'PR'], [88000, 89999, 'SC'], [90000, 99999, 'RS']];
  const ZONE = { MG: 1, RJ: 2, SP: 2, ES: 2, PR: 3, SC: 3, RS: 3, DF: 3, GO: 3, MS: 3, MT: 3, BA: 4, SE: 4, AL: 4, PE: 4, PB: 4, RN: 4, CE: 4, PI: 4, MA: 4, TO: 4, PA: 5, AP: 5, AM: 5, RR: 5, AC: 5, RO: 5 };
  const cepCache = {};
  // Frete simulado: a cidade sai de faixas conhecidas de CEP, sem consulta externa.
  const CITY_BY_CEP = [[1000, 5999, 'São Paulo'], [8000, 8499, 'São Paulo'], [13000, 13139, 'Campinas'], [20000, 23799, 'Rio de Janeiro'], [24000, 24399, 'Niterói'], [25600, 25779, 'Petrópolis'], [29000, 29099, 'Vitória'], [30000, 31999, 'Belo Horizonte'], [36000, 36099, 'Juiz de Fora'], [36200, 36214, 'Barbacena'], [40000, 42599, 'Salvador'], [50000, 52999, 'Recife'], [60000, 61599, 'Fortaleza'], [70000, 72799, 'Brasília'], [74000, 74899, 'Goiânia'], [80000, 82999, 'Curitiba'], [88000, 88099, 'Florianópolis'], [90000, 91999, 'Porto Alegre']];
  async function lookupCep(cep) {
    const d = digits(cep);
    if (d.length !== 8) throw new Error('Digite os 8 números do CEP.');
    const n = Number(d.slice(0, 5));
    const row = UF_BY_CEP.find(([a, b]) => n >= a && n <= b);
    if (!row || /^(\d)\1+$/.test(d)) throw new Error('CEP não encontrado. Confere os números?');
    const c = CITY_BY_CEP.find(([a, b]) => n >= a && n <= b);
    await new Promise((r) => setTimeout(r, 350));
    return { cep: d, uf: row[2], city: c ? c[2] : '', district: '', street: '' };
  }
  function quote(addr, w, sub) {
    const kg = Math.max(0.3, w / 1000);
    const extra = Math.ceil(Math.max(0, kg - 1) / 0.5);
    const local = norm(addr.city) === norm(S.city) && addr.uf === S.uf;
    const z = local ? 0 : ZONE[addr.uf] || 4;
    const out = [];
    if (local) {
      out.push({ id: 'retira', name: `Retirar na loja (${S.pickup})`, price: 0, days: 'Pronto em 2 horas' });
      out.push({ id: 'moto', name: 'Entrega expressa em ' + S.city, price: 12, days: 'Hoje ou amanhã' });
    }
    const pac = [0, 18.9, 22.9, 27.9, 34.9, 42.9][z] + extra * [0, 2.5, 3, 4, 5, 6][z];
    const sedex = [0, 27.9, 34.9, 44.9, 57.9, 72.9][z] + extra * [0, 4, 5, 6, 7.5, 9][z];
    const pacDays = ['', '3 a 5', '4 a 7', '6 a 9', '7 a 11', '9 a 14'][z];
    const sedexDays = ['', '1 a 2', '2 a 3', '3 a 4', '3 a 5', '4 a 7'][z];
    if (local) { out.push({ id: 'pac', name: 'Correios PAC', price: 14.9, days: '2 a 3 dias úteis' }); }
    else {
      out.push({ id: 'pac', name: 'Correios PAC', price: pac, days: pacDays + ' dias úteis' });
      out.push({ id: 'jad', name: 'Jadlog .Package', price: Math.round((pac + sedex) / 2 * 10) / 10 - 0.01, days: ['', '2 a 4', '3 a 5', '4 a 6', '5 a 8', '7 a 10'][z] + ' dias úteis' });
      out.push({ id: 'sedex', name: 'Correios SEDEX', price: sedex, days: sedexDays + ' dias úteis' });
    }
    if (sub >= S.freeShippingFrom && z <= S.freeShippingZone) { const c = out.find((o) => o.id === 'pac'); c.free = true; c.price = 0; }
    return out.map((o) => ({ ...o, price: Math.round(o.price * 100) / 100 }));
  }
  const cepMask = (v) => { const d = digits(v).slice(0, 8); return d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d; };
  function freteBox(getWeight, getSub, idp = 'fr') {
    const saved = load('cep', '');
    return `<form class="frete" data-frete="${idp}" novalidate>
      <label for="${idp}-cep">Calcular frete e prazo</label>
      <div class="frete-row"><input id="${idp}-cep" inputmode="numeric" autocomplete="postal-code" placeholder="00000-000" value="${e(cepMask(saved))}" maxlength="9"><button class="btn btn-ghost" type="submit">Calcular</button></div>
      <a class="frete-help" href="https://buscacepinter.correios.com.br/app/endereco/index.php" target="_blank" rel="noopener">Não sei meu CEP</a>
      <div class="frete-out" aria-live="polite"></div></form>`;
  }
  function bindFrete(root, getWeight, getSub) {
    $$('form[data-frete]', root).forEach((f) => {
      const inp = $('input', f); const out = $('.frete-out', f);
      inp.addEventListener('input', () => { inp.value = cepMask(inp.value); });
      const run = async () => {
        out.innerHTML = '<p class="muted">Consultando…</p>';
        try {
          const a = await lookupCep(inp.value); save('cep', a.cep);
          const qs = quote(a, getWeight(), getSub());
          out.innerHTML = `<p class="frete-dest">${e([a.street, a.district, a.city].filter(Boolean).join(', '))} · ${e(a.uf)}</p><ul>${qs.map((q) => `<li><span>${e(q.name)}<small>${e(q.days)}</small></span><b>${q.price ? brl(q.price) : 'Grátis'}</b></li>`).join('')}</ul>`;
        } catch (err) { out.innerHTML = `<p class="err">${e(err.message)}</p>`; }
      };
      f.addEventListener('submit', (ev) => { ev.preventDefault(); run(); });
    });
  }

  /* ---------------- Pix BR Code ---------------- */
  function crc16(str) {
    let crc = 0xffff;
    for (const b of new TextEncoder().encode(str)) { crc ^= b << 8; for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff; }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  }
  const tlv = (id, v) => id + String(new TextEncoder().encode(v).length).padStart(2, '0') + v;
  const ascii = (s, n) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 .,-]/g, '').trim().slice(0, n);
  function pixPayload(valor, txid) {
    let p = tlv('00', '01') + tlv('26', tlv('00', 'br.gov.bcb.pix') + tlv('01', S.pixKey)) + tlv('52', '0000') + tlv('53', '986') + tlv('54', valor.toFixed(2));
    p += tlv('58', 'BR') + tlv('59', ascii(S.name, 25)) + tlv('60', ascii(S.city, 15)) + tlv('62', tlv('05', String(txid).replace(/[^A-Za-z0-9]/g, '').slice(0, 25))) + '6304';
    return p + crc16(p);
  }
  function qrSvg(text) { const q = window.qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 5, margin: 2, scalable: true }); }

  /* ---------------- pedidos ---------------- */
  const STEPS = ['Pedido recebido', 'Pagamento aprovado', 'Em separação', 'Enviado', 'Entregue'];
  const orders = () => load('orders', []);
  const saveOrders = (o) => save('orders', o);
  const findOrder = (n) => [...orders(), ...seedOrders()].find((o) => String(o.n) === String(digits(n)));
  function seedOrders() {
    if (seedOrders.c) return seedOrders.c;
    let s = [...S.id].reduce((a, c) => a + c.charCodeAt(0), 7);
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const names = ['Ana Paula', 'Bruna Lima', 'Carla Souza', 'Daniela Reis', 'Eduarda Melo', 'Fernanda Costa', 'Gabriela Dias', 'Helena Prado', 'Isabela Rocha', 'Juliana Alves', 'Larissa Nunes', 'Marina Faria', 'Patrícia Gomes', 'Renata Lopes', 'Sofia Ramos', 'Tatiane Moura'];
    const cities = [['Juiz de Fora', 'MG'], ['Juiz de Fora', 'MG'], ['Belo Horizonte', 'MG'], ['Rio de Janeiro', 'RJ'], ['São Paulo', 'SP'], ['Petrópolis', 'RJ'], ['Barbacena', 'MG'], ['Curitiba', 'PR'], ['Salvador', 'BA'], ['Vitória', 'ES']];
    const out = [];
    const now = Date.now();
    for (let i = 0; i < 38; i++) {
      const items = []; const k = rnd() < 0.7 ? 1 : 2;
      for (let j = 0; j < k; j++) { const p = S.products[Math.floor(rnd() * S.products.length)]; items.push({ id: p.id, name: p.name, price: p.price, qty: rnd() < 0.85 ? 1 : 2, opt: '', color: '' }); }
      const sub = items.reduce((a, b) => a + b.price * b.qty, 0);
      const [city, uf] = cities[Math.floor(rnd() * cities.length)];
      const pay = rnd() < 0.55 ? 'pix' : rnd() < 0.9 ? 'cartao' : 'boleto';
      const ship = city === S.city ? (rnd() < 0.5 ? 12 : 0) : 18 + Math.round(rnd() * 20);
      const total = Math.round(((pay === 'pix' ? sub * (1 - S.pixDiscount) : sub) + ship) * 100) / 100;
      const days = i * 0.8 + rnd();
      const st = i < 2 ? 0 : i < 5 ? 1 : i < 8 ? 2 : i < 12 ? 3 : 4;
      out.push({ n: 1000 + 38 - i, seed: true, at: now - days * 864e5, name: names[Math.floor(rnd() * names.length)], city, uf, items, sub, ship, total, pay, step: st, channel: rnd() < 0.2 ? 'WhatsApp' : 'Site', track: st >= 3 ? `JF${String(100000000 + Math.floor(rnd() * 8e8)).slice(0, 9)}BR` : '' });
    }
    return (seedOrders.c = out);
  }
  const overrides = () => load('ovr', {});
  const withOvr = (o) => ({ ...o, ...(overrides()[o.n] || {}) });
  const allOrders = () => [...orders(), ...seedOrders()].map(withOvr).sort((a, b) => b.at - a.at);
  function setStep(n, step) {
    const os = orders(); const o = os.find((x) => x.n === n);
    const track = step >= 3 ? `JF${String(n).padStart(9, '7')}BR` : '';
    if (o) { o.step = step; o.track = o.track || track; saveOrders(os); }
    else { const ov = overrides(); ov[n] = { step, track: (ov[n] || {}).track || track }; save('ovr', ov); }
  }

  /* ---------------- UI comum ---------------- */
  function toast(msg, act, fn) {
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status');
    t.innerHTML = `<span>${e(msg)}</span>${act ? `<button type="button">${e(act)}</button>` : ''}`;
    if (act) $('button', t).onclick = () => { fn(); t.remove(); };
    $('#toasts').append(t); setTimeout(() => t.remove(), 3800);
  }
  function card(p) {
    const off = pct(p);
    return `<article class="card"><a class="card-link" href="#/p/${e(p.slug)}">
      <div class="card-img">${img(p)}${off ? `<span class="tag tag-off">-${off}%</span>` : ''}${p.badge ? `<span class="tag tag-badge">${e(p.badge)}</span>` : ''}</div>
      <div class="card-body"><h3 class="card-name">${e(p.name)}</h3>
      <p class="card-price">${p.old ? `<s>${brl(p.old)}</s> ` : ''}<b>${brl(p.price)}</b></p>
      <p class="card-pix">${brl(pixPrice(p.price))} no Pix</p>
      ${S.cardInstallments ? `<p class="card-inst">ou ${installments(p.price)}x de ${brl(p.price / installments(p.price))} sem juros</p>` : ''}</div></a>
      ${p.opts || p.colors ? '' : `<button class="card-add" type="button" data-add="${e(p.id)}" aria-label="Adicionar ${e(p.name)} à sacola">+</button>`}</article>`;
  }
  const grid = (ps, cls = '') => `<div class="grid ${cls}">${ps.map(card).join('')}</div>`;

  function header() {
    return `<div class="demo-bar"><a class="demo-3r" href="/sites">Demonstração 3R Studios</a><span class="demo-links">${S.siblings.map((s) => `<a href="${e(s.href)}"${s.id === S.id ? ' aria-current="page"' : ''}>${e(s.label)}</a>`).join('')}<a href="#/painel">Painel da loja</a></span></div>
    ${S.promoBar ? `<div class="promo-bar">${S.promoBar}</div>` : ''}
    <header class="hd"><div class="hd-in">
      <button class="hd-menu" type="button" aria-label="Abrir menu" aria-expanded="false" data-menu>☰</button>
      <a class="logo" href="#/" aria-label="${e(S.name)}, início">${S.logo}</a>
      <form class="search" role="search" data-search><label class="sr" for="q">Buscar produtos</label>
        <input id="q" name="q" type="search" autocomplete="off" placeholder="${e(S.searchHint)}" aria-autocomplete="list" aria-controls="sugg">
        <button type="submit" aria-label="Buscar">${ICON.search}</button><div id="sugg" class="sugg" role="listbox" hidden></div></form>
      <nav class="hd-actions" aria-label="Atalhos"><a href="#/rastreio" class="hd-link">${ICON.truck}<span>Rastrear</span></a>
        <button class="hd-cart" type="button" data-open-cart aria-label="Abrir sacola">${ICON.bag}<span class="hd-cart-l">Sacola</span><span class="count" data-cart-count hidden>0</span></button></nav>
    </div><nav class="cats" aria-label="Categorias" data-cats><a href="#/busca">Tudo</a>${S.cats.map((c) => `<a href="#/busca?cat=${e(c.id)}">${e(c.name)}</a>`).join('')}<a href="#/busca?promo=1" class="cats-promo">Ofertas</a></nav></header>`;
  }
  function footer() {
    return `<footer class="ft"><div class="ft-in">
      <div class="ft-brand"><div class="logo">${S.logo}</div><p>${e(S.about)}</p></div>
      <div><h2>Ajuda</h2><a href="#/info/trocas">Trocas e devoluções</a><a href="#/info/envio">Envio e prazos</a><a href="#/info/pagamento">Formas de pagamento</a><a href="#/rastreio">Rastrear pedido</a></div>
      <div><h2>A loja</h2><a href="#/info/sobre">Sobre nós</a><a href="#/info/privacidade">Privacidade</a><a href="#" data-open-chat>Assistente 24h</a></div>
      <div><h2>Pague com</h2><p class="pays">Pix · Visa · Mastercard · Elo · Boleto</p><p class="muted">Compra protegida e dados criptografados.</p></div>
      </div><p class="ft-legal">${e(S.name)} · ${e(S.city)}, ${e(S.uf)} · Loja fictícia feita pela 3R Studios para demonstração. Fotos geradas por IA.</p></footer>
      <aside class="drawer" id="drawer" aria-label="Sacola" hidden><div class="drawer-bg" data-close-cart></div><div class="drawer-p" role="dialog" aria-modal="true" aria-labelledby="dr-t"><div class="drawer-hd"><h2 id="dr-t">Sua sacola</h2><button type="button" data-close-cart aria-label="Fechar sacola">✕</button></div><div class="drawer-b" id="drawer-b"></div></div></aside>
      <div id="toasts" class="toasts" aria-live="polite"></div>`;
  }
  const ICON = {
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    bag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg>',
    truck: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h11v10H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/></svg>',
    chat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>',
  };

  /* ---------------- sacola (gaveta e página) ---------------- */
  function cartLines(editable = true) {
    if (!cart.length) return `<div class="empty"><p>Sua sacola está vazia.</p><a class="btn" href="#/busca">Ver produtos</a></div>`;
    return `<ul class="lines">${cart.map((l, i) => { const p = byId[l.id]; return `<li class="line"><a href="#/p/${e(p.slug)}">${img(p)}</a><div><a href="#/p/${e(p.slug)}" class="line-n">${e(p.name)}</a><small>${e([l.opt, l.color].filter(Boolean).join(' · '))}</small>
      ${editable ? `<div class="qty" aria-label="Quantidade"><button type="button" data-q="${i}" data-d="-1" aria-label="Diminuir">−</button><span>${l.qty}</span><button type="button" data-q="${i}" data-d="1" aria-label="Aumentar">+</button></div>` : `<small>${l.qty} un.</small>`}</div>
      <div class="line-r"><b>${brl(p.price * l.qty)}</b>${editable ? `<button type="button" class="link" data-rm="${i}">Remover</button>` : ''}</div></li>`; }).join('')}</ul>`;
  }
  function freeBar() {
    const sub = subtotal(); const left = S.freeShippingFrom - sub;
    const w = Math.min(100, (sub / S.freeShippingFrom) * 100);
    return `<div class="freebar"><p>${left > 0 ? `Faltam <b>${brl(left)}</b> para frete grátis ${e(S.freeShippingWhere)}` : `Você ganhou <b>frete grátis</b> ${e(S.freeShippingWhere)}`}</p><div class="freebar-t"><i style="width:${w}%"></i></div></div>`;
  }
  function paintDrawer() {
    const b = $('#drawer-b'); if (!b) return;
    b.innerHTML = cart.length ? `${freeBar()}${cartLines()}<div class="drawer-ft"><p class="sum"><span>Subtotal</span><b>${brl(subtotal())}</b></p><p class="muted">${brl(pixPrice(subtotal()))} no Pix ou em até ${installments(subtotal())}x sem juros</p>${freteBox(weight, subtotal, 'dfr')}<a class="btn btn-full" href="#/checkout" data-close-cart>Fechar pedido</a><a class="link center" href="#/carrinho" data-close-cart>Ver sacola completa</a></div>` : cartLines();
    bindFrete(b, weight, subtotal);
  }
  function openDrawer() { const d = $('#drawer'); paintDrawer(); d.hidden = false; document.body.classList.add('lock'); setTimeout(() => $('.drawer-hd button', d).focus(), 30); }
  function closeDrawer() { $('#drawer').hidden = true; document.body.classList.remove('lock'); }
  document.addEventListener('click', (ev) => {
    const t = ev.target.closest('button, a'); if (!t) return;
    if (t.dataset.add) { ev.preventDefault(); addToCart(t.dataset.add); }
    if (t.hasAttribute('data-open-cart')) openDrawer();
    if (t.hasAttribute('data-close-cart')) closeDrawer();
    if (t.hasAttribute('data-open-chat')) { ev.preventDefault(); chat.open(); }
    if (t.dataset.q) { const l = cart[+t.dataset.q]; l.qty = Math.max(1, Math.min(byId[l.id].stock, l.qty + +t.dataset.d)); cartSave(); refreshCartViews(); }
    if (t.dataset.rm) { cart.splice(+t.dataset.rm, 1); cartSave(); refreshCartViews(); }
    if (t.hasAttribute('data-menu')) { const open = document.body.classList.toggle('menu-open'); t.setAttribute('aria-expanded', open); }
  });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { if (!$('#drawer').hidden) closeDrawer(); chat.close(); } });
  function refreshCartViews() { if (!$('#drawer').hidden) paintDrawer(); if (location.hash.startsWith('#/carrinho')) route(); if (location.hash.startsWith('#/checkout')) paintSummary(); }

  /* ---------------- autocomplete ---------------- */
  function bindSearch() {
    const f = $('[data-search]'); const inp = $('#q', f); const box = $('#sugg', f);
    let sel = -1;
    const paint = () => {
      const q = inp.value.trim(); sel = -1;
      if (q.length < 2) { box.hidden = true; return; }
      const rs = search(q).slice(0, 5);
      box.innerHTML = rs.length ? rs.map((p, i) => `<a role="option" id="sg${i}" href="#/p/${e(p.slug)}">${img(p)}<span>${e(p.name)}<small>${brl(p.price)}</small></span></a>`).join('') + `<a class="sugg-all" href="#/busca?q=${encodeURIComponent(q)}">Ver todos os resultados para “${e(q)}”</a>` : `<p class="sugg-none">Nada com “${e(q)}”. Tente outra palavra.</p>`;
      box.hidden = false;
    };
    inp.addEventListener('input', paint);
    inp.addEventListener('focus', paint);
    inp.addEventListener('keydown', (ev) => {
      const opts = $$('a', box); if (box.hidden || !opts.length) return;
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); sel = (sel + (ev.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length; opts.forEach((o, i) => o.classList.toggle('on', i === sel)); inp.setAttribute('aria-activedescendant', opts[sel].id || ''); }
      if (ev.key === 'Enter' && sel >= 0) { ev.preventDefault(); location.hash = opts[sel].getAttribute('href'); box.hidden = true; inp.blur(); }
    });
    document.addEventListener('click', (ev) => { if (!f.contains(ev.target)) box.hidden = true; });
    box.addEventListener('click', () => { box.hidden = true; });
    f.addEventListener('submit', (ev) => { ev.preventDefault(); box.hidden = true; location.hash = `#/busca?q=${encodeURIComponent(inp.value.trim())}`; });
  }

  /* ---------------- páginas ---------------- */
  const main = () => $('#main');
  const qsParse = (s) => Object.fromEntries(new URLSearchParams(s || ''));
  function pageBusca(q) {
    const opts = { cat: q.cat, max: q.max ? +q.max : 0, cor: q.cor, ord: q.ord, promo: q.promo };
    const rs = search(q.q || '', opts);
    const colors = [...new Map(S.products.flatMap((p) => p.colors || []).map((c) => [c.name, c])).values()];
    const link = (patch) => '#/busca?' + new URLSearchParams(Object.entries({ ...q, ...patch }).filter(([, v]) => v !== '' && v != null)).toString();
    const title = q.q ? `Resultados para “${e(q.q)}”` : q.promo ? 'Ofertas' : q.cat ? e(catName(q.cat)) : 'Todos os produtos';
    const maxP = Math.ceil(Math.max(...S.products.map((p) => p.price)) / 50) * 50;
    main().innerHTML = `<section class="wrap list"><nav class="crumbs" aria-label="Você está em"><a href="#/">Início</a> / <span>${title}</span></nav>
      <div class="list-hd"><h1>${title}</h1><p class="muted">${rs.length} ${rs.length === 1 ? 'produto' : 'produtos'}</p>
      <label class="sort">Ordenar <select data-ord><option value="rel">Relevância</option><option value="menor">Menor preço</option><option value="maior">Maior preço</option><option value="desconto">Maior desconto</option></select></label>
      <button class="btn btn-ghost filt-btn" type="button" data-filt aria-expanded="false">Filtrar</button></div>
      <div class="list-b"><aside class="filters" aria-label="Filtros">
        <h2>Categoria</h2><div class="chips"><a href="${link({ cat: '' })}" ${!q.cat ? 'aria-current="true"' : ''}>Todas</a>${S.cats.map((c) => `<a href="${link({ cat: c.id })}" ${q.cat === c.id ? 'aria-current="true"' : ''}>${e(c.name)}</a>`).join('')}</div>
        <h2><label for="fmax">Preço até <output id="fmax-o">${q.max ? brl(+q.max) : brl(maxP)}</output></label></h2><input id="fmax" type="range" min="20" max="${maxP}" step="10" value="${q.max || maxP}" data-max>
        ${colors.length ? `<h2>Cor</h2><div class="swatches">${colors.map((c) => `<a href="${link({ cor: q.cor === c.name ? '' : c.name })}" title="${e(c.name)}" aria-label="${e(c.name)}" ${q.cor === c.name ? 'aria-current="true"' : ''}><i style="background:${e(c.hex)}"></i></a>`).join('')}</div>` : ''}
        <h2>Mais</h2><a class="chk" href="${link({ promo: q.promo ? '' : '1' })}" ${q.promo ? 'aria-current="true"' : ''}>Só ofertas</a>
        ${Object.keys(q).length ? `<a class="link" href="#/busca">Limpar filtros</a>` : ''}
      </aside><div class="list-r">${rs.length ? grid(rs) : `<div class="empty"><p>Não achamos nada com esses filtros.</p><p class="muted">Tente outra palavra ou veja os mais procurados:</p>${grid(S.products.slice().sort((a, b) => (b.rank || 0) - (a.rank || 0)).slice(0, 4))}</div>`}</div></div></section>`;
    $('[data-ord]').value = q.ord || 'rel';
    $('[data-ord]').onchange = (ev) => { location.hash = link({ ord: ev.target.value }); };
    const r = $('[data-max]'); r.oninput = () => { $('#fmax-o').textContent = brl(+r.value); }; r.onchange = () => { location.hash = link({ max: r.value >= maxP ? '' : r.value }); };
    $('[data-filt]').onclick = (ev) => { const o = document.body.classList.toggle('filt-open'); ev.target.setAttribute('aria-expanded', o); };
    if (q.q) $('#q').value = q.q;
  }
  function pageProduto(slug) {
    const p = bySlug[slug];
    if (!p) return page404();
    const n = installments(p.price);
    const rel = S.products.filter((x) => x.cat === p.cat && x.id !== p.id).slice(0, 4);
    main().innerHTML = `<section class="wrap pdp"><nav class="crumbs" aria-label="Você está em"><a href="#/">Início</a> / <a href="#/busca?cat=${e(p.cat)}">${e(catName(p.cat))}</a> / <span>${e(p.name)}</span></nav>
      <div class="pdp-g"><div class="pdp-img" data-zoom>${img(p)}${pct(p) ? `<span class="tag tag-off">-${pct(p)}%</span>` : ''}</div>
      <div class="pdp-i"><p class="pdp-cat">${e(catName(p.cat))}</p><h1>${e(p.name)}</h1>
        <p class="pdp-price">${p.old ? `<s>${brl(p.old)}</s>` : ''}<b>${brl(p.price)}</b></p>
        <p class="pdp-pix"><b>${brl(pixPrice(p.price))}</b> no Pix (${Math.round(S.pixDiscount * 100)}% off) · ou ${n}x de ${brl(p.price / n)} sem juros</p>
        <form class="buy" data-buy novalidate>
          ${p.colors ? `<fieldset><legend>Cor: <span data-colname>${e(p.colors[0].name)}</span></legend><div class="swatches">${p.colors.map((c, i) => `<label><input type="radio" name="color" value="${e(c.name)}" ${i ? '' : 'checked'}><i style="background:${e(c.hex)}" title="${e(c.name)}"></i><span class="sr">${e(c.name)}</span></label>`).join('')}</div></fieldset>` : ''}
          ${p.opts ? `<fieldset><legend>${e(p.opts.label)}</legend><div class="opts">${p.opts.values.map((v) => `<label><input type="radio" name="opt" value="${e(v)}"><span>${e(v)}</span></label>`).join('')}</div><p class="err" data-opterr hidden>Escolha ${e(p.opts.label.toLowerCase())}.</p>${p.opts.guide ? `<button type="button" class="link" data-guide>Guia de medidas</button>` : ''}</fieldset>` : ''}
          <div class="buy-row"><div class="qty"><button type="button" data-step="-1" aria-label="Diminuir">−</button><input name="qty" type="number" min="1" max="${p.stock}" value="1" aria-label="Quantidade"><button type="button" data-step="1" aria-label="Aumentar">+</button></div>
          <button class="btn btn-full" type="submit">Adicionar à sacola</button></div>
          <button class="btn btn-ghost btn-full" type="button" data-buynow>Comprar agora</button>
          <p class="stock ${p.stock <= 5 ? 'low' : ''}">${p.stock <= 5 ? `Últimas ${p.stock} unidades` : 'Em estoque, envio em 1 dia útil'}</p>
        </form>
        ${freteBox(() => (p.weight || 300), () => p.price, 'pfr')}
        <div class="pdp-d"><h2>Detalhes</h2><p>${e(p.desc)}</p>${p.details ? `<ul>${p.details.map((d) => `<li>${e(d)}</li>`).join('')}</ul>` : ''}</div>
        <button type="button" class="ask" data-open-chat>${ICON.chat} Dúvida sobre este produto? Fale com a gente</button>
      </div></div>
      ${rel.length ? `<div class="rel"><h2>Combina com</h2>${grid(rel)}</div>` : ''}</section>`;
    const f = $('[data-buy]');
    const qty = $('input[name=qty]', f);
    $$('[data-step]', f).forEach((b) => (b.onclick = () => { qty.value = Math.max(1, Math.min(p.stock, (+qty.value || 1) + +b.dataset.step)); }));
    $$('input[name=color]', f).forEach((r) => (r.onchange = () => { $('[data-colname]').textContent = r.value; }));
    const pick = () => {
      const opt = (f.querySelector('input[name=opt]:checked') || {}).value || '';
      if (p.opts && !opt) { $('[data-opterr]').hidden = false; $('.opts input').focus(); return null; }
      return { opt, color: (f.querySelector('input[name=color]:checked') || {}).value || '' };
    };
    f.onsubmit = (ev) => { ev.preventDefault(); const s = pick(); if (s) addToCart(p.id, +qty.value || 1, s.opt, s.color); };
    $('[data-buynow]').onclick = () => { const s = pick(); if (s) { addToCart(p.id, +qty.value || 1, s.opt, s.color); location.hash = '#/checkout'; } };
    $$('.opts input', f).forEach((r) => (r.onchange = () => { $('[data-opterr]').hidden = true; }));
    const g = $('[data-guide]'); if (g) g.onclick = () => { chat.open(); chat.handle('guia de medidas'); };
    const z = $('[data-zoom]'); const zi = $('img', z);
    z.onmousemove = (ev) => { const r = z.getBoundingClientRect(); zi.style.transformOrigin = `${((ev.clientX - r.left) / r.width) * 100}% ${((ev.clientY - r.top) / r.height) * 100}%`; zi.style.transform = 'scale(1.8)'; };
    z.onmouseleave = () => { zi.style.transform = ''; };
    bindFrete(main(), () => (p.weight || 300) * (+qty.value || 1), () => p.price * (+qty.value || 1));
    document.title = `${p.name} · ${S.name}`;
  }
  function pageCarrinho() {
    main().innerHTML = `<section class="wrap cartp"><h1>Sacola</h1>${cart.length ? `<div class="cartp-g"><div>${freeBar()}${cartLines()}</div><aside class="sumbox"><p class="sum"><span>Subtotal</span><b>${brl(subtotal())}</b></p><p class="muted">${brl(pixPrice(subtotal()))} no Pix</p>${freteBox(weight, subtotal, 'cfr')}<a class="btn btn-full" href="#/checkout">Fechar pedido</a><a class="link center" href="#/busca">Continuar comprando</a></aside></div>` : cartLines()}</section>`;
    bindFrete(main(), weight, subtotal);
  }

  /* ---------- checkout ---------- */
  let ck = load('ck', { email: '', name: '', cpf: '', phone: '', cep: '', street: '', num: '', comp: '', district: '', city: '', uf: '', ship: '', pay: 'pix', coupon: '', inst: 1 });
  let shipOpts = [];
  const COUPONS = { BEMVINDO10: { pct: 0.1, label: '10% na primeira compra' }, FRETEJF: { freeLocal: true, label: 'Frete grátis em ' + S.city } };
  function totals() {
    const sub = subtotal();
    const cp = COUPONS[(ck.coupon || '').toUpperCase()];
    const disc = cp && cp.pct ? Math.round(sub * cp.pct * 100) / 100 : 0;
    const so = shipOpts.find((o) => o.id === ck.ship);
    let ship = so ? so.price : 0;
    if (cp && cp.freeLocal && so && norm(ck.city) === norm(S.city)) ship = 0;
    const base = sub - disc;
    const pixOff = ck.pay === 'pix' ? Math.round(base * S.pixDiscount * 100) / 100 : 0;
    return { sub, disc, ship, pixOff, total: Math.round((base - pixOff + ship) * 100) / 100, so, cp };
  }
  function cpfOk(c) {
    const d = digits(c); if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
    const dv = (n) => { let s = 0; for (let i = 0; i < n; i++) s += +d[i] * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
    return dv(9) === +d[9] && dv(10) === +d[10];
  }
  const luhn = (n) => { const d = digits(n); let s = 0; for (let i = 0; i < d.length; i++) { let x = +d[d.length - 1 - i]; if (i % 2) { x *= 2; if (x > 9) x -= 9; } s += x; } return d.length >= 13 && s % 10 === 0; };
  const brand = (n) => { const d = digits(n); if (/^(4011|4312|4389|4514|4576|5041|5066|5067|509|6277|6362|6363|650|6516|6550)/.test(d)) return 'Elo'; if (/^3[47]/.test(d)) return 'Amex'; if (/^4/.test(d)) return 'Visa'; if (/^(5[1-5]|2[2-7])/.test(d)) return 'Mastercard'; if (/^(606282|3841)/.test(d)) return 'Hipercard'; return ''; };
  const field = (id, label, attrs = '', val = '') => `<div class="fld"><label for="ck-${id}">${label}</label><input id="ck-${id}" name="${id}" value="${e(val ?? ck[id])}" ${attrs}><p class="err" id="ck-${id}-e" hidden></p></div>`;
  function pageCheckout() {
    if (!cart.length) { main().innerHTML = `<section class="wrap ck"><h1>Fechar pedido</h1>${cartLines()}</section>`; return; }
    main().innerHTML = `<section class="wrap ck"><h1>Fechar pedido</h1><p class="ck-safe">Ambiente seguro · seus dados são criptografados</p>
      <form class="ck-g" data-ck novalidate><div class="ck-f">
        <fieldset class="ck-s"><legend><span>1</span> Seus dados</legend>
          ${field('email', 'E-mail', 'type="email" autocomplete="email" required')}
          ${field('name', 'Nome completo', 'autocomplete="name" required')}
          <div class="fld2">${field('cpf', 'CPF', 'inputmode="numeric" maxlength="14" required')}${field('phone', 'Celular (WhatsApp)', 'type="tel" inputmode="tel" autocomplete="tel" maxlength="15" required')}</div>
        </fieldset>
        <fieldset class="ck-s"><legend><span>2</span> Entrega</legend>
          <div class="fld2">${field('cep', 'CEP', 'inputmode="numeric" autocomplete="postal-code" maxlength="9" required')}<p class="ck-cepmsg muted" aria-live="polite"></p></div>
          <div class="addr" ${ck.city ? '' : 'hidden'}>
            ${field('street', 'Rua', 'autocomplete="address-line1" required')}
            <div class="fld3">${field('num', 'Número', 'inputmode="numeric" required')}${field('comp', 'Complemento (opcional)', 'autocomplete="address-line2"')}${field('district', 'Bairro', 'required')}</div>
            <div class="fld2">${field('city', 'Cidade', 'autocomplete="address-level2" required')}<p class="ck-city"></p></div>
            <div class="ship" role="radiogroup" aria-label="Forma de entrega"></div><p class="err" id="ck-ship-e" hidden></p>
          </div>
        </fieldset>
        <fieldset class="ck-s"><legend><span>3</span> Pagamento</legend>
          <div class="pay" role="radiogroup" aria-label="Forma de pagamento">
            <label><input type="radio" name="pay" value="pix" ${ck.pay === 'pix' ? 'checked' : ''}><span><b>Pix</b><small>${Math.round(S.pixDiscount * 100)}% de desconto · aprovação na hora</small></span></label>
            <label><input type="radio" name="pay" value="cartao" ${ck.pay === 'cartao' ? 'checked' : ''}><span><b>Cartão de crédito</b><small>Até ${S.maxInstallments}x sem juros</small></span></label>
            <label><input type="radio" name="pay" value="boleto" ${ck.pay === 'boleto' ? 'checked' : ''}><span><b>Boleto</b><small>Vence em 3 dias úteis</small></span></label>
          </div>
          <div class="cardf" ${ck.pay === 'cartao' ? '' : 'hidden'}>
            <div class="fld"><label for="ck-cn">Número do cartão <span class="brand" data-brand></span></label><input id="ck-cn" name="cn" inputmode="numeric" autocomplete="cc-number" maxlength="23" placeholder="0000 0000 0000 0000"><p class="err" id="ck-cn-e" hidden></p></div>
            ${field('ch', 'Nome impresso no cartão', 'autocomplete="cc-name"', '')}
            <div class="fld3">${field('cx', 'Validade', 'inputmode="numeric" autocomplete="cc-exp" placeholder="MM/AA" maxlength="5"', '')}${field('cv', 'CVV', 'inputmode="numeric" autocomplete="cc-csc" maxlength="4"', '')}<div class="fld"><label for="ck-inst">Parcelas</label><select id="ck-inst" name="inst"></select></div></div>
            <p class="muted small">Demonstração: use 4111 1111 1111 1111 para aprovar ou final 0002 para ver um cartão recusado.</p>
          </div>
        </fieldset>
      </div>
      <aside class="sumbox ck-sum"><h2>Resumo</h2><div data-sum></div>
        <div class="coupon"><label for="ck-coupon">Cupom</label><div class="frete-row"><input id="ck-coupon" name="coupon" value="${e(ck.coupon)}" placeholder="Ex.: BEMVINDO10"><button class="btn btn-ghost" type="button" data-coupon>Aplicar</button></div><p class="coupon-m" aria-live="polite"></p></div>
        <button class="btn btn-full" type="submit" data-place>Finalizar compra</button><p class="err" data-ck-err hidden></p></aside></form></section>`;
    const f = $('[data-ck]');
    const set = (k, v) => { ck[k] = v; save('ck', ck); };
    const masks = { cpf: (v) => digits(v).slice(0, 11).replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2'), phone: (v) => { const d = digits(v).slice(0, 11); return d.length > 6 ? `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}` : d.length > 2 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : d; }, cep: cepMask, cn: (v) => digits(v).slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 '), cx: (v) => { const d = digits(v).slice(0, 4); return d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d; } };
    $$('input', f).forEach((i) => i.addEventListener('input', () => {
      if (masks[i.name]) i.value = masks[i.name](i.value);
      if (['email', 'name', 'cpf', 'phone', 'street', 'num', 'comp', 'district', 'city'].includes(i.name)) set(i.name, i.value);
      if (i.name === 'city' && shipOpts.length) { shipOpts = quote({ uf: ck.uf, city: ck.city }, weight(), subtotal()); if (!shipOpts.find((o) => o.id === ck.ship)) set('ship', shipOpts[0].id); paintShip(); paintSummary(); }
      const er = $(`#ck-${i.name}-e`); if (er) { er.hidden = true; i.removeAttribute('aria-invalid'); }
      if (i.name === 'cn') $('[data-brand]').textContent = brand(i.value);
    }));
    const cepIn = $('#ck-cep');
    const doCep = async () => {
      const msg = $('.ck-cepmsg');
      if (digits(cepIn.value).length !== 8) return;
      msg.textContent = 'Buscando endereço…';
      try {
        const a = await lookupCep(cepIn.value);
        set('cep', a.cep); set('city', a.city); set('uf', a.uf);
        if (a.street) { $('#ck-street').value = a.street; set('street', a.street); }
        if (a.district) { $('#ck-district').value = a.district; set('district', a.district); }
        msg.textContent = '';
        $('.addr').hidden = false;
        $('#ck-city').value = a.city; $('.ck-city').textContent = `Estado: ${a.uf}`;
        shipOpts = quote(a, weight(), subtotal());
        if (!shipOpts.find((o) => o.id === ck.ship)) set('ship', shipOpts[0].id);
        paintShip(); paintSummary();
        (a.city ? $('#ck-street') : $('#ck-city')).focus();
      } catch (err) { msg.textContent = err.message; }
    };
    cepIn.addEventListener('input', () => { if (digits(cepIn.value).length === 8) doCep(); });
    if (digits(ck.cep).length === 8) { cepIn.value = cepMask(ck.cep); doCep(); }
    function paintShip() {
      $('.ship').innerHTML = shipOpts.map((o) => `<label><input type="radio" name="ship" value="${o.id}" ${o.id === ck.ship ? 'checked' : ''}><span><b>${e(o.name)}</b><small>${e(o.days)}</small></span><em>${o.price ? brl(o.price) : 'Grátis'}</em></label>`).join('');
      $$('.ship input').forEach((r) => (r.onchange = () => { set('ship', r.value); $('#ck-ship-e').hidden = true; paintSummary(); }));
    }
    $$('.pay input').forEach((r) => (r.onchange = () => { set('pay', r.value); $('.cardf').hidden = r.value !== 'cartao'; paintSummary(); }));
    $('#ck-inst').onchange = (ev) => set('inst', +ev.target.value);
    const applyCoupon = () => {
      const v = $('#ck-coupon').value.trim().toUpperCase(); const m = $('.coupon-m');
      if (!v) { set('coupon', ''); m.textContent = ''; paintSummary(); return; }
      if (COUPONS[v]) { set('coupon', v); m.textContent = `Cupom aplicado: ${COUPONS[v].label}`; m.className = 'coupon-m ok'; }
      else { set('coupon', ''); m.textContent = 'Esse cupom não existe ou expirou.'; m.className = 'coupon-m err'; }
      paintSummary();
    };
    $('[data-coupon]').onclick = applyCoupon;
    $('#ck-coupon').onkeydown = (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); applyCoupon(); } };
    if (ck.coupon) applyCoupon();
    paintSummary();
    f.onsubmit = (ev) => { ev.preventDefault(); placeOrder(f); };
  }
  function paintSummary() {
    const box = $('[data-sum]'); if (!box) return;
    const t = totals();
    box.innerHTML = `${cartLines(false)}<dl class="tot"><dt>Subtotal</dt><dd>${brl(t.sub)}</dd>${t.disc ? `<dt>Cupom</dt><dd>− ${brl(t.disc)}</dd>` : ''}${t.pixOff ? `<dt>Desconto Pix</dt><dd>− ${brl(t.pixOff)}</dd>` : ''}<dt>Frete</dt><dd>${t.so ? (t.ship ? brl(t.ship) : 'Grátis') : 'Informe o CEP'}</dd><dt class="tot-t">Total</dt><dd class="tot-t">${brl(t.total)}</dd></dl>`;
    const sel = $('#ck-inst');
    if (sel) { const n = installments(t.total); sel.innerHTML = Array.from({ length: n }, (_, i) => `<option value="${i + 1}" ${ck.inst === i + 1 ? 'selected' : ''}>${i + 1}x de ${brl(t.total / (i + 1))} sem juros</option>`).join(''); }
  }
  function placeOrder(f) {
    const errs = [];
    const bad = (id, msg) => { const i = $(`#ck-${id}`); const er = $(`#ck-${id}-e`); if (er) { er.textContent = msg; er.hidden = false; } if (i) i.setAttribute('aria-invalid', 'true'); errs.push(i || er); };
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(ck.email)) bad('email', 'Confira o e-mail.');
    if (ck.name.trim().split(/\s+/).length < 2) bad('name', 'Escreva nome e sobrenome.');
    if (!cpfOk(ck.cpf)) bad('cpf', 'CPF inválido.');
    if (digits(ck.phone).length < 10) bad('phone', 'Celular com DDD.');
    if (digits(ck.cep).length !== 8 || !ck.uf) bad('cep', 'Informe um CEP válido.');
    else {
      if (!ck.city.trim()) bad('city', 'Informe a cidade.');
      if (!ck.street.trim()) bad('street', 'Informe a rua.');
      if (!ck.num.trim()) bad('num', 'Informe o número (ou s/n).');
      if (!ck.district.trim()) bad('district', 'Informe o bairro.');
      if (!ck.ship) bad('ship', 'Escolha a entrega.');
    }
    if (ck.pay === 'cartao') {
      const cn = $('#ck-cn').value; const cx = $('#ck-cx').value;
      if (!luhn(cn)) bad('cn', 'Número de cartão inválido.');
      if ($('#ck-ch').value.trim().length < 3) bad('ch', 'Nome como está no cartão.');
      const [mm, aa] = cx.split('/').map(Number); const now = new Date();
      if (!mm || mm > 12 || !aa || (2000 + aa < now.getFullYear()) || (2000 + aa === now.getFullYear() && mm < now.getMonth() + 1)) bad('cx', 'Validade inválida.');
      if (digits($('#ck-cv').value).length < 3) bad('cv', 'CVV inválido.');
    }
    const gerr = $('[data-ck-err]');
    if (errs.length) { gerr.textContent = 'Confira os campos marcados.'; gerr.hidden = false; errs[0].focus(); return; }
    gerr.hidden = true;
    const btn = $('[data-place]'); btn.disabled = true; btn.textContent = 'Processando…';
    setTimeout(() => {
      const t = totals();
      if (ck.pay === 'cartao' && digits($('#ck-cn').value).endsWith('0002')) {
        btn.disabled = false; btn.textContent = 'Finalizar compra';
        gerr.textContent = 'O banco recusou este cartão. Tente outro cartão ou pague com Pix.'; gerr.hidden = false; return;
      }
      const os = orders();
      const n = Math.max(1038, ...os.map((o) => o.n)) + 1;
      const o = { n, at: Date.now(), name: ck.name, email: ck.email, phone: ck.phone, city: ck.city, uf: ck.uf, addr: `${ck.street}, ${ck.num}${ck.comp ? ' - ' + ck.comp : ''} · ${ck.district} · ${ck.city}/${ck.uf} · ${cepMask(ck.cep)}`,
        items: cart.map((l) => ({ id: l.id, name: byId[l.id].name, price: byId[l.id].price, qty: l.qty, opt: l.opt, color: l.color })), sub: t.sub, disc: t.disc, pixOff: t.pixOff, ship: t.ship, shipName: t.so.name, shipDays: t.so.days, total: t.total, pay: ck.pay, inst: ck.inst, step: ck.pay === 'cartao' ? 1 : 0, channel: 'Site', track: '' };
      os.unshift(o); saveOrders(os);
      cart = []; cartSave();
      location.hash = `#/pedido/${n}`;
    }, 900);
  }
  function pagePedido(n) {
    const raw = findOrder(n); if (!raw) return page404('Pedido não encontrado.');
    const o = withOvr(raw);
    const due = new Date(o.at + 3 * 864e5).toLocaleDateString('pt-BR');
    const payBox = o.step > 0 ? '' : o.pay === 'pix' ? (() => { const code = pixPayload(o.total, `PED${o.n}`); return `<div class="paybox"><h2>Pague com Pix para confirmar</h2><div class="pix-g"><div class="qr" aria-label="QR Code Pix">${qrSvg(code)}</div><div><p>Abra o app do banco, escolha <b>Pix › Ler QR Code</b> ou copie o código:</p><textarea readonly rows="3" aria-label="Pix copia e cola">${e(code)}</textarea><button class="btn" type="button" data-copy>Copiar código Pix</button><p class="muted small">Valor ${brl(o.total)} · expira em 30 minutos. Pix de demonstração: não pague.</p><button class="btn btn-ghost" type="button" data-simpay>Simular pagamento aprovado</button></div></div></div>`; })()
      : `<div class="paybox"><h2>Boleto gerado</h2><p>Linha digitável:</p><textarea readonly rows="2" aria-label="Linha digitável">34191.79001 01043.510047 91020.150008 8 ${String(Math.round(o.total * 100)).padStart(10, '0')}</textarea><p class="muted small">Vence em ${due}. A compensação leva até 2 dias úteis. Boleto de demonstração: não pague.</p><button class="btn btn-ghost" type="button" data-simpay>Simular pagamento aprovado</button></div>`;
    main().innerHTML = `<section class="wrap ped"><p class="ped-ok">${o.step > 0 ? 'Pagamento aprovado' : 'Pedido recebido'}</p><h1>Pedido #${o.n}</h1><p class="muted">${o.email ? `Enviamos os detalhes para ${e(o.email)} e avisamos cada etapa no WhatsApp.` : ''}</p>
      ${payBox}
      <ol class="steps">${STEPS.map((s, i) => `<li class="${i <= o.step ? 'done' : ''} ${i === o.step ? 'now' : ''}"><span>${e(s)}</span>${i === 3 && o.track ? `<small>Código ${e(o.track)}</small>` : ''}</li>`).join('')}</ol>
      <div class="ped-g"><div><h2>Itens</h2><ul class="lines">${o.items.map((it) => { const p = byId[it.id]; return `<li class="line">${p ? img(p) : ''}<div><span class="line-n">${e(it.name)}</span><small>${e([it.opt, it.color].filter(Boolean).join(' · '))} · ${it.qty} un.</small></div><div class="line-r"><b>${brl(it.price * it.qty)}</b></div></li>`; }).join('')}</ul></div>
      <aside class="sumbox"><dl class="tot"><dt>Subtotal</dt><dd>${brl(o.sub)}</dd>${o.disc ? `<dt>Cupom</dt><dd>− ${brl(o.disc)}</dd>` : ''}${o.pixOff ? `<dt>Desconto Pix</dt><dd>− ${brl(o.pixOff)}</dd>` : ''}<dt>Frete</dt><dd>${o.ship ? brl(o.ship) : 'Grátis'}</dd><dt class="tot-t">Total</dt><dd class="tot-t">${brl(o.total)}</dd></dl>
      <p><b>Pagamento:</b> ${o.pay === 'pix' ? 'Pix' : o.pay === 'cartao' ? `Cartão em ${o.inst || 1}x` : 'Boleto'}</p>${o.addr ? `<p><b>Entrega:</b> ${e(o.shipName || '')} (${e(o.shipDays || '')})<br>${e(o.addr)}</p>` : ''}</aside></div>
      <p><a class="btn btn-ghost" href="#/">Voltar à loja</a></p></section>`;
    const c = $('[data-copy]'); if (c) c.onclick = async () => { const ta = $('.paybox textarea'); try { await navigator.clipboard.writeText(ta.value); } catch { ta.select(); document.execCommand('copy'); } c.textContent = 'Código copiado'; };
    const sp = $('[data-simpay]'); if (sp) sp.onclick = () => { setStep(o.n, 1); route(); toast('Pagamento confirmado'); };
  }
  function pageRastreio(q) {
    const mine = orders();
    main().innerHTML = `<section class="wrap narrow"><h1>Rastrear pedido</h1><form class="frete" data-track novalidate><label for="tr-n">Número do pedido</label><div class="frete-row"><input id="tr-n" inputmode="numeric" placeholder="Ex.: 1035" value="${e(q.n || '')}"><button class="btn" type="submit">Rastrear</button></div><p class="err" hidden></p></form>
      ${mine.length ? `<h2>Seus pedidos neste aparelho</h2><ul class="mylist">${mine.map((o) => `<li><a href="#/pedido/${o.n}">#${o.n}</a> · ${new Date(o.at).toLocaleDateString('pt-BR')} · ${brl(o.total)} · ${e(STEPS[withOvr(o).step])}</li>`).join('')}</ul>` : '<p class="muted">Dica: os pedidos de exemplo vão de #1001 a #1038.</p>'}</section>`;
    $('[data-track]').onsubmit = (ev) => { ev.preventDefault(); const n = $('#tr-n').value; if (findOrder(n)) location.hash = `#/pedido/${digits(n)}`; else { const er = $('[data-track] .err'); er.textContent = 'Não achamos esse número. Confira no e-mail de confirmação.'; er.hidden = false; } };
  }
  function pageInfo(slug) {
    const pages = {
      trocas: ['Trocas e devoluções', `<p>Você tem <b>7 dias corridos</b> a partir do recebimento para desistir da compra, sem precisar explicar o motivo (Código de Defesa do Consumidor, art. 49). Devolvemos o valor integral, frete incluso.</p><p>Para trocar tamanho ou cor, são <b>30 dias</b>. A primeira troca é por nossa conta.</p><p>Como pedir: fale com o assistente da loja ou responda o e-mail do pedido. Mandamos um código de postagem dos Correios.</p>`],
      envio: ['Envio e prazos', `<p>Enviamos de ${e(S.city)}/${e(S.uf)} em até 1 dia útil depois do pagamento aprovado.</p><ul><li>${e(S.city)}: retirada na loja grátis ou entrega expressa no mesmo dia.</li><li>Brasil: Correios PAC, SEDEX ou Jadlog. Prazo e valor aparecem quando você digita o CEP.</li><li>Frete grátis acima de ${brl(S.freeShippingFrom)} ${e(S.freeShippingWhere)}.</li></ul><p>Você recebe o código de rastreio por e-mail e WhatsApp.</p>`],
      pagamento: ['Formas de pagamento', `<ul><li><b>Pix</b>: ${Math.round(S.pixDiscount * 100)}% de desconto, aprovação na hora.</li><li><b>Cartão de crédito</b>: Visa, Mastercard, Elo, Amex e Hipercard, em até ${S.maxInstallments}x sem juros (parcela mínima ${brl(S.minInstallment)}).</li><li><b>Boleto</b>: vence em 3 dias úteis.</li></ul><p>Não guardamos o número do seu cartão: o pagamento é processado pela operadora.</p>`],
      privacidade: ['Privacidade', `<p>Usamos seus dados só para entregar o pedido, emitir a nota e falar com você sobre ele. Não vendemos nem repassamos para terceiros, além da transportadora e da operadora de pagamento.</p><p>Você pode pedir para ver, corrigir ou apagar seus dados quando quiser (LGPD). É só falar com a gente.</p>`],
      sobre: ['Sobre nós', `<p>${e(S.about)}</p><p>${e(S.story || '')}</p><p><b>Retirada:</b> ${e(S.pickup)}, ${e(S.city)}/${e(S.uf)}.</p>`],
    };
    const pg = pages[slug]; if (!pg) return page404();
    main().innerHTML = `<section class="wrap narrow info"><nav class="crumbs"><a href="#/">Início</a> / <span>${pg[0]}</span></nav><h1>${pg[0]}</h1>${pg[1]}</section>`;
  }
  function page404(msg) { main().innerHTML = `<section class="wrap narrow"><h1>${e(msg || 'Página não encontrada')}</h1><p><a class="btn" href="#/">Voltar ao início</a></p></section>`; }

  /* ---------- painel do lojista ---------- */
  function pagePainel(q) {
    const os = allOrders();
    const d30 = os.filter((o) => Date.now() - o.at < 30 * 864e5);
    const fat = d30.reduce((a, o) => a + o.total, 0);
    const F = S.fees;
    const shopee = (v) => v < 80 ? v * 0.2 + 4.5 : v < 100 ? v * 0.14 + 16 : v < 200 ? v * 0.14 + 20 : v * 0.14 + 26;
    const mkt = d30.reduce((a, o) => a + o.items.reduce((s, it) => s + it.qty * shopee(it.price), 0), 0);
    const own = d30.reduce((a, o) => a + o.total * (o.pay === 'pix' ? F.pix : o.pay === 'boleto' ? 0 : F.card) + (o.pay === 'boleto' ? F.boleto : 0), 0);
    const tab = q.tab || 'pedidos';
    const stLabel = (s) => `<span class="st st${s}">${e(STEPS[s])}</span>`;
    const low = S.products.filter((p) => p.stock <= 5);
    const top = Object.entries(d30.flatMap((o) => o.items).reduce((m, it) => ((m[it.id] = (m[it.id] || 0) + it.qty), m), {})).sort((a, b) => b[1] - a[1]).slice(0, 5);
    main().innerHTML = `<section class="wrap adm"><div class="adm-hd"><h1>Painel da loja</h1><p class="muted">Visão do lojista · últimos 30 dias</p></div>
      <div class="kpis"><div><small>Faturamento</small><b>${brl(fat)}</b></div><div><small>Pedidos</small><b>${d30.length}</b></div><div><small>Ticket médio</small><b>${brl(fat / (d30.length || 1))}</b></div><div class="kpi-save"><small>Taxas que ficaram com você</small><b>${brl(mkt - own)}</b><em>${brl(mkt)} em marketplace × ${brl(own)} aqui</em></div></div>
      <nav class="tabs" aria-label="Seções do painel"><a href="#/painel?tab=pedidos" ${tab === 'pedidos' ? 'aria-current="page"' : ''}>Pedidos</a><a href="#/painel?tab=estoque" ${tab === 'estoque' ? 'aria-current="page"' : ''}>Estoque${low.length ? ` <span class="pill">${low.length}</span>` : ''}</a><a href="#/painel?tab=resumo" ${tab === 'resumo' ? 'aria-current="page"' : ''}>Resumo</a></nav>
      ${tab === 'pedidos' ? `<div class="tbl-w" tabindex="0"><table class="tbl"><thead><tr><th>Pedido</th><th>Data</th><th>Cliente</th><th>Destino</th><th>Pagamento</th><th>Total</th><th>Status</th></tr></thead><tbody>${os.slice(0, 40).map((o) => `<tr><td data-l="Pedido"><a href="#/pedido/${o.n}">#${o.n}</a>${o.seed ? '' : ' <span class="pill">novo</span>'}</td><td data-l="Data">${new Date(o.at).toLocaleDateString('pt-BR')}</td><td data-l="Cliente">${e(o.name)}<small>${e(o.channel)}</small></td><td data-l="Destino">${e(o.city)}/${e(o.uf)}</td><td data-l="Pagamento">${o.pay === 'pix' ? 'Pix' : o.pay === 'cartao' ? 'Cartão' : 'Boleto'}</td><td data-l="Total">${brl(o.total)}</td><td data-l="Status"><label class="sr" for="st${o.n}">Status do pedido ${o.n}</label><select id="st${o.n}" data-st="${o.n}">${STEPS.map((s, i) => `<option value="${i}" ${i === o.step ? 'selected' : ''}>${e(s)}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>` : ''}
      ${tab === 'estoque' ? `<div class="tbl-w" tabindex="0"><table class="tbl"><thead><tr><th>Produto</th><th>Categoria</th><th>Preço</th><th>Estoque</th></tr></thead><tbody>${S.products.slice().sort((a, b) => a.stock - b.stock).map((p) => `<tr><td data-l="Produto"><a href="#/p/${e(p.slug)}">${e(p.name)}</a></td><td data-l="Categoria">${e(catName(p.cat))}</td><td data-l="Preço">${brl(p.price)}</td><td data-l="Estoque">${p.stock <= 5 ? `<span class="st st0">${p.stock} · repor</span>` : p.stock}</td></tr>`).join('')}</tbody></table></div>` : ''}
      ${tab === 'resumo' ? `<div class="adm-g"><div class="sumbox"><h2>Mais vendidos</h2><ol>${top.map(([id, q]) => `<li>${e(byId[id].name)} · ${q} un.</li>`).join('')}</ol></div><div class="sumbox"><h2>Por status</h2><ul>${STEPS.map((s, i) => `<li>${stLabel(i)} ${d30.filter((o) => o.step === i).length}</li>`).join('')}</ul></div><div class="sumbox"><h2>Por canal</h2><ul>${['Site', 'WhatsApp'].map((c) => `<li>${c}: ${d30.filter((o) => o.channel === c).length} pedidos</li>`).join('')}</ul><p class="muted small">Pedidos fechados pelo assistente no WhatsApp entram aqui com o mesmo estoque.</p></div><div class="sumbox"><h2>Como a conta das taxas é feita</h2><p class="small">${e(F.note)}</p></div></div>` : ''}
      </section>`;
    $$('[data-st]').forEach((s) => (s.onchange = () => { setStep(+s.dataset.st, +s.value); toast(`Pedido #${s.dataset.st}: ${STEPS[+s.value]}. Cliente avisado no WhatsApp.`); }));
  }

  /* ---------------- assistente (chat) ---------------- */
  const chat = (() => {
    let st = sessionStorage.getItem(key('chat')) ? JSON.parse(sessionStorage.getItem(key('chat'))) : { msgs: [], wait: '' };
    const persist = () => sessionStorage.setItem(key('chat'), JSON.stringify(st));
    const QUICK = ['Rastrear pedido', 'Calcular frete', 'Trocas e devoluções', 'Formas de pagamento', 'Falar com atendente'];
    let el;
    function mount() {
      el = document.createElement('div'); el.className = 'bot';
      el.innerHTML = `<button class="bot-fab" type="button" aria-expanded="false" aria-controls="bot-p">${ICON.chat}<span>Assistente 24h</span></button>
        <section class="bot-p" id="bot-p" role="dialog" aria-label="Atendimento ${e(S.name)}" hidden><header class="bot-hd"><span class="bot-av" aria-hidden="true">${e(S.bot.name[0])}</span><div><b>${e(S.bot.name)}</b><small>Assistente 24h · responde na hora</small></div><button type="button" class="bot-x" aria-label="Fechar atendimento">✕</button></header>
        <div class="bot-log" aria-live="polite" tabindex="0"></div><div class="bot-q"></div>
        <form class="bot-f"><label class="sr" for="bot-in">Mensagem</label><input id="bot-in" autocomplete="off" placeholder="Pergunte ou procure um produto"><button type="submit" aria-label="Enviar">➤</button></form></section>`;
      document.body.append(el);
      $('.bot-fab', el).onclick = () => (el.classList.contains('on') ? close() : open());
      $('.bot-x', el).onclick = close;
      $('.bot-f', el).onsubmit = (ev) => { ev.preventDefault(); const i = $('#bot-in'); const v = i.value.trim(); if (!v) return; i.value = ''; handle(v); };
      el.addEventListener('click', (ev) => { const b = ev.target.closest('[data-qr]'); if (b) handle(b.dataset.qr); const a = ev.target.closest('[data-botadd]'); if (a) addToCart(a.dataset.botadd); });
      paint();
    }
    function open() { el.classList.add('on'); $('.bot-p', el).hidden = false; $('.bot-fab', el).setAttribute('aria-expanded', 'true'); if (!st.msgs.length) { say(`Oi! Eu sou ${S.bot.name}, assistente 24h da ${S.name}. Posso rastrear seu pedido, calcular frete, tirar dúvidas ou achar um produto pra você.`, QUICK); } setTimeout(() => $('#bot-in').focus(), 50); }
    function close() { if (!el) return; el.classList.remove('on'); $('.bot-p', el).hidden = true; $('.bot-fab', el).setAttribute('aria-expanded', 'false'); }
    function paint(typing) {
      const log = $('.bot-log', el);
      log.innerHTML = st.msgs.map((m) => `<div class="msg ${m.me ? 'me' : ''}">${m.html}</div>`).join('') + (typing ? '<div class="msg typing"><i></i><i></i><i></i></div>' : '');
      const last = [...st.msgs].reverse().find((m) => !m.me);
      $('.bot-q', el).innerHTML = (last && last.q ? last.q : []).map((q) => `<button type="button" data-qr="${e(q)}">${e(q)}</button>`).join('');
      log.scrollTop = log.scrollHeight;
    }
    function say(html, q) { st.msgs.push({ html, q }); persist(); paint(); }
    function botReply(html, q) { paint(true); setTimeout(() => say(html, q), 550); }
    const has = (t, re) => re.test(t);
    async function handle(text) {
      st.msgs.push({ me: true, html: e(text) }); persist(); paint();
      const t = norm(text); const d = digits(text);
      if (st.wait === 'cep' && d.length === 8) return frete(d);
      if (st.wait === 'pedido' && d.length >= 3 && d.length <= 6) return pedido(d);
      st.wait = '';
      if (has(t, /\b(oi|ola|bom dia|boa tarde|boa noite|eai|opa)\b/) && t.split(' ').length <= 3) return botReply('Oi! Como posso ajudar?', QUICK);
      if (has(t, /rastre|meu pedido|cade|chegou|onde esta|status/)) { if (d.length >= 3 && d.length <= 6) return pedido(d); st.wait = 'pedido'; persist(); return botReply('Me passa o número do pedido (está no e-mail de confirmação, ex.: 1035).'); }
      if (d.length === 8 || has(t, /frete|cep|prazo|entrega|envio|chega em/)) { if (d.length === 8) return frete(d); st.wait = 'cep'; persist(); return botReply('Qual o seu CEP? Calculo com os itens da sua sacola.'); }
      if (has(t, /troca|devol|arrepend|nao serviu|defeito|tamanho errado/)) return botReply(`Você tem 7 dias pra desistir sem custo e 30 dias pra trocar tamanho ou cor; a primeira troca é por nossa conta. Quer que eu abra a troca? <a href="#/info/trocas">Ver política completa</a>`, ['Abrir uma troca', 'Falar com atendente']);
      if (has(t, /abrir uma troca/)) { st.wait = 'pedido'; persist(); return botReply('Claro. Qual o número do pedido?'); }
      if (has(t, /pix|cartao|parcel|boleto|pagamento|pagar|juros/)) return botReply(`Pix com ${Math.round(S.pixDiscount * 100)}% de desconto, cartão em até ${S.maxInstallments}x sem juros ou boleto. <a href="#/info/pagamento">Detalhes</a>`, ['Tem cupom?', 'Calcular frete']);
      if (has(t, /cupom|desconto|promo|oferta/)) return botReply('Primeira compra? Use <b>BEMVINDO10</b> e ganhe 10% de desconto. As ofertas da semana estão <a href="#/busca?promo=1">aqui</a>.');
      if (has(t, /guia|medida|tamanho|veste|forma/)) return botReply(S.bot.sizes || 'As medidas de cada produto estão na página dele, em Detalhes. Se ficar em dúvida, me diga o produto que eu te ajudo.', ['Falar com atendente']);
      if (has(t, /atendente|humano|pessoa|whatsapp|falar com|ligar|telefone/)) return botReply('Pronto, passei esta conversa para a equipe da loja. A resposta chega no seu WhatsApp, com o histórico junto. Enquanto isso, sigo aqui 24h se precisar.');
      if (has(t, /retir|loja fisica|endereco|horario|onde fica/)) return botReply(`Retirada grátis em ${S.pickup}, ${S.city}. Seu pedido fica pronto em 2 horas depois do pagamento.`);
      if (has(t, /obrigad|valeu|brigad/)) return botReply('Por nada! Se precisar, é só chamar.');
      const rs = norm(text).split(/\s+/).some((w) => w.length > 1 && !STOP.has(w)) ? search(text).slice(0, 3) : [];
      if (rs.length) return botReply(`Achei ${rs.length === 1 ? 'isto' : 'estes'}:<div class="bot-cards">${rs.map((p) => `<div class="bot-card">${img(p)}<div><a href="#/p/${e(p.slug)}">${e(p.name)}</a><b>${brl(p.price)}</b>${p.opts || p.colors ? `<a class="bot-btn" href="#/p/${e(p.slug)}">Escolher</a>` : `<button type="button" class="bot-btn" data-botadd="${e(p.id)}">Pôr na sacola</button>`}</div></div>`).join('')}</div>`, ['Calcular frete', 'Formas de pagamento']);
      return botReply('Não entendi bem. Posso ajudar com estes assuntos, ou você pode falar com a equipe:', QUICK);
    }
    async function frete(cep) {
      st.wait = ''; persist();
      try {
        const a = await lookupCep(cep); save('cep', a.cep);
        const w = cart.length ? weight() : 500; const sub = cart.length ? subtotal() : 0;
        const qs = quote(a, w, sub);
        botReply(`Para ${e(a.city || 'seu CEP')}/${e(a.uf)}${cart.length ? ' com sua sacola' : ''}:<ul class="bot-fr">${qs.map((q) => `<li>${e(q.name)}: <b>${q.price ? brl(q.price) : 'grátis'}</b> · ${e(q.days)}</li>`).join('')}</ul>${sub < S.freeShippingFrom ? `<small>Frete grátis acima de ${brl(S.freeShippingFrom)} ${e(S.freeShippingWhere)}.</small>` : ''}`);
      } catch (err) { st.wait = 'cep'; persist(); botReply(e(err.message)); }
    }
    function pedido(n) {
      st.wait = ''; persist();
      const o0 = findOrder(n);
      if (!o0) return botReply(`Não achei o pedido #${e(n)}. Confere o número no e-mail de confirmação?`, ['Falar com atendente']);
      const o = withOvr(o0);
      botReply(`Pedido <b>#${o.n}</b>: <b>${e(STEPS[o.step])}</b>.${o.track ? ` Rastreio ${e(o.track)}.` : ''} <a href="#/pedido/${o.n}">Ver detalhes</a>`, o.step >= 4 ? ['Trocas e devoluções'] : []);
    }
    return { mount, open, close, handle };
  })();

  /* ---------------- roteador ---------------- */
  function route() {
    const h = location.hash.replace(/^#\/?/, '');
    const [path, qs] = h.split('?'); const parts = path.split('/'); const q = qsParse(qs);
    document.body.classList.remove('menu-open', 'filt-open');
    document.title = S.name + ' · ' + S.tagline;
    document.body.dataset.page = parts[0] || 'home';
    if (parts[0] !== 'busca') $('#q').value = '';
    if (!parts[0]) main().innerHTML = S.home(api);
    else if (parts[0] === 'busca') pageBusca(q);
    else if (parts[0] === 'p') pageProduto(parts[1]);
    else if (parts[0] === 'carrinho') pageCarrinho();
    else if (parts[0] === 'checkout') pageCheckout();
    else if (parts[0] === 'pedido') pagePedido(parts[1]);
    else if (parts[0] === 'rastreio') pageRastreio(q);
    else if (parts[0] === 'info') pageInfo(parts[1]);
    else if (parts[0] === 'painel') pagePainel(q);
    else page404();
    $$('[data-cats] a').forEach((a) => a.toggleAttribute('aria-current', a.getAttribute('href') === '#/' + h));
    if (!h.startsWith('busca') || !window.__keepScroll) window.scrollTo(0, 0);
    if (S.after) S.after(api, parts[0] || 'home');
  }
  const api = { S, e, brl, card, grid, img, search, pixPrice, installments, pct, catName, byId, bySlug, ICON, addToCart };
  window.LOJA = api;
  document.body.insertAdjacentHTML('afterbegin', header() + '<main id="main"></main>' + footer());
  bindSearch(); paintCartCount(); chat.mount();
  window.addEventListener('hashchange', route); route();
})();
