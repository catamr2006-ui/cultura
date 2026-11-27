/* ===== OPEN MIC — comportamiento del sitio =====
   1. Preloader: se dibuja el SVG principal + logo y se abre la cortina
   2. Animación de entrada de todos los SVG (portada y noticias)
   3. Noticias: SVG superpuesto, tooltips (noticia 1), leer más, comparador (noticia 5)
   Nota: los SVG se cargan con fetch(), así que el sitio debe verse desde GitHub Pages
   (o con un servidor local, p. ej. Live Server). Abierto con doble clic mostrará imágenes estáticas. */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const body = document.body;

  /* ---------- Carga de SVG ---------- */
  const cache = new Map();
  function getSvg(url) {
    if (!cache.has(url)) {
      cache.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.text(); }));
    }
    return cache.get(url);
  }
  // Evita choques de ids/clases entre SVG distintos (Illustrator repite "SVGID_1_", ".st0", etc.)
  function scope(text, p) {
    return text
      .replace(/\bid="([^"]+)"/g, `id="${p}$1"`)
      .replace(/url\(#/g, `url(#${p}`)
      .replace(/href="#/g, `href="#${p}`);
  }
  async function inject(container, url, prefix) {
    const text = scope(await getSvg(url), prefix);
    container.innerHTML = text;
    const svg = container.querySelector('svg');
    svg.removeAttribute('width');
    svg.removeAttribute('height');
    svg.removeAttribute('style');
    return svg;
  }

  /* ---------- Animación: dibujar trazos ---------- */
  function drawSvg(svg, { fill = false, bar = false } = {}) {
    const els = $$('path, polygon, polyline, ellipse, circle, rect, line', svg)
      .filter((el) => !el.closest('defs, clipPath, mask'))
      .slice(0, 700);
    els.forEach((el, i) => {
      let len = 0;
      try { len = el.getTotalLength(); } catch (e) { /* sin longitud */ }
      if (!len) return;
      el.style.setProperty('--len', len);
      el.classList.add('draw');
      if (fill) el.classList.add('draw--fill');
      if (bar) el.classList.add('draw--bar');
      el.style.animationDelay = `${(i / els.length) * 0.7}s${fill ? `, ${(i / els.length) * 0.7 + 1.5}s` : ''}`;
    });
    $$('text', svg).forEach((t) => t.classList.add('late'));
  }

  /* ---------- Animación: entrada escalonada de grupos ---------- */
  const SKIP = /background/i;
  const SHAPES = /^(g|path|polygon|polyline|rect|circle|ellipse|line)$/;
  function pickItems(svg) {
    let nodes = [svg];
    let kids = [];
    for (let d = 0; d < 7; d++) {
      kids = nodes.flatMap((n) => [...n.children].filter((c) => SHAPES.test(c.tagName) && !SKIP.test(c.id || '')));
      if (kids.length >= 6) return kids;
      const groups = kids.filter((k) => k.tagName === 'g');
      if (!groups.length) return kids;
      nodes = groups;
    }
    return kids;
  }
  function playItems(container, svg, idle) {
    const items = pickItems(svg).slice(0, 90);
    const step = Math.min(0.08, 1.6 / Math.max(items.length, 1));
    items.forEach((it, i) => {
      it.classList.add('svg-item');
      if (!it.hasAttribute('transform')) it.classList.add('svg-item--tf'); // si ya trae transform, solo se anima la opacidad
      it.style.setProperty('--d', `${(i * step).toFixed(2)}s`);
      it.style.setProperty('--d2', `${((i * 0.37) % 2).toFixed(2)}s`);
    });
    if (idle) container.classList.add('idle-' + idle);
    container.classList.add('svg-play');
    setTimeout(() => items.forEach((it) => it.classList.add('is-in')), items.length * step * 1000 + 900);
    return items;
  }

  /* ---------- Portada: preloader + hero ---------- */
  let heroStarted = false;
  async function startHero() {
    if (heroStarted) return;
    heroStarted = true;
    body.classList.add('is-ready');
    try {
      const art = $('#heroArt');
      const svg = await inject(art, 'assets/svg/hero.svg', 'h-');
      playItems(art, svg, 'float');
    } catch (e) { fallbackImg($('#heroArt'), 'assets/svg/hero.svg'); }
    try {
      const iso = $('#brandIso');
      const svg = await inject(iso, 'assets/svg/logo.svg', 'n-');
      $$('text', svg).forEach((t) => t.remove());
      svg.setAttribute('viewBox', '145 122 170 175');
      drawSvg(svg, { fill: true });
    } catch (e) { /* sin isotipo */ }
    try {
      const f = $('#footerLogo');
      const svg = await inject(f, 'assets/svg/logo.svg', 'f-');
      svg.classList.add('logo-svg');
    } catch (e) { /* sin logo en pie */ }
  }

  function fallbackImg(container, url) {
    container.innerHTML = `<img src="${url}" alt="">`;
  }

  async function runPreloader() {
    const pre = $('#preloader');
    const finish = () => { pre.remove(); body.classList.remove('is-loading'); startHero(); };
    if (reduce) return finish();
    try {
      const loaded = await Promise.race([
        Promise.all([
          inject($('#preloaderHero'), 'assets/svg/hero.svg', 'p1-'),
          inject($('#preloaderLogo'), 'assets/svg/logo.svg', 'p2-'),
        ]),
        sleep(5000).then(() => { throw new Error('timeout'); }),
      ]);
      const [heroSvg, logoSvg] = loaded;
      logoSvg.classList.add('logo-svg');
      drawSvg(heroSvg, { bar: true });
      drawSvg(logoSvg, { fill: true });
      await sleep(2400);                 // el SVG completa su trazo (~2 s)
      pre.classList.add('expand');       // las líneas se expanden a los bordes
      await sleep(750);
      pre.classList.add('open');         // la cortina revela la portada
      startHero();
      await sleep(1000);
      finish();
    } catch (e) { finish(); }
  }

  /* ---------- Noticias ---------- */
  const IDLE = { sparkle: 'twinkle', fire: 'flicker', tiara: 'float', spot: null, crowd: null, cinema: null };
  const TIPS = [
    { t: 'Estadio Bicentenario', d: 'La Florida, sábado 14 de noviembre: un recinto colmado de fanáticos de negro y rojo.' },
    { t: 'Más de dos horas de show', d: 'Pirotecnia, luces sincronizadas, visuales góticos y coreografía a máxima energía.' },
    { t: 'Los himnos del Culto', d: '“Vértigo”, “Cristina”, “Darkera” y “Siempre Pienso en Ti”, coreados de principio a fin.' },
  ];

  function setupMedia(media) {
    const n = media.closest('.noticia').dataset.n;
    const holder = $('.media__svg', media);
    const fx = media.dataset.fx;
    let svg = null;
    let loading = null;
    let played = false;

    const load = () => {
      if (loading) return loading;
      media.classList.add('is-loading');
      loading = inject(holder, media.dataset.svg, `s${n}-`)
        .then((s) => {
          svg = s;
          svg.setAttribute('preserveAspectRatio', fx === 'spot' ? 'xMidYMid meet' : 'xMidYMid slice');
          if (fx === 'fire') svg.setAttribute('preserveAspectRatio', 'xMidYMax slice');
          media.classList.remove('is-loading');
        })
        .catch(() => { media.classList.remove('is-loading'); fallbackImg(holder, media.dataset.svg); });
      return loading;
    };
    const play = async () => {
      if (played) return;
      played = true;
      await load();
      if (!svg) return;
      const items = playItems(holder, svg, IDLE[fx]);
      if (n === '1') hotspots(media, svg);
      return items;
    };

    new IntersectionObserver((es, o) => es.forEach((e) => { if (e.isIntersecting) { load(); o.disconnect(); } }), { rootMargin: '500px' }).observe(media);
    new IntersectionObserver((es, o) => es.forEach((e) => { if (e.isIntersecting) { play(); o.disconnect(); } }), { threshold: 0.35 }).observe(media);
  }

  // Noticia 1: al pasar el cursor (o tocar) sobre los nodos del SVG se ilumina la foto y aparece una tarjeta
  function hotspots(media, svg) {
    const tip = $('.tip', media);
    const groups = $$(':scope > g', svg).filter((g) => !SKIP.test(g.id || '')).slice(0, TIPS.length);
    holderPointer(media);
    groups.forEach((g, i) => {
      g.classList.add('hot');
      g.setAttribute('tabindex', '0');
      g.setAttribute('role', 'button');
      g.setAttribute('aria-label', TIPS[i].t);
      const show = (ev) => {
        const r = media.getBoundingClientRect();
        let x, y;
        if (ev && ev.clientX !== undefined && (ev.clientX || ev.clientY)) { x = ev.clientX - r.left; y = ev.clientY - r.top; }
        else { const b = g.getBoundingClientRect(); x = b.left + b.width / 2 - r.left; y = b.top + b.height / 2 - r.top; }
        x = Math.max(110, Math.min(r.width - 110, x));
        y = Math.max(70, Math.min(r.height - 20, y));
        tip.innerHTML = `<strong>${TIPS[i].t}</strong>${TIPS[i].d}`;
        tip.style.setProperty('--tx', x + 'px');
        tip.style.setProperty('--ty', y + 'px');
        media.style.setProperty('--lx', x + 'px');
        media.style.setProperty('--ly', y + 'px');
        tip.hidden = false;
        media.classList.add('is-lit');
      };
      const hide = () => { tip.hidden = true; media.classList.remove('is-lit'); };
      g.addEventListener('pointerenter', show);
      g.addEventListener('pointermove', show);
      g.addEventListener('pointerleave', hide);
      g.addEventListener('focus', show);
      g.addEventListener('blur', hide);
      g.addEventListener('click', show); // toque en móvil
    });
  }
  function holderPointer(media) {
    const h = $('.media__svg', media);
    h.style.pointerEvents = 'auto';
    document.addEventListener('pointerdown', (e) => {
      if (!media.contains(e.target)) { $('.tip', media).hidden = true; media.classList.remove('is-lit'); }
    });
  }

  // "Leer reportaje completo"
  function setupToggles() {
    $$('.js-toggle').forEach((btn) => {
      btn.addEventListener('click', () => {
        const box = document.getElementById(btn.getAttribute('aria-controls'));
        const open = box.hidden;
        box.hidden = !open;
        btn.setAttribute('aria-expanded', String(open));
        btn.textContent = open ? btn.dataset.close : btn.dataset.open;
      });
    });
  }

  // Comparador antes / después (noticia 5)
  function setupCompare() {
    $$('.cmp__box').forEach((box) => {
      const range = $('.cmp__range', box);
      const set = () => box.style.setProperty('--pos', range.value + '%');
      range.addEventListener('input', set);
      set();
    });
  }

  // Menú activo + aparición al hacer scroll
  function setupScroll() {
    const links = $$('.nav__list a');
    $$('.noticia').forEach((art) => {
      new IntersectionObserver((es) => es.forEach((e) => {
        if (e.isIntersecting) links.forEach((l) => l.classList.toggle('is-active', l.dataset.n === art.dataset.n));
      }), { rootMargin: '-40% 0px -55% 0px' }).observe(art);
    });
    const hero = $('#inicio');
    new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) links.forEach((l) => l.classList.remove('is-active')); }), { threshold: 0.6 }).observe(hero);

    const rv = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); rv.unobserve(e.target); } }), { threshold: 0.15 });
    $$('.reveal').forEach((el) => rv.observe(el));
  }

  // Video promocional: sonido
  function setupVideo() {
    const v = $('#heroVideo');
    const btn = $('#soundBtn');
    const src = $('source', v);
    src.addEventListener('error', () => v.remove());       // si aún no subes el video, queda el SVG animado
    v.addEventListener('loadeddata', () => { btn.hidden = false; });
    btn.addEventListener('click', () => {
      v.muted = !v.muted;
      btn.setAttribute('aria-pressed', String(!v.muted));
      btn.textContent = v.muted ? 'Activar sonido 🔊' : 'Silenciar 🔇';
      if (!v.muted) v.play().catch(() => {});
    });
  }

  /* ---------- Inicio ---------- */
  setupToggles();
  setupCompare();
  setupScroll();
  setupVideo();
  $$('.media').forEach(setupMedia);
  runPreloader();
})();
