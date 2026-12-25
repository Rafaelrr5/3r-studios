(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const { top, home, lang, v } = document.body.dataset;
  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  // menu on small screens
  const mb = $('.mb');
  mb.onclick = () => mb.setAttribute('aria-expanded', $('#nav').classList.toggle('open'));

  // search
  const input = $('.find input'), hits = $('.hits');
  let list, on = -1;
  let wait;
  const load = () => wait ??= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = `${top}search-${lang}.js?v=${v}`; s.onerror = no;
    s.onload = () => ok(list = window.WIKI.map(e => [...e.slice(0, 4), plain(e[0]), plain(e[3] + ' ' + (e[4] || ''))]));
    document.head.append(s);
  });
  const show = async () => {
    const q = plain(input.value.trim());
    if (!q) { hits.hidden = true; return; }
    await load();
    const words = q.split(/\s+/);
    const found = list.map(e => {
      if (!words.every(w => e[4].includes(w) || e[5].includes(w))) return null;
      const score = e[4] === q ? 0 : e[4].startsWith(q) ? 1 : words.every(w => e[4].includes(w)) ? 2 : 3;
      return [score, e];
    }).filter(Boolean).sort((a, b) => a[0] - b[0] || a[1][0].length - b[1][0].length).slice(0, 12);
    on = -1;
    hits.replaceChildren(...(found.length ? found.map(([, e]) => {
      const a = document.createElement('a'), d = document.createElement('div'), s = document.createElement('small');
      a.href = home + e[1];
      if (e[2]) { const i = new Image(); i.src = `${top}icon/${e[2]}.png`; i.alt = ''; a.append(i); }
      s.textContent = e[3]; d.append(e[0], s); a.append(d);
      return a;
    }) : [Object.assign(document.createElement('p'), { textContent: hits.dataset.none })]));
    hits.hidden = false;
  };
  input.addEventListener('focus', load, { once: true });
  input.addEventListener('input', show);
  input.addEventListener('keydown', e => {
    const as = $$('a', hits);
    if (e.key === 'Escape') hits.hidden = true;
    else if (e.key === 'Enter') { const a = as[Math.max(on, 0)]; if (a) location.href = a.href; }
    else if (/^Arrow(Up|Down)$/.test(e.key) && as.length) {
      e.preventDefault();
      on = (on + (e.key === 'ArrowDown' ? 1 : -1) + as.length) % as.length;
      as.forEach((a, i) => a.classList.toggle('on', i === on));
      as[on].scrollIntoView({ block: 'nearest' });
    }
  });
  document.addEventListener('click', e => { if (!e.target.closest('.find')) hits.hidden = true; });
  document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); input.focus(); } });

  // item list filter
  const filter = $('#filter');
  if (filter) filter.oninput = () => {
    const q = plain(filter.value.trim());
    $$('.cat').forEach(c => {
      let any = false;
      $$('.it', c).forEach(i => { const ok = plain(i.textContent).includes(q); i.hidden = !ok; any ||= ok; });
      c.hidden = !any;
    });
  };

  // loot by place
  const pick = $('.loot select');
  if (pick) {
    const go = () => $$('.lt').forEach(u => u.hidden = u.dataset.k !== pick.value);
    pick.onchange = go; go();
  }

  // who hears you
  const idle = window.requestIdleCallback || (f => setTimeout(f, 60));
  $$('.nm').forEach(box => idle(() => {
    const cv = $('canvas', box), g = cv.getContext('2d'), out = $('output', box), S = cv.width, span = 340, k = S / span;
    let seed = 20281223;
    const rnd = () => ((seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
    const xs = [-150, -92, -38, 14, 70, 128], ys = [-140, -84, -30, 22, 84, 140], road = 9;
    const base = document.createElement('canvas'); base.width = base.height = S;
    const b = base.getContext('2d'), P = v => (v + span / 2) * k;
    b.fillStyle = '#6f7d5c'; b.fillRect(0, 0, S, S);
    for (let i = 0; i < 500; i++) { b.fillStyle = rnd() < .5 ? '#66754f' : '#7a8766'; b.fillRect(rnd() * S, rnd() * S, 8, 8); }
    b.fillStyle = '#41474a';
    xs.forEach(x => b.fillRect(P(x) - road * k / 2, 0, road * k, S)); ys.forEach(y => b.fillRect(0, P(y) - road * k / 2, S, road * k));
    b.fillStyle = '#f6b80c';
    xs.forEach(x => { for (let y = 0; y < S; y += 22) b.fillRect(P(x) - 1, y, 2, 10); });
    const roofs = ['#8d5a43', '#9a9287', '#7d7f82', '#b08a5e', '#6d4b3c', '#a5a89f'];
    const ex = [-170, ...xs, 170], ey = [-170, ...ys, 170];
    for (let i = 0; i < ex.length - 1; i++) for (let j = 0; j < ey.length - 1; j++) {
      for (let x = ex[i] + 8; x < ex[i + 1] - 14; x += 17) for (const y of [ey[j] + 7, ey[j + 1] - 19]) {
        if (rnd() < .2 || y < ey[j] + 5) continue;
        const w = 9 + rnd() * 5, h = 9 + rnd() * 4;
        b.fillStyle = '#0003'; b.fillRect(P(x) + 4, P(y) + 4, w * k, h * k);
        b.fillStyle = roofs[rnd() * roofs.length | 0]; b.fillRect(P(x), P(y), w * k, h * k);
      }
    }
    const dead = [];
    while (dead.length < 90) {
      const a = (rnd() - .5) * span, r = (rnd() - .5) * 5, v = rnd() < .5;
      const x = v ? xs[rnd() * xs.length | 0] + r : a, y = v ? a : ys[rnd() * ys.length | 0] + r;
      if (Math.hypot(x - 14, y - 22) > 9) dead.push([x - 14, y - 22]);
    }
    let R = 0, weather = 1, cur = 0, raf;
    const draw = () => {
      g.drawImage(base, 0, 0);
      const cx = P(14), cy = P(22);
      if (cur > 0) { g.beginPath(); g.arc(cx, cy, cur * k, 0, 7); g.fillStyle = '#f6b80c3a'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#f6b80c'; g.stroke(); }
      dead.forEach(([x, y]) => {
        const hear = Math.hypot(x, y) <= cur, px = cx + x * k, py = cy + y * k, s = hear ? 6 : 4.5;
        g.fillStyle = '#0008'; g.fillRect(px - s - 1.5, py - s - 1.5, 2 * s + 3, 2 * s + 3);
        g.fillStyle = hear ? '#e23a2e' : '#a9c088'; g.fillRect(px - s, py - s, 2 * s, 2 * s);
      });
      g.fillStyle = '#00603a'; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, 9, 0, 7); g.fill(); g.stroke();
    };
    const set = first => {
      const goal = Math.round(R * weather), n = dead.filter(([x, y]) => Math.hypot(x, y) <= goal).length;
      out.textContent = box.dataset.out.replace('{b}', goal).replace('{n}', n).replace('{t}', dead.length);
      cancelAnimationFrame(raf);
      if (first === true || matchMedia('(prefers-reduced-motion:reduce)').matches) { cur = goal; draw(); return; }
      const from = cur, t0 = performance.now();
      const step = t => { const p = Math.max(0, Math.min(1, (t - t0) / 450)); cur = from + (goal - from) * (1 - (1 - p) ** 3); draw(); if (p < 1) raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    };
    const btns = $$('button', box);
    btns.forEach(x => x.onclick = () => { btns.forEach(y => y.setAttribute('aria-pressed', y === x)); R = +x.dataset.r; set(); });
    $$('input[name=w]', box).forEach(i => i.onchange = () => { weather = +i.value; set(); });
    R = +$('[aria-pressed=true]', box).dataset.r; set(true);
  }));

  // tables wider than the screen scroll with the keyboard too
  $$('.tw').forEach(t => { if (t.scrollWidth > t.clientWidth) t.tabIndex = 0; });

  // home: the flashlight, the day counter and the finder
  const dark = $('.dark');
  if (dark) dark.addEventListener('pointermove', e => {
    const b = dark.getBoundingClientRect();
    dark.style.setProperty('--x', e.clientX - b.left + 'px'); dark.style.setProperty('--y', e.clientY - b.top + 'px');
  });
  const film = $('#trailer video');
  if (film) $$('a[href="#trailer"]').forEach(a => a.addEventListener('click', () => film.play().catch(() => {})));
  const blob = $('#dados');
  if (blob) {
    const { find, t } = JSON.parse(blob.textContent), day = $('#dia'), sel = $('#acha');
    const el = (n, x, ...k) => { const e = document.createElement(n); if (x) e.textContent = x; e.append(...k); return e; };
    const count = () => {
      const d = +day.value, a = Math.min(40, 9 + d), n = Math.min(60, Math.ceil(a * 1.5)), left = Math.ceil(d / 15) * 15 - d;
      const v = [a, n, d < 2 ? t.notyet : Math.min(30, 7 + Math.floor((d - 1) / 2)), left ? left === 1 ? t.tomorrow : t.inn.replace('{n}', left) : t.today, d < 5 ? t.from5 : t.yes];
      $('.day output').textContent = t.day.replace('{n}', d);
      $('.day dl').replaceChildren(...t.rows.map((r, i) => el('div', '', el('dt', r), el('dd', String(v[i])))));
    };
    const where = () => {
      const [n, ic, r] = find[sel.value], img = new Image(), a = el('a', t.see.replace('{n}', n));
      img.src = `${top}icon/${ic}.png`; img.alt = ''; a.href = `item/${sel.value}`;
      $('.res').replaceChildren(img, el('ol', '', ...r.map(p => el('li', '', el('span', p[0]), el('b', p[1])))), a);
    };
    day.oninput = count; sel.onchange = where; count(); where();
  }
})();
