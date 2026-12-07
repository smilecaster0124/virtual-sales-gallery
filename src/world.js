// 3D world: real photographed sky, city, twisting glass tower that builds itself, clouds, explore mode.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import gsap from 'gsap';

const FLOOR_H = 3.5, PODIUM_H = 12, TW = 30, TD = 22, TR = 7, BAL = 2.2;
const TWIST = THREE.MathUtils.degToRad(1.2);
const STATUS_COL = { available: new THREE.Color('#3ddc84'), hold: new THREE.Color('#ffb02e'), sold: new THREE.Color('#9aa0a8') };

let seed = 99;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const rr = (a, b) => a + (b - a) * rnd();
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => Math.min(1, Math.max(0, t));

function roundedRect(w, d, r, n = 10) {
  const pts = [], hw = w / 2 - r, hd = d / 2 - r;
  const corners = [[hw, hd, 0], [-hw, hd, Math.PI / 2], [-hw, -hd, Math.PI], [hw, -hd, Math.PI * 1.5]];
  for (const [cx, cz, a0] of corners) for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  return pts;
}
function perimeterLength(pts) { let L = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); } return L; }
// Vertical wall following a closed outline. uv.u = 0..1 along perimeter, uv.v = 0..1 up.
function stripGeometry(pts, y0, h) {
  const n = pts.length, L = perimeterLength(pts);
  const pos = [], nor = [], uv = [], idx = [];
  let acc = 0;
  for (let i = 0; i <= n; i++) {
    const p = pts[i % n], prev = pts[(i - 1 + n) % n], next = pts[(i + 1) % n];
    const tx = next[0] - prev[0], tz = next[1] - prev[1], tl = Math.hypot(tx, tz) || 1;
    let nx = tz / tl, nz = -tx / tl;
    if (nx * p[0] + nz * p[1] < 0) { nx = -nx; nz = -nz; }
    if (i > 0) { const q = pts[(i - 1) % n]; acc += Math.hypot(p[0] - q[0], p[1] - q[1]); }
    pos.push(p[0], y0, p[1], p[0], y0 + h, p[1]); nor.push(nx, 0, nz, nx, 0, nz); uv.push(acc / L, 0, acc / L, 1);
  }
  // winding check on first quad
  const a = new THREE.Vector3(pos[0], pos[1], pos[2]), b = new THREE.Vector3(pos[6], pos[7], pos[8]), c = new THREE.Vector3(pos[3], pos[4], pos[5]);
  const fn = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
  const flip = fn.dot(new THREE.Vector3(nor[0], 0, nor[2])) < 0;
  for (let i = 0; i < n; i++) { const b0 = i * 2, t0 = b0 + 1, b1 = b0 + 2, t1 = b0 + 3; if (!flip) idx.push(b0, b1, t0, t0, b1, t1); else idx.push(b0, t0, b1, t0, t1, b1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
function slabGeometry(pts, thick) {
  const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 4 });
  g.rotateX(-Math.PI / 2); return g;
}
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

export function createWorld({ canvas, P, isMobile, onLoad, onHover, onPick }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 1, 9000);
  const pmrem = new THREE.PMREMGenerator(renderer);

  const manager = new THREE.LoadingManager();
  manager.onProgress = (_u, l, t) => onLoad && onLoad(l / t, false);
  const texLoader = new THREE.TextureLoader(manager), hdrLoader = new HDRLoader(manager);
  const texture = (url, rep = 1, srgb = true) => { const t = texLoader.load(url); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8; return t; };

  // ---------- lights ----------
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true; sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -220, right: 220, top: 220, bottom: -220, near: 10, far: 1400 });
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);

  const hemi = new THREE.HemisphereLight(0xdfe8ff, 0x6b5a48, 0.35); scene.add(hemi);
  scene.fog = new THREE.FogExp2(0xcfb6a8, 0.00055);

  // ---------- materials ----------
  const facadeTex = (base, win, litP) => ({
    map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let y = 0; y < 4; y++) { g.fillStyle = win; g.globalAlpha = 0.55; g.fillRect(0, y * 64 + 14, w, 36); g.globalAlpha = 0.25; g.fillStyle = base; for (let x = 0; x < 8; x++) g.fillRect(x * 32, y * 64 + 14, 3, 36); g.globalAlpha = 1; } for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); } }),
    emissive: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (rnd() < litP) { g.fillStyle = `hsl(${rr(28, 42)},90%,${rr(45, 70)}%)`; g.fillRect(x * 64 + 10, y * 64 + 12, 44, 40); } }),
  });
  const cityMats = [
    ['#8e8981', '#2b323a', 0.5], ['#5e656c', '#1c232b', 0.45], ['#a59d90', '#333c45', 0.55], ['#41474e', '#161b21', 0.35],
  ].map(([b, w, p], i) => { const t = facadeTex(b, w, p); const glassy = i === 1 || i === 3; return new THREE.MeshStandardMaterial({ map: t.map, emissiveMap: t.emissive, emissive: 0xffc58a, emissiveIntensity: 0, roughness: glassy ? 0.22 : 0.8, metalness: glassy ? 0.65 : 0.05 }); });

  const mullion = canvasTex(128, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5f7282'); gr.addColorStop(1, '#465664'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#1c1b1a'; g.fillRect(0, 0, 7, h); g.fillRect(0, 0, w, 5); });
  const lightVariants = Array.from({ length: 6 }, () => canvasTex(1024, 32, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    const panels = 62, pw = w / panels;
    for (let i = 0; i < panels; i++) {
      if (rnd() < 0.42) { const warm = rnd() < 0.8; const L = rr(0.45, 1); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, warm ? `rgba(255,${190 + 40 * L | 0},${120 + 60 * L | 0},${L})` : `rgba(235,240,255,${L * 0.8})`); gr.addColorStop(1, `rgba(255,170,90,${L * 0.35})`); g.fillStyle = gr; g.fillRect(i * pw + 1, 3, pw - 2, h - 3); }
    }
  }));
  const slabMat = new THREE.MeshStandardMaterial({ color: 0xd9d5cc, roughness: 0.6 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xb9d2dc, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.6, depthWrite: false });
  const coreMat = new THREE.MeshStandardMaterial({ color: 0x9a9690, roughness: 0.9 });
  const craneMat = new THREE.MeshStandardMaterial({ color: 0xf2b705, roughness: 0.6, metalness: 0.3 });

  // ---------- ground, sea, plaza ----------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshStandardMaterial({ map: texture('assets/tex/asphalt.jpg', 220), color: 0x5f5c58, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(6000, 9000), new THREE.MeshStandardMaterial({ color: 0x0b2331, roughness: 0.22, metalness: 0.55, envMapIntensity: 0.55 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(3540, 0.6, 0); scene.add(sea);
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(90, 9000), new THREE.MeshStandardMaterial({ color: 0xd8c8a6, roughness: 1 }));
  sand.rotation.x = -Math.PI / 2; sand.position.set(500, 0.3, 0); scene.add(sand);
  const park = new THREE.Mesh(new THREE.CircleGeometry(175, 64), new THREE.MeshStandardMaterial({ map: texture('assets/tex/lawn.jpg', 26), color: 0x9fb08a, roughness: 1 }));
  park.rotation.x = -Math.PI / 2; park.position.y = 0.15; park.receiveShadow = true; scene.add(park);
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(78, 64), new THREE.MeshStandardMaterial({ map: texture('assets/tex/paving.jpg', 18), roughness: 0.8 }));
  plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.25; plaza.receiveShadow = true; scene.add(plaza);
  const ring = new THREE.Mesh(new THREE.RingGeometry(84, 94, 96), new THREE.MeshStandardMaterial({ color: 0x3b3c3e, roughness: 0.9 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.2; ring.receiveShadow = true; scene.add(ring);
  const pondMat = new THREE.MeshStandardMaterial({ color: 0x163c4a, roughness: 0.05, metalness: 0.9 });
  const pond = new THREE.Mesh(new THREE.PlaneGeometry(14, 60), pondMat); pond.rotation.x = -Math.PI / 2; pond.position.set(-58, 0.35, 0); scene.add(pond);

  // ---------- city ----------
  const cityGeos = cityMats.map(() => []);
  function cityBox(x, z, w, d, h, rot, mi) {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv, nrm = g.attributes.normal;
    for (let i = 0; i < uv.count; i++) { const nx = Math.abs(nrm.getX(i)), nz = Math.abs(nrm.getZ(i)), ny = Math.abs(nrm.getY(i)); const span = nx > 0.5 ? d : w; uv.setXY(i, ny > 0.5 ? 0.02 : uv.getX(i) * span / 14, ny > 0.5 ? 0.02 : uv.getY(i) * h / 14); }
    g.rotateY(rot); g.translate(x, h / 2, z); cityGeos[mi].push(g);
  }
  const BLOCK = 74, maxR = isMobile ? 1300 : 1900;
  for (let gx = -maxR; gx <= 460; gx += BLOCK) for (let gz = -maxR; gz <= maxR; gz += BLOCK) {
    const cx = gx + BLOCK / 2, cz = gz + BLOCK / 2, dist = Math.hypot(cx, cz);
    if (dist < 215 || dist > maxR || cx > 430 || (cx < 0 && Math.abs(cz) < 150 && dist < 560)) continue;
    const n = 1 + (rnd() * 3 | 0), tall = rnd() < 0.06 && dist > 350;
    for (let k = 0; k < n; k++) {
      const w = rr(16, 30), d = rr(16, 30), h = tall && k === 0 ? rr(90, 175) : 8 + Math.pow(rnd(), 2.2) * (dist < 600 ? 70 : 55);
      const ox = (k % 2 ? 1 : -1) * rr(4, 16), oz = (k > 1 ? 1 : -1) * rr(4, 16);
      cityBox(cx + ox, cz + oz, w, d, h, 0, (rnd() * cityMats.length) | 0);
    }
  }
  cityGeos.forEach((list, i) => { if (!list.length) return; const m = new THREE.Mesh(mergeGeometries(list), cityMats[i]); m.castShadow = m.receiveShadow = true; scene.add(m); });

  // ---------- trees ----------
  const treeCount = isMobile ? 420 : 900;
  const canopy = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }), treeCount);
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 1, 6), new THREE.MeshStandardMaterial({ color: 0x4b3a2c, roughness: 1 }), treeCount);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  for (let i = 0; i < treeCount; i++) {
    let x, z;
    if (i < treeCount * 0.55) { const a = rnd() * Math.PI * 2, r = rr(98, 172); x = Math.cos(a) * r; z = Math.sin(a) * r; }
    else { const a = rnd() * Math.PI * 2, r = rr(220, 900); x = Math.cos(a) * r; z = Math.sin(a) * r; x = Math.round(x / BLOCK) * BLOCK + (rnd() < 0.5 ? 2 : -2); if (x > 420) x = 380; }
    const s = rr(3.2, 6.5), th = s * rr(0.7, 1.1);
    m4.compose(new THREE.Vector3(x, th + s * 0.7, z), q.setFromEuler(new THREE.Euler(0, rnd() * 6, 0)), new THREE.Vector3(s, s * rr(0.8, 1.15), s)); canopy.setMatrixAt(i, m4);
    canopy.setColorAt(i, col.setHSL(rr(0.22, 0.3), rr(0.3, 0.45), rr(0.2, 0.32)));
    m4.compose(new THREE.Vector3(x, th / 2, z), q.identity(), new THREE.Vector3(1, th, 1)); trunk.setMatrixAt(i, m4);
  }
  canopy.castShadow = true; canopy.receiveShadow = true; trunk.castShadow = true; scene.add(canopy, trunk);

  // ---------- podium ----------
  const podPts = roundedRect(74, 58, 12);
  const pod = new THREE.Group(); scene.add(pod);
  const stone = new THREE.MeshStandardMaterial({ color: 0xe6e1d8, roughness: 0.7 });
  const shopGlass = new THREE.MeshStandardMaterial({ color: 0x6f8494, metalness: 0.9, roughness: 0.08, emissive: 0xffc98f, emissiveIntensity: 0, map: mullion });
  mullion.repeat.set(1, 1);
  const podGlassTex = mullion.clone(); podGlassTex.repeat.set(perimeterLength(podPts) / 3, 1); shopGlass.map = podGlassTex;
  const sg = new THREE.Mesh(stripGeometry(podPts, 0, 6.5), shopGlass); sg.castShadow = sg.receiveShadow = true; pod.add(sg);
  const sb = new THREE.Mesh(slabGeometry(podPts, PODIUM_H - 6.5), stone); sb.position.y = 6.5; sb.castShadow = sb.receiveShadow = true; pod.add(sb);
  const roofG = new THREE.Mesh(slabGeometry(roundedRect(70, 54, 10), 0.4), new THREE.MeshStandardMaterial({ map: texture('assets/tex/lawn.jpg', 6), color: 0xa7b68f, roughness: 1 })); roofG.position.y = PODIUM_H; roofG.receiveShadow = true; pod.add(roofG);
  const deck = new THREE.Mesh(slabGeometry(roundedRect(30, 14, 3), 0.45), new THREE.MeshStandardMaterial({ map: texture('assets/tex/paving.jpg', 3), roughness: 0.8 })); deck.position.set(0, PODIUM_H, -20); deck.receiveShadow = true; pod.add(deck);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(22, 6.5), new THREE.MeshStandardMaterial({ color: 0x1e8fa6, roughness: 0.03, metalness: 0.6, emissive: 0x0b4e5c, emissiveIntensity: 0.5 }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(0, PODIUM_H + 0.5, -20); pod.add(pool);

  // ---------- tower ----------
  const N = P.floors;
  const glassPts = roundedRect(TW, TD, TR), balPts = roundedRect(TW + BAL * 2, TD + BAL * 2, TR + BAL), hlPts = roundedRect(TW + 0.3, TD + 0.3, TR + 0.15);
  const L = perimeterLength(glassPts);
  const gGlass = stripGeometry(glassPts, 0.35, FLOOR_H - 0.35), gSlab = slabGeometry(balPts, 0.35), gRail = stripGeometry(balPts, 0.35, 1.1), gHl = stripGeometry(hlPts, 0.3, FLOOR_H - 0.2);
  const floors = [];
  const tower = new THREE.Group(); scene.add(tower);
  for (let i = 0; i < N; i++) {
    const g = new THREE.Group(); g.position.y = PODIUM_H + i * FLOOR_H; g.rotation.y = i * TWIST; tower.add(g);
    const map = mullion.clone(); map.repeat.set(L / 1.55, 1);
    const em = lightVariants[i % lightVariants.length].clone(); em.offset.x = rnd();
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, map, metalness: 0.9, roughness: 0.05, emissive: 0xffffff, emissiveMap: em, emissiveIntensity: 0, envMapIntensity: 1.0 });
    const glass = new THREE.Mesh(gGlass, mat); glass.castShadow = glass.receiveShadow = true; glass.userData.floor = i + 1;
    const slab = new THREE.Mesh(gSlab, slabMat); slab.castShadow = slab.receiveShadow = true; slab.userData.floor = i + 1;
    const rail = new THREE.Mesh(gRail, railMat);
    const hlMat = new THREE.MeshBasicMaterial({ color: 0x3ddc84, transparent: true, opacity: 0, depthWrite: false, fog: false });
    const hl = new THREE.Mesh(gHl, hlMat); hl.visible = false;
    g.add(glass, slab, rail, hl);
    floors.push({ g, glass, slab, rail, hl, mat, status: 'available' });
  }
  // roof + crown
  const roofY = PODIUM_H + N * FLOOR_H;
  const crown = new THREE.Group(); crown.position.y = roofY; crown.rotation.y = N * TWIST; tower.add(crown);
  const roofSlab = new THREE.Mesh(slabGeometry(balPts, 0.5), slabMat); roofSlab.castShadow = true; crown.add(roofSlab);
  const finMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.4 });
  const finGeo = new THREE.BoxGeometry(0.5, 13, 1.4);
  const fins = new THREE.InstancedMesh(finGeo, finMat, 64);
  const balL = perimeterLength(balPts);
  for (let k = 0; k < 64; k++) {
    const target = (k / 64) * balL; let acc = 0, p = balPts[0], nrm = 0;
    for (let i = 0; i < balPts.length; i++) { const a = balPts[i], b = balPts[(i + 1) % balPts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (acc + l >= target) { const t = (target - acc) / l; p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; nrm = Math.atan2(b[1] - a[1], b[0] - a[0]); break; } acc += l; }
    m4.compose(new THREE.Vector3(p[0], 6.5, p[1]), q.setFromEuler(new THREE.Euler(0, -nrm, 0)), new THREE.Vector3(1, 1, 1)); fins.setMatrixAt(k, m4);
  }
  fins.castShadow = true; crown.add(fins);
  const haloMat = new THREE.MeshStandardMaterial({ color: 0xfff3dc, emissive: 0xffd9a0, emissiveIntensity: 0 });
  const halo = new THREE.Mesh(stripGeometry(roundedRect(TW + BAL * 2 + 0.2, TD + BAL * 2 + 0.2, TR + BAL + 0.1), 12.6, 0.4), haloMat); crown.add(halo);
  const plant = new THREE.Mesh(new THREE.BoxGeometry(14, 4, 9), coreMat); plant.position.y = 2.5; crown.add(plant);
  // core (visible while building) + crane
  const core = new THREE.Mesh(new THREE.BoxGeometry(12, 1, 9), coreMat); core.castShadow = true; scene.add(core);
  const crane = new THREE.Group(); scene.add(crane);
  const mast = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 2), craneMat); mast.castShadow = true; crane.add(mast);
  const jibG = new THREE.Group(); crane.add(jibG);
  const jib = new THREE.Mesh(new THREE.BoxGeometry(62, 1.4, 1.4), craneMat); jib.position.x = 24; jib.castShadow = true;
  const cjib = new THREE.Mesh(new THREE.BoxGeometry(16, 1.4, 1.4), craneMat); cjib.position.x = -12;
  const cw = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 3), coreMat); cw.position.set(-17, -2, 0);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 3), craneMat); cab.position.set(2.5, -2, 0);
  const apex = new THREE.Mesh(new THREE.ConeGeometry(1.2, 7, 4), craneMat); apex.position.y = 4;
  const hook = new THREE.Mesh(new THREE.BoxGeometry(0.15, 18, 0.15), coreMat); hook.position.set(38, -9, 0);
  jibG.add(jib, cjib, cw, cab, apex, hook);
  crane.position.set(TW / 2 + 9, 0, 4);

  // ---------- clouds ----------
  const cloudTex = [1, 2, 3, 4].map((i) => texture(`assets/cloud/cloud${i}.png`, 1));
  const clouds = [];
  const cloudCount = isMobile ? 150 : 260;
  for (let i = 0; i < cloudCount; i++) {
    const m = new THREE.SpriteMaterial({ map: cloudTex[i % 4], transparent: true, depthWrite: false, fog: false, opacity: 0.9, color: 0xffffff });
    const s = new THREE.Sprite(m);
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 1100;
    s.position.set(Math.cos(a) * r - 120, rr(270, 380), Math.sin(a) * r + 80);
    const sz = rr(90, 230); s.scale.set(sz * rr(1.4, 2.0), sz, 1);
    s.material.rotation = rr(-0.15, 0.15); s.userData.base = rr(0.65, 0.95);
    scene.add(s); clouds.push(s);
  }

  // ---------- sky presets ----------
  const skyCache = {};
  const PRESETS = {
    sunset:   { exposure: 0.92, bg: 1.0, env: 0.8, sun: [0xffb47a, 2.4], hemi: 0.22, fog: [0xa99189, 0.00036], win: 0.9,  city: 0.3, halo: 2.2, cloud: 0xffd6c2, bloom: 0.32, rot: -0.15 },
    day:      { exposure: 0.9,  bg: 1.0, env: 0.9, sun: [0xfff1dc, 2.8], hemi: 0.3,  fog: [0xaebfcd, 0.00034], win: 0.0,  city: 0.0,  halo: 0.4, cloud: 0xffffff, bloom: 0.12, rot: 0.9 },
    bluehour: { exposure: 0.5,  bg: 0.32, env: 0.45, sun: [0x9fb2ff, 0.4], hemi: 0.18, fog: [0x1d2338, 0.0006], win: 3.4, city: 2.0,  halo: 6.0, cloud: 0x5d6488, bloom: 0.8, rot: -0.15 },
  };
  let current = null;
  function loadSky(key) {
    if (skyCache[key]) return skyCache[key];
    const s = P.skies[key];
    skyCache[key] = new Promise((res) => {
      let bg, env, n = 0; const done = () => { if (++n === 2) res({ bg, env }); };
      bg = texLoader.load(s.jpg, (t) => { t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; done(); });
      hdrLoader.load(s.hdr, (t) => { t.mapping = THREE.EquirectangularReflectionMapping; env = pmrem.fromEquirectangular(t).texture; t.dispose(); done(); });
    });
    return skyCache[key];
  }
  async function setSky(key, animate = false) {
    const { bg, env } = await loadSky(key);
    const p = PRESETS[key], s = P.skies[key];
    current = key;
    scene.background = bg; scene.environment = env;
    scene.backgroundIntensity = p.bg; scene.environmentIntensity = p.env;
    scene.backgroundRotation.set(0, p.rot, 0); scene.environmentRotation.set(0, p.rot, 0);
    // sun direction from the photo's sun position, rotated with the sky
    const phi = (s.sunU - 0.5) * Math.PI * 2, th = (0.5 - s.sunV) * Math.PI;
    const dir = new THREE.Vector3(Math.cos(th) * Math.cos(phi), Math.sin(th), Math.cos(th) * Math.sin(phi));
    dir.applyEuler(new THREE.Euler(0, p.rot, 0));
    dir.y = Math.max(dir.y, key === 'bluehour' ? 0.35 : 0.18); dir.normalize();
    sun.position.copy(dir).multiplyScalar(700); sun.target.position.set(0, 0, 0);
   
    const to = (obj, props) => animate ? gsap.to(obj, { ...props, duration: 1.2, ease: 'power2.out' }) : Object.assign(obj, props);
    sun.color.set(p.sun[0]); to(sun, { intensity: p.sun[1] }); to(hemi, { intensity: p.hemi });
    to(renderer, { toneMappingExposure: p.exposure });
    scene.fog.color.set(p.fog[0]); scene.fog.density = p.fog[1];
    floors.forEach((f) => to(f.mat, { emissiveIntensity: p.win }));
    cityMats.forEach((m) => to(m, { emissiveIntensity: p.city }));
    to(haloMat, { emissiveIntensity: p.halo }); to(shopGlass, { emissiveIntensity: p.win * 0.8 });
    clouds.forEach((c) => c.material.color.set(p.cloud));
    if (bloom) bloom.strength = p.bloom;
  }

  // ---------- post ----------
  let composer = null, bloom = null;
  if (!isMobile) {
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.32, 0.6, 1.15); composer.addPass(bloom);
    composer.addPass(new OutputPass());
  } else { renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5)); }

  // ---------- camera path (scroll) ----------
  // keys: s, theta (deg), radius, height, targetY
  const KEYS = [
    [0.00, 205, 560, 640, 120], [0.10, 210, 480, 520, 100], [0.24, 220, 300, 200, 50],
    [0.32, 232, 250, 115, 45], [0.50, 270, 225, 105, 65], [0.66, 320, 230, 130, 90],
    [0.80, 400, 260, 150, 105], [0.92, 520, 300, 45, 100], [1.00, 545, 320, 22, 108],
  ];
  function pathAt(s) {
    let i = 0; while (i < KEYS.length - 2 && s > KEYS[i + 1][0]) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = smooth(clamp01((s - a[0]) / (b[0] - a[0])));
    const lerp = (k) => a[k] + (b[k] - a[k]) * t;
    const th = THREE.MathUtils.degToRad(lerp(1)), r = lerp(2);
    return { pos: new THREE.Vector3(Math.cos(th) * r, lerp(3), Math.sin(th) * r), target: new THREE.Vector3(0, lerp(4), 0) };
  }
  const BUILD_START = 0.3, BUILD_END = 0.74;
  let progress = 0, build = 0;
  function setBuild(b) {
    build = b;
    const fl = b * (N + 3);
    floors.forEach((f, i) => {
      const ts = clamp01(fl - i), tg = clamp01(fl - i - 2.2);
      f.g.visible = ts > 0;
      f.slab.position.y = (1 - smooth(ts)) * 8;
      f.glass.scale.y = Math.max(0.0001, smooth(tg)); f.glass.visible = tg > 0;
      f.rail.visible = tg > 0.5;
    });
    const tc = clamp01(fl - N - 1.5);
    crown.visible = tc > 0; crown.scale.set(1, Math.max(0.0001, smooth(tc)), 1);
    const topY = PODIUM_H + Math.min(N, fl + 1.5) * FLOOR_H;
    core.visible = b < 0.995; core.scale.y = Math.max(1, topY - PODIUM_H + 4); core.position.y = PODIUM_H + core.scale.y / 2 - 1;
    crane.visible = b > 0.001 && b < 0.985;
    mast.scale.y = topY + 16; mast.position.y = mast.scale.y / 2; jibG.position.y = topY + 16;
  }

  let exploring = false;
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.06; controls.enablePan = false;
  controls.enableZoom = false; controls.minDistance = 90; controls.maxDistance = 560; controls.maxPolarAngle = Math.PI * 0.6; controls.minPolarAngle = 0.15;
  controls.rotateSpeed = 0.55; controls.enabled = false;
  let freeLook = false;

  function setProgress(s) {
    progress = s;
    setBuild(clamp01((s - BUILD_START) / (BUILD_END - BUILD_START)));
    if (exploring) return;
    const free = s >= 0.985;
    if (free && !freeLook) { freeLook = true; const p = pathAt(1); camera.position.copy(p.pos); controls.target.copy(p.target); controls.enabled = true; controls.autoRotate = false; controls.update(); }
    if (!free && freeLook) { freeLook = false; controls.enabled = false; }
    if (!freeLook) { const p = pathAt(s); camera.position.copy(p.pos); camera.lookAt(p.target); }
  }

  // ---------- explore mode ----------
  const raycaster = new THREE.Raycaster(), mouse = new THREE.Vector2();
  let hovered = 0, selected = 0;
  const pickables = floors.flatMap((f) => [f.glass, f.slab]);
  function setFloorStatus(list) { floors.forEach((f, i) => { f.status = list[i] || 'sold'; f.hl.material.color.copy(STATUS_COL[f.status]); }); paintHighlights(); }
  function paintHighlights() {
    floors.forEach((f, i) => {
      const n = i + 1; f.hl.visible = exploring;
      const target = !exploring ? 0 : n === selected ? 0.55 : n === hovered ? 0.42 : (f.status === 'sold' ? 0.04 : 0.1);
      gsap.to(f.hl.material, { opacity: target, duration: 0.25 });
    });
  }
  function enterExplore() {
    exploring = true; freeLook = true;
    controls.enabled = true; controls.enableZoom = true; controls.autoRotate = true; controls.autoRotateSpeed = 0.35;
    const az = Math.atan2(camera.position.z, camera.position.x);
    gsap.to(controls.target, { x: 0, y: 80, z: 0, duration: 1.6, ease: 'power2.inOut' });
    gsap.to(camera.position, { x: Math.cos(az) * 330, y: 130, z: Math.sin(az) * 330, duration: 1.6, ease: 'power2.inOut' });
    setBuild(1); paintHighlights();
  }
  function exitExplore() {
    exploring = false; hovered = 0; selected = 0; controls.enableZoom = false; controls.autoRotate = false; paintHighlights();
    if (progress < 0.985) { freeLook = false; controls.enabled = false; setProgress(progress); }
  }
  function focusFloor(n) {
    selected = n; paintHighlights();
    const y = PODIUM_H + (n - 0.5) * FLOOR_H;
    const az = Math.atan2(camera.position.z - controls.target.z, camera.position.x - controls.target.x);
    controls.autoRotate = false;
    gsap.to(controls.target, { x: 0, y, z: 0, duration: 1.4, ease: 'power3.inOut' });
    gsap.to(camera.position, { x: Math.cos(az) * 115, y: y + 10, z: Math.sin(az) * 115, duration: 1.4, ease: 'power3.inOut' });
  }
  function overview() { selected = 0; paintHighlights(); const az = Math.atan2(camera.position.z, camera.position.x); gsap.to(controls.target, { x: 0, y: 84, z: 0, duration: 1.4, ease: 'power3.inOut' }); gsap.to(camera.position, { x: Math.cos(az) * 300, y: 120, z: Math.sin(az) * 300, duration: 1.4, ease: 'power3.inOut' }); }
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(mouse, camera);
    const hit = raycaster.intersectObjects(pickables, false)[0];
    return hit ? hit.object.userData.floor : 0;
  }
  let downAt = null;
  canvas.addEventListener('pointermove', (e) => {
    if (!exploring) return;
    const n = pick(e);
    if (n !== hovered) { hovered = n; paintHighlights(); canvas.style.cursor = n ? 'pointer' : 'grab'; }
    onHover && onHover(n, e.clientX, e.clientY);
  });
  canvas.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', (e) => {
    if (!exploring || !downAt) return;
    if (Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
    const n = pick(e); if (n) { focusFloor(n); onPick && onPick(n); }
  });
  canvas.addEventListener('pointerleave', () => { if (exploring && hovered) { hovered = 0; paintHighlights(); onHover && onHover(0); } });

  // ---------- loop ----------
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 58 : 42; camera.updateProjectionMatrix();
    if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); }
  }
  window.addEventListener('resize', resize);
  let active = true; const clock = new THREE.Clock();
  function frame() {
    if (!active) return;
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    if (freeLook) { controls.update(); if (camera.position.y < 8) camera.position.y = 8; }
    jibG.rotation.y = Math.sin(t * 0.25) * 0.9;
    const cp = camera.position;
    for (const c of clouds) { c.position.x += dt * 1.6; const d = cp.distanceTo(c.position); c.material.opacity = c.userData.base * clamp01((d - 25) / 160); }
    if (composer) composer.render(); else renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(frame);

  const ready = (async () => {
    await setSky('sunset');
    resize(); setProgress(0);
    onLoad && onLoad(1, true);
    setTimeout(() => { loadSky('day'); loadSky('bluehour'); }, 2500);
  })();

  const api = {
    ready, setProgress, setSky: (k) => setSky(k, true), enterExplore, exitExplore, focusFloor, overview, setFloorStatus, resize,
    setActive(v) { if (v === active) return; active = v; if (v) { clock.getDelta(); renderer.setAnimationLoop(frame); } else renderer.setAnimationLoop(null); },
    get sky() { return current; },
    debug: { camera, controls, scene },
  };
  window.__world = api;
  return api;
}
