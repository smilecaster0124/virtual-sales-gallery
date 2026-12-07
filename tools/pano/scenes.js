// Procedural interior scenes rendered to 360° equirectangular panoramas.
// Usage: render.html?scene=living  -> window.__result holds a JPEG data URL.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

const params = new URLSearchParams(location.search);
const SCENE = params.get('scene') || 'living';
const OUT_W = +(params.get('w') || 4096), OUT_H = OUT_W / 2;
const CUBE = +(params.get('cube') || 2048);

// ---------- seeded random ----------
let seed = 1234567;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rr = (a, b) => a + (b - a) * rnd();

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(OUT_W, OUT_H);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
RectAreaLightUniformsLib.init();

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;

// ---------- canvas textures ----------
function canvasTex(w, h, draw, repeat, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

function woodTex(light = 52, hue = 30, planks = 6) {
  return canvasTex(1024, 1024, (g, w, h) => {
    const ph = h / planks;
    for (let i = 0; i < planks; i++) {
      let x = -rr(0, 400);
      while (x < w) {
        const len = rr(380, 760);
        const L = light + rr(-6, 6);
        g.fillStyle = hsl(hue + rr(-3, 3), 34, L); g.fillRect(x, i * ph, len, ph);
        for (let k = 0; k < 26; k++) {
          g.strokeStyle = hsl(hue, 40, L - rr(6, 16), rr(0.08, 0.22)); g.lineWidth = rr(0.6, 2.2);
          const y0 = i * ph + rr(2, ph - 2); g.beginPath(); g.moveTo(x, y0);
          for (let s = 0; s <= 8; s++) g.lineTo(x + len * s / 8, y0 + Math.sin(s * rr(0.4, 1.2)) * rr(0, 3));
          g.stroke();
        }
        g.fillStyle = 'rgba(30,18,10,0.45)'; g.fillRect(x, i * ph, 2, ph);
        x += len;
      }
      g.fillStyle = 'rgba(30,18,10,0.5)'; g.fillRect(0, i * ph, w, 2);
    }
  });
}
function marbleTex(base = '#eeebe6', vein = 'rgba(120,115,110,', count = 26) {
  return canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(0,0,0,${rr(0, 0.025)})`; g.fillRect(rr(0, w), rr(0, h), rr(1, 6), rr(1, 6)); }
    for (let v = 0; v < count; v++) {
      let x = rr(-100, w), y = rr(0, h), a = rr(-0.6, 0.6);
      g.strokeStyle = vein + rr(0.08, 0.35) + ')'; g.lineWidth = rr(0.5, 2.5);
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 60; s++) { a += rr(-0.35, 0.35); x += Math.cos(a) * 22; y += Math.sin(a) * 22; g.lineTo(x, y); }
      g.stroke();
    }
  });
}
function noiseTex(color, amt = 0.06, size = 256, rep = [4, 4]) {
  return canvasTex(size, size, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h / 3; i++) { g.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${rr(0, amt)})` : `rgba(255,255,255,${rr(0, amt)})`; g.fillRect(rr(0, w), rr(0, h), 1, 1); }
  }, rep);
}
function rugTex(base, line) {
  return canvasTex(1024, 768, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60000; i++) { g.fillStyle = `rgba(0,0,0,${rr(0, 0.05)})`; g.fillRect(rr(0, w), rr(0, h), 2, 2); }
    g.strokeStyle = line; g.lineWidth = 10; g.strokeRect(50, 50, w - 100, h - 100);
    g.lineWidth = 3; g.strokeRect(80, 80, w - 160, h - 160);
    g.globalAlpha = 0.5; g.lineWidth = 5;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(w / 2, h / 2, 60 + i * 50, 0, Math.PI * 2); g.stroke(); }
  });
}
function artTex(palette, kind = 0) {
  return canvasTex(768, 1024, (g, w, h) => {
    g.fillStyle = palette[0]; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 20000; i++) { g.fillStyle = `rgba(0,0,0,${rr(0, 0.04)})`; g.fillRect(rr(0, w), rr(0, h), 2, 2); }
    if (kind === 0) {
      g.fillStyle = palette[1]; g.beginPath(); g.arc(w * 0.42, h * 0.42, w * 0.28, 0, Math.PI * 2); g.fill();
      g.fillStyle = palette[2]; g.fillRect(w * 0.2, h * 0.6, w * 0.6, h * 0.22);
      g.fillStyle = palette[3]; g.beginPath(); g.arc(w * 0.66, h * 0.6, w * 0.16, Math.PI, 0); g.fill();
    } else {
      for (let i = 0; i < 5; i++) { g.strokeStyle = palette[1 + i % 3]; g.lineWidth = 26; g.beginPath(); g.arc(w / 2, h * 0.95, 120 + i * 60, Math.PI, 0); g.stroke(); }
      g.fillStyle = palette[3]; g.beginPath(); g.arc(w * 0.7, h * 0.25, 70, 0, Math.PI * 2); g.fill();
    }
  });
}
// Equirect sky + city as seen from a high floor. mode: 'golden' | 'dusk'
function skyTex(mode) {
  return canvasTex(4096, 2048, (g, w, h) => {
    const hz = h * 0.53; // horizon slightly below centre (we are up high)
    const sky = g.createLinearGradient(0, 0, 0, hz);
    if (mode === 'dusk') { sky.addColorStop(0, '#0b1633'); sky.addColorStop(0.45, '#2d3a6b'); sky.addColorStop(0.75, '#a3627a'); sky.addColorStop(0.92, '#f0a070'); sky.addColorStop(1, '#ffd29a'); }
    else { sky.addColorStop(0, '#3f78b8'); sky.addColorStop(0.5, '#8ab4d8'); sky.addColorStop(0.85, '#f3d9b5'); sky.addColorStop(1, '#ffe7c4'); }
    g.fillStyle = sky; g.fillRect(0, 0, w, hz);
    // sun glow centred at u=0.42 (slightly left of the main view)
    const sx = w * 0.42, sy = hz - (mode === 'dusk' ? 10 : 140);
    const glow = g.createRadialGradient(sx, sy, 0, sx, sy, mode === 'dusk' ? 500 : 420);
    glow.addColorStop(0, mode === 'dusk' ? 'rgba(255,190,120,0.9)' : 'rgba(255,250,230,1)');
    glow.addColorStop(0.08, mode === 'dusk' ? 'rgba(255,160,100,0.5)' : 'rgba(255,235,190,0.7)');
    glow.addColorStop(1, 'rgba(255,200,150,0)');
    g.fillStyle = glow; g.fillRect(0, 0, w, hz + 200);
    // soft clouds
    for (let i = 0; i < 40; i++) {
      const cx = rr(0, w), cy = rr(hz * 0.35, hz * 0.85), cw = rr(200, 700);
      const cg = g.createRadialGradient(cx, cy, 0, cx, cy, cw);
      cg.addColorStop(0, mode === 'dusk' ? 'rgba(240,150,140,0.16)' : 'rgba(255,255,255,0.22)'); cg.addColorStop(1, 'rgba(255,255,255,0)');
      g.save(); g.translate(cx, cy); g.scale(1, 0.18); g.translate(-cx, -cy); g.fillStyle = cg; g.fillRect(cx - cw, cy - cw, cw * 2, cw * 2); g.restore();
    }
    // city below horizon
    const ground = g.createLinearGradient(0, hz, 0, h);
    if (mode === 'dusk') { ground.addColorStop(0, '#4a4060'); ground.addColorStop(0.2, '#1c1a2a'); ground.addColorStop(1, '#0a0a10'); }
    else { ground.addColorStop(0, '#b8b6b4'); ground.addColorStop(0.15, '#7c7a76'); ground.addColorStop(1, '#3b3a36'); }
    g.fillStyle = ground; g.fillRect(0, hz, w, h - hz);
    // building layers: far -> near
    const layers = mode === 'dusk'
      ? [['#5a4f72', 0.015, 4], ['#3a3552', 0.03, 7], ['#24223a', 0.06, 12], ['#15141f', 0.11, 20]]
      : [['#b7b9be', 0.012, 4], ['#9ea2a8', 0.03, 7], ['#848a91', 0.06, 12], ['#666c72', 0.11, 20]];
    layers.forEach(([col, depth, size], li) => {
      let x = 0;
      while (x < w) {
        const bw = rr(size * 3, size * 9), top = hz - rr(0, size * 6) + depth * h * 0.6;
        g.fillStyle = col; g.fillRect(x, top, bw, h - top);
        // windows
        const lit = mode === 'dusk' ? 0.45 : 0.06;
        for (let wy = top + 4; wy < h; wy += size * 0.9) for (let wx = x + 3; wx < x + bw - 3; wx += size * 0.8) {
          if (rnd() < lit) { g.fillStyle = mode === 'dusk' ? `rgba(255,${rr(190, 225) | 0},${rr(120, 170) | 0},${rr(0.55, 0.95)})` : 'rgba(255,240,210,0.5)'; g.fillRect(wx, wy, size * 0.35, size * 0.45); }
          else if (mode !== 'dusk' && rnd() < 0.3) { g.fillStyle = 'rgba(40,60,80,0.25)'; g.fillRect(wx, wy, size * 0.35, size * 0.45); }
        }
        x += bw + rr(0, size * 2);
      }
      if (li === 0) { const haze = g.createLinearGradient(0, hz - 60, 0, hz + 120); haze.addColorStop(0, 'rgba(255,220,180,0)'); haze.addColorStop(0.5, mode === 'dusk' ? 'rgba(240,150,120,0.35)' : 'rgba(255,240,220,0.45)'); haze.addColorStop(1, 'rgba(255,220,180,0)'); g.fillStyle = haze; g.fillRect(0, hz - 60, w, 180); }
    });
    // street light trails at dusk
    if (mode === 'dusk') for (let i = 0; i < 9; i++) { const y = rr(hz + 200, h - 100); g.strokeStyle = `rgba(255,200,120,${rr(0.2, 0.5)})`; g.lineWidth = rr(1, 3); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + rr(-80, 80), w * 0.7, y + rr(-80, 80), w, y + rr(-50, 50)); g.stroke(); }
  });
}

// ---------- materials ----------
const M = {
  wall: new THREE.MeshStandardMaterial({ color: 0xece6dc, roughness: 0.92 }),
  ceiling: new THREE.MeshStandardMaterial({ color: 0xf4f1ec, roughness: 0.95 }),
  bronze: new THREE.MeshStandardMaterial({ color: 0x2b2622, roughness: 0.4, metalness: 0.7 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xc8a064, roughness: 0.3, metalness: 1 }),
  black: new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.5 }),
  glossBlack: new THREE.MeshStandardMaterial({ color: 0x080808, roughness: 0.12, metalness: 0.3 }),
  walnut: new THREE.MeshStandardMaterial({ map: woodTex(30, 24, 10), roughness: 0.55 }),
  oak: new THREE.MeshStandardMaterial({ map: woodTex(58, 34, 10), roughness: 0.6 }),
  marble: new THREE.MeshStandardMaterial({ map: marbleTex(), roughness: 0.18 }),
  darkMarble: new THREE.MeshStandardMaterial({ map: marbleTex('#2c2a29', 'rgba(210,200,190,', 18), roughness: 0.2 }),
  linen: new THREE.MeshStandardMaterial({ map: noiseTex('#d9d0c3', 0.05), roughness: 0.95 }),
  sofa: new THREE.MeshStandardMaterial({ map: noiseTex('#c9bba6', 0.06), roughness: 0.95 }),
  olive: new THREE.MeshStandardMaterial({ map: noiseTex('#6f7356', 0.07), roughness: 0.95 }),
  terracotta: new THREE.MeshStandardMaterial({ map: noiseTex('#b3643f', 0.06), roughness: 0.9 }),
  ink: new THREE.MeshStandardMaterial({ map: noiseTex('#2e3a4a', 0.06), roughness: 0.9 }),
  white: new THREE.MeshStandardMaterial({ color: 0xf3f0ea, roughness: 0.7 }),
  cabinet: new THREE.MeshStandardMaterial({ color: 0x5c6152, roughness: 0.55 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x3f5a32, roughness: 0.75 }),
  leaf2: new THREE.MeshStandardMaterial({ color: 0x55703e, roughness: 0.75 }),
  pot: new THREE.MeshStandardMaterial({ map: noiseTex('#a9a39a', 0.08), roughness: 0.9 }),
  glow: new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 3 }),
  cove: new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffd8a8, emissiveIntensity: 2.2 }),
};

// ---------- geometry helpers ----------
function add(mesh, shadow = true) { mesh.castShadow = shadow; mesh.receiveShadow = true; scene.add(mesh); return mesh; }
// box with bottom at y0
function box(w, h, d, mat, x, y0, z, r = 0.015, rotY = 0, parent = scene) {
  const rad = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  const geo = rad > 0.002 ? new RoundedBoxGeometry(w, h, d, 3, rad) : new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y0 + h / 2, z); m.rotation.y = rotY;
  m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function cyl(rt, rb, h, mat, x, y0, z, seg = 40, parent = scene) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y0 + h / 2, z);
  m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function sphere(r, mat, x, y, z, sx = 1, sy = 1, sz = 1, parent = scene) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function group(x, z, rotY = 0) { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; scene.add(g); return g; }
function pointLight(x, y, z, color = 0xffd6a0, intensity = 2, dist = 6) { const l = new THREE.PointLight(color, intensity, dist, 2); l.position.set(x, y, z); scene.add(l); return l; }

// ---------- room shell with a window wall at -Z ----------
function room({ W, D, H, win = { x0: -W / 2 + 0.4, x1: W / 2 - 0.4, sill: 0.05, head: H - 0.25 }, floorMat, wallMat = M.wall, sky = 'golden', sunDir = [-0.55, 0.62, -1], sun = 3.2 }) {
  const t = 0.12;
  // floor & ceiling
  floorMat.map.repeat.set(W / 1.2, D / 1.2); floorMat.map.needsUpdate = true;
  box(W + 0.4, 0.05, D + 0.4, floorMat, 0, -0.05, 0, 0);
  box(W + 0.4, t, D + 0.4, M.ceiling, 0, H, 0, 0);
  // side + back walls
  box(t, H, D + 0.4, wallMat, -W / 2 - t / 2, 0, 0, 0);
  box(t, H, D + 0.4, wallMat, W / 2 + t / 2, 0, 0, 0);
  box(W + 0.4, H, t, wallMat, 0, 0, D / 2 + t / 2, 0);
  // window wall pieces
  const zw = -D / 2 - t / 2;
  box(win.x0 + W / 2, H, t, wallMat, (-W / 2 + win.x0) / 2, 0, zw, 0);
  box(W / 2 - win.x1, H, t, wallMat, (win.x1 + W / 2) / 2, 0, zw, 0);
  if (win.sill > 0.01) box(win.x1 - win.x0, win.sill, t, wallMat, (win.x0 + win.x1) / 2, 0, zw, 0);
  box(win.x1 - win.x0, H - win.head, t, wallMat, (win.x0 + win.x1) / 2, win.head, zw, 0);
  // mullions
  const n = Math.max(2, Math.round((win.x1 - win.x0) / 1.25));
  for (let i = 0; i <= n; i++) box(0.05, win.head - win.sill, 0.08, M.bronze, win.x0 + (win.x1 - win.x0) * i / n, win.sill, -D / 2 - 0.02, 0);
  box(win.x1 - win.x0, 0.05, 0.08, M.bronze, (win.x0 + win.x1) / 2, win.head - 0.05, -D / 2 - 0.02, 0);
  box(win.x1 - win.x0, 0.05, 0.08, M.bronze, (win.x0 + win.x1) / 2, win.sill, -D / 2 - 0.02, 0);
  // skirting
  for (const [w, d, x, z] of [[t / 2, D, -W / 2 + 0.01, 0], [t / 2, D, W / 2 - 0.01, 0], [W, t / 2, 0, D / 2 - 0.01]]) box(w, 0.09, d, M.white, x, 0, z, 0);
  // cove light strip around ceiling
  box(W - 0.3, 0.03, 0.04, M.cove, 0, H - 0.1, D / 2 - 0.12, 0);
  box(0.04, 0.03, D - 0.3, M.cove, -W / 2 + 0.12, H - 0.1, 0, 0);
  box(0.04, 0.03, D - 0.3, M.cove, W / 2 - 0.12, H - 0.1, 0, 0);
  box(W - 0.2, 0.18, 0.3, M.ceiling, 0, H - 0.28, D / 2 - 0.2, 0); // bulkhead lip
  // outside world
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex(sky), side: THREE.BackSide });
  skyMat.color.setScalar(sky === 'dusk' ? 1.25 : 1.9);
  const sphereSky = new THREE.Mesh(new THREE.SphereGeometry(120, 64, 32), skyMat);
  sphereSky.rotation.y = Math.PI / 2; // keep the texture seam behind the camera (+Z)
  scene.add(sphereSky);
  // sun
  const dl = new THREE.DirectionalLight(sky === 'dusk' ? 0xffb27a : 0xffe2b8, sun);
  const dir = new THREE.Vector3(...sunDir).normalize();
  dl.position.copy(dir.clone().multiplyScalar(16));
  dl.target.position.set(0, 0, 0); scene.add(dl.target);
  dl.castShadow = true; dl.shadow.mapSize.set(4096, 4096);
  Object.assign(dl.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 0.5, far: 40 });
  dl.shadow.bias = -0.0004; dl.shadow.normalBias = 0.03; dl.shadow.radius = 4;
  scene.add(dl);
  // window glow fill
  const ra = new THREE.RectAreaLight(sky === 'dusk' ? 0xb8b6e0 : 0xfff0dc, sky === 'dusk' ? 1.2 : 3.2, win.x1 - win.x0, win.head - win.sill);
  ra.position.set((win.x0 + win.x1) / 2, (win.sill + win.head) / 2, -D / 2 + 0.05); ra.lookAt(ra.position.x, ra.position.y, 0); scene.add(ra);
  // ambient bounce
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0xb89c7a, 0.35));
}

// ---------- furniture ----------
function sofa(x, z, rotY, len = 2.6, mat = M.sofa) {
  const g = group(x, z, rotY);
  box(len, 0.36, 0.95, mat, 0, 0.08, 0, 0.04, 0, g);
  box(len, 0.44, 0.22, mat, 0, 0.36, 0.36, 0.06, 0, g);
  box(0.2, 0.3, 0.95, mat, -len / 2 + 0.1, 0.36, 0, 0.06, 0, g);
  box(0.2, 0.3, 0.95, mat, len / 2 - 0.1, 0.36, 0, 0.06, 0, g);
  const nSeat = len > 2 ? 3 : 2, sw = (len - 0.42) / nSeat;
  for (let i = 0; i < nSeat; i++) {
    box(sw - 0.02, 0.14, 0.7, mat, -len / 2 + 0.21 + sw * (i + 0.5), 0.42, -0.08, 0.06, 0, g);
    const bk = box(sw - 0.04, 0.42, 0.18, mat, -len / 2 + 0.21 + sw * (i + 0.5), 0.5, 0.2, 0.08, 0, g); bk.rotation.x = -0.12;
  }
  [[-1, M.olive], [1, M.terracotta]].forEach(([s, m]) => { const p = box(0.44, 0.42, 0.14, m, s * (len / 2 - 0.45), 0.56, 0.05, 0.07, 0, g); p.rotation.set(-0.25, s * 0.25, s * 0.12); });
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.04, 0.08, 0.04, M.bronze, lx * (len / 2 - 0.08), 0, lz * 0.38, 0, 0, g);
  return g;
}
function armchair(x, z, rotY, mat = M.olive) {
  const g = group(x, z, rotY);
  box(0.8, 0.3, 0.8, mat, 0, 0.12, 0, 0.06, 0, g);
  box(0.8, 0.5, 0.18, mat, 0, 0.42, 0.31, 0.08, 0, g);
  box(0.14, 0.24, 0.8, mat, -0.33, 0.42, 0, 0.06, 0, g); box(0.14, 0.24, 0.8, mat, 0.33, 0.42, 0, 0.06, 0, g);
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cyl(0.018, 0.014, 0.12, M.walnut, lx * 0.33, 0, lz * 0.33, 12, g);
}
function plant(x, z, s = 1, potMat = M.pot) {
  cyl(0.2 * s, 0.16 * s, 0.42 * s, potMat, x, 0, z);
  for (let i = 0; i < 18; i++) {
    const a = rr(0, Math.PI * 2), r = rr(0.05, 0.28) * s, y = rr(0.6, 1.45) * s;
    const leaf = sphere(0.16 * s, rnd() < 0.5 ? M.leaf : M.leaf2, x + Math.cos(a) * r, y, z + Math.sin(a) * r, rr(0.5, 0.9), 0.18, rr(1.3, 2));
    leaf.rotation.set(rr(-0.8, 0.8), a, rr(-0.6, 0.6));
  }
  for (let i = 0; i < 5; i++) { const st = cyl(0.008 * s, 0.012 * s, rr(0.6, 1.1) * s, M.leaf, x + rr(-0.05, 0.05), 0.4 * s, z + rr(-0.05, 0.05), 6); st.rotation.set(rr(-0.25, 0.25), 0, rr(-0.25, 0.25)); }
}
function pendant(x, z, ceil, drop = 1.1, r = 0.16) {
  cyl(0.004, 0.004, drop, M.black, x, ceil - drop, z, 6);
  const shade = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.brass); shade.position.set(x, ceil - drop, z); scene.add(shade);
  sphere(r * 0.45, M.glow, x, ceil - drop - 0.02, z);
  pointLight(x, ceil - drop - 0.2, z, 0xffcf8a, 1.6, 4);
}
function floorLamp(x, z) {
  cyl(0.14, 0.16, 0.03, M.bronze, x, 0, z); cyl(0.012, 0.012, 1.45, M.bronze, x, 0.03, z, 8);
  const shade = cyl(0.2, 0.24, 0.3, M.linen, x, 1.42, z); shade.material = M.linen;
  sphere(0.08, M.glow, x, 1.5, z); pointLight(x, 1.45, z, 0xffc888, 1.8, 5);
}
function tableLamp(x, y, z) {
  cyl(0.06, 0.09, 0.28, M.terracotta, x, y, z); cyl(0.13, 0.16, 0.2, M.linen, x, y + 0.3, z);
  sphere(0.05, M.glow, x, y + 0.36, z); pointLight(x, y + 0.36, z, 0xffc888, 1.2, 4);
}
function art(x, y, z, rotY, w, h, tex) {
  const g = group(x, z, rotY);
  box(w + 0.06, h + 0.06, 0.04, M.walnut, 0, y - 0.03, 0, 0.005, 0, g);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
  p.position.set(0, y + h / 2, 0.021); g.add(p);
}
function rug(x, z, w, d, tex, rotY = 0) { const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }); const r = box(w, 0.012, d, m, x, 0.001, z, 0); r.rotation.y = rotY; r.castShadow = false; }
function books(x0, y, z, width, rotY = 0) {
  const g = group(x0, z, rotY); let x = 0;
  const cols = [0x8c4a32, 0x2e4057, 0xd9cbb3, 0x5c6b4e, 0x1f1f1f, 0xb38b59, 0x6b2f2f];
  while (x < width) { const bw = rr(0.025, 0.05), bh = rr(0.2, 0.3); box(bw, bh, rr(0.16, 0.22), new THREE.MeshStandardMaterial({ color: cols[(rnd() * cols.length) | 0], roughness: 0.8 }), x + bw / 2, y, 0, 0.003, 0, g); x += bw + 0.003; if (rnd() < 0.08) x += 0.12; }
}
function vase(x, y, z, h = 0.3, mat = M.terracotta) { cyl(h * 0.18, h * 0.28, h, mat, x, y, z, 24); sphere(h * 0.28, mat, x, y + h * 0.35, z, 1, 0.8, 1); }

// ---------- scenes ----------
const scenes = {
  living() {
    const W = 7.4, D = 6.0, H = 3.15;
    room({ W, D, H, floorMat: new THREE.MeshStandardMaterial({ map: woodTex(55, 32, 6), roughness: 0.45 }) });
    // lounge zone: sofa on -X facing the media wall on +X
    rug(-0.3, -1.1, 3.6, 2.6, rugTex('#d8cdbd', '#8a6a4a'));
    sofa(-2.05, -1.1, -Math.PI / 2, 2.8);
    armchair(1.05, -2.45, Math.PI / 2 + 0.6, M.terracotta);
    cyl(0.55, 0.55, 0.05, M.darkMarble, -0.45, 0.36, -1.1, 64); cyl(0.3, 0.36, 0.36, M.walnut, -0.45, 0, -1.1, 48);
    vase(-0.3, 0.41, -1.05, 0.22, M.white); books(-0.75, 0.41, -1.2, 0.16);
    floorLamp(-2.95, -2.75);
    plant(-3.25, -2.55 + 5.0, 1.3); plant(3.25, -2.6, 1.05); plant(-1.2, -2.6, 0.8);
    // media wall on +X
    const slats = group(W / 2 - 0.06, 0.2, -Math.PI / 2);
    for (let i = 0; i < 26; i++) box(0.045, 2.6, 0.04, M.walnut, -1.6 + i * 0.125, 0.2, 0, 0.004, 0, slats);
    box(2.6, 0.42, 0.42, M.walnut, W / 2 - 0.24, 0.18, 0.2, 0.01, Math.PI / 2);
    box(0.03, 0.92, 1.62, M.glossBlack, W / 2 - 0.1, 1.05, 0.2, 0.01);
    vase(W / 2 - 0.25, 0.6, -0.85, 0.32);
    // dining zone (back half)
    box(2.2, 0.05, 1.0, M.walnut, -0.2, 0.72, 2.0, 0.01);
    cyl(0.05, 0.05, 0.72, M.bronze, -0.9, 0, 2.0, 16); cyl(0.05, 0.05, 0.72, M.bronze, 0.5, 0, 2.0, 16);
    for (const [cx, cz, ry] of [[-0.8, 1.35, 0], [0, 1.35, 0], [0.6, 1.35, 0], [-0.8, 2.65, Math.PI], [0, 2.65, Math.PI], [0.6, 2.65, Math.PI]]) {
      const c = group(cx, cz, ry);
      box(0.46, 0.08, 0.46, M.linen, 0, 0.44, 0, 0.03, 0, c); box(0.46, 0.42, 0.06, M.linen, 0, 0.52, -0.21, 0.03, 0, c);
      for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cyl(0.015, 0.015, 0.44, M.walnut, lx * 0.19, 0, lz * 0.19, 8, c);
    }
    pendant(-0.7, 2.0, H, 1.05, 0.2); pendant(0.3, 2.0, H, 1.05, 0.2);
    vase(-0.2, 0.77, 2.0, 0.26, M.ink);
    // sideboard + art on back wall
    box(2.0, 0.75, 0.45, M.walnut, -2.4, 0, D / 2 - 0.25, 0.01);
    art(-2.4, 1.25, D / 2 - 0.06, Math.PI, 1.0, 1.3, artTex(['#efe6d6', '#c2643c', '#2f3f4f', '#d9a441'], 0));
    vase(-2.9, 0.75, D / 2 - 0.3, 0.34, M.white); tableLamp(-1.75, 0.75, D / 2 - 0.3);
    // bookshelf on -X wall
    const sh = group(-W / 2 + 0.2, 1.6, Math.PI / 2);
    box(1.8, 2.3, 0.36, M.walnut, 0, 0, 0, 0.01, 0, sh);
    for (let i = 0; i < 5; i++) { box(1.7, 0.03, 0.34, M.oak, 0, 0.3 + i * 0.45, 0.02, 0.003, 0, sh); }
    for (let i = 0; i < 4; i++) books(-W / 2 + 0.22, 0.33 + i * 0.45, 0.75 + rr(0, 0.35), rr(0.6, 1.0), -Math.PI / 2);
    // downlights
    for (const [x, z] of [[-2, -1.5], [1.2, -1.5], [-2, 1], [1.8, 1]]) { cyl(0.06, 0.06, 0.01, M.glow, x, H - 0.012, z, 24); pointLight(x, H - 0.3, z, 0xffe0b0, 1.2, 4.5); }
    return { eye: [1.45, 1.55, 0.55] };
  },

  bedroom() {
    const W = 5.4, D = 5.0, H = 3.0;
    room({ W, D, H, floorMat: new THREE.MeshStandardMaterial({ map: woodTex(48, 28, 6), roughness: 0.5 }), sunDir: [0.6, 0.5, -1], sun: 2.6,
      win: { x0: -W / 2 + 0.5, x1: W / 2 - 0.9, sill: 0.05, head: H - 0.25 } });
    // bed against +Z wall facing windows
    const bz = D / 2 - 1.15;
    box(2.4, 1.25, 0.14, M.sofa, 0, 0.0, D / 2 - 0.08, 0.05);          // upholstered headboard
    for (let i = 0; i < 6; i++) box(0.38, 1.1, 0.06, M.sofa, -0.95 + i * 0.38, 0.1, D / 2 - 0.16, 0.03);
    box(1.95, 0.3, 2.15, M.walnut, 0, 0.0, bz, 0.03);
    box(1.85, 0.22, 2.05, M.white, 0, 0.3, bz, 0.06);
    box(1.95, 0.08, 1.5, M.linen, 0, 0.47, bz - 0.3, 0.04);           // duvet
    box(1.95, 0.1, 0.45, M.olive, 0, 0.48, bz - 0.85, 0.04);            // throw
    for (const s of [-0.48, 0.48]) { const p = box(0.68, 0.18, 0.42, M.white, s, 0.5, D / 2 - 0.45, 0.08); p.rotation.x = -0.35; }
    for (const s of [-0.3, 0.3]) { const p = box(0.42, 0.34, 0.12, s < 0 ? M.terracotta : M.ink, s, 0.56, D / 2 - 0.62, 0.06); p.rotation.x = -0.3; }
    for (const s of [-1.35, 1.35]) { box(0.5, 0.5, 0.42, M.walnut, s, 0, D / 2 - 0.32, 0.01); tableLamp(s, 0.5, D / 2 - 0.32); }
    box(1.4, 0.45, 0.42, M.linen, 0, 0, bz - 1.35, 0.05);               // bench
    rug(0, bz - 0.4, 3.0, 2.6, rugTex('#cfc4b4', '#6f7356'));
    art(0, 1.55, D / 2 - 0.17, Math.PI, 1.4, 0.9, artTex(['#e9dfcf', '#6f7356', '#c2643c', '#2e3a4a'], 1));
    // wardrobe on -X wall
    const wd = group(-W / 2 + 0.33, -0.2, Math.PI / 2);
    for (let i = 0; i < 4; i++) { box(0.62, 2.6, 0.6, M.cabinet, -0.93 + i * 0.62, 0, 0, 0.005, 0, wd); box(0.02, 0.5, 0.03, M.brass, -0.93 + i * 0.62 + (i % 2 ? -0.26 : 0.26), 1.0, -0.31, 0.005, 0, wd); }
    // reading corner
    armchair(1.75, -1.55, -Math.PI / 4, M.terracotta); floorLamp(2.35, -0.9); plant(-1.9, -2.05, 1.1);
    cyl(0.25, 0.25, 0.03, M.darkMarble, 1.1, 0.5, -1.9, 40); cyl(0.04, 0.04, 0.5, M.brass, 1.1, 0, -1.9, 12);
    for (const [x, z] of [[-1, 0], [1, 0], [0, -1.5]]) { cyl(0.05, 0.05, 0.01, M.glow, x, H - 0.012, z, 24); pointLight(x, H - 0.3, z, 0xffe0b0, 0.8, 4); }
    return { eye: [0.0, 1.5, -0.6] };
  },

  kitchen() {
    const W = 6.0, D = 5.0, H = 3.1;
    room({ W, D, H, floorMat: new THREE.MeshStandardMaterial({ map: marbleTex('#d9d4cc', 'rgba(140,130,120,', 30), roughness: 0.25 }), sunDir: [-0.4, 0.55, -1], sun: 3,
      win: { x0: -W / 2 + 1.2, x1: W / 2 - 0.4, sill: 0.95, head: H - 0.3 } });
    // window counter below sill along -Z (we keep it simple: plants + stools)
    // back run on +Z
    const zb = D / 2 - 0.32;
    for (let i = 0; i < 6; i++) box(0.6, 0.86, 0.6, M.cabinet, -1.5 + i * 0.6, 0.1, zb, 0.004);
    box(3.7, 0.1, 0.62, M.black, -0.0, 0, zb + 0.01, 0);
    box(3.7, 0.04, 0.66, M.marble, 0, 0.96, zb - 0.02, 0.004);
    box(3.7, 0.7, 0.02, M.marble, 0, 1.0, D / 2 - 0.02, 0);                       // backsplash
    for (let i = 0; i < 6; i++) box(0.6, 0.75, 0.36, M.white, -1.5 + i * 0.6, 1.72, D / 2 - 0.2, 0.004);
    box(3.7, 0.03, 0.04, M.cove, 0, 1.69, D / 2 - 0.36, 0);                         // under-cabinet light
    pointLight(0, 1.5, D / 2 - 0.5, 0xffe0b0, 1.2, 3);
    box(0.62, 0.02, 0.5, M.glossBlack, 0.6, 1.0, zb - 0.04, 0.004);                 // hob
    box(0.55, 0.03, 0.4, M.bronze, -0.9, 0.985, zb - 0.05, 0.01);                   // sink
    cyl(0.012, 0.012, 0.35, M.brass, -0.9, 1.0, zb + 0.18, 10);
    // tall units on +X
    for (let i = 0; i < 2; i++) box(0.62, 2.5, 0.65, M.cabinet, W / 2 - 0.34, 0, 0.9 + i * 0.63, 0.004, Math.PI / 2);
    box(0.02, 0.9, 0.02, M.brass, W / 2 - 0.68, 0.9, 0.62, 0); box(0.02, 0.9, 0.02, M.brass, W / 2 - 0.68, 0.9, 1.18, 0);
    // island
    box(2.6, 0.9, 1.0, M.walnut, -0.2, 0, 0.2, 0.01);
    box(2.7, 0.05, 1.1, M.marble, -0.2, 0.9, 0.2, 0.006);
    box(0.05, 0.92, 1.1, M.marble, -1.525, 0, 0.2, 0.004); box(0.05, 0.92, 1.1, M.marble, 1.125, 0, 0.2, 0.004);
    for (const x of [-1.0, -0.2, 0.6]) { const st = group(x, -0.55, 0); cyl(0.2, 0.2, 0.06, M.terracotta, 0, 0.7, 0, 32, st); for (let k = 0; k < 4; k++) { const l = cyl(0.012, 0.012, 0.72, M.bronze, Math.cos(k * 1.57 + 0.78) * 0.14, 0, Math.sin(k * 1.57 + 0.78) * 0.14, 8, st); l.rotation.set(Math.sin(k * 1.57 + 0.78) * 0.08, 0, -Math.cos(k * 1.57 + 0.78) * 0.08); } }
    // bowl + fruit
    cyl(0.18, 0.1, 0.08, M.white, -0.6, 0.95, 0.3, 32);
    for (let i = 0; i < 6; i++) sphere(0.045, new THREE.MeshStandardMaterial({ color: [0xd9822b, 0xc23b22, 0xe0b23a][i % 3], roughness: 0.5 }), -0.6 + rr(-0.08, 0.08), 1.04, 0.3 + rr(-0.08, 0.08));
    vase(0.5, 0.95, 0.35, 0.3, M.ink); books(0.75, 0.95, 0.05, 0.12, Math.PI / 2);
    for (const x of [-1.0, -0.2, 0.6]) pendant(x, 0.2, H, 1.15, 0.13);
    // dining nook on -X by window
    box(1.4, 0.05, 0.8, M.oak, -W / 2 + 0.85, 0.74, -1.3, 0.01); cyl(0.05, 0.08, 0.74, M.bronze, -W / 2 + 0.85, 0, -1.3, 16);
    for (const z of [-1.75, -0.85]) { const c = group(-W / 2 + 0.85, z, z < -1.3 ? 0 : Math.PI); box(0.44, 0.08, 0.44, M.olive, 0, 0.44, 0, 0.03, 0, c); box(0.44, 0.38, 0.05, M.olive, 0, 0.52, -0.2, 0.03, 0, c); for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cyl(0.014, 0.014, 0.44, M.walnut, lx * 0.18, 0, lz * 0.18, 8, c); }
    box(W - 1.6, 0.05, 0.35, M.marble, -W / 2 + 1.2 + (W - 1.6) / 2, 0.9, -D / 2 + 0.17, 0.004);  // window ledge
    box(W - 1.6, 0.9, 0.3, M.cabinet, -W / 2 + 1.2 + (W - 1.6) / 2, 0, -D / 2 + 0.15, 0.004);
    plant(2.2, -2.15, 0.6); vase(1.0, 0.95, -2.2, 0.24, M.white); vase(0.6, 0.95, -2.2, 0.18, M.terracotta);
    art(-W / 2 + 0.03, 1.3, -1.3, Math.PI / 2, 0.8, 1.0, artTex(['#f1ebdf', '#2e3a4a', '#c2643c', '#d9a441'], 0));
    for (const [x, z] of [[-2, 1.5], [1.5, -1.3], [-1, -1.3]]) { cyl(0.05, 0.05, 0.01, M.glow, x, H - 0.012, z, 24); pointLight(x, H - 0.3, z, 0xffe0b0, 0.9, 4); }
    return { eye: [0.4, 1.55, -1.0] };
  },

  terrace() {
    scene.environmentIntensity = 0.18;
    const skyMat = new THREE.MeshBasicMaterial({ map: skyTex('dusk'), side: THREE.BackSide }); skyMat.color.setScalar(1.15);
    const sk = new THREE.Mesh(new THREE.SphereGeometry(150, 64, 32), skyMat); sk.rotation.y = Math.PI / 2; scene.add(sk);
    const deckMat = new THREE.MeshStandardMaterial({ map: woodTex(46, 26, 6), roughness: 0.7 }); deckMat.map.repeat.set(9, 7);
    box(12, 0.1, 9, deckMat, 0, -0.1, -0.5, 0);
    // glass balustrade on 3 sides
    const glass = new THREE.MeshStandardMaterial({ color: 0x9fc2c8, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1 });
    for (const [w, d, x, z] of [[12, 0.02, 0, -5], [0.02, 9, -6, -0.5], [0.02, 9, 6, -0.5]]) { const gm = box(w, 1.1, d, glass, x, 0, z, 0); gm.castShadow = false; box(w + 0.02, 0.04, d + 0.04, M.bronze, x, 1.1, z, 0); }
    // facade behind (+Z) with glowing glass doors
    box(12, 3.4, 0.3, new THREE.MeshStandardMaterial({ map: noiseTex('#cdc6bb', 0.05), roughness: 0.9 }), 0, 0, 4.15, 0);
    const lit = new THREE.MeshStandardMaterial({ color: 0xffe3b8, emissive: 0xffc98a, emissiveIntensity: 1.6 });
    for (let i = 0; i < 4; i++) { box(1.5, 2.6, 0.05, lit, -3.3 + i * 2.2, 0.05, 3.98, 0); box(0.06, 2.6, 0.08, M.bronze, -4.05 + i * 2.2, 0.05, 3.95, 0); }
    pointLight(0, 1.6, 3.2, 0xffc98a, 3, 7);
    // infinity pool along the -Z edge
    const water = new THREE.MeshStandardMaterial({ color: 0x1f7f92, roughness: 0.04, metalness: 0.1, emissive: 0x0d3c48, emissiveIntensity: 0.6 });
    box(6.4, 0.02, 2.0, water, -1.4, -0.012, -3.7, 0);
    box(6.6, 0.12, 0.12, M.marble, -1.4, -0.07, -2.66, 0);
    pointLight(-1.4, -0.1, -3.7, 0x6fd0e0, 2, 4);
    // lounge set
    sofa(2.6, 0.9, Math.PI * 0.85, 2.4, M.linen);
    for (const x of [-3.2, -1.8]) { const l = group(x, -1.6, 0); box(0.7, 0.3, 1.9, M.walnut, 0, 0, 0, 0.02, 0, l); box(0.66, 0.08, 1.4, M.linen, 0, 0.3, 0.2, 0.04, 0, l); const b = box(0.66, 0.08, 0.6, M.linen, 0, 0.42, -0.75, 0.04, 0, l); b.rotation.x = 0.6; }
    cyl(0.5, 0.5, 0.05, M.darkMarble, 1.6, 0.36, -0.1, 48); cyl(0.3, 0.3, 0.36, M.terracotta, 1.6, 0, -0.1, 32);
    vase(1.5, 0.41, -0.1, 0.18, M.white);
    // fire bowl
    cyl(0.45, 0.3, 0.35, M.darkMarble, -0.2, 0, 1.3, 40);
    const fire = new THREE.MeshStandardMaterial({ color: 0xffa040, emissive: 0xff7a20, emissiveIntensity: 4 });
    for (let i = 0; i < 11; i++) { const h = rr(0.15, 0.42); const f = new THREE.Mesh(new THREE.ConeGeometry(rr(0.04, 0.08), h, 12), fire); f.position.set(-0.2 + rr(-0.16, 0.16), 0.35 + h / 2, 1.3 + rr(-0.16, 0.16)); scene.add(f); }
    pointLight(-0.2, 0.8, 1.3, 0xff9a40, 3.5, 6);
    // planters
    for (const [x, z] of [[-5.3, 2.5], [5.3, 2.5], [-5.3, -4.3], [5.3, -4.3]]) { box(0.9, 0.6, 0.9, M.darkMarble, x, 0, z, 0.02); plant(x, z, 1.1, M.darkMarble); }
    // pergola
    for (let i = 0; i < 9; i++) box(0.08, 0.16, 4.2, M.walnut, -4 + i * 1.0, 2.8, 1.9, 0.005);
    for (const x of [-4.2, 4.2]) box(0.12, 2.8, 0.12, M.walnut, x, 0, 0.0, 0.005);
    box(8.6, 0.2, 0.14, M.walnut, 0, 2.95, 0.0, 0.005);
    // string lights across the pergola
    for (let k = 0; k < 3; k++) for (let i = 0; i <= 16; i++) { const t = i / 16; const x = -4 + t * 8, y = 2.7 - Math.sin(t * Math.PI) * 0.35, z = 0.4 + k * 1.3; sphere(0.03, M.glow, x, y, z); }
    for (let i = 0; i < 4; i++) pointLight(-3 + i * 2, 2.4, 1.6, 0xffcf8a, 1.0, 5);
    scene.add(new THREE.HemisphereLight(0x8c90c8, 0x3a2a24, 0.6));
    const dl = new THREE.DirectionalLight(0xff9f6a, 0.8); dl.position.set(-6, 3, -10); dl.castShadow = true; dl.shadow.mapSize.set(2048, 2048); Object.assign(dl.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 }); scene.add(dl);
    return { eye: [0.6, 1.6, 0.4] };
  },

  test() {
    scene.add(new THREE.AmbientLight(0xffffff, 1));
    const c = { px: 0xff0000, nx: 0x00ff00, pz: 0x0000ff, nz: 0xffff00 };
    box(1, 1, 1, new THREE.MeshBasicMaterial({ color: c.px }), 5, 1, 0); box(1, 1, 1, new THREE.MeshBasicMaterial({ color: c.nx }), -5, 1, 0);
    box(1, 1, 1, new THREE.MeshBasicMaterial({ color: c.pz }), 0, 1, 5); box(1, 1, 1, new THREE.MeshBasicMaterial({ color: c.nz }), 0, 1, -5);
    return { eye: [0, 1.5, 0] };
  },
};

// ---------- render cube -> equirect ----------
const { eye } = scenes[SCENE]();
const rt = new THREE.WebGLCubeRenderTarget(CUBE, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
const cubeCam = new THREE.CubeCamera(0.03, 400, rt);
cubeCam.position.set(...eye); scene.add(cubeCam);
cubeCam.update(renderer, scene);

const mat = new THREE.ShaderMaterial({
  uniforms: { cube: { value: rt.texture }, flip: { value: +(params.get('flip') || 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `varying vec2 vUv; uniform samplerCube cube; uniform float flip;
    void main(){
      float lon=(vUv.x-0.5)*6.28318530718; float lat=(vUv.y-0.5)*3.14159265359;
      vec3 d=vec3(sin(lon)*cos(lat), sin(lat), -cos(lon)*cos(lat));
      gl_FragColor = textureCube(cube, vec3(flip*d.x, d.y, d.z));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
const post = new THREE.Scene(); post.add(quad);
renderer.render(post, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
window.__result = renderer.domElement.toDataURL('image/jpeg', 0.86);
window.__done = true;
