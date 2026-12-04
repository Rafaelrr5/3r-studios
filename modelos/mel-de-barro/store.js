/* Mel de Barro: cosméticos naturais, estilo vibrante. Loja fictícia para demonstração. */
window.STORE = {
  id: 'mel', name: 'Mel de Barro', tagline: 'Cosméticos naturais feitos à mão',
  logo: '<span class="lg"><b>mel</b> de barro</span>',
  city: 'Juiz de Fora', uf: 'MG', pickup: 'Av. Rio Branco, Centro',
  about: 'Sabonetes, óleos e cremes com mel, argila e plantas, feitos em pequenos lotes em Juiz de Fora.',
  story: 'Tudo começou com um sabonete de mel feito na cozinha de casa. Hoje são mais de 18 produtos, sem teste em animais.',
  searchHint: 'Buscar sabonete, sérum, hidratante…',
  promoBar: '',
  freeShippingFrom: 199, freeShippingZone: 2, freeShippingWhere: 'para MG e Sudeste',
  pixDiscount: 0.05, maxInstallments: 4, minInstallment: 25, cardInstallments: false,
  pixKey: 'pix-demo@example.com',
  bot: { name: 'Mel', sizes: 'Me diga seu tipo de pele (oleosa, seca, mista ou sensível) que eu indico os produtos certos.' },
  fees: { pix: 0.0099, card: 0.0498, boleto: 3.99, note: 'Comparação de cada item com a tabela da Shopee para CNPJ (vigente desde 01/10/2026: até R$ 79,99 = 20% + R$ 4,50; de R$ 80 a R$ 99,99 = 14% + R$ 16; de R$ 100 a R$ 199,99 = 14% + R$ 20; acima = 14% + R$ 26) contra o Mercado Pago na loja própria (Pix 0,99%, cartão 4,98% recebendo na hora, boleto R$ 3,99). O frete fica fora da conta.' },
  siblings: [{ id: 'linho', label: 'Editorial', href: '../linho-e-ipe/' }, { id: 'mel', label: 'Vibrante', href: '../mel-de-barro/' }, { id: 'ladrilho', label: 'Mercado', href: '../ladrilho/' }],
  cats: [{ id: 'rosto', name: 'Rosto' }, { id: 'corpo', name: 'Corpo e banho' }, { id: 'cabelo', name: 'Cabelo' }, { id: 'casa', name: 'Casa e aromas' }, { id: 'kits', name: 'Kits e presentes' }],
  products: [],
};
(() => {
  const aroma = { label: 'Aroma', values: ['Baunilha', 'Lavanda', 'Capim-limão'] };
  const P = [
    ['b1-1', 'Sabonete de Mel e Aveia', 'corpo', 29.9, 0, null, 60, 'Mais amado', 'Barra feita a frio com mel de florada, aveia e óleo de coco. Limpa sem repuxar a pele.', ['120 g', 'Pele seca e sensível', 'Feito a frio'], 'sabonete barra mel aveia artesanal pele seca'],
    ['b1-2', 'Sérum Facial Vitamina C', 'rosto', 89.9, 109.9, null, 12, '', 'Vitamina C estável a 10% com ácido ferúlico. Uniformiza o tom e dá viço em 4 semanas.', ['30 ml', 'Uso noturno ou de manhã com protetor', 'Todos os tipos de pele'], 'serum vitamina c manchas rosto oleosa'],
    ['b1-3', 'Creme Hidratante Facial', 'rosto', 74.9, 0, null, 20, '', 'Creme leve com manteiga de cupuaçu e ácido hialurônico. Absorve rápido, não pesa.', ['50 g', 'Pele mista a seca'], 'hidratante creme facial rosto pele seca'],
    ['b1-4', 'Óleo Corporal de Amêndoas', 'corpo', 59.9, 0, { label: 'Tamanho', values: ['100 ml', '200 ml'] }, 18, '', 'Óleo de amêndoas doces com vitamina E. Passe no banho, com a pele ainda úmida.', ['Prensado a frio', 'Sem fragrância sintética'], 'oleo corporal amendoas hidratante corpo'],
    ['b1-5', 'Máscara de Argila Verde', 'rosto', 49.9, 0, null, 25, '', 'Argila verde com chá verde para controlar oleosidade. 10 minutos, uma vez por semana.', ['80 g', 'Pele oleosa e mista'], 'mascara argila verde oleosa poros rosto'],
    ['b1-6', 'Bálsamo Labial de Mel', 'rosto', 19.9, 0, null, 3, '', 'Cera de abelha, mel e manteiga de karité. Para lábios rachados no frio.', ['15 g', 'Lata de alumínio'], 'labial labio balsamo mel hidratante'],
    ['b1-7', 'Bruma Facial de Rosas', 'rosto', 44.9, 0, null, 16, 'Novo', 'Água de rosas com aloe vera. Refresca, fixa a maquiagem e acalma a vermelhidão.', ['100 ml', 'Todos os tipos de pele'], 'bruma tonico rosas spray rosto sensivel'],
    ['b1-8', 'Kit Presente Ritual', 'kits', 149.9, 179.9, null, 9, 'Presente', 'Sérum de vitamina C, creme facial e sabonete de mel numa caixa kraft com laço.', ['3 produtos', 'Embalagem para presente inclusa'], 'kit presente caixa natal aniversario rosto'],
    ['b1-9', 'Esfoliante Corporal de Sal Rosa', 'corpo', 54.9, 0, null, 14, '', 'Sal rosa do Himalaia, açúcar e óleo de semente de uva. Deixa a pele lisa sem agredir.', ['200 g', 'Uso 2x por semana'], 'esfoliante corpo sal rosa'],
    ['b2-1', 'Shampoo Sólido de Alecrim', 'cabelo', 39.9, 0, null, 30, '', 'Rende como 2 frascos de shampoo líquido. Alecrim para o couro cabeludo, sem sulfato pesado.', ['80 g', 'Cabelos normais a oleosos'], 'shampoo solido barra alecrim cabelo'],
    ['b2-2', 'Condicionador de Babosa', 'cabelo', 49.9, 0, null, 22, '', 'Babosa e óleo de argan para desembaraçar e dar brilho sem pesar.', ['250 ml', 'Todos os tipos de cabelo'], 'condicionador babosa aloe cabelo'],
    ['b2-3', 'Vela Aromática de Cera Vegetal', 'casa', 69.9, 0, aroma, 15, '', 'Cera de soja com pavio de algodão e 40 horas de queima.', ['200 g', '40 horas'], 'vela aromatica casa perfume'],
    ['b2-4', 'Sais de Banho Rosa', 'corpo', 39.9, 0, null, 2, '', 'Sal grosso com pétalas e óleo essencial de gerânio. Banho de banheira ou escalda-pés.', ['300 g'], 'sais banho rosa relaxante'],
    ['b2-5', 'Protetor Solar FPS 50 Toque Seco', 'rosto', 64.9, 0, null, 28, '', 'Filtro mineral com toque seco, sem deixar branco. Para o rosto, todo dia.', ['50 g', 'FPS 50 · PPD 17'], 'protetor solar fps rosto sol'],
    ['b2-6', 'Água Micelar Calmante', 'rosto', 39.9, 0, null, 26, '', 'Remove maquiagem e protetor sem esfregar. Com camomila.', ['200 ml'], 'agua micelar demaquilante limpeza rosto'],
    ['b2-7', 'Escova de Dente de Bambu (2 un.)', 'corpo', 24.9, 0, null, 50, '', 'Cabo de bambu biodegradável e cerdas macias.', ['2 unidades'], 'escova dente bambu sustentavel'],
    ['b2-8', 'Necessaire de Linho', 'kits', 59.9, 0, null, 11, '', 'Necessaire de linho com forro impermeável e zíper de metal.', ['22 x 14 cm'], 'necessaire bolsa viagem presente'],
    ['b2-9', 'Difusor de Varetas', 'casa', 79.9, 89.9, aroma, 13, '', 'Difusor para ambientes com 8 varetas de fibra. Dura cerca de 2 meses.', ['250 ml'], 'difusor aromatizador ambiente casa perfume'],
  ];
  STORE.products = P.map(([im, name, cat, price, old, opts, stock, badge, desc, details, tags], i) => ({
    id: im, slug: name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    name, cat, price, old: old || null, img: `img/${im}.webp`, opts, stock, badge, desc, details, tags: tags.split(' '), weight: 250, rank: 20 - i,
  }));
})();
STORE.home = ({ grid, S, brl, e }) => {
  const p = (s) => S.products.find((x) => x.id === s);
  const trio = ['b1-2', 'b1-3', 'b2-5'].map(p);
  const tot = trio.reduce((a, x) => a + x.price, 0);
  const band = 'Pix com 5% off ✺ Frete grátis acima de R$ 199 em MG e Sudeste ✺ Feito à mão em Juiz de Fora ✺ Sem teste em animais ✺ ';
  return `
  <section class="b-hero"><div class="wrap b-hero-g"><div class="b-hero-t"><p class="b-pill">Lote novo toda semana</p><h1>Pele bem cuidada com <mark>mel</mark>, argila e planta.</h1>
    <p>Cosméticos naturais feitos em pequenos lotes em Juiz de Fora. Sabonete a partir de ${brl(29.9)}.</p>
    <div class="cta"><a class="btn" href="#/busca">Comprar agora</a><a class="btn btn-ghost" href="#/busca?cat=kits">Ver kits</a></div></div>
    <div class="b-hero-img"><img src="img/hero.webp" alt="Potes, frascos e sabonetes sobre fundo vermelho e amarelo com fatias de limão e favo de mel" width="1600" height="1067"><span class="b-sticker">Sem teste em animais</span></div></div></section>
  <div class="b-band" aria-hidden="true"><div>${band.repeat(4)}</div></div>
  <section class="wrap b-sec"><h2>Do que sua pele precisa?</h2><div class="b-bubbles">
    ${[['rosto', 'b1-2'], ['corpo', 'b1-4'], ['cabelo', 'b2-1'], ['casa', 'b2-3'], ['kits', 'b1-8']].map(([c, i]) => `<a href="#/busca?cat=${c}"><img src="${p(i).img}" alt="" width="720" height="720" loading="lazy"><span>${e(S.cats.find((x) => x.id === c).name)}</span></a>`).join('')}</div></section>
  <section class="wrap b-sec"><div class="b-head"><h2>Os mais amados</h2><a href="#/busca">Ver todos</a></div>${grid([p('b1-1'), p('b1-2'), p('b1-5'), p('b1-8')])}</section>
  <section class="b-kit"><div class="wrap b-kit-g"><div><p class="b-pill">Rotina pronta</p><h2>Trio dia a dia: limpa, trata e protege.</h2><p>Sérum de vitamina C, hidratante e protetor solar. Os três por ${brl(tot)} ou ${brl(tot * 0.95)} no Pix.</p><button class="btn" type="button" data-trio>Levar o trio</button></div>
    <div class="b-kit-i">${trio.map((x) => `<a href="#/p/${x.slug}"><img src="${x.img}" alt="${e(x.name)}" width="720" height="720" loading="lazy"><span>${e(x.name)}</span></a>`).join('')}</div></div></section>
  <section class="wrap b-sec"><div class="b-head"><h2>Chegou agora</h2><a href="#/busca">Ver todos</a></div>${grid([p('b1-7'), p('b2-9'), p('b2-1'), p('b1-9')])}</section>
  <section class="wrap b-serv"><div><b>Frete grátis</b><span>acima de R$ 199 em MG e Sudeste</span></div><div><b>Retire na loja</b><span>em Juiz de Fora, sem custo</span></div><div><b>5% off no Pix</b><span>aprovado na hora</span></div><div><b>Troca em 7 dias</b><span>se não se der bem com o produto</span></div></section>`;
};
STORE.after = (api, page) => {
  if (page !== 'home') return;
  const b = document.querySelector('[data-trio]');
  if (b) b.onclick = () => ['b1-2', 'b1-3', 'b2-5'].forEach((id) => api.addToCart(id));
};
