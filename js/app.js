/* Virtual Sales Gallery — all interactivity. Data comes from data/project.js */
(() => {
  'use strict';
  const P = window.PROJECT;
  const NS = 'http://www.w3.org/2000/svg';
  const $ = (q, r = document) => r.querySelector(q);
  const $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STATUS_COL = { available: '#6fbf8e', hold: '#e0a84f', sold: '#4f535b' };
  const STATUS_TXT = { available: 'Available', hold: 'On hold', sold: 'Sold' };

  function s(tag, attrs = {}, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function txt(parent, x, y, str, attrs = {}) { const t = s('text', { x, y, ...attrs }, parent); t.textContent = str; return t; }
  const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cr = (v) => '₹ ' + v.toFixed(2) + ' Cr';
  const sqft = (n) => n.toLocaleString('en-IN') + ' sq ft';

  let seed = 20291;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  // ---------------------------------------------------------------- data
  const units = [];
  for (let f = 1; f <= P.floors; f++) {
    const stack = P.penthouseFloors.includes(f) ? P.penthouseStack : P.standardStack;
    stack.forEach((u, i) => {
      const id = `${String(f).padStart(2, '0')}-${u.no}`;
      const pSold = 0.22 + f * 0.017 + (u.type === 'T2' ? 0.12 : 0);
      const r = rnd();
      let status = r < pSold ? 'sold' : r < pSold + 0.09 ? 'hold' : 'available';
      if (P.overrides[id]) status = P.overrides[id];
      const t = P.types[u.type];
      const corner = i % 2 === 0 ? 1.02 : 1;
      units.push({ id, floor: f, idx: i, count: stack.length, ...u, t, status, price: t.basePrice * (1 + 0.006 * (f - 1)) * corner });
    });
  }
  const byId = Object.fromEntries(units.map((u) => [u.id, u]));
  const floorUnits = (f) => units.filter((u) => u.floor === f);
  const typeKeys = Object.keys(P.types);

  $$('[data-bind]').forEach((el) => { const v = P[el.dataset.bind]; if (v) el.textContent = v; });

  // ---------------------------------------------------------------- smooth scroll
  let lenis = null;
  if (!reduced && window.Lenis) {
    lenis = new Lenis({ lerp: 0.1 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  gsap.registerPlugin(ScrollTrigger);
  function goTo(target) {
    const el = typeof target === 'string' ? $(target) : target;
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset: -70, duration: 1.4 });
    else el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  }
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href'); if (id.length < 2) return;
    const el = $(id); if (!el) return; e.preventDefault(); goTo(el);
  }));
  const nav = $('#nav');
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, 2600);
  }

  // ---------------------------------------------------------------- HERO
  (function hero() {
    const stats = [[P.floors, 'Floors'], [units.length, 'Residences'], [P.landArea.replace(' acres', ''), 'Acres'], [P.possession.split(' ')[1], 'Possession']];
    $('#heroStats').innerHTML = stats.map(([v, l]) => `<div><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('');

    // city silhouette
    const city = $('.hero-city');
    for (let layer = 0; layer < 2; layer++) {
      let x = -20;
      const col = layer ? '#0b0c14' : '#171830';
      while (x < 1620) {
        const w = 30 + rnd() * 70, h = (layer ? 40 : 90) + rnd() * (layer ? 110 : 150);
        s('rect', { x, y: 300 - h, width: w, height: h, fill: col }, city);
        for (let wy = 300 - h + 10; wy < 295; wy += 14) for (let wx = x + 6; wx < x + w - 6; wx += 12)
          if (rnd() < (layer ? 0.18 : 0.1)) s('rect', { x: wx, y: wy, width: 4, height: 6, fill: layer ? '#e9b86f' : '#8d7aa8', opacity: 0.5 + rnd() * 0.5 }, city);
        x += w + rnd() * 18;
      }
    }

    // tower
    const svg = $('#heroTower');
    const defs = s('defs', {}, svg);
    const g1 = s('linearGradient', { id: 'tw', x1: 0, x2: 1, y1: 0, y2: 0 }, defs);
    s('stop', { offset: 0, 'stop-color': '#3a3f57' }, g1); s('stop', { offset: 0.55, 'stop-color': '#1d2030' }, g1); s('stop', { offset: 1, 'stop-color': '#12131c' }, g1);
    const fh = 28, base = 800, x0 = 110, w = 200;
    // podium
    s('rect', { x: 70, y: base, width: 280, height: 100, fill: '#141520' }, svg);
    for (let i = 0; i < 9; i++) s('rect', { x: 82 + i * 30, y: base + 16, width: 22, height: 70, fill: '#ffcf8f', opacity: 0.55 }, svg);
    s('rect', { x: 64, y: base - 4, width: 292, height: 6, fill: '#c9a46a' }, svg);
    for (let f = 0; f < P.floors; f++) {
      const y = base - (f + 1) * fh;
      const g = s('g', { class: 'hfloor' }, svg);
      s('rect', { x: x0, y, width: w, height: fh, fill: 'url(#tw)' }, g);
      s('rect', { x: x0 - 6, y: y + fh - 3, width: w + 12, height: 3, fill: '#2a2d3c' }, g);
      for (let k = 0; k < 8; k++) s('rect', { x: x0 + 6 + k * 24.2, y: y + 4, width: 20, height: fh - 10, class: 'hwin' + (rnd() < 0.5 ? ' lit' : ''), fill: '#283152' }, g);
      if (f % 2 === 1) s('rect', { x: x0 + w, y: y + fh - 12, width: 16, height: 10, fill: 'none', stroke: '#5a5f78', 'stroke-width': 1.2 }, g);
    }
    const top = base - P.floors * fh;
    const crown = s('g', { class: 'hcrown' }, svg);
    s('rect', { x: x0 + 20, y: top - 60, width: 10, height: 60, fill: '#2a2d3c' }, crown);
    s('rect', { x: x0 + w - 30, y: top - 90, width: 10, height: 90, fill: '#2a2d3c' }, crown);
    s('rect', { x: x0, y: top - 4, width: w, height: 4, fill: '#e2c48f' }, crown);
    s('rect', { x: x0 + 40, y: top - 34, width: w - 80, height: 30, fill: '#1d2030' }, crown);
    s('rect', { x: x0 + 40, y: top - 34, width: w - 80, height: 3, fill: '#e2c48f', opacity: 0.8 }, crown);

    const floorsEls = $$('.hfloor', svg);
    const counter = $('#floorCount');
    if (reduced) { counter.textContent = P.floors; $$('.hwin.lit', svg).forEach((w) => w.setAttribute('fill', '#ffd9a0')); return; }
    gsap.set(floorsEls, { scaleY: 0, opacity: 0, transformOrigin: '50% 100%' });
    gsap.set(crown, { opacity: 0, y: 20 });
    gsap.set('.hero-copy-2', { y: 40 });
    const tl = gsap.timeline({
      scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom bottom', scrub: 0.6 },
      onUpdate() {
        const n = floorsEls.filter((e) => gsap.getProperty(e, 'opacity') > 0.5).length;
        counter.textContent = String(n).padStart(2, '0');
      },
    });
    tl.to('.hero-copy-1', { opacity: 0, y: -40, duration: 0.12 }, 0.08)
      .to(floorsEls, { scaleY: 1, opacity: 1, duration: 0.03, stagger: 0.022, ease: 'power1.out' }, 0.02)
      .to(crown, { opacity: 1, y: 0, duration: 0.06 })
      .to($$('.hwin.lit', svg), { attr: { fill: '#ffd9a0' }, duration: 0.05, stagger: { each: 0.0006, from: 'random' } })
      .to('.hero-copy-2', { opacity: 1, y: 0, duration: 0.1 }, '-=0.05')
      .to({}, { duration: 0.08 });
  })();

  // ---------------------------------------------------------------- FILTERS + STACKING PLAN
  const filter = { type: 'all', availOnly: false };
  const match = (u) => (filter.type === 'all' || u.type === filter.type) && (!filter.availOnly || u.status === 'available');
  let activeFloor = 19;

  (function filters() {
    const box = $('#filters');
    const chips = [['all', 'All residences'], ...typeKeys.map((k) => [k, P.types[k].name])];
    box.innerHTML = chips.map(([k, l]) => `<button class="chip" data-type="${k}" aria-pressed="${k === 'all'}">${esc(l)}</button>`).join('')
      + `<span class="sep"></span><button class="chip" id="availChip" aria-pressed="false">Available only</button><span class="count" id="availCount"></span>`;
    box.addEventListener('click', (e) => {
      const b = e.target.closest('.chip'); if (!b) return;
      if (b.id === 'availChip') { filter.availOnly = !filter.availOnly; b.setAttribute('aria-pressed', filter.availOnly); }
      else { filter.type = b.dataset.type; $$('.chip[data-type]', box).forEach((c) => c.setAttribute('aria-pressed', c === b)); }
      applyFilter();
    });
  })();
  function setTypeFilter(k) {
    filter.type = k; $$('#filters .chip[data-type]').forEach((c) => c.setAttribute('aria-pressed', c.dataset.type === k)); applyFilter();
  }

  (function stacking() {
    const svg = $('#stackSvg');
    const W = 460, rowH = 22, gap = 4, top = 70, left = 52;
    const H = top + P.floors * (rowH + gap) + 60;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    // crown
    s('rect', { x: left + 40, y: 18, width: W - left - 80, height: 34, fill: '#1a1b20', stroke: 'rgba(241,236,227,.15)' }, svg);
    txt(svg, (W + left) / 2, 40, 'SKY CROWN', { 'text-anchor': 'middle', class: 'flabel', 'letter-spacing': '3' });
    for (let f = P.floors; f >= 1; f--) {
      const y = top + (P.floors - f) * (rowH + gap);
      const g = s('g', { class: 'floor', 'data-floor': f, tabindex: 0, role: 'button', 'aria-label': `Floor ${f}` }, svg);
      s('rect', { class: 'band', x: 0, y: y - 2, width: W, height: rowH + 4, rx: 4 }, g);
      txt(g, 8, y + rowH / 2 + 4, 'L' + String(f).padStart(2, '0'), { class: 'flabel' });
      const fu = floorUnits(f), uw = (W - left - 8 - (fu.length - 1) * 4) / fu.length;
      fu.forEach((u, i) => {
        const r = s('rect', { class: 'unit', 'data-id': u.id, x: left + i * (uw + 4), y, width: uw, height: rowH, rx: 3, fill: STATUS_COL[u.status] }, g);
        s('title', {}, r).textContent = `${u.id} · ${u.t.name} · ${STATUS_TXT[u.status]}`;
      });
    }
    const py = top + P.floors * (rowH + gap) + 6;
    s('rect', { x: left, y: py, width: W - left - 8, height: 34, fill: '#1a1b20', stroke: 'rgba(241,236,227,.15)' }, svg);
    txt(svg, (W + left) / 2, py + 22, 'LOBBY · RETAIL · DROP-OFF', { 'text-anchor': 'middle', class: 'flabel', 'letter-spacing': '2' });
    svg.addEventListener('click', (e) => { const g = e.target.closest('.floor'); if (g) selectFloor(+g.dataset.floor); });
    svg.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { const g = e.target.closest('.floor'); if (g) { e.preventDefault(); selectFloor(+g.dataset.floor); } } });
  })();

  function applyFilter() {
    $$('#stackSvg .unit').forEach((r) => r.classList.toggle('dim', !match(byId[r.dataset.id])));
    const n = units.filter((u) => match(u) && u.status === 'available').length;
    const m = units.filter((u) => filter.type === 'all' || u.type === filter.type).length;
    $('#availCount').innerHTML = `<b>${n}</b> available of ${m}`;
    renderFloorPanel();
  }

  function keyplan(f, size = 220) {
    const fu = floorUnits(f);
    const svg = s('svg', { viewBox: '0 0 220 220', class: 'keyplan', role: 'img', 'aria-label': `Key plan, floor ${f}` });
    s('rect', { x: 4, y: 4, width: 212, height: 212, rx: 8, fill: 'none', stroke: 'rgba(241,236,227,.25)' }, svg);
    const quads = fu.length === 4
      ? [[10, 10, 98, 98], [112, 10, 98, 98], [112, 112, 98, 98], [10, 112, 98, 98]]
      : [[10, 10, 98, 200], [112, 10, 98, 200]];
    fu.forEach((u, i) => {
      const [x, y, w, h] = quads[i];
      const g = s('g', { class: 'ku', 'data-id': u.id, tabindex: 0, role: 'button', 'aria-label': `Residence ${u.id}` }, svg);
      s('rect', { x, y, width: w, height: h, rx: 6, fill: STATUS_COL[u.status], opacity: match(u) ? 1 : 0.25 }, g);
      txt(g, x + w / 2, y + h / 2 + 5, u.no, { 'text-anchor': 'middle' });
    });
    s('rect', { x: 88, y: 88, width: 44, height: 44, rx: 4, fill: '#0c0d0f', stroke: 'rgba(241,236,227,.3)' }, svg);
    txt(svg, 110, 114, 'CORE', { 'text-anchor': 'middle', style: 'font:600 9px Manrope;fill:#a29d94;letter-spacing:1px' });
    svg.style.maxWidth = size + 'px';
    return svg;
  }

  function selectFloor(f) {
    activeFloor = f;
    $$('#stackSvg .floor').forEach((g) => g.classList.toggle('active', +g.dataset.floor === f));
    renderFloorPanel();
  }
  function renderFloorPanel() {
    const f = activeFloor, fu = floorUnits(f);
    const avail = fu.filter((u) => u.status === 'available').length;
    const panel = $('#floorPanel');
    panel.innerHTML = `<div class="fp-head"><h3><small>${P.penthouseFloors.includes(f) ? 'Penthouse level' : 'Residential level'}</small>Floor ${f}</h3>
      <p>${avail} of ${fu.length} available<br>${fu.length} residences on this floor</p></div>
      <div class="fp-body"><div class="kp"></div><ul class="unit-list">${fu.map((u) => `
        <li><button class="unit-row ${u.status === 'sold' ? 'is-sold' : ''}" data-id="${u.id}" ${match(u) ? '' : 'style="opacity:.35"'}>
          <span class="no">${u.no}</span>
          <span class="meta"><b>${esc(u.t.name)}</b><span>${sqft(u.t.carpet)} carpet · ${esc(u.facing)}</span></span>
          <span class="pill ${u.status}">${STATUS_TXT[u.status]}</span>
          <span class="price">${u.status === 'sold' ? '—' : cr(u.price)}</span>
        </button></li>`).join('')}</ul></div>`;
    $('.kp', panel).appendChild(keyplan(f));
  }
  $('#floorPanel').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) openResidence(b.dataset.id, b); });
  $('#floorPanel').addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.ku')) { e.preventDefault(); openResidence(e.target.dataset.id, e.target); } });
  selectFloor(activeFloor); applyFilter();

  // ---------------------------------------------------------------- RESIDENCE DRAWER
  let lastFocus = null, currentUnit = null;
  function openResidence(id, from) {
    const u = byId[id]; if (!u) return;
    currentUnit = u; lastFocus = from || document.activeElement;
    const room = P.rooms[u.t.rooms[0]];
    $('#drawerBody').innerHTML = `
      <p class="eyebrow">Floor ${u.floor} · Residence ${u.no}</p>
      <h3 class="dr-title" id="drawerTitle">${u.id}</h3>
      <p class="dr-sub">${esc(u.t.name)} · ${esc(u.t.label)} · <span class="pill ${u.status}">${STATUS_TXT[u.status]}</span></p>
      <div class="dr-img"><img src="${room.thumb}" alt="${esc(room.title)} preview"><span class="tag">360° tour available</span></div>
      <div class="dr-grid">
        <div><span>Carpet area</span><b>${sqft(u.t.carpet)}</b></div><div><span>Super area</span><b>${sqft(u.t.superArea)}</b></div>
        <div><span>Bedrooms</span><b>${u.t.bhk}</b></div><div><span>Bathrooms</span><b>${u.t.baths}</b></div>
        <div><span>Facing</span><b>${esc(u.facing)}</b></div><div><span>View</span><b>${esc(u.view)}</b></div>
      </div>
      <div class="dr-price"><div><b>${u.status === 'sold' ? 'Sold' : cr(u.price)}</b><small>${esc(P.priceNote)}</small></div></div>
      <div class="dr-actions">
        <button class="btn btn-gold" data-act="tour">Step inside in 360°</button>
        <div class="row"><button class="btn btn-ghost" data-act="plan">Floor plan</button><button class="btn btn-ghost" data-act="enquire">${u.status === 'sold' ? 'Join waitlist' : 'Enquire'}</button></div>
        <button class="btn btn-ghost" data-act="share">Copy link to this residence</button>
      </div>`;
    const d = $('#drawer'); d.classList.add('open'); d.setAttribute('aria-hidden', 'false');
    if (lenis) lenis.stop();
    history.replaceState(null, '', '#residence-' + id);
    setTimeout(() => $('.drawer-x').focus(), 50);
  }
  function closeDrawer() {
    const d = $('#drawer'); if (!d.classList.contains('open')) return;
    d.classList.remove('open'); d.setAttribute('aria-hidden', 'true');
    if (lenis) lenis.start();
    history.replaceState(null, '', location.pathname + location.search);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  $('#drawer').addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) return closeDrawer();
    const a = e.target.closest('[data-act]'); if (!a || !currentUnit) return;
    const u = currentUnit;
    if (a.dataset.act === 'share') {
      const link = location.href.split('#')[0] + '#residence-' + u.id;
      (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(() => toast('Link copied — send it to your buyer'), () => toast(link));
      return;
    }
    closeDrawer();
    if (a.dataset.act === 'tour') { openTour(u.t.rooms[0], u); goTo('#tour'); }
    if (a.dataset.act === 'plan') { selectPlan(u.type); goTo('#plans'); }
    if (a.dataset.act === 'enquire') { setInterest(`Residence ${u.id} (${u.t.name})`); goTo('#enquire'); }
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrawer(); });

  // ---------------------------------------------------------------- MASTERPLAN
  (function masterplan() {
    const svg = $('#mpSvg'), tip = $('#mpTip'), side = $('#mpSide'), canvas = $('.mp-canvas');
    const defs = s('defs', {}, svg);
    const pat = s('pattern', { id: 'grass', width: 8, height: 8, patternUnits: 'userSpaceOnUse' }, defs);
    s('rect', { width: 8, height: 8, fill: '#151b17' }, pat); s('circle', { cx: 2, cy: 2, r: 0.7, fill: '#1d261f' }, pat);
    s('rect', { width: 1000, height: 680, fill: 'url(#grass)' }, svg);
    // site boundary
    s('path', { d: 'M40 60 Q40 30 70 30 L960 30 Q980 30 980 60 L980 640 Q980 660 960 660 L70 660 Q40 660 40 630 Z', fill: 'none', stroke: '#c9a46a', 'stroke-dasharray': '10 8', 'stroke-width': 2, opacity: 0.6 }, svg);
    // roads
    const road = (d, w = 26) => { s('path', { d, fill: 'none', stroke: '#2a2f2c', 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg); s('path', { d, fill: 'none', stroke: '#555b56', 'stroke-width': 1.5, 'stroke-dasharray': '10 10' }, svg); };
    road('M310 690 L310 600 Q310 560 350 560 L540 560 Q580 560 580 520 L580 90 Q580 60 550 60 L110 60 Q80 60 80 90 L80 530 Q80 560 110 560 L310 560');
    road('M580 330 L980 330', 22); road('M780 60 L780 640', 22);
    // trees
    const tree = (x, y, r = 11) => { s('circle', { cx: x + 2, cy: y + 3, r, fill: '#0e120f', opacity: 0.6 }, svg); s('circle', { cx: x, cy: y, r, fill: '#2c4532' }, svg); s('circle', { cx: x - r * 0.3, cy: y - r * 0.3, r: r * 0.45, fill: '#3b5a41' }, svg); };
    for (let x = 120; x < 560; x += 34) { tree(x, 94); tree(x, 528); }
    for (let y = 120; y < 520; y += 36) { tree(112, y, 10); tree(548, y, 10); }
    // central lawn & amphitheatre
    s('ellipse', { cx: 330, cy: 340, rx: 150, ry: 110, fill: '#223a29', stroke: '#3a5a42' }, svg);
    s('ellipse', { cx: 330, cy: 340, rx: 175, ry: 135, fill: 'none', stroke: '#8a7a5a', 'stroke-width': 3, 'stroke-dasharray': '2 7', 'stroke-linecap': 'round' }, svg);
    for (let i = 0; i < 4; i++) s('path', { d: `M${280 - i * 12} ${395 + i * 9} Q330 ${425 + i * 12} ${380 + i * 12} ${395 + i * 9}`, fill: 'none', stroke: '#4c6a52', 'stroke-width': 3 }, svg);
    // tower A (live) & tower B (phase 2)
    const towerA = s('g', {}, svg);
    s('rect', { x: 140, y: 140, width: 120, height: 110, rx: 6, fill: '#2a2620', stroke: '#c9a46a', 'stroke-width': 2.5 }, towerA);
    s('rect', { x: 182, y: 177, width: 36, height: 36, fill: '#151410', stroke: '#c9a46a', 'stroke-width': 1 }, towerA);
    txt(towerA, 200, 270, 'TOWER A · LIVE', { 'text-anchor': 'middle', style: 'font:700 11px Manrope;fill:#e2c48f;letter-spacing:2px' });
    s('rect', { x: 400, y: 140, width: 110, height: 100, rx: 6, fill: 'none', stroke: '#8d8a84', 'stroke-width': 2, 'stroke-dasharray': '6 5' }, svg);
    txt(svg, 455, 195, 'TOWER B', { 'text-anchor': 'middle', style: 'font:700 11px Manrope;fill:#8d8a84;letter-spacing:2px' });
    txt(svg, 455, 211, 'PHASE 2', { 'text-anchor': 'middle', style: 'font:500 10px Manrope;fill:#6d6a64;letter-spacing:2px' });
    // clubhouse & pool
    s('rect', { x: 150, y: 430, width: 120, height: 70, rx: 6, fill: '#262b28', stroke: '#4d5650' }, svg);
    s('rect', { x: 290, y: 445, width: 110, height: 44, rx: 18, fill: '#1f6f80', stroke: '#5fb3c4' }, svg);
    s('rect', { x: 420, y: 440, width: 90, height: 60, rx: 30, fill: '#2a3a2d', stroke: '#4c6a52' }, svg);
    // gate
    s('rect', { x: 282, y: 640, width: 56, height: 14, fill: '#c9a46a' }, svg);
    // villa plots
    const plotG = s('g', {}, svg);
    P.plots.forEach((p, i) => {
      const col = Math.floor(i / 6), row = i % 6;
      const px = [600, 684, 806][col], py = row < 3 ? 66 + row * 82 : 360 + (row - 3) * 82;
      const pw = col === 2 ? 150 : 78, ph = 72;
      const g = s('g', { class: 'plot', 'data-i': i, tabindex: 0, role: 'button', 'aria-label': `Plot ${p.id}, ${STATUS_TXT[p.status]}` }, plotG);
      s('rect', { x: px, y: py, width: pw, height: ph, rx: 5, fill: STATUS_COL[p.status], 'fill-opacity': p.status === 'sold' ? 0.75 : 0.88, stroke: '#0c0d0f', 'stroke-width': 1.5 }, g);
      txt(g, px + pw / 2, py + ph / 2 - 2, p.id, { 'text-anchor': 'middle', style: 'font:700 13px Manrope;fill:#0c0d0f' });
      txt(g, px + pw / 2, py + ph / 2 + 15, p.size + ' sq yd', { 'text-anchor': 'middle', style: 'font:500 10px Manrope;fill:#0c0d0f;opacity:.75' });
    });
    txt(svg, 600, 50, 'VILLA PLOTS · PHASE 3', { style: 'font:700 10px Manrope;fill:#a29d94;letter-spacing:2px' });
    // pins
    const pins = [
      [200, 195, 'Tower A — Aurelia', 'The tower on sale now: 24 floors, 92 residences, sky crown and podium retail.'],
      [210, 465, 'Clubhouse', 'Co-working lounge, gym, spa, indoor games and a residents’ café.'],
      [345, 467, 'Pool deck', 'Temperature-controlled lap pool with kids’ pool and cabanas.'],
      [330, 330, 'Central lawn & amphitheatre', 'A 1.2-acre lawn with a stepped amphitheatre for events.'],
      [465, 470, 'Kids’ play court', 'Soft-floor play zone with shaded seating for parents.'],
      [150, 340, 'Jogging & cycling loop', 'A 700 m loop around the central lawn.'],
      [310, 625, 'Entry plaza', 'Three-tier security, visitor lounge and drop-off.'],
      [455, 175, 'Tower B — Phase 2', 'Launching next. Register interest for early access pricing.'],
    ];
    pins.forEach(([x, y, title, body], i) => {
      const g = s('g', { class: 'pin', 'data-pin': i, tabindex: 0, role: 'button', 'aria-label': title }, svg);
      s('circle', { cx: x, cy: y, r: 13, fill: '#c9a46a', stroke: '#0c0d0f', 'stroke-width': 2 }, g);
      txt(g, x, y + 4.5, String(i + 1), { 'text-anchor': 'middle', style: 'font:700 12px Manrope;fill:#17130c;pointer-events:none' });
    });
    // north arrow
    const na = s('g', { transform: 'translate(520 630)' }, svg);
    s('path', { d: 'M0 -22 L9 8 L0 2 L-9 8 Z', fill: '#e2c48f' }, na); txt(na, 0, 24, 'N', { 'text-anchor': 'middle', style: 'font:700 11px Manrope;fill:#e2c48f' });

    const counts = (st) => P.plots.filter((p) => p.status === st).length;
    const defaultSide = () => {
      side.innerHTML = `<p class="eyebrow">Site overview</p><h4>${P.landArea}, two towers<br>and 18 villa plots</h4>
        <div class="mp-stats"><div><b style="color:var(--available)">${counts('available')}</b><span>Available</span></div><div><b style="color:var(--hold)">${counts('hold')}</b><span>On hold</span></div><div><b style="color:#9a9ca4">${counts('sold')}</b><span>Sold</span></div></div>
        <div class="legend" style="margin:0 0 14px"><span><i class="dot available"></i>Available</span><span><i class="dot hold"></i>Hold</span><span><i class="dot sold"></i>Sold</span></div>
        <ol>${pins.map((p) => `<li>${esc(p[2])}</li>`).join('')}</ol>`;
    };
    defaultSide();
    function showPlot(i) {
      const p = P.plots[i];
      $$('.plot', svg).forEach((g) => g.classList.toggle('sel', +g.dataset.i === i));
      side.innerHTML = `<p class="eyebrow">Villa plot</p><h4>${p.id}</h4><span class="pill ${p.status}">${STATUS_TXT[p.status]}</span>
        <dl class="kv"><dt>Plot size</dt><dd>${p.size} sq yd</dd><dt>Orientation</dt><dd>${esc(p.facing)}</dd><dt>Price</dt><dd>${p.status === 'sold' ? '—' : cr(p.price)}</dd><dt>Phase</dt><dd>Phase 3</dd></dl>
        <button class="btn btn-gold" style="width:100%" data-enq="Villa plot ${p.id}">${p.status === 'sold' ? 'Join waitlist' : 'Enquire about this plot'}</button>
        <button class="btn btn-ghost" style="width:100%;margin-top:10px" data-back>Back to overview</button>`;
    }
    function showPin(i) {
      const p = pins[i];
      side.innerHTML = `<p class="eyebrow">Amenity ${i + 1}</p><h4>${esc(p[2])}</h4><p class="lede" style="font-size:15px;margin-top:12px">${esc(p[3])}</p>
        ${i === 0 ? '<button class="btn btn-gold" style="width:100%" data-goto="#residences">Explore residences</button>' : ''}
        <button class="btn btn-ghost" style="width:100%;margin-top:10px" data-back>Back to overview</button>`;
    }
    side.addEventListener('click', (e) => {
      if (e.target.closest('[data-back]')) { $$('.plot', svg).forEach((g) => g.classList.remove('sel')); return defaultSide(); }
      const en = e.target.closest('[data-enq]'); if (en) { setInterest(en.dataset.enq); goTo('#enquire'); }
      const gt = e.target.closest('[data-goto]'); if (gt) goTo(gt.dataset.goto);
    });
    const act = (e) => {
      const pl = e.target.closest('.plot'); if (pl) return showPlot(+pl.dataset.i);
      const pn = e.target.closest('.pin'); if (pn) return showPin(+pn.dataset.pin);
    };
    svg.addEventListener('click', act);
    svg.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(e); } });
    svg.addEventListener('pointermove', (e) => {
      const pl = e.target.closest('.plot'), pn = e.target.closest('.pin');
      if (!pl && !pn) { tip.hidden = true; return; }
      const r = canvas.getBoundingClientRect();
      tip.style.left = (e.clientX - r.left) + 'px'; tip.style.top = (e.clientY - r.top) + 'px';
      if (pl) { const p = P.plots[+pl.dataset.i]; tip.innerHTML = `<b>${p.id}</b> · ${p.size} sq yd<br>${STATUS_TXT[p.status]}${p.status === 'sold' ? '' : ' · ' + cr(p.price)}`; }
      else tip.innerHTML = `<b>${esc(pins[+pn.dataset.pin][2])}</b>`;
      tip.hidden = false;
    });
    svg.addEventListener('pointerleave', () => { tip.hidden = true; });
  })();

  // ---------------------------------------------------------------- 360 TOUR
  let viewer = null, markers = null, tourRoom = 'living', tourUnit = null;
  const roomOrder = ['living', 'kitchen', 'bedroom', 'terrace'];
  function availableRooms() { return tourUnit ? tourUnit.t.rooms : roomOrder; }
  function renderTabs() {
    $('#tourTabs').innerHTML = availableRooms().map((k) => {
      const r = P.rooms[k];
      return `<button class="tour-tab" role="tab" data-room="${k}" aria-selected="${k === tourRoom}"><img src="${r.thumb}" alt="">${esc(r.title)}</button>`;
    }).join('');
  }
  function chip() {
    const r = P.rooms[tourRoom];
    $('#tourChip').innerHTML = `<b>${esc(r.title)}</b><span>${tourUnit ? `Residence ${tourUnit.id} · ${esc(tourUnit.t.name)}` : 'Sample residence · Concept render'}</span>`;
  }
  function markerList(key) {
    const rooms = availableRooms();
    return P.rooms[key].hotspots.filter((h) => !h.go || rooms.includes(h.go)).map((h, i) => h.go
      ? { id: `go-${key}-${i}`, position: { yaw: h.yaw, pitch: h.pitch }, html: `<div class="hot"><div class="ring">→</div><div class="lbl">${esc(h.label)}</div></div>`, anchor: 'center left', data: { go: h.go }, tooltip: { content: `Walk to the ${esc(h.label.toLowerCase())}`, position: 'top center' } }
      : { id: `info-${key}-${i}`, position: { yaw: h.yaw, pitch: h.pitch }, html: '<div class="info-dot">i</div>', anchor: 'center center', tooltip: { content: esc(h.info), position: 'top center' } });
  }
  function initViewer() {
    if (viewer || !window.PSV) return;
    const r = P.rooms[tourRoom];
    viewer = new PSV.Viewer({
      container: $('#viewer'), panorama: r.file, defaultYaw: r.yaw, defaultPitch: -0.04, defaultZoomLvl: 20,
      mousewheelCtrlKey: true, loadingTxt: 'Loading the room…', navbar: ['zoom', 'move', 'fullscreen'],
      plugins: [[PSV.MarkersPlugin, { markers: markerList(tourRoom) }]],
    });
    markers = viewer.getPlugin(PSV.MarkersPlugin);
    markers.addEventListener('select-marker', ({ marker }) => { const d = marker.config.data; if (d && d.go) goRoom(d.go); });
  }
  function goRoom(key) {
    if (!P.rooms[key]) return;
    tourRoom = key; renderTabs(); chip();
    if (!viewer) return;
    const r = P.rooms[key];
    markers.clearMarkers();
    viewer.setPanorama(r.file, { position: { yaw: r.yaw, pitch: -0.04 }, zoom: 20, transition: { speed: 1400, rotation: true, effect: 'fade' } })
      .then(() => { if (tourRoom === key) markers.setMarkers(markerList(key)); }).catch(() => {});
  }
  function openTour(key, unit) {
    tourUnit = unit || null;
    if (!availableRooms().includes(key)) key = availableRooms()[0];
    initViewer(); goRoom(key);
  }
  $('#tourTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-room]'); if (b) { initViewer(); goRoom(b.dataset.room); } });
  renderTabs(); chip();
  new IntersectionObserver((en, ob) => { if (en.some((x) => x.isIntersecting)) { initViewer(); ob.disconnect(); } }, { rootMargin: '600px' }).observe($('#tour'));

  // ---------------------------------------------------------------- FLOOR PLANS
  // Indicative layouts in metres: [name, x, y, w, h]
  const LAYOUTS = {
    T2: [['Balcony', 0, 0, 6.2, 1.6], ['Living & dining', 0, 1.6, 6.2, 4.4], ['Kitchen', 6.2, 0, 4.2, 3.0], ['Utility', 6.2, 3.0, 2.0, 1.6], ['Bath 2', 8.2, 3.0, 2.2, 1.6], ['Foyer', 6.2, 4.6, 4.2, 1.4], ['Bedroom 2', 0, 6.0, 3.8, 3.4], ['Bath 1', 3.8, 6.0, 1.9, 3.4], ['Master bedroom', 5.7, 6.0, 4.7, 3.4]],
    T3: [['Balcony', 0, 0, 7.2, 1.6], ['Living & dining', 0, 1.6, 7.2, 4.6], ['Kitchen', 7.2, 0, 6.4, 3.0], ['Utility', 7.2, 3.0, 2.6, 1.6], ['Powder', 9.8, 3.0, 2.0, 1.6], ['Store', 11.8, 3.0, 1.8, 1.6], ['Foyer', 7.2, 4.6, 6.4, 1.6], ['Bedroom 2', 0, 6.2, 3.8, 4.0], ['Bath 2', 3.8, 6.2, 2.0, 2.0], ['Bath 3', 3.8, 8.2, 2.0, 2.0], ['Bedroom 3', 5.8, 6.2, 3.4, 4.0], ['Master bedroom', 9.2, 6.2, 4.4, 4.0], ['Balcony 2', 9.2, 10.2, 4.4, 1.4]],
    T3S: [['Balcony', 0, 0, 8.0, 1.8], ['Living & dining', 0, 1.8, 8.0, 4.8], ['Kitchen', 8.0, 0, 6.6, 3.2], ['Utility', 8.0, 3.2, 2.8, 1.6], ['Powder', 10.8, 3.2, 1.9, 1.6], ['Study', 12.7, 3.2, 1.9, 3.4], ['Foyer', 8.0, 4.8, 4.7, 1.8], ['Bedroom 2', 0, 6.6, 4.0, 4.2], ['Bath 2', 4.0, 6.6, 2.0, 2.1], ['Bath 3', 4.0, 8.7, 2.0, 2.1], ['Bedroom 3', 6.0, 6.6, 3.6, 4.2], ['Master bedroom', 9.6, 6.6, 5.0, 4.2], ['Balcony 2', 9.6, 10.8, 5.0, 1.4]],
    PH: [['Sky terrace & pool', 0, 0, 20, 3.4], ['Living', 0, 3.4, 8.4, 6.0], ['Dining', 8.4, 3.4, 5.2, 6.0], ['Kitchen', 13.6, 3.4, 6.4, 3.6], ['Pantry', 13.6, 7.0, 3.2, 2.4], ['Staff room', 16.8, 7.0, 3.2, 2.4], ['Family lounge', 0, 9.4, 5.6, 4.6], ['Foyer', 5.6, 9.4, 4.0, 2.0], ['Powder', 5.6, 11.4, 2.0, 2.6], ['Bath 4', 7.6, 11.4, 2.0, 2.6], ['Bedroom 4', 9.6, 9.4, 3.6, 4.6], ['Bedroom 3', 13.2, 9.4, 3.4, 4.6], ['Bedroom 2', 16.6, 9.4, 3.4, 4.6], ['Master suite', 0, 14.0, 7.6, 4.6], ['Walk-in wardrobe', 7.6, 14.0, 3.0, 2.3], ['Master bath', 7.6, 16.3, 3.0, 2.3], ['Bath 2', 10.6, 14.0, 2.4, 2.3], ['Bath 3', 10.6, 16.3, 2.4, 2.3], ['Study', 13.0, 14.0, 3.6, 4.6], ['Media room', 16.6, 14.0, 3.4, 4.6]],
  };
  const ftin = (m) => { const inch = Math.round(m * 39.3701); return `${Math.floor(inch / 12)}'${inch % 12}"`; };
  const outdoor = (n) => /balcony|terrace/i.test(n);
  let planType = 'T3S';
  function selectPlan(k) {
    planType = k;
    $$('#planTabs .plan-tab').forEach((b) => b.setAttribute('aria-selected', b.dataset.type === k));
    drawPlan();
  }
  $('#planTabs').innerHTML = typeKeys.map((k) => `<button class="plan-tab" role="tab" data-type="${k}" aria-selected="${k === planType}">${esc(P.types[k].name)}</button>`).join('');
  $('#planTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-type]'); if (b) selectPlan(b.dataset.type); });
  function drawPlan() {
    const L = LAYOUTS[planType], t = P.types[planType], svg = $('#planSvg');
    svg.innerHTML = '';
    const W = Math.max(...L.map((r) => r[1] + r[3])), H = Math.max(...L.map((r) => r[2] + r[4]));
    const sc = Math.min(64, 900 / W), pad = 30;
    svg.setAttribute('viewBox', `0 0 ${W * sc + pad * 2} ${H * sc + pad * 2 + 40}`);
    const defs = s('defs', {}, svg);
    const hp = s('pattern', { id: 'hatch', width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
    s('rect', { width: 8, height: 8, fill: '#f6efe2' }, hp); s('line', { x1: 0, y1: 0, x2: 0, y2: 8, stroke: '#d8c7a6', 'stroke-width': 2 }, hp);
    const X = (m) => pad + m * sc, Y = (m) => pad + m * sc;
    L.forEach(([n, x, y, w, h]) => {
      const g = s('g', { class: 'room' + (outdoor(n) ? ' balcony' : '') }, svg);
      s('rect', { x: X(x), y: Y(y), width: w * sc, height: h * sc, class: 'rf' }, g);
      s('rect', { x: X(x), y: Y(y), width: w * sc, height: h * sc, fill: 'none', class: 'iwall' }, g);
      const small = w * sc < 120 || h * sc < 70;
      txt(g, X(x + w / 2), Y(y + h / 2) - (small ? 2 : 4), n, { 'text-anchor': 'middle', class: 'rname', style: small ? 'font-size:11px' : '' });
      txt(g, X(x + w / 2), Y(y + h / 2) + (small ? 12 : 14), `${ftin(w)} × ${ftin(h)}`, { 'text-anchor': 'middle', class: 'rdim', style: small ? 'font-size:10px' : '' });
      s('title', {}, g).textContent = `${n}: ${w.toFixed(1)} m × ${h.toFixed(1)} m`;
    });
    // outer wall around indoor rooms
    const ind = L.filter((r) => !outdoor(r[0]));
    const minX = Math.min(...ind.map((r) => r[1])), minY = Math.min(...ind.map((r) => r[2]));
    const maxX = Math.max(...ind.map((r) => r[1] + r[3])), maxY = Math.max(...ind.map((r) => r[2] + r[4]));
    s('rect', { x: X(minX), y: Y(minY), width: (maxX - minX) * sc, height: (maxY - minY) * sc, class: 'wall' }, svg);
    // windows on the outer edge facing the balcony
    for (let i = 0; i < 4; i++) { const wx = X(minX) + ((maxX - minX) * sc) * (0.08 + i * 0.12); s('line', { x1: wx, y1: Y(minY), x2: wx + 50, y2: Y(minY), stroke: '#fbf8f2', 'stroke-width': 3 }, svg); s('line', { x1: wx, y1: Y(minY) - 2, x2: wx + 50, y2: Y(minY) - 2, stroke: '#1c1c1f', 'stroke-width': 1 }, svg); s('line', { x1: wx, y1: Y(minY) + 2, x2: wx + 50, y2: Y(minY) + 2, stroke: '#1c1c1f', 'stroke-width': 1 }, svg); }
    // scale bar + north
    const by = Y(H) + 26;
    s('rect', { x: pad, y: by, width: sc, height: 5, fill: '#1c1c1f' }, svg); s('rect', { x: pad + sc, y: by, width: sc, height: 5, fill: '#fff', stroke: '#1c1c1f' }, svg);
    txt(svg, pad + sc * 2 + 10, by + 6, '2 m · indicative plan, not to scale for construction', { class: 'rdim' });
    const na = s('g', { transform: `translate(${X(W) - 10} ${by})` }, svg);
    s('path', { d: 'M0 -14 L6 6 L0 2 L-6 6 Z', fill: '#1c1c1f' }, na); txt(na, 14, 4, 'N', { class: 'rname' });

    const availN = units.filter((u) => u.type === planType && u.status === 'available').length;
    const from = Math.min(...units.filter((u) => u.type === planType).map((u) => u.price));
    $('#planSide').innerHTML = `<p class="eyebrow">${esc(t.label)}</p><h3>${esc(t.name)}</h3><p class="sub">${availN} residences available</p>
      <dl><dt>Carpet area</dt><dd>${sqft(t.carpet)}</dd><dt>Super area</dt><dd>${sqft(t.superArea)}</dd><dt>Bedrooms</dt><dd>${t.bhk}</dd><dt>Bathrooms</dt><dd>${t.baths}</dd><dt>Balconies / terrace</dt><dd>${t.balconies}</dd></dl>
      <p class="sub" style="margin:0">Starting from</p><p class="from">${cr(from)}</p>
      <button class="btn btn-gold" data-pact="tour">Step inside in 360°</button>
      <button class="btn btn-dark" data-pact="avail">See available ${esc(t.name)} homes</button>
      <button class="btn btn-ghost" data-pact="pdf">Download plan (PDF)</button>`;
  }
  $('#planSide').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pact]'); if (!b) return;
    const sample = units.find((u) => u.type === planType && u.status === 'available') || units.find((u) => u.type === planType);
    if (b.dataset.pact === 'tour') { openTour(P.types[planType].rooms[0], sample); goTo('#tour'); }
    if (b.dataset.pact === 'avail') { setTypeFilter(planType); selectFloor(sample.floor); goTo('#residences'); }
    if (b.dataset.pact === 'pdf') toast('PDF download is switched on in the live version');
  });
  drawPlan();

  // ---------------------------------------------------------------- LOCATION
  (function location() {
    const svg = $('#locSvg');
    for (let x = 0; x <= 1000; x += 50) s('line', { x1: x, y1: 0, x2: x, y2: 620, stroke: '#16191d' }, svg);
    for (let y = 0; y <= 620; y += 50) s('line', { x1: 0, y1: y, x2: 1000, y2: y, stroke: '#16191d' }, svg);
    s('path', { d: 'M0 560 Q200 520 320 560 T620 540 T1000 580 L1000 620 L0 620 Z', fill: '#122030' }, svg);
    s('ellipse', { cx: 730, cy: 470, rx: 110, ry: 62, fill: '#15251a' }, svg);
    const roads = ['M-10 420 Q300 330 500 310 T1010 140', 'M120 -10 Q260 200 500 310 T760 630', 'M0 210 L1000 250', 'M300 630 Q380 400 640 220 T900 -10'];
    roads.forEach((d, i) => s('path', { d, fill: 'none', stroke: i === 0 ? '#3b3427' : '#262a30', 'stroke-width': i === 0 ? 16 : 7, 'stroke-linecap': 'round' }, svg));
    s('path', { d: roads[0], fill: 'none', stroke: '#c9a46a', 'stroke-width': 1.5, 'stroke-dasharray': '14 10', opacity: 0.8 }, svg);
    s('path', { d: 'M90 60 Q350 200 610 220 T980 150', fill: 'none', stroke: '#5b78c9', 'stroke-width': 3, 'stroke-dasharray': '2 8', 'stroke-linecap': 'round' }, svg);
    txt(svg, 40, 438, 'EXPRESSWAY', { style: 'font:700 10px Manrope;fill:#c9a46a;letter-spacing:3px', transform: 'rotate(-16 40 438)' });
    txt(svg, 860, 175, 'METRO (PROPOSED)', { style: 'font:700 9px Manrope;fill:#7a90d6;letter-spacing:2px' });
    const linkLine = s('line', { x1: 500, y1: 310, x2: 500, y2: 310, stroke: '#e2c48f', 'stroke-width': 1.5, 'stroke-dasharray': '4 5', opacity: 0 }, svg);
    P.landmarks.forEach((l, i) => {
      const g = s('g', { class: 'lm', 'data-i': i }, svg);
      s('circle', { cx: l.x, cy: l.y, r: 7, class: 'c', fill: '#a29d94', stroke: '#101215', 'stroke-width': 3 }, g);
      const right = l.x < 780;
      txt(g, l.x + (right ? 14 : -14), l.y - 2, l.name, { 'text-anchor': right ? 'start' : 'end', style: 'font:600 12px Manrope;fill:#f1ece3' });
      txt(g, l.x + (right ? 14 : -14), l.y + 14, l.time, { 'text-anchor': right ? 'start' : 'end', style: 'font:500 11px Manrope;fill:#c9a46a' });
    });
    const pin = s('g', {}, svg);
    const pulse = s('circle', { cx: 500, cy: 310, r: 14, fill: 'none', stroke: '#e2c48f', 'stroke-width': 2 }, pin);
    s('circle', { cx: 500, cy: 310, r: 10, fill: '#c9a46a', stroke: '#101215', 'stroke-width': 3 }, pin);
    txt(pin, 500, 290, P.name.toUpperCase(), { 'text-anchor': 'middle', style: 'font:700 13px Manrope;fill:#e2c48f;letter-spacing:3px' });
    if (!reduced) gsap.to(pulse, { attr: { r: 34 }, opacity: 0, duration: 1.8, repeat: -1, ease: 'power1.out' });
    const list = $('#locList');
    list.innerHTML = P.landmarks.map((l, i) => `<li data-i="${i}"><span>${esc(l.name)}</span><b>${esc(l.time)}</b></li>`).join('');
    const hl = (i) => {
      $$('.lm', svg).forEach((g) => g.classList.toggle('hl', +g.dataset.i === i));
      $$('li', list).forEach((li) => li.classList.toggle('hl', +li.dataset.i === i));
      if (i == null) { linkLine.setAttribute('opacity', 0); return; }
      const l = P.landmarks[i]; linkLine.setAttribute('x2', l.x); linkLine.setAttribute('y2', l.y); linkLine.setAttribute('opacity', 1);
    };
    list.addEventListener('pointerover', (e) => { const li = e.target.closest('li'); if (li) hl(+li.dataset.i); });
    list.addEventListener('pointerleave', () => hl(null));
    svg.addEventListener('pointerover', (e) => { const g = e.target.closest('.lm'); hl(g ? +g.dataset.i : null); });
  })();

  // ---------------------------------------------------------------- SPECS, AMENITIES
  $('#specList').innerHTML = P.specs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
  $('#amenList').innerHTML = P.amenities.map((a) => `<li>${esc(a)}</li>`).join('');

  // ---------------------------------------------------------------- ENQUIRY
  const sel = $('#interestSel');
  const baseOpts = [...typeKeys.map((k) => P.types[k].name), 'Villa plot', 'Not sure yet'];
  function setInterest(label) {
    sel.innerHTML = [label, ...baseOpts.filter((o) => o !== label)].map((o) => `<option>${esc(o)}</option>`).join('');
  }
  setInterest(baseOpts[0]);
  const waText = encodeURIComponent(`Hi, I'd like to know more about ${P.fullName}.`);
  $('#waBtn').href = `https://wa.me/${P.whatsapp}?text=${waText}`;
  $('#enquiryForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target, name = f.name.value.trim(), phone = f.phone.value.replace(/\D/g, '');
    f.name.setAttribute('aria-invalid', !name); f.phone.setAttribute('aria-invalid', phone.length < 10);
    if (!name || phone.length < 10) { toast(!name ? 'Please add your name' : 'Please add a valid mobile number'); return; }
    const done = $('#formDone');
    done.innerHTML = `<h3>Thank you, ${esc(name.split(' ')[0])}.</h3><p>A relationship manager will call you within 30 minutes about <b>${esc(f.interest.value)}</b>.</p><p style="margin-top:14px;font-size:12px">(Demo: no data was sent.)</p>`;
    done.hidden = false;
  });

  // ---------------------------------------------------------------- deep link + refresh
  const openFromHash = () => { const m = location.hash.match(/^#residence-(\d{2}-\d{2})$/); if (m && byId[m[1]]) { selectFloor(byId[m[1]].floor); goTo('#residences'); setTimeout(() => openResidence(m[1]), 900); } };
  addEventListener('load', () => { ScrollTrigger.refresh(); openFromHash(); });
})();
