"""Aurelia v4 sequences: the realistic tower (scene3 environment) for the website film, 360 orbit and floor cutaways.
usage: python3 scene4.py <seq> <start> <end> [w h spp]     seq = descent | build | orbit | cut:<level> | still:<name>
"""
import sys, os, math, json, time, random
SEQ = sys.argv[1]; START = int(sys.argv[2]); END = int(sys.argv[3])
RW = int(sys.argv[4]) if len(sys.argv) > 4 else 1280; RH = int(sys.argv[5]) if len(sys.argv) > 5 else 720; RS = int(sys.argv[6]) if len(sys.argv) > 6 else 16
for k, v in dict(UPTOP='42', HK='7000', HC='0.4', HS='0.9', EXP='0', LIT='0.1', SUNE='4.5', SUNEL='9', SKYS='0.8').items(): os.environ.setdefault(k, v)
sys.argv = ['scene3', '/tmp/unused.png', str(RW), str(RH), str(RS)]
src = open('/home/claude/v4/scene3.py').read()
src = src[:src.index('# ---------------------------------------------------------------- camera: drone shot')]
exec(compile(src, 'scene3', 'exec'))
from bpy_extras.object_utils import world_to_camera_view

ROOT = '/home/claude/v4/frames'; ASSETS = '/home/claude/virtual-sales-gallery/assets'
FRAMES = {'descent': 20, 'build': 32, 'orbit': 48}
N_FLOORS = 40
rnd = random.Random(11)
s3box = box  # keep scene3 helpers available
exec(open('/tmp/s2_helpers.py').read())          # scene2 helpers: mat, img_mat, rounded_rect, prism, wall, box(cx,cy,z0,sx,sy,sz,rot,mi)

# ---- orientation: same golden-hour look as the hero still (sun ~118 deg to the left of the view)
view_az = sun_az - math.radians(118)
land_dir = Vector((math.cos(view_az + math.pi), math.sin(view_az + math.pi), 0))
side = Vector((-land_dir.y, land_dir.x, 0))
def orbit_pos(ang, r, z): return (land_dir * math.cos(ang) + side * math.sin(ang)) * r + Vector((0, 0, z))
def ease(t): return t * t * (3 - 2 * t)

# ---- construction: core + crane
M_core = mat('core', (0.55, 0.54, 0.52), 0.8); M_crane = mat('crane', (0.85, 0.62, 0.08), 0.5)
core = bpy.data.objects.new('core', bpy.data.meshes.new('core')); bm = bmesh.new(); box(bm, UP_X, 0, 0, 12, 9, 1); bm.to_mesh(core.data); bm.free(); core.data.materials.append(M_core); sc.collection.objects.link(core)
TW = UP_W
exec(open('/tmp/s2_crane.py').read())
crown = bpy.data.objects['crown']; terrace_objs = [bpy.data.objects[n] for n in ('terrace', 'deck', 'planters')]
def set_build(b):
    fl = b * (N_FLOORS + 3)
    for L, o in FLOOR_OBJS.items():
        o.hide_render = fl - (L - 1) <= 0
    for o in terrace_objs: o.hide_render = fl < 10.5
    crown.hide_render = fl - N_FLOORS - 1.5 <= 0
    top = (min(N_FLOORS, fl + 1.5) + 1) * FH
    core.hide_render = b >= 0.999; core.scale.z = max(1, top + 4); core.location.z = 0
    crane.hide_render = not (0.001 < b < 0.985)
    if not crane.hide_render: build_crane(top)

# ---- clouds + tracked camera (scene2)
exec(open('/tmp/s2_clouds.py').read().replace('rnd.uniform', 'rnd.uniform'))
cam_data.clip_end = 9000

def cam_at(seq, t):
    if seq == 'descent':
        e = ease(t); p0 = land_dir * 760 + side * -120 + Vector((0, 0, 980)); p1 = orbit_pos(math.radians(-40), 360, 150)
        return p0.lerp(p1, e), Vector((0, 0, 0)).lerp(Vector((0, 0, 40)), e)
    if seq == 'build':
        ang = math.radians(-40 + 40 * ease(t)); r = 360 - 50 * ease(t); z = 150 - 65 * ease(t)
        return orbit_pos(ang, r, z), Vector((0, 0, 40 + 32 * ease(t)))
    if seq == 'orbit':
        return orbit_pos(t * 2 * math.pi, 310, 85), Vector((0, 0, 72))
    raise ValueError(seq)

def hull(pts):
    pts = sorted(set((round(x, 4), round(y, 4)) for x, y in pts))
    def cross(o, a, b): return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]

def floor_polys():
    res = {}
    for f in range(1, N_FLOORS + 1):
        L = f + 1; z0, z1 = L * FH - 0.3, (L + 1) * FH - 0.3
        if L < 12: ring = [Vector((p.x, p.y)) for p in rrect(LOW_W + 3.6, LOW_D + 3.6, LOW_R + 1.8, 4)]
        else: ring = [Vector((p.x + UP_X, p.y)) for p in rrect(UP_W + 3.2, UP_D + 3.2, UP_R + 1.6, 4)]
        pts = []
        for p in ring:
            for z in (z0, z1):
                v = world_to_camera_view(sc, cam, Vector((p.x, p.y, z))); pts.append((v.x, 1 - v.y))
        res[f] = hull(pts)
    return res

# ---- cutaway (dollhouse) floors, scene2 interior generator on the upper plate
M_pool = M_water; M_pave = M_walk
TW, TD, TR = UP_W, UP_D, UP_R
PODIUM_H = 2 * FH
exec(open('/tmp/s2_cut.py').read())

sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 88
def render_to(path):
    os.makedirs(os.path.dirname(path), exist_ok=True); sc.render.filepath = path
    t0 = time.time(); bpy.ops.render.render(write_still=True); return round(time.time() - t0, 1)

if SEQ.startswith('cut:'):
    level = int(SEQ.split(':')[1]); pent = level >= 39
    set_build(1); crown.hide_render = True
    for L, o in FLOOR_OBJS.items(): o.hide_render = (L - 1) >= level
    if level < 11:
        for o in terrace_objs: o.hide_render = True
    z0 = build_cut(level, pent)
    bpy.data.objects['interior'].location.x += UP_X
    cam.location = orbit_pos(math.radians(-32), 34, z0 + 31) + Vector((UP_X, 0, 0)); tgt.location = Vector((UP_X, 0, z0 - 1.5)); cam_data.lens = 24
    for c in clouds: c.hide_render = True
    bpy.context.view_layer.update()
    print('CUT', level, render_to(f'{ROOT}/cut/L{level:02d}.jpg'), flush=True)
    shapes = {}
    for k, pts in unit_shapes(pent).items():
        proj = [world_to_camera_view(sc, cam, Vector((x + UP_X, y, z0 + 0.05))) for x, y in pts]
        ctr = [sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)]
        a = world_to_camera_view(sc, cam, Vector((ctr[0] * 1.15 + UP_X, ctr[1] * 1.15, z0 + 3.2)))
        shapes[k] = {'poly': [[round(v.x, 4), round(1 - v.y, 4)] for v in proj], 'anchor': [round(a.x, 4), round(1 - a.y, 4)]}
    pp = f'{ROOT}/cut_polys.json'; d = json.load(open(pp)) if os.path.exists(pp) else {}
    d[str(level)] = shapes; json.dump(d, open(pp, 'w')); sys.exit(0)

if SEQ.startswith('still:'):
    name = SEQ.split(':')[1]
    STILLS = {'crown': (orbit_pos(math.radians(150), 120, 170), Vector((UP_X, 0, 128)), 40),
              'podium': (orbit_pos(math.radians(20), 95, 30), Vector((0, -6, 22)), 26)}
    p, t, lens = STILLS[name]; set_build(1); cam.location = p; tgt.location = t; cam_data.lens = lens
    for c in clouds: c.hide_render = True
    print('STILL', name, render_to(f'{ROOT}/stills/{name}.jpg'), flush=True); sys.exit(0)

n = FRAMES[SEQ]; polys_path = f'{ROOT}/orbit_polys.json'
polys = json.load(open(polys_path)) if (SEQ == 'orbit' and os.path.exists(polys_path)) else {}
sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 88
for k in range(START, min(END, n)):
    t = k / (n - 1) if SEQ != 'orbit' else k / n
    set_build(0 if SEQ == 'descent' else t if SEQ == 'build' else 1)
    p, tg = cam_at(SEQ, t); cam.location = p; tgt.location = tg
    for c in clouds: c.hide_render = SEQ != 'descent' and p.z < 300
    bpy.context.view_layer.update()
    out = f'{ROOT}/{SEQ}/{k:03d}.jpg'
    if os.path.exists(out) and not (SEQ == 'orbit' and str(k) not in polys): print('skip', k); continue
    print('FRAME', SEQ, k, render_to(out), flush=True)
    if SEQ == 'orbit': polys[str(k)] = floor_polys(); json.dump(polys, open(polys_path, 'w'))
