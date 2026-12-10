import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { Viewer } from '@photo-sphere-viewer/core';
import { MarkersPlugin } from '@photo-sphere-viewer/markers-plugin';
import { drawPlan, PLAN_TYPES } from './plans.js';

gsap.registerPlugin(ScrollTrigger);
const P = window.PROJECT, F = P.film;
const $ = (q, r = document) => r.querySelector(q);
const $$ = (q, r = document) => [...r.querySelectorAll(q)];
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cr = (v) => '₹ ' + v.toFixed(2) + ' Cr';
const sqft = (n) => n.toLocaleString('en-IN') + ' sq ft';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ST = { available: 'Available', hold: 'On hold', sold: 'Sold' };
const COL = { available: '#34c27a', hold: '#f0a430', sold: '#8a8d93' };
const pad = (n, w = 3) => String(n).padStart(w, '0');

// ---------------------------------------------------------------- inventory
let seed = 20291; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const units = [];
for (let f = 1; f <= P.floors; f++) {
  const stack = P.penthouseFloors.includes(f) ? P.penthouseStack : P.standardStack;
  stack.forEach((u) => {
    const id = `${String(f).padStart(2, '0')}-${u.no}`, r = rnd(), pSold = 0.2 + f * 0.012 + (u.type === 'T2' ? 0.1 : 0);
    let status = r < pSold ? 'sold' : r < pSold + 0.08 ? 'hold' : 'available'; if (P.overrides[id]) status = P.overrides[id];
    const t = P.types[u.type];
    units.push({ id, floor: f, ...u, t, status, price: t.basePrice * (1 + 0.007 * (f - 1)) * (u.facing.startsWith('Aravalli') ? 1.06 : 1) });
  });
}
const byId = Object.fromEntries(units.map((u) => [u.id, u]));
const floorUnits = (f) => units.filter((u) => u.floor === f);
const floorStatus = (f) => { const fu = floorUnits(f); return fu.some((u) => u.status === 'available') ? 'available' : fu.some((u) => u.status === 'hold') ? 'hold' : 'sold'; };

// ---------------------------------------------------------------- smooth scroll
let lenis = null;
if (!reduced) { lenis = new Lenis({ lerp: 0.08 }); lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0); }
const goTo = (t) => {
  const el = typeof t === 'string' ? $(t) : t; if (!el) return;
  const y = () => el.getBoundingClientRect().top + scrollY;
  if (lenis) { lenis.resize(); lenis.scrollTo(y(), { duration: 1.4, force: true }); } else el.scrollIntoView({ behavior: 'smooth' });
  clearTimeout(goTo.t); goTo.t = setTimeout(() => { if (Math.abs(el.getBoundingClientRect().top) > 3) { if (lenis) lenis.scrollTo(y(), { immediate: true, force: true }); else scrollTo(0, y()); } }, 1600);
};
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => { const el = a.getAttribute('href').length > 1 && $(a.getAttribute('href')); if (el) { e.preventDefault(); goTo(el); } }));
function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2600); }

// ---------------------------------------------------------------- frame loading
const seqUrls = (name, n) => Array.from({ length: n }, (_, i) => `assets/frames/${name}/${pad(i)}.jpg`);
const filmUrls = [...seqUrls('descent', F.descent), ...seqUrls('build', F.build)];
const orbitUrls = seqUrls('orbit', F.orbit);
const cache = new Map();
function load(url) {
  if (cache.has(url)) return cache.get(url);
  const p = new Promise((res) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });
  cache.set(url, p); return p;
}
const imgs = {};
async function loadAll(urls, onEach) { let done = 0; await Promise.all(urls.map((u) => load(u).then((im) => { imgs[u] = im; onEach && onEach(++done / urls.length); }))); }

function drawCover(ctx, im, cw, ch) {
  if (!im) return;
  const ir = im.naturalWidth / im.naturalHeight, cr2 = cw / ch;
  let w, h; if (cr2 > ir) { w = cw; h = cw / ir; } else { h = ch; w = ch * ir; }
  ctx.drawImage(im, (cw - w) / 2, (ch - h) / 2, w, h);
}
function fitCanvas(c) { const dpr = Math.min(devicePixelRatio, 2); const w = c.clientWidth, h = c.clientHeight; if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); } return c.getContext('2d'); }

// ---------------------------------------------------------------- 1. film
const filmCanvas = $('#filmCanvas'); let filmTarget = 0, filmCur = 0, filmDrawn = -1;
function drawFilm(force) {
  const i = Math.round(filmCur); if (!force && i === filmDrawn) return;
  const im = imgs[filmUrls[i]]; if (!im) return;
  const ctx = fitCanvas(filmCanvas); drawCover(ctx, im, filmCanvas.width, filmCanvas.height); filmDrawn = i;
}
const beats = $$('.beat'), floorNo = $('#floorNo'), tl = $('#tl');
ScrollTrigger.create({
  trigger: '#film', start: 'top top', end: 'bottom bottom', scrub: true,
  onUpdate(self) {
    const s = self.progress; filmTarget = s * (filmUrls.length - 1); tl.style.transform = `scaleX(${s})`;
    beats.forEach((b) => { const a = +b.dataset.in, z = +b.dataset.out, f = 0.04; const o = s < a - f || s > z + f ? 0 : Math.min(1, (s - (a - f)) / f, (z + f - s) / f); b.style.opacity = o; b.style.transform = `translateY(${(1 - o) * 30}px)`; b.style.pointerEvents = o > 0.6 ? 'auto' : 'none'; });
    const bt = Math.max(0, Math.min(1, (s * (filmUrls.length - 1) - F.descent) / (F.build - 1)));
    floorNo.textContent = pad(Math.min(P.floors, Math.round(bt * (P.floors + 3))), 2);
  },
});
gsap.ticker.add(() => { filmCur += (filmTarget - filmCur) * (reduced ? 1 : 0.18); if (Math.abs(filmTarget - filmCur) < 0.01) filmCur = filmTarget; drawFilm(false); });
addEventListener('resize', () => { drawFilm(true); if (typeof drawOrbit === 'function') drawOrbit(true); });

// ---------------------------------------------------------------- 2. the tower: orbit → level → residence → inside (one place)
const orbitSec = $('#orbit'), stage = $('#stage'), oc = $('#orbitCanvas'), svg = $('#floorSvg'), ftip = $('#ftip'), panel = $('#oPanel');
const cutImg = $('#cutImg'), cutSvg = $('#cutSvg'), cutTags = $('#cutTags'), rail = $('#rail'), crumbs = $('#crumbs'), insideLayer = $('#insideLayer');
let polys = {}, cutData = {}; let angle = 0, vel = 0, dragging = false, lastX = 0, idleT = 0, hover = 0, orbitDrawn = -1;
let mode = 'orbit', level = 0, unitSel = null, unitHover = null;
const finder = { type: 'all', avail: true };
fetch('assets/frames/orbit_polys.json').then((r) => r.json()).then((j) => { polys = j; drawFloors(); }).catch(() => {});
fetch('assets/frames/cut_polys.json').then((r) => r.json()).then((j) => { cutData = j; if (mode === 'floor' || mode === 'unit') drawCut(); }).catch(() => {});
const CUT_KEYS = [18, 28, 36];
const cutKey = (L) => (P.penthouseFloors.includes(L) ? 40 : CUT_KEYS.reduce((a, b) => (Math.abs(b - L) < Math.abs(a - L) ? b : a)));
const frameIdx = () => ((Math.round(angle) % F.orbit) + F.orbit) % F.orbit;
const canTurn = () => mode === 'orbit' || mode === 'tower';

function drawOrbit(force) {
  const i = frameIdx(); if (!force && i === orbitDrawn) return;
  const im = imgs[orbitUrls[i]]; if (!im) return;
  const ctx = fitCanvas(oc); drawCover(ctx, im, oc.width, oc.height); orbitDrawn = i; drawFloors();
  $('#dialNeedle').style.transform = `rotate(${(i / F.orbit) * 360}deg)`;
}
function drawFloors() {
  const fp = polys[frameIdx()] || {}; let html = ''; const W = F.width, H = F.height, deep = mode === 'tower';
  for (let f = 1; f <= P.floors; f++) {
    const pts = fp[f]; if (!pts) continue; const on = f === hover, st = floorStatus(f);
    if (!on && !deep) continue;
    const col = deep || on ? COL[st] : '#fff', op = on ? 0.6 : st === 'sold' ? 0.1 : 0.26;
    html += `<polygon points="${pts.map(([x, y]) => `${(x * W).toFixed(1)},${(y * H).toFixed(1)}`).join(' ')}" fill="${col}" fill-opacity="${op}" stroke="${on ? '#fff' : col}" stroke-opacity="${on ? 0.95 : 0.45}" stroke-width="${on ? 1.6 : 0.6}"/>`;
  }
  svg.innerHTML = html;
}
// cover mapping between client coords and normalised image coords
function coverBox(iw, ih) { const r = stage.getBoundingClientRect(), ir = iw / ih; let w, h; if (r.width / r.height > ir) { w = r.width; h = w / ir; } else { h = r.height; w = h * ir; } return { r, w, h, ox: (r.width - w) / 2, oy: (r.height - h) / 2 }; }
function toImage(ex, ey) { const b = coverBox(F.width, F.height); return [(ex - b.r.left - b.ox) / b.w, (ey - b.r.top - b.oy) / b.h]; }
function inPoly(x, y, pts) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; }
function floorAt(ex, ey) {
  const [x, y] = toImage(ex, ey), fp = polys[frameIdx()] || {}; let best = 0, bestD = 1e9;
  for (const k in fp) if (inPoly(x, y, fp[k])) { const ys = fp[k].map((p) => p[1]); const d = Math.abs(y - (Math.min(...ys) + Math.max(...ys)) / 2); if (d < bestD) { bestD = d; best = +k; } }
  return best;
}
const isUi = (t) => t.closest('.o-panel, .o-controls, .rail, .crumbs, .o-head .btn, .cut, .inside-layer');
stage.addEventListener('pointerdown', (e) => { if (!canTurn() || isUi(e.target)) return; dragging = true; lastX = e.clientX; stage.classList.add('dragging'); stage.setPointerCapture(e.pointerId); stage._down = [e.clientX, e.clientY]; vel = 0; });
stage.addEventListener('pointermove', (e) => {
  if (dragging) { const dx = e.clientX - lastX; lastX = e.clientX; angle -= dx * 0.07; vel = -dx * 0.07; idleT = performance.now(); ftip.hidden = true; return; }
  if (!canTurn() || isUi(e.target)) { if (hover) { hover = 0; drawFloors(); } ftip.hidden = true; return; }
  const f = floorAt(e.clientX, e.clientY);
  if (f !== hover) { hover = f; drawFloors(); }
  if (f) { const fu = floorUnits(f), a = fu.filter((u) => u.status === 'available').length; ftip.innerHTML = `<b>Level ${pad(f, 2)}</b>${a} of ${fu.length} available · click to go in`; const r = stage.getBoundingClientRect(); ftip.style.left = e.clientX - r.left + 'px'; ftip.style.top = e.clientY - r.top + 'px'; ftip.hidden = false; }
  else ftip.hidden = true;
});
stage.addEventListener('pointerup', (e) => {
  if (!dragging) return; dragging = false; stage.classList.remove('dragging');
  const d = stage._down; if (d && Math.hypot(e.clientX - d[0], e.clientY - d[1]) < 6) { const f = floorAt(e.clientX, e.clientY); if (f) { if (mode === 'orbit') enterDeep(false); openFloor(f); } }
});
stage.addEventListener('pointerleave', () => { if (hover) { hover = 0; drawFloors(); } ftip.hidden = true; });
gsap.ticker.add(() => {
  if (!dragging) { angle += vel; vel *= 0.92; if (Math.abs(vel) < 0.002) vel = 0; if (!vel && canTurn() && !hover && performance.now() - idleT > 3500 && !reduced) angle += 0.04; }
  if (canTurn()) drawOrbit(false);
});

// ---- state
function setMode(m) {
  mode = m; ['deep', 'floor', 'unit', 'inside'].forEach((c) => orbitSec.classList.remove(c));
  if (m !== 'orbit') orbitSec.classList.add('deep');
  if (m === 'floor' || m === 'unit') orbitSec.classList.add('floor');
  if (m === 'unit') orbitSec.classList.add('unit');
  if (m === 'inside') orbitSec.classList.add('inside', 'floor');
  insideLayer.hidden = m !== 'inside'; ftip.hidden = true; hover = 0;
  const lock = m === 'floor' || m === 'unit' || m === 'inside';
  if (lock) { const y = orbitSec.getBoundingClientRect().top + scrollY; if (Math.abs(orbitSec.getBoundingClientRect().top) > 2) { if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y); } if (lenis) lenis.stop(); document.documentElement.style.overflow = 'hidden'; }
  else { if (lenis) lenis.start(); document.documentElement.style.overflow = ''; }
  panel.hidden = m === 'orbit' || m === 'inside';
  renderCrumbs(); renderRail(); drawFloors();
  if (m === 'orbit' || m === 'tower') history.replaceState(null, '', location.pathname + location.search);
}
function enterDeep(scroll = true) { if (scroll) goTo('#orbit'); level = 0; unitSel = null; setMode('tower'); renderFinder(); }
$$('[data-deeper]').forEach((b) => b.addEventListener('click', () => enterDeep(true)));

function renderCrumbs() {
  const items = [['orbit', '360°'], ['tower', 'Tower']];
  if (level) items.push(['floor', `Level ${level}`]);
  if (unitSel && (mode === 'unit' || mode === 'inside')) items.push(['unit', `Residence ${unitSel.id}`]);
  if (mode === 'inside') items.push(['inside', 'Inside']);
  crumbs.innerHTML = items.map(([k, l], i) => `${i ? '<i>›</i>' : ''}<button data-crumb="${k}" aria-current="${k === mode}">${esc(l)}</button>`).join('');
}
crumbs.addEventListener('click', (e) => { const b = e.target.closest('[data-crumb]'); if (!b) return; stepTo(b.dataset.crumb); });
function stepTo(k) {
  if (k === 'orbit') { level = 0; unitSel = null; setMode('orbit'); }
  else if (k === 'tower') enterDeep(false);
  else if (k === 'floor') openFloor(level);
  else if (k === 'unit' && unitSel) openUnit(unitSel.id);
}
function back() { if (mode === 'inside') stepTo('unit'); else if (mode === 'unit') stepTo('floor'); else if (mode === 'floor') stepTo('tower'); else if (mode === 'tower') stepTo('orbit'); }
addEventListener('keydown', (e) => { if (e.key === 'Escape' && mode !== 'orbit') back(); });

function renderRail() {
  let h = `<li><button class="home" data-level="0" aria-current="${!level}" title="Whole building" aria-label="Whole building">⌂</button></li>`;
  for (let f = P.floors; f >= 1; f--) h += `<li><button data-level="${f}" aria-current="${f === level}" style="--c:${COL[floorStatus(f)]}" aria-label="Level ${f}">${f}</button></li>`;
  rail.innerHTML = h;
  const cur = rail.querySelector('[aria-current="true"]'); if (cur && level) rail.scrollTop = cur.parentElement.offsetTop - rail.clientHeight / 2;
}
rail.addEventListener('click', (e) => { const b = e.target.closest('[data-level]'); if (!b) return; const L = +b.dataset.level; L ? openFloor(L) : enterDeep(false); });
rail.addEventListener('mouseover', (e) => { const b = e.target.closest('[data-level]'); if (b && mode === 'tower') { hover = +b.dataset.level; drawFloors(); } });
rail.addEventListener('mouseleave', () => { if (mode === 'tower') { hover = 0; drawFloors(); } });

// ---- panels
const unitRow = (u, showLevel) => `<li><button data-unit="${u.id}" class="${u.status === 'sold' ? 'u-sold' : ''}"><span class="no">${showLevel ? u.floor : u.no}</span><span class="m"><b>${showLevel ? `${u.id} · ` : ''}${esc(u.t.name)}</b><small>${sqft(u.t.carpet)} · ${esc(u.view)}</small></span><span class="r"><b>${u.status === 'sold' ? '—' : cr(u.price)}</b><span class="st ${u.status}">${ST[u.status]}</span></span></button></li>`;
function renderFinder() {
  const list = units.filter((u) => (finder.type === 'all' || u.type === finder.type) && (!finder.avail || u.status !== 'sold')).sort((a, b) => b.floor - a.floor || a.no.localeCompare(b.no));
  panel.innerHTML = `<p class="kicker dark">The residences</p><h3 class="sm">Find your place.</h3>
    <div class="flt">${[['all', 'All'], ...Object.keys(P.types).map((k) => [k, P.types[k].name])].map(([k, l]) => `<button data-ft="${k}" aria-pressed="${finder.type === k}">${esc(l)}</button>`).join('')}</div>
    <label class="chk"><input type="checkbox" id="fAvail" ${finder.avail ? 'checked' : ''}> Hide sold homes</label>
    <p class="count-l">${list.length} residences · pick a level on the right or a home below</p>
    <ul class="u-list">${list.slice(0, 80).map((u) => unitRow(u, true)).join('')}</ul>`;
  panel.hidden = false; panel.scrollTop = 0;
}
function renderFloorPanel() {
  const fu = floorUnits(level), a = fu.filter((u) => u.status === 'available').length;
  panel.innerHTML = `<button class="back" data-back>← Whole building</button><p class="kicker dark">${P.penthouseFloors.includes(level) ? 'Penthouse level' : 'Residential level'}</p>
    <h3>Level ${pad(level, 2)}</h3><p class="sub">${a} of ${fu.length} residences available · tap one on the plan</p>
    <ul class="u-list">${fu.map((u) => unitRow(u, false)).join('')}</ul>`;
  panel.hidden = false; panel.scrollTop = 0;
}
function renderUnitPanel(u) {
  panel.innerHTML = `<button class="back" data-back>← Level ${u.floor}</button><p class="kicker dark">Level ${u.floor} · ${esc(u.facing)}</p>
    <h3 class="sm">Residence ${u.id}</h3><p class="sub">${esc(u.t.name)} · <span class="st ${u.status}">${ST[u.status]}</span></p>
    <div class="mini-plan"><svg id="miniPlan" role="img" aria-label="Floor plan of ${esc(u.t.name)}"></svg></div>
    <div class="facts"><div><span>Carpet</span><b>${sqft(u.t.carpet)}</b></div><div><span>Bedrooms</span><b>${u.t.bhk}</b></div><div><span>Bathrooms</span><b>${u.t.baths}</b></div><div><span>View</span><b>${esc(u.view)}</b></div></div>
    <p class="price">${u.status === 'sold' ? 'Sold' : cr(u.price)}</p><p class="note">${esc(P.priceNote)}</p>
    <div class="acts"><button class="btn btn-dark" data-act="inside">Go inside · 360°</button><div class="row"><button class="btn btn-ghost-dark" data-act="enquire">${u.status === 'sold' ? 'Join waitlist' : 'Enquire'}</button><button class="btn btn-ghost-dark" data-act="share">Copy link</button></div></div>`;
  drawPlan($('#miniPlan'), u.type); panel.hidden = false; panel.scrollTop = 0;
}
panel.addEventListener('click', (e) => {
  if (e.target.closest('[data-back]')) return back();
  const ft = e.target.closest('[data-ft]'); if (ft) { finder.type = ft.dataset.ft; return renderFinder(); }
  const b = e.target.closest('[data-unit]'); if (b) return openUnit(b.dataset.unit);
  const a = e.target.closest('[data-act]'); if (!a || !unitSel) return; const u = unitSel;
  if (a.dataset.act === 'inside') goInside(u);
  if (a.dataset.act === 'enquire') { setInterest(`Residence ${u.id} (${u.t.name})`); goTo('#visit'); }
  if (a.dataset.act === 'share') { const link = location.href.split('#')[0] + '#residence-' + u.id; (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(() => toast('Link copied. Send it to your buyer.'), () => toast(link)); }
});
panel.addEventListener('change', (e) => { if (e.target.id === 'fAvail') { finder.avail = e.target.checked; renderFinder(); } });

// ---- level cutaway
function openFloor(L) {
  if (!L) return; level = L; unitSel = null; unitHover = null;
  const src = `assets/frames/cut/L${pad(cutKey(L), 2)}.jpg`; if (!cutImg.src.endsWith(src)) cutImg.src = src;
  setMode('floor'); renderFloorPanel(); drawCut();
}
function drawCut() {
  const d = cutData[cutKey(level)] || {}, fu = floorUnits(level); let html = '', tags = '';
  const _ce = $('#cut'), cr0 = { width: _ce.offsetWidth, height: _ce.offsetHeight }, ir = 16 / 9; let bw, bh; if (cr0.width / cr0.height > ir) { bw = cr0.width; bh = bw / ir; } else { bh = cr0.height; bw = bh * ir; } const b = { w: bw, h: bh, ox: (cr0.width - bw) / 2, oy: (cr0.height - bh) / 2 };
  fu.forEach((u) => {
    const sh = d[u.no]; if (!sh) return; const on = unitSel && unitSel.id === u.id, hv = unitHover === u.id, col = COL[u.status];
    html += `<polygon data-unit="${u.id}" points="${sh.poly.map(([x, y]) => `${(x * 1600).toFixed(1)},${(y * 900).toFixed(1)}`).join(' ')}" fill="${on ? '#f6f2eb' : col}" fill-opacity="${on ? 0.42 : hv ? 0.4 : unitSel ? 0.06 : 0.2}" stroke="${on ? '#fff' : col}" stroke-width="${on ? 3 : 2}" stroke-opacity="${on || hv ? 1 : 0.7}"/>`;
    const x = b.ox + sh.anchor[0] * b.w, y = b.oy + sh.anchor[1] * b.h;
    tags += `<button class="tag${on ? ' on' : ''}" data-unit="${u.id}" style="left:${x}px;top:${y}px;--c:${col}"><i></i><b>${u.id}</b>${esc(u.t.name)}</button>`;
  });
  cutSvg.innerHTML = html; cutTags.innerHTML = tags;
}
$('#cut').addEventListener('click', (e) => { const t = e.target.closest('[data-unit]'); if (t) openUnit(t.dataset.unit); });
$('#cut').addEventListener('mouseover', (e) => { const t = e.target.closest('[data-unit]'); const id = t ? t.dataset.unit : null; if (id !== unitHover) { unitHover = id; drawCut(); } });
addEventListener('resize', () => { if (mode === 'floor' || mode === 'unit') drawCut(); });

function openUnit(id) {
  const u = byId[id]; if (!u) return;
  if (mode === 'orbit') enterDeep(false);
  if (level !== u.floor || !(mode === 'floor' || mode === 'unit' || mode === 'inside')) openFloor(u.floor);
  unitSel = u; setMode('unit'); renderUnitPanel(u); drawCut();
  history.replaceState(null, '', '#residence-' + id);
}
function goInside(u) { unitSel = u; level = u.floor; tourUnit = u; setMode('inside'); goRoom(u.t.rooms[0]); }

// ---------------------------------------------------------------- stills
$$('[data-still]').forEach((im) => { im.src = P.stills[im.dataset.still]; im.loading = 'lazy'; });
if (!reduced) $$('.s-full img').forEach((im) => gsap.fromTo(im, { scale: 1.15, yPercent: -4 }, { scale: 1, yPercent: 4, ease: 'none', scrollTrigger: { trigger: im.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));
if (!reduced) $$('.reveal').forEach((el) => gsap.from(el, { y: 60, opacity: 0, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 85%' } }));

// ---------------------------------------------------------------- residences table
const filt = { type: 'all' }; let shown = 12;
$('#filters').innerHTML = [['all', 'All'], ...Object.keys(P.types).map((k) => [k, P.types[k].name])].map(([k, l]) => `<button class="chip" data-type="${k}" aria-pressed="${k === 'all'}">${esc(l)}</button>`).join('');
$('#filters').addEventListener('click', (e) => { const b = e.target.closest('[data-type]'); if (!b) return; filt.type = b.dataset.type; $$('#filters .chip').forEach((c) => c.setAttribute('aria-pressed', c === b)); shown = 12; renderHomes(); });
function renderHomes() {
  const list = units.filter((u) => u.status !== 'sold' && (filt.type === 'all' || u.type === filt.type)).sort((a, b) => b.floor - a.floor);
  $('#homesTable').innerHTML = `<div class="h-row head" role="row"><span>Home</span><span>Type</span><span class="c3">Level</span><span class="c4">Carpet</span><span class="c5">View</span><span style="text-align:right">Price</span></div>` +
    list.slice(0, shown).map((u) => `<div class="h-row" role="row" tabindex="0" data-unit="${u.id}"><span class="id">${u.id}</span><span>${esc(u.t.name)} <span class="st ${u.status}">${u.status === 'hold' ? '· On hold' : ''}</span></span><span class="c3">${u.floor}</span><span class="c4">${sqft(u.t.carpet)}</span><span class="c5">${esc(u.view)}</span><span class="price">${cr(u.price)}</span></div>`).join('');
  $('#moreBtn').hidden = shown >= list.length;
}
$('#homesTable').addEventListener('click', (e) => { const r = e.target.closest('[data-unit]'); if (r) { goTo('#orbit'); openUnit(r.dataset.unit); } });
$('#homesTable').addEventListener('keydown', (e) => { if (e.key === 'Enter') { const r = e.target.closest('[data-unit]'); if (r) { goTo('#orbit'); openUnit(r.dataset.unit); } } });
$('#moreBtn').addEventListener('click', () => { shown += 12; renderHomes(); });
renderHomes();

// ---------------------------------------------------------------- inside (360°, inside the tower section)
let viewer = null, markers = null, tourRoom = 'living', tourUnit = null;
const roomKeys = Object.keys(P.rooms);
function renderRooms() {
  const keys = tourUnit ? [...tourUnit.t.rooms, 'plaza', 'lobby', 'pool'] : roomKeys;
  $('#rooms').innerHTML = keys.map((k) => `<button class="room" data-room="${k}" aria-selected="${k === tourRoom}">${esc(P.rooms[k].title)}</button>`).join('');
  $('#iChip').innerHTML = `<b>${esc(P.rooms[tourRoom].title)}</b><span>${tourUnit ? `Residence ${tourUnit.id} · ${esc(tourUnit.t.name)} · drag to look around` : 'Drag to look around'}</span>`;
}
function markerList(key) { return P.rooms[key].hotspots.map((h, i) => h.go ? { id: `g${key}${i}`, position: { yaw: h.yaw, pitch: h.pitch }, html: `<div class="hot"><div class="ring">→</div><div class="lbl">${esc(h.label)}</div></div>`, anchor: 'center left', data: { go: h.go } } : { id: `i${key}${i}`, position: { yaw: h.yaw, pitch: h.pitch }, html: '<div class="info-dot">i</div>', anchor: 'center center', tooltip: { content: esc(h.info), position: 'top center' } }); }
function initViewer() { if (viewer) return; const r = P.rooms[tourRoom]; viewer = new Viewer({ container: $('#viewer'), panorama: r.file, defaultYaw: r.yaw, defaultPitch: -0.03, defaultZoomLvl: 20, mousewheelCtrlKey: true, loadingTxt: '', navbar: ['zoom', 'fullscreen'], plugins: [[MarkersPlugin, { markers: markerList(tourRoom) }]] }); markers = viewer.getPlugin(MarkersPlugin); markers.addEventListener('select-marker', ({ marker }) => { const d = marker.config.data; if (d && d.go) goRoom(d.go); }); }
function goRoom(key) { tourRoom = key; renderRooms(); if (!viewer) { initViewer(); return; } const r = P.rooms[key]; markers.clearMarkers(); viewer.setPanorama(r.file, { position: { yaw: r.yaw, pitch: -0.03 }, zoom: 20, transition: { speed: 1100, rotation: true, effect: 'fade' } }).then(() => { if (tourRoom === key) markers.setMarkers(markerList(key)); }).catch(() => {}); }
$('#rooms').addEventListener('click', (e) => { const b = e.target.closest('[data-room]'); if (b) goRoom(b.dataset.room); });

// ---------------------------------------------------------------- life, plans, visit
$('#lifeRow').innerHTML = P.gallery.map((g) => `<figure class="life-card"><div class="im"><img src="${g.photo}" alt="${esc(g.title)}" loading="lazy"></div><b>${esc(g.title)}</b><p>${esc(g.text)}</p></figure>`).join('');
let planType = 'T3S';
$('#planTabs').innerHTML = PLAN_TYPES.map((k) => `<button class="p-tab" data-type="${k}" aria-selected="${k === planType}">${esc(P.types[k].name)}</button>`).join('');
$('#planTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-type]'); if (b) selectPlan(b.dataset.type); });
function selectPlan(k) {
  planType = k; $$('#planTabs .p-tab').forEach((b) => b.setAttribute('aria-selected', b.dataset.type === k)); drawPlan($('#planSvg'), k);
  const t = P.types[k], av = units.filter((u) => u.type === k && u.status === 'available').length, from = Math.min(...units.filter((u) => u.type === k).map((u) => u.price));
  $('#planSide').innerHTML = `<p class="kicker dark">${esc(t.label)}</p><h3>${esc(t.name)}</h3><p class="sub">${av} available</p><dl><dt>Carpet area</dt><dd>${sqft(t.carpet)}</dd><dt>Bedrooms</dt><dd>${t.bhk}</dd><dt>Bathrooms</dt><dd>${t.baths}</dd></dl><p class="sub" style="margin:0">From</p><p class="from">${cr(from)}</p><button class="btn btn-dark" data-p="tour">Step inside in 360°</button><button class="btn btn-ghost-dark" data-p="tower">Find it on the tower</button>`;
}
$('#planSide').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (!b) return; const s = units.find((u) => u.type === planType && u.status === 'available') || units.find((u) => u.type === planType); goTo('#orbit'); openUnit(s.id); if (b.dataset.p === 'tour') goInside(s); });
selectPlan(planType);
$('#loc').innerHTML = P.landmarks.map(([n, t]) => `<li><span>${esc(n)}</span><b>${esc(t)}</b></li>`).join('');
const baseOpts = [...Object.values(P.types).map((t) => t.name), 'Not sure yet'];
function setInterest(l) { $('#interest').innerHTML = [l, ...baseOpts.filter((o) => o !== l)].map((o) => `<option>${esc(o)}</option>`).join(''); }
setInterest(baseOpts[1]);
$('#form').addEventListener('submit', (e) => { e.preventDefault(); const f = e.target, n = f.name.value.trim(), ph = f.phone.value.replace(/\D/g, ''); f.name.setAttribute('aria-invalid', !n); f.phone.setAttribute('aria-invalid', ph.length < 10); if (!n || ph.length < 10) { toast(!n ? 'Please add your name' : 'Please add a valid mobile number'); return; } $('#done').innerHTML = `<h3>Thank you, ${esc(n.split(' ')[0])}.</h3><p>We’ll call you shortly about ${esc(f.interest.value)}.</p><p class="fine">Demo form: nothing was sent.</p>`; $('#done').hidden = false; });

// ---------------------------------------------------------------- boot
(async () => {
  const bar = $('#preBar'), pct = $('#prePct');
  const first = filmUrls.slice(0, F.descent);
  await loadAll(first, (p) => { bar.style.transform = `scaleX(${p})`; pct.textContent = Math.round(p * 100); });
  drawFilm(true); $('#pre').classList.add('done'); ScrollTrigger.refresh();
  await loadAll(filmUrls.slice(F.descent));
  await loadAll(orbitUrls); drawOrbit(true);
  const m = location.hash.match(/^#residence-(\d{2}-\d{2})$/); if (m && byId[m[1]]) { goTo('#orbit'); openUnit(m[1]); }
})();
