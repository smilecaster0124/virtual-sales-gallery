import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { Viewer } from '@photo-sphere-viewer/core';
import { MarkersPlugin } from '@photo-sphere-viewer/markers-plugin';
import { createWorld } from './world.js';
import { drawPlan, PLAN_TYPES } from './plans.js';

gsap.registerPlugin(ScrollTrigger);
const P = window.PROJECT;
const $ = (q, r = document) => r.querySelector(q);
const $$ = (q, r = document) => [...r.querySelectorAll(q)];
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cr = (v) => '₹ ' + v.toFixed(2) + ' Cr';
const sqft = (n) => n.toLocaleString('en-IN') + ' sq ft';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
const STATUS_TXT = { available: 'Available', hold: 'On hold', sold: 'Sold' };

// ------------------------------------------------------------------ data
let seed = 20291;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const units = [];
for (let f = 1; f <= P.floors; f++) {
  const stack = P.penthouseFloors.includes(f) ? P.penthouseStack : P.standardStack;
  stack.forEach((u, i) => {
    const id = `${String(f).padStart(2, '0')}-${u.no}`;
    const pSold = 0.2 + f * 0.012 + (u.type === 'T2' ? 0.1 : 0);
    const r = rnd();
    let status = r < pSold ? 'sold' : r < pSold + 0.08 ? 'hold' : 'available';
    if (P.overrides[id]) status = P.overrides[id];
    const t = P.types[u.type];
    units.push({ id, floor: f, ...u, t, status, price: t.basePrice * (1 + 0.007 * (f - 1)) * (u.facing.startsWith('Sea') ? 1.06 : 1) });
  });
}
const byId = Object.fromEntries(units.map((u) => [u.id, u]));
const floorUnits = (f) => units.filter((u) => u.floor === f);
const floorStatus = (f) => { const fu = floorUnits(f); return fu.some((u) => u.status === 'available') ? 'available' : fu.some((u) => u.status === 'hold') ? 'hold' : 'sold'; };
$$('[data-bind]').forEach((el) => { const v = P[el.dataset.bind]; if (v) el.textContent = v; });
$$('[data-units]').forEach((el) => { el.textContent = units.length; });

// ------------------------------------------------------------------ smooth scroll
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.085 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
}
function goTo(target, offset = -60) {
  const el = typeof target === 'string' ? $(target) : target; if (!el) return;
  if (lenis) lenis.scrollTo(el, { offset, duration: 1.6 }); else el.scrollIntoView({ behavior: 'smooth' });
}
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => { const id = a.getAttribute('href'); const el = id.length > 1 && $(id); if (el) { e.preventDefault(); if (document.body.classList.contains('exploring')) exitExplore(); goTo(el); } }));
const nav = $('#nav');
addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 60), { passive: true });
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2600); }

// ------------------------------------------------------------------ 3D world
const loaderBar = $('#loaderBar'), loaderPct = $('#loaderPct');
const tip = $('#floorTip');
const world = createWorld({
  canvas: $('#world'), P, isMobile,
  onLoad(p, done) {
    loaderBar.style.transform = `scaleX(${p})`; loaderPct.textContent = Math.round(p * 100) + '%';
    if (done) setTimeout(() => { $('#loader').classList.add('done'); }, 400);
  },
  onHover(n, x, y) {
    if (!n) { tip.hidden = true; return; }
    const fu = floorUnits(n), a = fu.filter((u) => u.status === 'available').length;
    tip.innerHTML = `<b>Level ${String(n).padStart(2, '0')}</b><span>${a} of ${fu.length} available · ${esc(fu[0].t.name)}${fu.length > 1 ? ' +' : ''}</span>`;
    tip.style.left = x + 'px'; tip.style.top = y + 'px'; tip.hidden = false;
  },
  onPick(n) { showFloor(n); },
});
world.setFloorStatus(Array.from({ length: P.floors }, (_, i) => floorStatus(i + 1)));

// hero chapters driven by scroll
const chapters = $$('.chap');
const counter = $('#levelCount'), rail = $('#railFill');
ScrollTrigger.create({
  trigger: '#hero', start: 'top top', end: 'bottom bottom', scrub: true,
  onUpdate(self) {
    const s = self.progress;
    world.setProgress(s);
    rail.style.transform = `scaleY(${s})`;
    chapters.forEach((c) => {
      const a = +c.dataset.from, b = +c.dataset.to, fade = 0.035;
      const o = s < a - fade || s > b + fade ? 0 : Math.min(1, (s - (a - fade)) / fade, ((b + fade) - s) / fade);
      c.style.opacity = o; c.style.transform = `translateY(${(1 - o) * 24}px)`; c.style.pointerEvents = o > 0.6 ? 'auto' : 'none';
    });
    const b = Math.min(1, Math.max(0, (s - 0.3) / 0.44));
    counter.textContent = String(Math.round(b * P.floors)).padStart(2, '0');
  },
});
new IntersectionObserver((en) => { world.setActive(en[0].isIntersecting || document.body.classList.contains('exploring')); }).observe($('#hero'));

// ------------------------------------------------------------------ explore mode
const explore = $('#explore');
function enterExplore() {
  document.body.classList.add('exploring'); world.setActive(true);
  if (lenis) lenis.stop();
  world.enterExplore(); renderFloorRail(); $('#exPanel').innerHTML = exIntro();
}
function exitExplore() {
  document.body.classList.remove('exploring'); tip.hidden = true;
  if (lenis) lenis.start();
  world.exitExplore();
}
$$('[data-explore]').forEach((b) => b.addEventListener('click', enterExplore));
$('#exExit').addEventListener('click', exitExplore);
$('#exSky').addEventListener('click', (e) => {
  const b = e.target.closest('[data-sky]'); if (!b) return;
  $$('#exSky button').forEach((x) => x.setAttribute('aria-pressed', x === b)); world.setSky(b.dataset.sky);
});
function exIntro() {
  const a = units.filter((u) => u.status === 'available').length;
  return `<p class="eyebrow">Live availability</p><h3>Pick a floor on the building.</h3>
  <p class="muted">Floors glow by availability. Drag to orbit, scroll or pinch to zoom, click a floor to open it.</p>
  <div class="ex-stats"><div><b>${a}</b><span>Available</span></div><div><b>${P.floors}</b><span>Floors</span></div><div><b>${units.length}</b><span>Residences</span></div></div>
  <div class="legend"><span><i class="dot available"></i>Available</span><span><i class="dot hold"></i>On hold</span><span><i class="dot sold"></i>Sold out</span></div>`;
}
function renderFloorRail() {
  $('#exRail').innerHTML = Array.from({ length: P.floors }, (_, i) => P.floors - i).map((f) => `<button data-f="${f}" class="${floorStatus(f)}" title="Level ${f}">${f}</button>`).join('');
}
$('#exRail').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (b) { world.focusFloor(+b.dataset.f); showFloor(+b.dataset.f); } });
function showFloor(f) {
  $$('#exRail button').forEach((b) => b.classList.toggle('on', +b.dataset.f === f));
  const fu = floorUnits(f), a = fu.filter((u) => u.status === 'available').length;
  $('#exPanel').innerHTML = `<button class="ex-back" data-overview>← All floors</button>
    <p class="eyebrow">${P.penthouseFloors.includes(f) ? 'Penthouse level' : 'Residential level'}</p>
    <h3 class="big">Level ${String(f).padStart(2, '0')}</h3><p class="muted">${a} of ${fu.length} residences available</p>
    <ul class="ex-units">${fu.map((u) => `<li><button data-unit="${u.id}" class="${u.status}">
      <span class="no">${u.no}</span><span class="meta"><b>${esc(u.t.name)}</b><small>${sqft(u.t.carpet)} · ${esc(u.facing)}</small></span>
      <span class="right"><span class="pill ${u.status}">${STATUS_TXT[u.status]}</span><b>${u.status === 'sold' ? '' : cr(u.price)}</b></span></button></li>`).join('')}</ul>`;
}
$('#exPanel').addEventListener('click', (e) => {
  if (e.target.closest('[data-overview]')) { world.overview(); $('#exPanel').innerHTML = exIntro(); $$('#exRail button').forEach((b) => b.classList.remove('on')); return; }
  const b = e.target.closest('[data-unit]'); if (b) openResidence(b.dataset.unit, b);
});

// ------------------------------------------------------------------ residences board (section)
const filter = { type: 'all', availOnly: false };
const match = (u) => (filter.type === 'all' || u.type === filter.type) && (!filter.availOnly || u.status === 'available');
(function board() {
  const box = $('#filters');
  const chips = [['all', 'All homes'], ...Object.keys(P.types).map((k) => [k, P.types[k].name])];
  box.innerHTML = chips.map(([k, l]) => `<button class="chip" data-type="${k}" aria-pressed="${k === 'all'}">${esc(l)}</button>`).join('') + `<button class="chip" id="availChip" aria-pressed="false">Available only</button><span class="count" id="availCount"></span>`;
  box.addEventListener('click', (e) => {
    const b = e.target.closest('.chip'); if (!b) return;
    if (b.id === 'availChip') { filter.availOnly = !filter.availOnly; b.setAttribute('aria-pressed', filter.availOnly); }
    else { filter.type = b.dataset.type; $$('.chip[data-type]', box).forEach((c) => c.setAttribute('aria-pressed', c === b)); }
    renderBoard();
  });
  renderBoard();
})();
function renderBoard() {
  const grid = $('#board');
  grid.innerHTML = Array.from({ length: P.floors }, (_, i) => P.floors - i).map((f) => `<div class="b-row"><span class="b-l">${String(f).padStart(2, '0')}</span><div class="b-cells">${floorUnits(f).map((u) => `<button class="b-cell ${u.status} ${match(u) ? '' : 'dim'}" data-unit="${u.id}" title="${u.id} · ${esc(u.t.name)} · ${STATUS_TXT[u.status]}"><span>${u.no}</span></button>`).join('')}</div></div>`).join('');
  const n = units.filter((u) => match(u) && u.status === 'available').length;
  $('#availCount').innerHTML = `<b>${n}</b> available`;
}
$('#board').addEventListener('click', (e) => { const b = e.target.closest('[data-unit]'); if (b) openResidence(b.dataset.unit, b); });

// ------------------------------------------------------------------ drawer
let lastFocus = null, currentUnit = null;
function openResidence(id, from) {
  const u = byId[id]; if (!u) return;
  currentUnit = u; lastFocus = from || document.activeElement;
  const room = P.rooms[u.t.rooms[0]];
  $('#drawerBody').innerHTML = `
    <p class="eyebrow">Level ${u.floor} · Residence ${u.no}</p>
    <h3 class="dr-title" id="drawerTitle">${u.id}</h3>
    <p class="dr-sub">${esc(u.t.name)} · ${esc(u.t.label)} <span class="pill ${u.status}">${STATUS_TXT[u.status]}</span></p>
    <button class="dr-img" data-act="tour"><img src="${room.thumb.replace('-thumb', '')}" alt=""><span class="tag">▶ Step inside in 360°</span></button>
    <div class="dr-grid">
      <div><span>Carpet area</span><b>${sqft(u.t.carpet)}</b></div><div><span>Bedrooms</span><b>${u.t.bhk}</b></div>
      <div><span>Bathrooms</span><b>${u.t.baths}</b></div><div><span>Level</span><b>${u.floor} of ${P.floors}</b></div>
      <div><span>Facing</span><b>${esc(u.facing)}</b></div><div><span>View</span><b>${esc(u.view)}</b></div>
    </div>
    <div class="dr-price"><b>${u.status === 'sold' ? 'Sold' : cr(u.price)}</b><small>${esc(P.priceNote)}</small></div>
    <div class="dr-actions">
      <button class="btn btn-gold" data-act="tour">Step inside in 360°</button>
      <div class="row"><button class="btn btn-ghost" data-act="building">See it on the building</button><button class="btn btn-ghost" data-act="plan">Floor plan</button></div>
      <div class="row"><button class="btn btn-ghost" data-act="enquire">${u.status === 'sold' ? 'Join waitlist' : 'Enquire'}</button><button class="btn btn-ghost" data-act="share">Copy link</button></div>
    </div>`;
  const d = $('#drawer'); d.classList.add('open'); d.setAttribute('aria-hidden', 'false');
  if (lenis) lenis.stop();
  history.replaceState(null, '', '#residence-' + id);
  setTimeout(() => $('.drawer-x').focus(), 60);
}
function closeDrawer() {
  const d = $('#drawer'); if (!d.classList.contains('open')) return;
  d.classList.remove('open'); d.setAttribute('aria-hidden', 'true');
  if (lenis && !document.body.classList.contains('exploring')) lenis.start();
  history.replaceState(null, '', location.pathname + location.search);
  if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
}
$('#drawer').addEventListener('click', (e) => {
  if (e.target.closest('[data-close]')) return closeDrawer();
  const a = e.target.closest('[data-act]'); if (!a || !currentUnit) return;
  const u = currentUnit, act = a.dataset.act;
  if (act === 'share') { const link = location.href.split('#')[0] + '#residence-' + u.id; (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(() => toast('Link copied. Send it to your buyer.'), () => toast(link)); return; }
  closeDrawer();
  if (act === 'building') { if (!document.body.classList.contains('exploring')) enterExplore(); world.focusFloor(u.floor); showFloor(u.floor); return; }
  if (document.body.classList.contains('exploring')) exitExplore();
  if (act === 'tour') { openTour(u.t.rooms[0], u); setTimeout(() => goTo('#tour'), 50); }
  if (act === 'plan') { selectPlan(u.type); setTimeout(() => goTo('#plans'), 50); }
  if (act === 'enquire') { setInterest(`Residence ${u.id} (${u.t.name})`); setTimeout(() => goTo('#enquire'), 50); }
});
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if ($('#drawer').classList.contains('open')) closeDrawer(); else if (document.body.classList.contains('exploring')) exitExplore(); } });

// ------------------------------------------------------------------ 360 tour
let viewer = null, markers = null, tourRoom = 'living', tourUnit = null;
const roomKeys = Object.keys(P.rooms);
const availRooms = () => (tourUnit ? [...tourUnit.t.rooms, ...roomKeys.filter((k) => P.rooms[k].group === 'Amenities')] : roomKeys);
function renderTabs() {
  const groups = {}; availRooms().forEach((k) => { const g = P.rooms[k].group; (groups[g] = groups[g] || []).push(k); });
  $('#tourTabs').innerHTML = Object.entries(groups).map(([g, ks]) => `<div class="tab-group"><span>${esc(g)}</span>${ks.map((k) => `<button class="tour-tab" data-room="${k}" aria-selected="${k === tourRoom}"><img src="${P.rooms[k].thumb}" alt="">${esc(P.rooms[k].title)}</button>`).join('')}</div>`).join('');
  $('#tourChip').innerHTML = `<b>${esc(P.rooms[tourRoom].title)}</b><span>${tourUnit ? `Residence ${tourUnit.id} · ${esc(tourUnit.t.name)}` : 'Real 360° photography · drag to look around'}</span>`;
}
function markerList(key) {
  const rooms = availRooms();
  return P.rooms[key].hotspots.filter((h) => !h.go || rooms.includes(h.go)).map((h, i) => h.go
    ? { id: `go-${key}-${i}`, position: { yaw: h.yaw, pitch: h.pitch }, html: `<div class="hot"><div class="ring">→</div><div class="lbl">${esc(h.label)}</div></div>`, anchor: 'center left', data: { go: h.go } }
    : { id: `in-${key}-${i}`, position: { yaw: h.yaw, pitch: h.pitch }, html: '<div class="info-dot">i</div>', anchor: 'center center', tooltip: { content: esc(h.info), position: 'top center' } });
}
function initViewer() {
  if (viewer) return;
  const r = P.rooms[tourRoom];
  viewer = new Viewer({ container: $('#viewer'), panorama: r.file, defaultYaw: r.yaw, defaultPitch: -0.03, defaultZoomLvl: 25, mousewheelCtrlKey: true, loadingTxt: 'Loading the room…', navbar: ['zoom', 'move', 'fullscreen'], plugins: [[MarkersPlugin, { markers: markerList(tourRoom) }]] });
  markers = viewer.getPlugin(MarkersPlugin);
  markers.addEventListener('select-marker', ({ marker }) => { const d = marker.config.data; if (d && d.go) goRoom(d.go); });
  let idle; const spin = () => { clearTimeout(idle); idle = setTimeout(() => { try { viewer.animate({ yaw: viewer.getPosition().yaw + 0.6, speed: '2rpm' }); } catch (e) { /* ignore */ } }, 9000); };
  viewer.addEventListener('position-updated', spin); spin();
}
function goRoom(key) {
  tourRoom = key; renderTabs(); if (!viewer) return;
  const r = P.rooms[key]; markers.clearMarkers();
  viewer.setPanorama(r.file, { position: { yaw: r.yaw, pitch: -0.03 }, zoom: 25, transition: { speed: 1300, rotation: true, effect: 'fade' } }).then(() => { if (tourRoom === key) markers.setMarkers(markerList(key)); }).catch(() => {});
}
function openTour(key, unit) { tourUnit = unit || null; if (!availRooms().includes(key)) key = availRooms()[0]; initViewer(); goRoom(key); }
$('#tourTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-room]'); if (b) { initViewer(); goRoom(b.dataset.room); } });
renderTabs();
new IntersectionObserver((en, ob) => { if (en.some((x) => x.isIntersecting)) { initViewer(); ob.disconnect(); } }, { rootMargin: '500px' }).observe($('#tour'));

// ------------------------------------------------------------------ gallery
$('#gallery').innerHTML = P.gallery.map((g, i) => `<figure class="g-card"><div class="g-img"><img src="${g.photo}" alt="${esc(g.title)}" loading="lazy"></div><figcaption><span>${String(i + 1).padStart(2, '0')}</span><b>${esc(g.title)}</b><p>${esc(g.text)}</p></figcaption></figure>`).join('');
$('#gPrev').addEventListener('click', () => $('#gallery').scrollBy({ left: -$('#gallery').clientWidth * 0.8, behavior: 'smooth' }));
$('#gNext').addEventListener('click', () => $('#gallery').scrollBy({ left: $('#gallery').clientWidth * 0.8, behavior: 'smooth' }));
if (!reduced) $$('.g-img img').forEach((img) => gsap.fromTo(img, { scale: 1.18 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '#life', start: 'top bottom', end: 'bottom top', scrub: true } }));

// ------------------------------------------------------------------ plans
let planType = 'T3S';
$('#planTabs').innerHTML = PLAN_TYPES.map((k) => `<button class="plan-tab" data-type="${k}" aria-selected="${k === planType}">${esc(P.types[k].name)}</button>`).join('');
$('#planTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-type]'); if (b) selectPlan(b.dataset.type); });
function selectPlan(k) {
  planType = k; $$('#planTabs .plan-tab').forEach((b) => b.setAttribute('aria-selected', b.dataset.type === k));
  drawPlan($('#planSvg'), k);
  const t = P.types[k], avail = units.filter((u) => u.type === k && u.status === 'available').length, from = Math.min(...units.filter((u) => u.type === k).map((u) => u.price));
  $('#planSide').innerHTML = `<p class="eyebrow">${esc(t.label)}</p><h3>${esc(t.name)}</h3><p class="sub">${avail} residences available</p>
    <dl><dt>Carpet area</dt><dd>${sqft(t.carpet)}</dd><dt>Bedrooms</dt><dd>${t.bhk}</dd><dt>Bathrooms</dt><dd>${t.baths}</dd></dl>
    <p class="sub" style="margin:0">Starting from</p><p class="from">${cr(from)}</p>
    <button class="btn btn-gold" data-pact="tour">Step inside in 360°</button><button class="btn btn-dark" data-pact="building">Find it on the building</button>`;
}
$('#planSide').addEventListener('click', (e) => {
  const b = e.target.closest('[data-pact]'); if (!b) return;
  const sample = units.find((u) => u.type === planType && u.status === 'available') || units.find((u) => u.type === planType);
  if (b.dataset.pact === 'tour') { openTour(P.types[planType].rooms[0], sample); goTo('#tour'); }
  if (b.dataset.pact === 'building') { goTo('#hero'); setTimeout(() => { enterExplore(); world.focusFloor(sample.floor); showFloor(sample.floor); }, 900); }
});
selectPlan(planType);

// ------------------------------------------------------------------ location, specs, amenities, form
$('#locList').innerHTML = P.landmarks.map(([n, t]) => `<li><span>${esc(n)}</span><b>${esc(t)}</b></li>`).join('');
$('#specList').innerHTML = P.specs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
$('#amenList').innerHTML = P.amenities.map((a) => `<li>${esc(a)}</li>`).join('');
const sel = $('#interestSel');
const baseOpts = [...Object.values(P.types).map((t) => t.name), 'Not sure yet'];
function setInterest(label) { sel.innerHTML = [label, ...baseOpts.filter((o) => o !== label)].map((o) => `<option>${esc(o)}</option>`).join(''); }
setInterest(baseOpts[1]);
$('#waBtn').href = `https://wa.me/${P.whatsapp}?text=${encodeURIComponent(`Hi, I'd like to know more about ${P.fullName}.`)}`;
$('#enquiryForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target, name = f.name.value.trim(), phone = f.phone.value.replace(/\D/g, '');
  f.name.setAttribute('aria-invalid', !name); f.phone.setAttribute('aria-invalid', phone.length < 10);
  if (!name || phone.length < 10) { toast(!name ? 'Please add your name' : 'Please add a valid mobile number'); return; }
  const done = $('#formDone');
  done.innerHTML = `<h3>Thank you, ${esc(name.split(' ')[0])}.</h3><p>A relationship manager will call you shortly about <b>${esc(f.interest.value)}</b>.</p><p class="fine">Demo form: no data was sent.</p>`;
  done.hidden = false;
});

// reveal-on-scroll for section headings
if (!reduced) $$('.reveal').forEach((el) => gsap.from(el, { y: 50, opacity: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 85%' } }));

// deep link
addEventListener('load', () => {
  ScrollTrigger.refresh();
  const m = location.hash.match(/^#residence-(\d{2}-\d{2})$/);
  if (m && byId[m[1]]) setTimeout(() => openResidence(m[1]), 1200);
});
