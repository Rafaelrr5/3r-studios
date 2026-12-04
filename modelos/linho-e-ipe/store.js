/* Linho & Ipê: moda feminina, estilo editorial. Loja fictícia para demonstração. */
window.STORE = {
  id: 'linho', name: 'Linho & Ipê', tagline: 'Moda feminina em linho e algodão',
  logo: '<span class="lg">Linho <i>&amp;</i> Ipê</span>',
  city: 'Juiz de Fora', uf: 'MG', pickup: 'Rua Halfeld, Centro',
  about: 'Roupas de linho e algodão pensadas para durar, cortadas e costuradas em Juiz de Fora.',
  story: 'Começamos vendendo para as amigas, passamos pelo Instagram e pelos marketplaces e agora a loja tem casa própria.',
  searchHint: 'Buscar vestido, linho, sandália…',
  promoBar: 'Frete grátis em MG e no Sudeste acima de R$ 299 · 5% off no Pix · primeira troca grátis',
  freeShippingFrom: 299, freeShippingZone: 2, freeShippingWhere: 'para MG e Sudeste',
  pixDiscount: 0.05, maxInstallments: 6, minInstallment: 40, cardInstallments: true,
  pixKey: 'pix-demo@example.com',
  bot: { name: 'Iara', sizes: 'Nossa grade: P (36-38), M (40-42), G (44-46), GG (48). Busto P 88 cm, M 96 cm, G 104 cm, GG 112 cm. Entre dois tamanhos? Peças de linho ficam melhores no maior.' },
  fees: { pix: 0.0099, card: 0.0498, boleto: 3.99, note: 'Comparação de cada item com a tabela da Shopee para CNPJ (vigente desde 01/10/2026: até R$ 79,99 = 20% + R$ 4,50; de R$ 80 a R$ 99,99 = 14% + R$ 16; de R$ 100 a R$ 199,99 = 14% + R$ 20; acima = 14% + R$ 26) contra o Mercado Pago na loja própria (Pix 0,99%, cartão 4,98% recebendo na hora, boleto R$ 3,99). O frete fica fora da conta.' },
  siblings: [{ id: 'linho', label: 'Editorial', href: '../linho-e-ipe/' }, { id: 'mel', label: 'Vibrante', href: '../mel-de-barro/' }, { id: 'ladrilho', label: 'Mercado', href: '../ladrilho/' }],
  cats: [{ id: 'vestidos', name: 'Vestidos e macacões' }, { id: 'cima', name: 'Blusas e casacos' }, { id: 'baixo', name: 'Calças, saias e shorts' }, { id: 'calcados', name: 'Calçados' }, { id: 'acessorios', name: 'Acessórios' }],
  products: [],
};
(() => {
  const T = ['PP', 'P', 'M', 'G', 'GG'], N = ['34', '35', '36', '37', '38', '39', '40'];
  const sz = (v = T) => ({ label: 'Tamanho', values: v, guide: v === T });
  const c = (name, hex) => [{ name, hex }];
  const P = [
    ['a1-1', 'Vestido Midi de Linho', 'vestidos', 289.9, 329.9, c('Terracota', '#B4532A'), sz(), 14, 'Mais vendido', 'Linho puro com alças largas, decote reto e saia evasê na altura da canela. Fresco para o calor e firme o bastante para o trabalho.', ['100% linho', 'Forro em algodão', 'Lavar à mão ou ciclo delicado'], 'vestido midi linho alça verao'],
    ['a1-2', 'Camisa de Linho Clássica', 'cima', 219.9, 0, c('Branco', '#F4F1EA'), sz(), 22, '', 'Camisa de botão com bolso, gola padre e caimento solto. Fica bem por dentro da calça ou aberta sobre um vestido.', ['100% linho', 'Botões de casca de coco'], 'camisa linho branca botao'],
    ['a1-3', 'Calça Pantalona de Linho', 'baixo', 239.9, 0, c('Areia', '#D8C6A6'), sz(), 9, '', 'Cintura alta com pregas, perna larga até o chão. Cabe salto e cabe rasteira.', ['Linho com viscose', 'Zíper lateral invisível', 'Bolsos faca'], 'calca pantalona linho bege'],
    ['a1-4', 'Blazer de Alfaiataria', 'cima', 349.9, 0, c('Preto', '#1E1B17'), sz(), 6, '', 'Blazer acinturado de lapela clássica, com ombro estruturado e forro acetinado.', ['Poliviscose com elastano', 'Forro acetinado', 'Lavagem a seco'], 'blazer alfaiataria preto trabalho'],
    ['a1-5', 'Saia Midi Plissada', 'baixo', 199.9, 239.9, c('Oliva', '#5B5F3A'), sz(['P', 'M', 'G']), 11, '', 'Plissado permanente com cós de elástico embutido. Gira bonito ao andar.', ['Poliéster crepe', 'Cós com elástico'], 'saia midi plissada verde'],
    ['a1-6', 'Suéter de Tricô', 'cima', 229.9, 0, c('Off-white', '#EDE6D6'), sz(['P', 'M', 'G']), 4, '', 'Tricô macio de ponto aberto, gola redonda e mangas levemente bufantes.', ['Algodão com acrílico', 'Não usar secadora'], 'sueter trico off white inverno'],
    ['a1-7', 'Macacão Jeans Utilitário', 'vestidos', 299.9, 0, c('Jeans médio', '#4A6A8F'), sz(), 8, 'Novo', 'Macacão de jeans leve com botões frontais, bolsos utilitários e faixa na cintura.', ['Algodão com elastano', 'Lavagem média'], 'macacao jeans azul'],
    ['a1-8', 'Bolsa de Palha Redonda', 'acessorios', 179.9, 0, c('Natural', '#CDAF7D'), null, 15, '', 'Palha trançada à mão com alças curtas, forro de algodão e fechamento por botão.', ['Palha natural', 'Forro em algodão', 'Feita à mão'], 'bolsa palha praia'],
    ['a1-9', 'Rasteira de Couro', 'calcados', 189.9, 0, c('Caramelo', '#A0612F'), sz(N.slice(0, 6)), 12, '', 'Tiras cruzadas de couro legítimo e palmilha macia. Forma normal.', ['Couro bovino', 'Solado de borracha'], 'sandalia rasteira couro caramelo'],
    ['a2-1', 'Cardigã de Tricô', 'cima', 249.9, 0, c('Caramelo', '#A0612F'), sz(['P', 'M', 'G']), 10, '', 'Cardigã de tricô grosso com botões de madeira. Pesa pouco e esquenta de verdade.', ['Algodão com acrílico', 'Botões de madeira'], 'cardiga trico casaco inverno'],
    ['a2-2', 'Vestido Longo Floral', 'vestidos', 279.9, 319.9, c('Floral azul', '#9CB2C8'), sz(), 7, '', 'Estampa floral miúda, decote V com botões e saia em camadas até o tornozelo.', ['Viscose', 'Forro na saia'], 'vestido longo floral estampado'],
    ['a2-3', 'Short de Alfaiataria', 'baixo', 169.9, 0, c('Areia', '#D8C6A6'), sz(), 18, '', 'Cintura alta com pregas e barra italiana. Combina com a camisa de linho.', ['Linho com viscose', 'Bolsos faca'], 'short alfaiataria bege'],
    ['a2-4', 'Camiseta Básica de Algodão', 'cima', 79.9, 0, c('Preto', '#1E1B17'), sz(), 40, '', 'Malha de algodão penteado, gola careca firme e manga curta reta.', ['100% algodão penteado', 'Fio 30.1'], 'camiseta basica preta algodao'],
    ['a2-5', 'Quimono Estampado', 'cima', 199.9, 0, c('Ferrugem', '#9C4A22'), sz(['Único']), 9, '', 'Quimono leve com estampa geométrica e faixa para amarrar.', ['Viscose', 'Tamanho único (36 ao 46)'], 'quimono kimono estampado'],
    ['a2-6', 'Cinto de Couro', 'acessorios', 119.9, 0, c('Marrom', '#5A3420'), null, 25, '', 'Couro legítimo com fivela dourada fosca. 3 cm de largura.', ['Couro bovino', 'Ajuste de 75 a 95 cm'], 'cinto couro marrom fivela'],
    ['a2-7', 'Brinco Argola Dourada', 'acessorios', 89.9, 0, c('Dourado', '#C9A44C'), null, 30, '', 'Argola média banhada a ouro 18k, leve para o dia todo.', ['Banho de ouro 18k', 'Antialérgico', '4 cm'], 'brinco argola dourado joia'],
    ['a2-8', 'Tênis de Couro Branco', 'calcados', 329.9, 0, c('Branco', '#F4F1EA'), sz(N), 5, '', 'Tênis de couro liso com solado costurado. Vai com vestido, com jeans e com alfaiataria.', ['Couro bovino', 'Palmilha anatômica'], 'tenis branco couro'],
    ['a2-9', 'Chapéu de Palha Aba Larga', 'acessorios', 139.9, 0, c('Natural', '#CDAF7D'), null, 3, '', 'Palha natural com aba de 10 cm e fita de gorgurão.', ['Palha natural', 'Circunferência 57 cm'], 'chapeu palha praia sol'],
  ];
  STORE.products = P.map(([im, name, cat, price, old, colors, opts, stock, badge, desc, details, tags], i) => ({
    id: im, slug: name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    name, cat, price, old: old || null, img: `img/${im}.webp`, colors, opts, stock, badge, desc, details, tags: tags.split(' '), weight: cat === 'calcados' ? 900 : 450, rank: 20 - i,
  }));
})();
STORE.home = ({ grid, S, brl, pixPrice }) => {
  const p = (s) => S.products.find((x) => x.id === s);
  return `
  <section class="a-hero"><img src="img/hero.webp" alt="Arara com peças de linho em tons terrosos num ateliê iluminado" width="1600" height="1067">
    <div class="a-hero-t"><p class="eyebrow">Coleção verão · costurada em Juiz de Fora</p><h1>Linho que respira, roupa que fica.</h1>
    <p>Vestidos, camisas e alfaiataria em fibras naturais. Pix com 5% off e a primeira troca por nossa conta.</p>
    <div class="cta"><a class="btn" href="#/busca">Ver a coleção</a><a class="btn btn-ghost" href="#/busca?cat=vestidos">Vestidos</a></div></div></section>
  <section class="wrap a-sec"><div class="a-head"><h2>Chegou agora</h2><a href="#/busca">Ver tudo</a></div>${grid([p('a1-7'), p('a2-2'), p('a1-1'), p('a2-1')])}</section>
  <section class="a-split wrap"><a class="a-split-img" href="#/p/${p('a1-1').slug}"><img src="${p('a1-1').img}" alt="${p('a1-1').name}" loading="lazy" width="720" height="720"></a>
    <div class="a-split-t"><p class="eyebrow">A peça da estação</p><h2>Vestido Midi de Linho</h2><p>Linho puro, alça larga e saia que se mexe com você. Do escritório ao fim de tarde sem trocar de roupa.</p>
    <p class="a-price">${brl(p('a1-1').price)} <small>ou ${brl(pixPrice(p('a1-1').price))} no Pix</small></p><a class="btn" href="#/p/${p('a1-1').slug}">Escolher meu tamanho</a></div></section>
  <section class="wrap a-sec"><div class="a-head"><h2>Por categoria</h2></div><div class="a-cats">
    <a href="#/busca?cat=vestidos"><img src="${p('a2-2').img}" alt="" loading="lazy" width="720" height="720"><span>Vestidos</span></a>
    <a href="#/busca?cat=cima"><img src="${p('a1-4').img}" alt="" loading="lazy" width="720" height="720"><span>Blusas e casacos</span></a>
    <a href="#/busca?cat=acessorios"><img src="${p('a1-8').img}" alt="" loading="lazy" width="720" height="720"><span>Acessórios</span></a></div></section>
  <section class="wrap a-sec"><div class="a-head"><h2>As mais pedidas</h2><a href="#/busca">Ver tudo</a></div>${grid([p('a1-2'), p('a1-3'), p('a2-8'), p('a1-9')])}</section>
  <section class="wrap a-serv"><div><b>Frete grátis</b><span>MG e Sudeste acima de R$ 299</span></div><div><b>Retire em Juiz de Fora</b><span>Pronto em 2 horas, sem frete</span></div><div><b>Troca fácil</b><span>30 dias, a primeira é por nossa conta</span></div><div><b>6x sem juros</b><span>ou 5% off no Pix</span></div></section>`;
};
