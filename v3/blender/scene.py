"""Photoreal Aurelia tower scene for Blender (bpy). Renders frame sequences for the v3 website.
Usage: python3 scene.py <seq> <start> <end> [w h samples]
  seq: descent | build | orbit | still:<name>
Writes JPGs to /home/claude/v3/frames/<seq>/ and floor polygons for orbit to orbit_polys.json.
"""
import bpy, bmesh, math, random, sys, json, os, time
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

SEQ = sys.argv[1]; START = int(sys.argv[2]); END = int(sys.argv[3])
W = int(sys.argv[4]) if len(sys.argv) > 4 else 1280
H = int(sys.argv[5]) if len(sys.argv) > 5 else 720
SPP = int(sys.argv[6]) if len(sys.argv) > 6 else 24
ROOT = '/home/claude/v3'
ASSETS = '/home/claude/virtual-sales-gallery/assets'
N_FLOORS, FH, PODIUM_H = 40, 3.6, 10.0
TW, TD, TR = 32.0, 22.0, 6.0
FRAMES = {'descent': 32, 'build': 40, 'orbit': 48}
rnd = random.Random(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
sc.cycles.samples = SPP; sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = 0.06
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 4; sc.cycles.diffuse_bounces = 2; sc.cycles.glossy_bounces = 3; sc.cycles.transmission_bounces = 2; sc.cycles.transparent_max_bounces = 24
sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
sc.render.use_persistent_data = True
sc.render.resolution_x = W; sc.render.resolution_y = H; sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 84
try: sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception: pass
sc.view_settings.exposure = 0.15

# ---------------- helpers ----------------
def mat(name, color=(0.8, 0.8, 0.8), rough=0.5, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    return m

def img_mat(name, path, scale, tint=(1, 1, 1), rough=0.8):
    m = mat(name, rough=rough); nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = bpy.data.images.load(path)
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale, scale, scale)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs[0], tex.inputs['Vector'])
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 1
    nt.links.new(tex.outputs['Color'], mix.inputs['A']); mix.inputs['B'].default_value = (*tint, 1)
    nt.links.new(mix.outputs['Result'], b.inputs['Base Color'])
    return m

def mesh_obj(name, bm, mats):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o

def rounded_rect(w, d, r, n=8):
    pts = []; hw, hd = w / 2 - r, d / 2 - r
    for cx, cy, a0 in [(hw, hd, 0), (-hw, hd, math.pi / 2), (-hw, -hd, math.pi), (hw, -hd, 1.5 * math.pi)]:
        for i in range(n + 1):
            a = a0 + i / n * math.pi / 2; pts.append(Vector((cx + math.cos(a) * r, cy + math.sin(a) * r, 0)))
    return pts

def prism(bm, pts, z0, z1, mi=0):
    bot = [bm.verts.new((p.x, p.y, z0)) for p in pts]; top = [bm.verts.new((p.x, p.y, z1)) for p in pts]
    f = bm.faces.new(list(reversed(bot))); f.material_index = mi
    f = bm.faces.new(top); f.material_index = mi
    n = len(pts)
    for i in range(n):
        f = bm.faces.new((bot[i], bot[(i + 1) % n], top[(i + 1) % n], top[i])); f.material_index = mi

def wall(bm, pts, z0, z1, mi=0):
    n = len(pts); bot = [bm.verts.new((p.x, p.y, z0)) for p in pts]; top = [bm.verts.new((p.x, p.y, z1)) for p in pts]
    for i in range(n):
        f = bm.faces.new((bot[i], bot[(i + 1) % n], top[(i + 1) % n], top[i])); f.material_index = mi

def box(bm, cx, cy, z0, sx, sy, sz, rot=0, mi=0):
    c, s = math.cos(rot), math.sin(rot)
    corners = [(-sx / 2, -sy / 2), (sx / 2, -sy / 2), (sx / 2, sy / 2), (-sx / 2, sy / 2)]
    pts = [Vector((cx + x * c - y * s, cy + x * s + y * c, 0)) for x, y in corners]
    prism(bm, pts, z0, z0 + sz, mi)

def perimeter_samples(pts, step):
    out = []; n = len(pts); L = 0; segs = []
    for i in range(n):
        a, b = pts[i], pts[(i + 1) % n]; segs.append((a, b, (b - a).length)); L += (b - a).length
    k = int(L // step); acc = 0; si = 0; walked = 0
    for j in range(k):
        t = j * step
        while walked + segs[si][2] < t: walked += segs[si][2]; si += 1
        a, b, l = segs[si]; u = (t - walked) / l; p = a.lerp(b, u); d = (b - a).normalized()
        out.append((p, math.atan2(d.y, d.x)))
    return out

# ---------------- sky + sun ----------------
SKY = {'u': 0.565, 'v': 0.412, 'img': f'{ASSETS}/sky/sunset.jpg'}
world = bpy.data.worlds.new('sky'); sc.world = world; world.use_nodes = True
wn = world.node_tree; bg = wn.nodes['Background']
env = wn.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(SKY['img'])
wn.links.new(env.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = 1.15
phi = (SKY['u'] - 0.5) * 2 * math.pi; th = (0.5 - SKY['v']) * math.pi
sun_dir = Vector((math.cos(phi) * math.cos(th), -math.sin(phi) * math.cos(th), max(0.2, math.sin(th)))).normalized()
sea_dir = Vector((sun_dir.x, sun_dir.y, 0)).normalized(); land_dir = -sea_dir
sl = bpy.data.lights.new('sun', 'SUN'); sl.energy = 3.6; sl.color = (1.0, 0.74, 0.52); sl.angle = math.radians(1.2)
so = bpy.data.objects.new('sun', sl); sc.collection.objects.link(so); so.rotation_euler = sun_dir.to_track_quat('Z', 'Y').to_euler()

# ---------------- materials ----------------
M_slab = mat('slab', (0.78, 0.76, 0.72), 0.55)
M_fin = mat('fin', (0.86, 0.84, 0.80), 0.45)
M_glass = mat('glass', (0.07, 0.09, 0.11), 0.025, 0.85)
nt = M_glass.node_tree; b = nt.nodes['Principled BSDF']
geo = nt.nodes.new('ShaderNodeNewGeometry'); oi = nt.nodes.new('ShaderNodeObjectInfo')
sep = nt.nodes.new('ShaderNodeVectorMath'); sep.operation = 'MULTIPLY'; nt.links.new(geo.outputs['Position'], sep.inputs[0]); sep.inputs[1].default_value = (1 / 3.1, 1 / 3.1, 1 / 3.6)
fl = nt.nodes.new('ShaderNodeVectorMath'); fl.operation = 'FLOOR'; nt.links.new(sep.outputs[0], fl.inputs[0])
wn4 = nt.nodes.new('ShaderNodeTexWhiteNoise'); wn4.noise_dimensions = '4D'
nt.links.new(fl.outputs[0], wn4.inputs['Vector']); nt.links.new(oi.outputs['Random'], wn4.inputs['W'])
gt = nt.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = 0.8; nt.links.new(wn4.outputs['Value'], gt.inputs[0])
ms = nt.nodes.new('ShaderNodeMath'); ms.operation = 'MULTIPLY'; ms.inputs[1].default_value = 0.45; nt.links.new(gt.outputs[0], ms.inputs[0])
nt.links.new(ms.outputs[0], b.inputs['Emission Strength']); b.inputs['Emission Color'].default_value = (1.0, 0.62, 0.32, 1)
M_core = mat('core', (0.5, 0.49, 0.47), 0.9)
M_crane = mat('crane', (0.9, 0.62, 0.05), 0.5, 0.3)
M_stone = mat('stone', (0.72, 0.68, 0.62), 0.7)
M_shop = mat('shop', (0.05, 0.06, 0.07), 0.05, 0.5); M_shop.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1, 0.7, 0.42, 1); M_shop.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 1.2
M_pool = mat('pool', (0.02, 0.35, 0.42), 0.04)
M_lawn = img_mat('lawn', f'{ASSETS}/tex/lawn.jpg', 0.12, (0.75, 0.85, 0.65))
M_pave = img_mat('pave', f'{ASSETS}/tex/paving.jpg', 0.2, (0.95, 0.92, 0.88), 0.7)
M_ground = img_mat('ground', f'{ASSETS}/tex/grass.jpg', 0.01, (0.55, 0.55, 0.5))
M_road = img_mat('road', f'{ASSETS}/tex/asphalt.jpg', 0.05, (0.45, 0.45, 0.45))
M_sea = mat('sea', (0.01, 0.05, 0.08), 0.06, 0.0)
sn = M_sea.node_tree; nz = sn.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 0.08; nz.inputs['Detail'].default_value = 6
bmp = sn.nodes.new('ShaderNodeBump'); bmp.inputs['Strength'].default_value = 0.08; sn.links.new(nz.outputs['Fac'], bmp.inputs['Height']); sn.links.new(bmp.outputs['Normal'], sn.nodes['Principled BSDF'].inputs['Normal'])
M_sand = mat('sand', (0.75, 0.66, 0.5), 0.9)
M_tree = mat('tree', (0.04, 0.085, 0.03), 0.9); M_trunk = mat('trunk', (0.15, 0.1, 0.07), 0.9)

def city_mat(name, base, win):
    m = mat(name, base, 0.7); nt = m.node_tree; b = nt.nodes['Principled BSDF']
    geo = nt.nodes.new('ShaderNodeNewGeometry'); br = nt.nodes.new('ShaderNodeTexBrick')
    br.inputs['Scale'].default_value = 0.6; br.inputs['Mortar Size'].default_value = 0.05; br.offset = 0; br.squash = 1
    br.inputs['Color1'].default_value = (*win, 1); br.inputs['Color2'].default_value = (*win, 1); br.inputs['Mortar'].default_value = (*base, 1)
    nt.links.new(geo.outputs['Position'], br.inputs['Vector']); nt.links.new(br.outputs['Color'], b.inputs['Base Color'])
    inv = nt.nodes.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1; nt.links.new(br.outputs['Fac'], inv.inputs[1])
    sc2 = nt.nodes.new('ShaderNodeVectorMath'); sc2.operation = 'SCALE'; sc2.inputs['Scale'].default_value = 0.6; nt.links.new(geo.outputs['Position'], sc2.inputs[0])
    fl2 = nt.nodes.new('ShaderNodeVectorMath'); fl2.operation = 'FLOOR'; nt.links.new(sc2.outputs[0], fl2.inputs[0])
    wn3 = nt.nodes.new('ShaderNodeTexWhiteNoise'); wn3.noise_dimensions = '3D'; nt.links.new(fl2.outputs[0], wn3.inputs['Vector'])
    gt2 = nt.nodes.new('ShaderNodeMath'); gt2.operation = 'GREATER_THAN'; gt2.inputs[1].default_value = 0.72; nt.links.new(wn3.outputs['Value'], gt2.inputs[0])
    mm = nt.nodes.new('ShaderNodeMath'); mm.operation = 'MULTIPLY'; nt.links.new(gt2.outputs[0], mm.inputs[0]); nt.links.new(inv.outputs[0], mm.inputs[1])
    m2 = nt.nodes.new('ShaderNodeMath'); m2.operation = 'MULTIPLY'; m2.inputs[1].default_value = 0.12; nt.links.new(mm.outputs[0], m2.inputs[0])
    nt.links.new(m2.outputs[0], b.inputs['Emission Strength']); b.inputs['Emission Color'].default_value = (1, 0.66, 0.36, 1)
    b.inputs['Roughness'].default_value = 0.35; return m
CITY_M_ = [city_mat('c1', (0.46, 0.44, 0.41), (0.16, 0.18, 0.2)), city_mat('c2', (0.36, 0.37, 0.39), (0.12, 0.14, 0.16)), city_mat('c3', (0.55, 0.51, 0.46), (0.2, 0.21, 0.22))]

# aerial perspective: blend distant surfaces into the horizon colour
HAZE = (0.5, 0.47, 0.48)
def add_haze(m, k=1600.0):
    nt = m.node_tree; out = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
    src = out.inputs['Surface'].links[0].from_socket
    lp = nt.nodes.new('ShaderNodeLightPath'); dv = nt.nodes.new('ShaderNodeMath'); dv.operation = 'DIVIDE'; dv.inputs[1].default_value = -k
    nt.links.new(lp.outputs['Ray Length'], dv.inputs[0]); ex = nt.nodes.new('ShaderNodeMath'); ex.operation = 'EXPONENT'; nt.links.new(dv.outputs[0], ex.inputs[0])
    inv = nt.nodes.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1; nt.links.new(ex.outputs[0], inv.inputs[1])
    cl = nt.nodes.new('ShaderNodeMath'); cl.operation = 'MINIMUM'; cl.inputs[1].default_value = 0.6; nt.links.new(inv.outputs[0], cl.inputs[0])
    em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Color'].default_value = (*HAZE, 1); em.inputs['Strength'].default_value = 1.0
    mx = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(cl.outputs[0], mx.inputs['Fac']); nt.links.new(src, mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs['Surface'])

CITY_M = CITY_M_
for _m in CITY_M + [M_ground, M_tree, M_road, M_sand, M_sea]: add_haze(_m, 4200 if _m is M_sea else 3000)
# ---------------- ground, sea, roads ----------------
bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=4000); mesh_obj('ground', bm, [M_ground])
sea = bpy.data.objects.new('sea', bpy.data.meshes.new('sea')); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=4000); bm.to_mesh(sea.data); bm.free()
sea.data.materials.append(M_sea); sc.collection.objects.link(sea)
sea.rotation_euler.z = math.atan2(sea_dir.y, sea_dir.x); sea.location = sea_dir * 4420 + Vector((0, 0, 0.3))
sand = bpy.data.objects.new('sand', bpy.data.meshes.new('sand')); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=1); bm.to_mesh(sand.data); bm.free()
sand.data.materials.append(M_sand); sc.collection.objects.link(sand); sand.scale = (60, 8000, 1); sand.rotation_euler.z = math.atan2(sea_dir.y, sea_dir.x); sand.location = sea_dir * 400 + Vector((0, 0, 0.2))
bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=True, segments=96, radius=85); bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, 0.15)); mesh_obj('plaza', bm, [M_pave])
bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=True, segments=96, radius=170); bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, 0.08)); mesh_obj('park', bm, [M_lawn])
# road ring + boulevards
bm = bmesh.new()
for k in range(96):
    a0, a1 = k / 96 * 2 * math.pi, (k + 1) / 96 * 2 * math.pi
    v = [bm.verts.new((math.cos(a) * r, math.sin(a) * r, 0.2)) for a, r in [(a0, 88), (a1, 88), (a1, 98), (a0, 98)]]; bm.faces.new(v)
mesh_obj('ring', bm, [M_road])
pool_bm = bmesh.new(); box(pool_bm, 0, -30, 0.18, 46, 6, 0.05); mesh_obj('reflecting_pool', pool_bm, [M_pool])

# ---------------- city ----------------
bm = bmesh.new(); B = 72
for gx in range(-1500, 1500, B):
    for gy in range(-1500, 1500, B):
        cx, cy = gx + B / 2, gy + B / 2; p = Vector((cx, cy, 0)); d = p.length
        if d < 230 or d > 1500 or p.dot(sea_dir) > 330: continue
        if p.dot(land_dir) > 0 and abs(p.dot(Vector((-land_dir.y, land_dir.x, 0)))) < 120 and d < 620: continue  # view corridor
        for k in range(1 + rnd.randint(0, 2)):
            w, dd = rnd.uniform(14, 28), rnd.uniform(14, 28)
            h = rnd.uniform(110, 170) if (k == 0 and rnd.random() < 0.06 and d > 400) else 8 + (rnd.random() ** 2.1) * (65 if d < 700 else 50)
            box(bm, cx + rnd.uniform(-14, 14), cy + rnd.uniform(-14, 14), 0, w, dd, h, 0, rnd.randint(0, 2))
city = mesh_obj('city', bm, CITY_M)
# trees (linked duplicates)
tb = bmesh.new()
for (ox, oy, oz, rr_) in [(0, 0, 0, 0.8), (0.55, 0.2, -0.25, 0.6), (-0.5, 0.3, -0.2, 0.62), (0.1, -0.55, -0.15, 0.58), (0, 0.1, 0.55, 0.55)]:
    bmesh.ops.create_icosphere(tb, subdivisions=2, radius=rr_, matrix=Matrix.Translation((ox, oy, oz)))
if True: tree_mesh = bpy.data.meshes.new('tree'); tb.to_mesh(tree_mesh); tb.free(); tree_mesh.materials.append(M_tree)
for i in range(300):
    if i < 260: a, r = rnd.uniform(0, 2 * math.pi), rnd.uniform(102, 165)
    else: a, r = rnd.uniform(0, 2 * math.pi), rnd.uniform(235, 700)
    p = Vector((math.cos(a) * r, math.sin(a) * r, 0))
    if p.dot(sea_dir) > 330: continue
    s = rnd.uniform(3.0, 5.2); t = bpy.data.objects.new('tree', tree_mesh); sc.collection.objects.link(t)
    t.location = (p.x, p.y, s * 1.3); t.scale = (s, s, s * rnd.uniform(0.9, 1.25))

# ---------------- podium ----------------
pod_pts = rounded_rect(62, 46, 10)
bm = bmesh.new(); prism(bm, pod_pts, 0, 5.2, 1); prism(bm, rounded_rect(63, 47, 10.5), 5.2, PODIUM_H, 0); mesh_obj('podium', bm, [M_stone, M_shop])
bm = bmesh.new(); prism(bm, rounded_rect(58, 42, 9), PODIUM_H, PODIUM_H + 0.4, 0); mesh_obj('roofgarden', bm, [M_lawn])
bm = bmesh.new(); box(bm, 0, -14, PODIUM_H + 0.42, 20, 6, 0.05); mesh_obj('pool', bm, [M_pool])
bm = bmesh.new(); box(bm, 0, -14, PODIUM_H + 0.4, 28, 11, 0.03); mesh_obj('deck', bm, [M_pave])

# ---------------- tower (linked floor instances) ----------------
glass_pts = rounded_rect(TW, TD, TR); slab_pts = rounded_rect(TW + 2.4, TD + 2.4, TR + 1.2)
bm = bmesh.new(); prism(bm, slab_pts, 0, 0.45, 0); slab_mesh = bpy.data.meshes.new('slab'); bm.to_mesh(slab_mesh); bm.free(); slab_mesh.materials.append(M_slab)
bm = bmesh.new(); wall(bm, glass_pts, 0.45, FH, 1)
for p, ang in perimeter_samples(rounded_rect(TW + 0.9, TD + 0.9, TR + 0.45), 3.1):
    box(bm, p.x, p.y, 0.45, 0.18, 0.8, FH - 0.45, ang, 0)
fac_mesh = bpy.data.meshes.new('facade'); bm.to_mesh(fac_mesh); bm.free(); fac_mesh.materials.append(M_fin); fac_mesh.materials.append(M_glass)
floors = []
for i in range(N_FLOORS):
    z = PODIUM_H + i * FH
    s = bpy.data.objects.new(f'slab{i}', slab_mesh); s.location.z = z; sc.collection.objects.link(s)
    f = bpy.data.objects.new(f'fac{i}', fac_mesh); f.location.z = z; sc.collection.objects.link(f)
    floors.append((s, f))
roof_z = PODIUM_H + N_FLOORS * FH
bm = bmesh.new(); prism(bm, slab_pts, roof_z, roof_z + 0.6, 0)
for p, ang in perimeter_samples(rounded_rect(TW + 0.9, TD + 0.9, TR + 0.45), 1.75):
    box(bm, p.x, p.y, roof_z + 0.6, 0.22, 0.95, 9, ang, 0)
prism(bm, rounded_rect(14, 9, 2), roof_z + 0.6, roof_z + 5, 1)
crown = mesh_obj('crown', bm, [M_fin, M_core])
core = bpy.data.objects.new('core', bpy.data.meshes.new('core')); bm = bmesh.new(); box(bm, 0, 0, 0, 12, 9, 1); bm.to_mesh(core.data); bm.free(); core.data.materials.append(M_core); sc.collection.objects.link(core)
crane = bpy.data.objects.new('crane', bpy.data.meshes.new('crane')); sc.collection.objects.link(crane); crane.data.materials.append(M_crane)
def build_crane(top):
    bm = bmesh.new(); bx, by = TW / 2 + 9, 6
    box(bm, bx, by, 0, 2, 2, top + 14); box(bm, bx + 18, by, top + 14, 62, 1.4, 1.4); box(bm, bx - 10, by, top + 14, 16, 1.4, 1.4)
    box(bm, bx - 16, by, top + 11.5, 4, 3, 3); box(bm, bx + 2.5, by, top + 11, 3, 3, 3); box(bm, bx + 36, by, top - 4, 0.2, 0.2, 18)
    bm.to_mesh(crane.data); bm.free()

def set_build(b):
    fl = b * (N_FLOORS + 3)
    for i, (s, f) in enumerate(floors):
        s.hide_render = fl - i <= 0; f.hide_render = fl - i - 1.8 <= 0
    crown.hide_render = fl - N_FLOORS - 1.5 <= 0
    top = PODIUM_H + min(N_FLOORS, fl + 1.5) * FH
    core.hide_render = b >= 0.999; core.scale.z = max(1, top - PODIUM_H + 4); core.location.z = PODIUM_H - 1
    crane.hide_render = not (0.001 < b < 0.985)
    if not crane.hide_render: build_crane(top)

# ---------------- clouds ----------------
cloud_imgs = [bpy.data.images.load(f'{ASSETS}/cloud/cloud{i}.png') for i in range(1, 5)]
cloud_mats = []
for i, im in enumerate(cloud_imgs):
    m = bpy.data.materials.new(f'cloud{i}'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = im
    tr = nt.nodes.new('ShaderNodeBsdfTransparent'); df = nt.nodes.new('ShaderNodeBsdfDiffuse'); em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = (1, 0.78, 0.66, 1); em.inputs['Strength'].default_value = 0.35
    add = nt.nodes.new('ShaderNodeAddShader'); nt.links.new(df.outputs[0], add.inputs[0]); nt.links.new(em.outputs[0], add.inputs[1])
    nt.links.new(tex.outputs['Color'], df.inputs['Color'])
    mx = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(tex.outputs['Alpha'], mx.inputs['Fac']); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(add.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs['Surface']); cloud_mats.append(m)
pm = bpy.data.meshes.new('cplane'); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
uv = bm.loops.layers.uv.new()
for f in bm.faces:
    for l in f.loops: l[uv].uv = (l.vert.co.x + 0.5, l.vert.co.y + 0.5)
bm.to_mesh(pm); bm.free()
clouds = []
cam_data = bpy.data.cameras.new('cam'); cam_data.lens = 32; cam_data.clip_end = 9000
cam = bpy.data.objects.new('cam', cam_data); sc.collection.objects.link(cam); sc.camera = cam
tgt = bpy.data.objects.new('tgt', None); sc.collection.objects.link(tgt)
tc = cam.constraints.new('TRACK_TO'); tc.target = tgt; tc.track_axis = 'TRACK_NEGATIVE_Z'; tc.up_axis = 'UP_Y'
for i in range(150):
    me = pm.copy(); me.materials.append(cloud_mats[i % 4])
    o = bpy.data.objects.new('cloud', me); sc.collection.objects.link(o)
    a, r = rnd.uniform(0, 2 * math.pi), math.sqrt(rnd.random()) * 1100
    o.location = (math.cos(a) * r + land_dir.x * 300, math.sin(a) * r + land_dir.y * 300, rnd.uniform(380, 520))
    sz = rnd.uniform(110, 260); o.scale = (sz * rnd.uniform(1.4, 2.0), sz, 1)
    c = o.constraints.new('TRACK_TO'); c.target = cam; c.track_axis = 'TRACK_Z'; c.up_axis = 'UP_Y'
    clouds.append(o)

# ---------------- camera paths ----------------
def ease(t): return t * t * (3 - 2 * t)
side = Vector((-land_dir.y, land_dir.x, 0))
def orbit_pos(ang, r, z): return (land_dir * math.cos(ang) + side * math.sin(ang)) * r + Vector((0, 0, z))
def cam_at(seq, t):
    if seq == 'descent':
        e = ease(t)
        p0 = land_dir * 760 + side * -120 + Vector((0, 0, 980)); p1 = orbit_pos(math.radians(-40), 360, 150)
        return p0.lerp(p1, e), Vector((0, 0, 0)).lerp(Vector((0, 0, 40)), e)
    if seq == 'build':
        ang = math.radians(-40 + 40 * ease(t)); r = 360 - 30 * ease(t); z = 150 - 60 * ease(t)
        return orbit_pos(ang, r, z), Vector((0, 0, 40 + 38 * ease(t)))
    if seq == 'orbit':
        return orbit_pos(t * 2 * math.pi, 330, 90), Vector((0, 0, 78))
    raise ValueError(seq)

def floor_polys():
    res = {}
    for i in range(N_FLOORS):
        z0, z1 = PODIUM_H + i * FH, PODIUM_H + (i + 1) * FH
        pts = []
        for p in rounded_rect(TW + 2.4, TD + 2.4, TR + 1.2, 4):
            for z in (z0, z1):
                v = world_to_camera_view(sc, cam, Vector((p.x, p.y, z))); pts.append((v.x, 1 - v.y))
        # convex hull (monotone chain)
        pts = sorted(set((round(x, 4), round(y, 4)) for x, y in pts))
        def cross(o, a, b): return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
        lo, up = [], []
        for p in pts:
            while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0: lo.pop()
            lo.append(p)
        for p in reversed(pts):
            while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0: up.pop()
            up.append(p)
        res[i + 1] = lo[:-1] + up[:-1]
    return res

# ---------------- render ----------------
if SEQ.startswith('still:'):
    name = SEQ.split(':')[1]
    STILLS = {
        'hero_dusk': (orbit_pos(math.radians(8), 330, 55), Vector((0, 0, 92)), 30),
        'aerial': (orbit_pos(math.radians(-60), 420, 420), Vector((0, 0, 30)), 30),
        'podium': (orbit_pos(math.radians(30), 120, 40), Vector((0, -10, 14)), 26),
        'crown': (orbit_pos(math.radians(160), 140, 180), Vector((0, 0, 150)), 45),
    }
    p, t, lens = STILLS[name]; set_build(1); cam.location = p; tgt.location = t; cam_data.lens = lens
    for c in clouds: c.hide_render = p.z < 300
    os.makedirs(f'{ROOT}/frames/stills', exist_ok=True); sc.render.filepath = f'{ROOT}/frames/stills/{name}.jpg'
    t0 = time.time(); bpy.ops.render.render(write_still=True); print('STILL', name, round(time.time() - t0, 1), flush=True)
    sys.exit(0)

n = FRAMES[SEQ]; os.makedirs(f'{ROOT}/frames/{SEQ}', exist_ok=True)
polys_path = f'{ROOT}/frames/orbit_polys.json'
polys = json.load(open(polys_path)) if (SEQ == 'orbit' and os.path.exists(polys_path)) else {}
for k in range(START, min(END, n)):
    t = k / (n - 1) if SEQ != 'orbit' else k / n
    if SEQ == 'descent': set_build(0)
    elif SEQ == 'build': set_build(t)
    else: set_build(1)
    p, tg = cam_at(SEQ, t); cam.location = p; tgt.location = tg
    for c in clouds: c.hide_render = SEQ != 'descent' and p.z < 300
    bpy.context.view_layer.update()
    out = f'{ROOT}/frames/{SEQ}/{k:03d}.jpg'
    if os.path.exists(out) and not (SEQ == 'orbit' and str(k) not in polys): print('skip', k); continue
    sc.render.filepath = out
    t0 = time.time(); bpy.ops.render.render(write_still=True); print('FRAME', SEQ, k, round(time.time() - t0, 1), flush=True)
    if SEQ == 'orbit':
        polys[str(k)] = floor_polys(); json.dump(polys, open(polys_path, 'w'))
