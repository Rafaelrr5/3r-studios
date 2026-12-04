/* Ladrilho: casa e cozinha, estilo mercado (denso, focado em oferta). Loja fictícia para demonstração. */
window.STORE = {
  id: 'ladrilho', name: 'Ladrilho', tagline: 'Casa, cozinha e organização',
  logo: '<span class="lg"><i aria-hidden="true"></i>ladrilho<small>casa &amp; cozinha</small></span>',
  city: 'Juiz de Fora', uf: 'MG', pickup: 'Av. Barão do Rio Branco, Centro',
  about: 'Utilidades para casa e cozinha escolhidas a dedo, com estoque próprio em Juiz de Fora e envio para todo o Brasil.',
  story: 'Somos uma empresa de família. Vendíamos só nos marketplaces; agora você compra direto da gente, mais barato.',
  searchHint: 'O que você procura para a sua casa?',
  promoBar: '',
  freeShippingFrom: 149, freeShippingZone: 3, freeShippingWhere: 'para Sul, Sudeste e Centro-Oeste',
  pixDiscount: 0.07, maxInstallments: 10, minInstallment: 20, cardInstallments: true,
  pixKey: 'pix-demo@example.com',
  bot: { name: 'Lia' },
  fees: { pix: 0.0099, card: 0.0498, boleto: 3.99, note: 'Comparação de cada item com a tabela da Shopee para CNPJ (vigente desde 01/10/2026: até R$ 79,99 = 20% + R$ 4,50; de R$ 80 a R$ 99,99 = 14% + R$ 16; de R$ 100 a R$ 199,99 = 14% + R$ 20; acima = 14% + R$ 26) contra o Mercado Pago na loja própria (Pix 0,99%, cartão 4,98% recebendo na hora, boleto R$ 3,99). O frete fica fora da conta.' },
  siblings: [{ id: 'linho', label: 'Editorial', href: '../linho-e-ipe/' }, { id: 'mel', label: 'Vibrante', href: '../mel-de-barro/' }, { id: 'ladrilho', label: 'Mercado', href: '../ladrilho/' }],
  cats: [{ id: 'cozinha', name: 'Cozinha' }, { id: 'mesa', name: 'Mesa e café' }, { id: 'banho', name: 'Cama e banho' }, { id: 'organizacao', name: 'Organização' }, { id: 'decoracao', name: 'Decoração' }],
  products: [],
};
(() => {
  const c = (name, hex) => [{ name, hex }];
  const P = [
    ['c1-1', 'Garrafa Térmica Inox 500 ml', 'cozinha', 89.9, 119.9, c('Inox', '#B8BCC2'), null, 34, 'Oferta do dia', 'Parede dupla a vácuo: café quente por 12 horas e água gelada por 24. Tampa rosqueável que não vaza.', ['Aço inox 304', '500 ml', 'Não vai à lava-louças'], 'garrafa termica inox agua cafe'],
    ['c1-2', 'Kit 3 Potes de Vidro com Tampa de Bambu', 'organizacao', 99.9, 139.9, c('Vidro', '#DDE6E8'), null, 21, 'Oferta do dia', 'Vidro borossilicato que vai ao forno e ao micro-ondas (sem a tampa). Tampa de bambu com vedação de silicone.', ['400, 640 e 1.040 ml', 'Vidro borossilicato'], 'pote vidro hermetico bambu marmita'],
    ['c1-3', 'Cafeteira Italiana 6 Xícaras', 'mesa', 119.9, 0, c('Alumínio', '#C7C9CC'), null, 15, '', 'Clássica moka de alumínio para fogão a gás e elétrico. Café encorpado em 5 minutos.', ['6 xícaras (300 ml)', 'Não serve para indução'], 'cafeteira italiana moka cafe'],
    ['c1-4', 'Tábua de Corte de Madeira', 'cozinha', 69.9, 0, c('Madeira', '#B5844F'), null, 26, '', 'Tábua de madeira maciça com alça, boa para cortar e para servir frios.', ['40 x 25 cm', 'Madeira teca'], 'tabua corte madeira churrasco'],
    ['c1-5', 'Luminária de Mesa com Cúpula de Linho', 'decoracao', 159.9, 0, c('Natural', '#D9C7A6'), null, 7, '', 'Base de cerâmica fosca e cúpula de linho. Luz quente e indireta.', ['Bivolt', 'Lâmpada E27 não inclusa', '38 cm de altura'], 'luminaria abajur mesa quarto'],
    ['c1-6', 'Jogo de Toalhas 3 Peças', 'banho', 129.9, 159.9, c('Cinza', '#8C9096'), null, 19, '', 'Toalha de banho, de rosto e de piso em algodão fio penteado, 500 g/m².', ['100% algodão', '3 peças'], 'toalha banho jogo algodao'],
    ['c1-7', 'Organizador de Gaveta em Bambu', 'organizacao', 79.9, 0, c('Bambu', '#C9A46B'), null, 4, '', 'Cinco divisórias para talheres e utensílios. Bambu tratado contra umidade.', ['35 x 25 cm'], 'organizador gaveta bambu talher'],
    ['c1-8', 'Manta de Tricô para Sofá', 'decoracao', 149.9, 189.9, c('Mostarda', '#C9962C'), null, 12, '', 'Tricô grosso com franjas. Aquece no sofá e deixa a sala mais acolhedora.', ['1,30 x 1,70 m', 'Acrílico'], 'manta sofa trico coberta'],
    ['c1-9', 'Caneca de Cerâmica Artesanal', 'mesa', 39.9, 0, c('Areia', '#E7E0D2'), null, 48, '', 'Cerâmica esmaltada à mão, cada uma sai um pouco diferente.', ['350 ml', 'Vai ao micro-ondas'], 'caneca ceramica cafe xicara'],
    ['c2-1', 'Jogo de 4 Copos de Vidro', 'mesa', 49.9, 0, c('Vidro', '#DDE6E8'), null, 40, '', 'Copos baixos de vidro grosso, empilháveis.', ['4 x 300 ml'], 'copo vidro jogo'],
    ['c2-2', 'Faqueiro Inox 16 Peças', 'mesa', 119.9, 149.9, c('Inox', '#B8BCC2'), null, 18, '', 'Garfos, facas, colheres e colheres de chá para 4 pessoas.', ['Aço inox', '16 peças'], 'faqueiro talher garfo faca colher inox'],
    ['c2-3', 'Frigideira de Ferro Fundido 24 cm', 'cozinha', 139.9, 0, c('Preto', '#2B2B2B'), null, 9, '', 'Ferro fundido pré-curado. Dura a vida toda e vai do fogão ao forno.', ['24 cm', 'Serve para indução'], 'frigideira panela ferro fundido'],
    ['c2-4', 'Kit Utensílios de Silicone 4 Peças', 'cozinha', 69.9, 0, c('Verde', '#8FA88A'), null, 31, '', 'Espátula, escumadeira, colher e concha que não riscam a panela.', ['Silicone até 230 °C'], 'utensilio silicone espatula concha cozinha'],
    ['c2-5', 'Cesto Organizador de Fibra', 'organizacao', 89.9, 0, c('Natural', '#B38B57'), null, 14, '', 'Fibra natural trançada com alças. Para mantas, brinquedos ou roupas.', ['38 x 28 x 22 cm'], 'cesto organizador fibra palha'],
    ['c2-6', 'Capa de Almofada de Linho', 'decoracao', 49.9, 0, c('Terracota', '#B4532A'), { label: 'Tamanho', values: ['45 x 45 cm', '50 x 50 cm'] }, 27, '', 'Linho misto com zíper invisível. Enchimento vendido à parte.', ['Linho com algodão'], 'almofada capa linho sofa'],
    ['c2-7', 'Jogo Americano de Fibra (2 un.)', 'mesa', 59.9, 0, c('Natural', '#B38B57'), null, 3, '', 'Redondo, de fibra natural trançada, 38 cm.', ['2 unidades'], 'jogo americano mesa fibra'],
    ['c2-8', 'Vaso de Cerâmica Fosco', 'decoracao', 79.9, 0, c('Branco', '#F2F0EC'), null, 16, '', 'Cerâmica com acabamento fosco. Para flores secas ou só para enfeitar.', ['25 cm de altura'], 'vaso ceramica decoracao flor'],
    ['c2-9', 'Porta-temperos com 6 Potes', 'cozinha', 99.9, 119.9, c('Bambu', '#C9A46B'), null, 11, '', 'Suporte de bambu com 6 potes de vidro e tampas herméticas.', ['6 potes de 100 ml'], 'tempero porta temperos pote cozinha'],
  ];
  STORE.products = P.map(([im, name, cat, price, old, colors, opts, stock, badge, desc, details, tags], i) => ({
    id: im, slug: name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    name, cat, price, old: old || null, img: `img/${im}.webp`, colors: null, color: colors, opts, stock, badge, desc, details, tags: tags.split(' '), weight: 900, rank: 20 - i,
  }));
})();
STORE.home = ({ grid, S, brl, e, pct }) => {
  const p = (s) => S.products.find((x) => x.id === s);
  const deals = S.products.filter((x) => x.old).sort((a, b) => pct(b) - pct(a));
  return `
  <section class="wrap c-top"><nav class="c-side" aria-label="Departamentos"><h2>Departamentos</h2>${S.cats.map((c) => `<a href="#/busca?cat=${c.id}">${e(c.name)}<span aria-hidden="true">›</span></a>`).join('')}<a href="#/busca?promo=1" class="c-side-promo">Ofertas da semana<span aria-hidden="true">›</span></a></nav>
    <a class="c-banner" href="#/busca?cat=cozinha"><img src="img/hero.webp" alt="Bancada de cozinha clara com canecas, potes de vidro e cafeteira italiana" width="1600" height="1067"><div><p class="c-kicker">Semana da cozinha</p><h1>Casa e cozinha com até 30% off</h1><p>Mais 7% no Pix e frete grátis acima de ${brl(S.freeShippingFrom)}.</p><span class="btn">Ver ofertas</span></div></a>
    <div class="c-minis"><a href="#/p/${p('c1-1').slug}"><img src="${p('c1-1').img}" alt="" width="720" height="720"><span><b>${e(p('c1-1').name)}</b>${brl(p('c1-1').price)} <s>${brl(p('c1-1').old)}</s></span></a><a href="#/p/${p('c1-8').slug}"><img src="${p('c1-8').img}" alt="" width="720" height="720"><span><b>${e(p('c1-8').name)}</b>${brl(p('c1-8').price)} <s>${brl(p('c1-8').old)}</s></span></a></div></section>
  <section class="wrap c-trust"><div><b>Frete grátis</b><span>acima de ${brl(S.freeShippingFrom)}</span></div><div><b>Até 10x sem juros</b><span>no cartão</span></div><div><b>7% off no Pix</b><span>aprovação na hora</span></div><div><b>Retire hoje</b><span>na loja em Juiz de Fora</span></div></section>
  <section class="wrap c-sec"><div class="c-head"><h2>Ofertas do dia</h2><p class="c-clock">Terminam em <b data-clock>--:--:--</b></p><a href="#/busca?promo=1">Ver todas</a></div>${grid(deals.slice(0, 5), 'c-grid')}</section>
  <section class="wrap c-sec"><div class="c-head"><h2>Compre por departamento</h2></div><div class="c-deps">${[['cozinha', 'c2-3'], ['mesa', 'c1-3'], ['banho', 'c1-6'], ['organizacao', 'c1-2'], ['decoracao', 'c1-5'], ['mesa', 'c1-9']].slice(0, 5).map(([c, i]) => `<a href="#/busca?cat=${c}"><img src="${p(i).img}" alt="" width="720" height="720" loading="lazy"><span>${e(S.cats.find((x) => x.id === c).name)}</span></a>`).join('')}</div></section>
  <section class="wrap c-sec"><div class="c-head"><h2>Mais vendidos</h2><a href="#/busca">Ver todos</a></div>${grid(['c1-9', 'c2-4', 'c1-4', 'c2-1', 'c2-6', 'c1-7', 'c2-5', 'c2-8', 'c1-3', 'c2-9'].map(p), 'c-grid')}</section>`;
};
STORE.after = (api, page) => {
  clearInterval(STORE._t);
  if (page !== 'home') return;
  const el = document.querySelector('[data-clock]');
  const tick = () => { const n = new Date(); const end = new Date(n); end.setHours(24, 0, 0, 0); const s = Math.floor((end - n) / 1000); el.textContent = [s / 3600, (s % 3600) / 60, s % 60].map((v) => String(Math.floor(v)).padStart(2, '0')).join(':'); };
  tick(); STORE._t = setInterval(tick, 1000);
};
