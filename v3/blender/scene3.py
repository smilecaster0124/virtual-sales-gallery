"""Aurelia v4 — photoreal golden-hour aerial still (Blender Cycles, CPU).
usage: python3 scene3.py <out.png> [w h spp]
"""
import bpy, bmesh, math, random, sys, os
from mathutils import Vector, Matrix

OUT = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/v4/out/test.png'
W = int(sys.argv[2]) if len(sys.argv) > 2 else 540
H = int(sys.argv[3]) if len(sys.argv) > 3 else 675
SPP = int(sys.argv[4]) if len(sys.argv) > 4 else 16
A = '/home/claude/v4/assets'
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; cy = sc.cycles
cy.device = 'CPU'; cy.samples = SPP; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'
cy.max_bounces = 6; cy.diffuse_bounces = 3; cy.glossy_bounces = 3; cy.transmission_bounces = 6; cy.transparent_max_bounces = 16
cy.caustics_reflective = False; cy.caustics_refractive = False; cy.sample_clamp_indirect = 6
sc.render.resolution_x = W; sc.render.resolution_y = H; sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'AgX'
try: sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception: pass
sc.view_settings.exposure = float(os.environ.get('EXP','0.0'))
sc.render.image_settings.file_format = 'PNG'

# ---------------------------------------------------------------- sky + sun (golden hour)
HDR = os.environ.get('HDR', f'{A}/syferfontein_6d_clear_puresky.hdr'); SU, SV = float(os.environ.get('SU', '0.5991')), float(os.environ.get('SV', '0.4678'))
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
wn = world.node_tree; bg = wn.nodes['Background']
env = wn.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(HDR)
mp = wn.nodes.new('ShaderNodeMapping'); tc = wn.nodes.new('ShaderNodeTexCoord')
wn.links.new(tc.outputs['Generated'], mp.inputs['Vector']); wn.links.new(mp.outputs['Vector'], env.inputs['Vector'])
wn.links.new(env.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = 1.0
phi = (SU - 0.5) * 2 * math.pi; th = (0.5 - SV) * math.pi
SUN = Vector((math.cos(phi) * math.cos(th), -math.sin(phi) * math.cos(th), math.sin(th))).normalized()
sun_az = math.atan2(SUN.y, SUN.x)
SUN = Vector((SUN.x, SUN.y, math.tan(math.radians(float(os.environ.get('SUNEL','9')))) * Vector((SUN.x, SUN.y, 0)).length)).normalized()
sl = bpy.data.lights.new('sun', 'SUN'); sl.energy = float(os.environ.get('SUNE','4.5')); sl.color = (1.0, 0.74, 0.5); sl.angle = math.radians(0.8)
so = bpy.data.objects.new('sun', sl); sc.collection.objects.link(so); so.rotation_euler = SUN.to_track_quat('Z', 'Y').to_euler()
bg.inputs['Strength'].default_value = float(os.environ.get('SKYS','0.8'))

# ---------------------------------------------------------------- materials
def P(name, col, rough=0.5, metal=0.0, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    for k, v in kw.items(): b.inputs[k].default_value = v
    return m

def texmat(name, img, scale, tint=(1, 1, 1), rough=0.7, coord='Object'):
    m = P(name, (1, 1, 1), rough); nt = m.node_tree; b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(img)
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale, scale, scale)
    nt.links.new(tc.outputs[coord], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], t.inputs['Vector'])
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1
    nt.links.new(t.outputs['Color'], mx.inputs['A']); mx.inputs['B'].default_value = (*tint, 1); nt.links.new(mx.outputs['Result'], b.inputs['Base Color'])
    return m

M_white = P('white', (0.9, 0.9, 0.88), 0.35)
M_balfloor = P('balfloor', (0.5, 0.49, 0.47), 0.7)
M_rail = P('rail', (0.6, 0.66, 0.68), 0.06, **{'Transmission Weight': 0.92, 'IOR': 1.5})
M_rail_top = P('railtop', (0.05, 0.05, 0.055), 0.35, 0.6)
M_dark = P('darkpanel', (0.035, 0.037, 0.04), 0.4)
M_frame = P('frame', (0.02, 0.02, 0.022), 0.35, 0.7)
M_soffit = P('soffit', (0.8, 0.79, 0.77), 0.6)
M_asph = texmat('asph', f'{A}/asphalt_02.jpg', 0.12, (0.42, 0.42, 0.44), 0.85, 'Generated')
M_walk = texmat('walk', f'{A}/concrete_tiles_02.jpg', 0.35, (0.8, 0.78, 0.74), 0.8)
M_grass = texmat('grass', f'{A}/aerial_grass_rock.jpg', 0.05, (0.4, 0.42, 0.3), 0.9)
M_roof = P('roof', (0.2, 0.2, 0.2), 0.85)
M_water = P('pool', (0.05, 0.42, 0.55), 0.03, **{'Transmission Weight': 0.0})
M_deck = P('deck', (0.42, 0.3, 0.2), 0.6)
M_lounger = P('lounger', (0.9, 0.9, 0.88), 0.5)
M_planter = P('planter', (0.3, 0.29, 0.28), 0.7)
M_palm_leaf = P('palmleaf', (0.08, 0.17, 0.04), 0.55, **{'Subsurface Weight': 0.0})
M_palm_trunk = P('palmtrunk', (0.3, 0.25, 0.19), 0.85)
M_yellow = P('yline', (0.8, 0.62, 0.1), 0.6)

def facade_mat(name, base, lit_frac=0.18, panel_frac=0.3):
    """curtain wall: dark glass panels with mullions, some opaque dark panels, a few warm-lit rooms.
    expects UV u = metres along perimeter / panel width, v = level index (fractional within storey)"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
    out = N['Material Output']; glass = N['Principled BSDF']
    glass.inputs['Base Color'].default_value = (0.03, 0.033, 0.04, 1); glass.inputs['Roughness'].default_value = 0.03; glass.inputs['Metallic'].default_value = 0.0
    glass.inputs['Specular IOR Level'].default_value = 0.55; glass.inputs['Coat Weight'].default_value = 0.0
    uv = N.new('ShaderNodeUVMap'); sep = N.new('ShaderNodeSeparateXYZ'); L.new(uv.outputs['UV'], sep.inputs[0])
    fu = N.new('ShaderNodeMath'); fu.operation = 'FRACT'; L.new(sep.outputs[0], fu.inputs[0])
    flu = N.new('ShaderNodeMath'); flu.operation = 'FLOOR'; L.new(sep.outputs[0], flu.inputs[0])
    flv = N.new('ShaderNodeMath'); flv.operation = 'FLOOR'; L.new(sep.outputs[1], flv.inputs[0])
    fv = N.new('ShaderNodeMath'); fv.operation = 'FRACT'; L.new(sep.outputs[1], fv.inputs[0])
    cmb = N.new('ShaderNodeCombineXYZ'); L.new(flu.outputs[0], cmb.inputs[0]); L.new(flv.outputs[0], cmb.inputs[1]); cmb.inputs[2].default_value = base
    wn_ = N.new('ShaderNodeTexWhiteNoise'); wn_.noise_dimensions = '3D'; L.new(cmb.outputs[0], wn_.inputs['Vector'])
    # mullion mask: near u edges or near storey line
    e1 = N.new('ShaderNodeMath'); e1.operation = 'LESS_THAN'; e1.inputs[1].default_value = 0.045; L.new(fu.outputs[0], e1.inputs[0])
    e2 = N.new('ShaderNodeMath'); e2.operation = 'GREATER_THAN'; e2.inputs[1].default_value = 0.955; L.new(fu.outputs[0], e2.inputs[0])
    e3 = N.new('ShaderNodeMath'); e3.operation = 'LESS_THAN'; e3.inputs[1].default_value = 0.05; L.new(fv.outputs[0], e3.inputs[0])
    o1 = N.new('ShaderNodeMath'); o1.operation = 'MAXIMUM'; L.new(e1.outputs[0], o1.inputs[0]); L.new(e2.outputs[0], o1.inputs[1])
    mull = N.new('ShaderNodeMath'); mull.operation = 'MAXIMUM'; L.new(o1.outputs[0], mull.inputs[0]); L.new(e3.outputs[0], mull.inputs[1])
    # opaque dark panel selection
    pnl = N.new('ShaderNodeMath'); pnl.operation = 'LESS_THAN'; pnl.inputs[1].default_value = panel_frac; L.new(wn_.outputs['Value'], pnl.inputs[0])
    # lit interiors (warm), only on glass
    sep2 = N.new('ShaderNodeSeparateColor'); L.new(wn_.outputs['Color'], sep2.inputs[0])
    lit = N.new('ShaderNodeMath'); lit.operation = 'LESS_THAN'; lit.inputs[1].default_value = lit_frac; L.new(sep2.outputs[1], lit.inputs[0])
    # interior: a fake room behind the glass = warm diffuse seen through (emission mixed lightly)
    room = N.new('ShaderNodeEmission'); room.inputs['Color'].default_value = (1.0, 0.62, 0.32, 1)
    rs = N.new('ShaderNodeMath'); rs.operation = 'MULTIPLY'; rs.inputs[1].default_value = 1.6; L.new(lit.outputs[0], rs.inputs[0])
    # vary brightness by v (ceiling gradient)
    grad = N.new('ShaderNodeMath'); grad.operation = 'MULTIPLY_ADD'; grad.inputs[1].default_value = 0.8; grad.inputs[2].default_value = 0.3; L.new(fv.outputs[0], grad.inputs[0])
    rs2 = N.new('ShaderNodeMath'); rs2.operation = 'MULTIPLY'; L.new(rs.outputs[0], rs2.inputs[0]); L.new(grad.outputs[0], rs2.inputs[1])
    L.new(rs2.outputs[0], room.inputs['Strength'])
    # daytime interior seen through glass: drawn curtains / sheer blinds / dark rooms, random per panel
    sepR = N.new('ShaderNodeSeparateColor'); L.new(wn_.outputs['Color'], sepR.inputs[0])
    curt = N.new('ShaderNodeMath'); curt.operation = 'LESS_THAN'; L.new(fu.outputs[0], curt.inputs[0]); L.new(sepR.outputs[0], curt.inputs[1])
    hasc = N.new('ShaderNodeMath'); hasc.operation = 'GREATER_THAN'; hasc.inputs[1].default_value = 0.45; L.new(sepR.outputs[2], hasc.inputs[0])
    cm = N.new('ShaderNodeMath'); cm.operation = 'MULTIPLY'; L.new(curt.outputs[0], cm.inputs[0]); L.new(hasc.outputs[0], cm.inputs[1])
    cc = N.new('ShaderNodeMix'); cc.data_type = 'RGBA'; L.new(cm.outputs[0], cc.inputs['Factor'])
    cc.inputs['A'].default_value = (0.1, 0.095, 0.09, 1); cc.inputs['B'].default_value = (0.8, 0.74, 0.64, 1)
    dim = N.new('ShaderNodeEmission'); L.new(cc.outputs['Result'], dim.inputs['Color']); dim.inputs['Strength'].default_value = float(os.environ.get('INTS', '0.55'))
    inter = N.new('ShaderNodeAddShader'); L.new(room.outputs[0], inter.inputs[0]); L.new(dim.outputs[0], inter.inputs[1])
    # glass = reflective glossy layered over interior using fresnel
    fr = N.new('ShaderNodeLayerWeight'); fr.inputs['Blend'].default_value = 0.35
    gmix = N.new('ShaderNodeMixShader'); L.new(fr.outputs['Fresnel'], gmix.inputs[0]); L.new(inter.outputs[0], gmix.inputs[1]); L.new(glass.outputs[0], gmix.inputs[2])
    # bias: glass always reflects at least 55%
    gm2 = N.new('ShaderNodeMixShader'); gm2.inputs[0].default_value = float(os.environ.get('REFL', '0.35')); L.new(gmix.outputs[0], gm2.inputs[1]); L.new(glass.outputs[0], gm2.inputs[2])
    dpan = N.new('ShaderNodeBsdfPrincipled'); dpan.inputs['Base Color'].default_value = (0.045, 0.047, 0.05, 1); dpan.inputs['Roughness'].default_value = 0.35
    pmix = N.new('ShaderNodeMixShader'); L.new(pnl.outputs[0], pmix.inputs[0]); L.new(gm2.outputs[0], pmix.inputs[1]); L.new(dpan.outputs[0], pmix.inputs[2])
    fr2 = N.new('ShaderNodeBsdfPrincipled'); fr2.inputs['Base Color'].default_value = (0.02, 0.02, 0.022, 1); fr2.inputs['Roughness'].default_value = 0.3; fr2.inputs['Metallic'].default_value = 0.8
    mmix = N.new('ShaderNodeMixShader'); L.new(mull.outputs[0], mmix.inputs[0]); L.new(pmix.outputs[0], mmix.inputs[1]); L.new(fr2.outputs[0], mmix.inputs[2])
    L.new(mmix.outputs[0], out.inputs['Surface'])
    return m

M_fac = facade_mat('fac', 1.0, float(os.environ.get('LIT','0.16')), 0.42)
M_fac_wing = facade_mat('facw', 7.0, 0.1, 0.55)
M_retail = facade_mat('retail', 3.0, 0.75, 0.0)

def city_mat(name, wall, seed):
    m = P(name, wall, 0.8); nt = m.node_tree; b = nt.nodes['Principled BSDF']
    geo = nt.nodes.new('ShaderNodeNewGeometry'); sx = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(geo.outputs['Position'], sx.inputs[0])
    ad = nt.nodes.new('ShaderNodeMath'); ad.operation = 'ADD'; nt.links.new(sx.outputs[0], ad.inputs[0]); nt.links.new(sx.outputs[1], ad.inputs[1])
    cb = nt.nodes.new('ShaderNodeCombineXYZ'); nt.links.new(ad.outputs[0], cb.inputs[0]); nt.links.new(sx.outputs[2], cb.inputs[1])
    br = nt.nodes.new('ShaderNodeTexBrick'); br.inputs['Scale'].default_value = 0.16; br.inputs['Mortar Size'].default_value = 0.09
    br.offset = 0.0; br.inputs['Color1'].default_value = (0.07, 0.08, 0.09, 1); br.inputs['Color2'].default_value = (0.1, 0.11, 0.12, 1)
    br.inputs['Mortar'].default_value = (*wall, 1); br.inputs['Brick Width'].default_value = 0.6; br.inputs['Row Height'].default_value = 0.5
    nt.links.new(cb.outputs[0], br.inputs['Vector']); nt.links.new(br.outputs['Color'], b.inputs['Base Color'])
    rf = nt.nodes.new('ShaderNodeMath'); rf.operation = 'MULTIPLY_ADD'; rf.inputs[1].default_value = 0.6; rf.inputs[2].default_value = 0.2
    nt.links.new(br.outputs['Fac'], rf.inputs[0]); nt.links.new(rf.outputs[0], b.inputs['Roughness'])
    return m
CITY_M = [city_mat('cA', (0.3, 0.28, 0.25), 1), city_mat('cB', (0.38, 0.34, 0.29), 2), city_mat('cC', (0.27, 0.28, 0.29), 3), city_mat('cD', (0.45, 0.42, 0.37), 4)]

# ---------------------------------------------------------------- geometry helpers
def mesh_obj(name, bm, mats):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = False
    return o

def rrect(w, d, r, n=10):
    pts = []; hw, hd = w / 2 - r, d / 2 - r
    for cx, cy, a0 in ((hw, hd, 0), (-hw, hd, 90), (-hw, -hd, 180), (hw, -hd, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n); pts.append(Vector((cx + r * math.cos(a), cy + r * math.sin(a))))
    return pts

def resample(pts, step):
    out = []; per = 0; segs = []
    for i in range(len(pts)):
        a, b = pts[i], pts[(i + 1) % len(pts)]; segs.append((a, b, (b - a).length)); per += (b - a).length
    n = max(8, int(per / step)); s_tot = 0; si = 0; acc = 0
    for k in range(n):
        t = k * per / n
        while si < len(segs) - 1 and acc + segs[si][2] < t: acc += segs[si][2]; si += 1
        a, b, l = segs[si]; f = (t - acc) / l if l else 0
        out.append((a.lerp(b, min(1, f)), t))
    return out, per

def normals2d(pts):
    out = []
    for i in range(len(pts)):
        a, b = pts[i - 1], pts[(i + 1) % len(pts)]; t = (b - a).normalized(); out.append(Vector((t.y, -t.x)))
    return out

def extrude_ring(bm, ring, z0, z1, mi, uv_v=None, uvl=None):
    """vertical wall along a closed 2D ring; uv u = arc metres/1.6 , v = uv_v(z)"""
    n = len(ring); vb = [bm.verts.new((p.x, p.y, z0)) for p, _ in ring]; vt = [bm.verts.new((p.x, p.y, z1)) for p, _ in ring]
    _, per = ring[-1][1], None
    for i in range(n):
        j = (i + 1) % n
        f = bm.faces.new((vb[i], vb[j], vt[j], vt[i])); f.material_index = mi
        if uvl is not None:
            s0 = ring[i][1] / 1.6; s1 = (ring[j][1] if j else ring[-1][1] + (ring[-1][0] - ring[0][0]).length) / 1.6
            for lp, (u, v) in zip(f.loops, ((s0, uv_v[0]), (s1, uv_v[0]), (s1, uv_v[1]), (s0, uv_v[1]))): lp[uvl].uv = (u, v)

def slab(bm, pts, z0, z1, mi):
    vb = [bm.verts.new((p.x, p.y, z0)) for p in pts]; vt = [bm.verts.new((p.x, p.y, z1)) for p in pts]
    f = bm.faces.new(vt); f.material_index = mi; f2 = bm.faces.new(list(reversed(vb))); f2.material_index = mi
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n; ff = bm.faces.new((vb[i], vb[j], vt[j], vt[i])); ff.material_index = mi

def box(bm, x, y, z, w, d, h, mi, rot=0):
    c, s = math.cos(rot), math.sin(rot); vs = []
    for dz in (0, h):
        for dx, dy in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)):
            vs.append(bm.verts.new((x + c * dx - s * dy, y + s * dx + c * dy, z + dz)))
    for q in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
        f = bm.faces.new([vs[i] for i in q]); f.material_index = mi

# ---------------------------------------------------------------- the tower
FH = 3.3
FLOOR_OBJS = {}
def tower_section(name, w, d, r, cx, cy, l0, l1, wave_amp=1.1, base_depth=0.9, period=16.0, fac=M_fac):
    """storeys l0..l1-1, one object per storey: curtain wall + wavy white slab edges + glass balustrades"""
    core = [p + Vector((cx, cy)) for p in rrect(w, d, r)]
    ring, per = resample(core, 0.8); nrm = normals2d([p for p, _ in ring])
    mats = [fac, M_white, M_rail, M_rail_top, M_balfloor]
    for L in range(l0, l1):
        bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap')
        z = L * FH
        extrude_ring(bm, ring, z + 0.32, z + FH, 0, uv_v=(L + 0.05, L + 1.0), uvl=uvl)
        ph = L * 0.35 + (0.0 if L % 2 else 0.6)
        dep = [base_depth + wave_amp * (0.5 + 0.5 * math.sin(2 * math.pi * s / period + ph)) for _, s in ring]
        outer = [p + n * dd for (p, _), n, dd in zip(ring, nrm, dep)]
        zt, zb = z + 0.42, z - 0.3
        vi_t = [bm.verts.new((p.x, p.y, zt)) for p, _ in ring]; vo_t = [bm.verts.new((p.x, p.y, zt)) for p in outer]
        vi_b = [bm.verts.new((p.x, p.y, zb)) for p, _ in ring]; vo_b = [bm.verts.new((p.x, p.y, zb)) for p in outer]
        n = len(ring)
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((vi_t[i], vo_t[i], vo_t[j], vi_t[j])).material_index = 4
            bm.faces.new((vi_b[j], vo_b[j], vo_b[i], vi_b[i])).material_index = 1
            bm.faces.new((vo_b[i], vo_b[j], vo_t[j], vo_t[i])).material_index = 1
        if L > l0 or l0 > 1:
            rail = [(p - n_ * 0.08, 0) for p, n_ in zip(outer, nrm)]
            vb = [bm.verts.new((p.x, p.y, zt)) for p, _ in rail]; vt_ = [bm.verts.new((p.x, p.y, zt + 1.05)) for p, _ in rail]
            vt2 = [bm.verts.new((p.x, p.y, zt + 1.1)) for p, _ in rail]
            for i in range(n):
                j = (i + 1) % n
                bm.faces.new((vb[i], vb[j], vt_[j], vt_[i])).material_index = 2
                bm.faces.new((vt_[i], vt_[j], vt2[j], vt2[i])).material_index = 3
        FLOOR_OBJS[L] = mesh_obj(f'{name}{L}', bm, mats)
    return None, core

# podium/lower tower: L1 retail (double height) + L2..L11
LOW_W, LOW_D, LOW_R = 44, 28, 7
UP_W, UP_D, UP_R, UP_X = 34, 24, 6, -3.0
bmr = bmesh.new(); uvr = bmr.loops.layers.uv.new('UVMap')
ring0, _ = resample(rrect(LOW_W - 2.5, LOW_D - 2.5, LOW_R - 1.2), 0.8)
extrude_ring(bmr, ring0, 0, 6.3, 0, uv_v=(0.0, 1.0), uvl=uvr)
slab(bmr, rrect(LOW_W + 1.2, LOW_D + 1.2, LOW_R + 0.6), 6.3, 6.9, 1)   # white canopy band
for k in range(14):  # columns
    a = k / 14 * 2 * math.pi
mesh_obj('retail', bmr, [M_retail, M_white])
tower_section('lower', LOW_W, LOW_D, LOW_R, 0, 0, 2, 12, wave_amp=0.7, base_depth=1.1, period=26.0)
# terrace on top of lower block (L12 roof) with planters + palms
TZ = 12 * FH
bmt = bmesh.new(); slab(bmt, rrect(LOW_W + 2.4, LOW_D + 2.4, LOW_R + 1.2), TZ, TZ + 0.45, 0)
mesh_obj('terrace', bmt, [M_white])
bmd = bmesh.new(); slab(bmd, rrect(LOW_W - 1, LOW_D - 1, LOW_R - 0.5), TZ + 0.45, TZ + 0.5, 0); mesh_obj('deck', bmd, [M_deck])
UP_TOP = int(os.environ.get('UPTOP', '38'))
_, upcore = tower_section('upper', UP_W, UP_D, UP_R, UP_X, 0, 12, UP_TOP, wave_amp=0.65, base_depth=0.95, period=22.0)
# crown
CZ = UP_TOP * FH
bmc = bmesh.new(); slab(bmc, rrect(UP_W + 3.0, UP_D + 3.0, UP_R + 1.5), CZ, CZ + 1.4, 0)
slab(bmc, [p + Vector((UP_X, 0)) for p in rrect(UP_W - 4, UP_D - 4, UP_R - 2)], CZ + 1.4, CZ + 5.0, 1)
for p in rrect(UP_W + 3.0, UP_D + 3.0, UP_R + 1.5): pass
mesh_obj('crown', bmc, [M_white, M_dark]).location.x = 0
bpy.data.objects['crown'].location.x = 0
# shift crown slab under the upper tower
for v in bpy.data.objects['crown'].data.vertices:
    if v.co.z < CZ + 1.5: v.co.x += UP_X

# side wing (parking + amenity deck with pool), north-west of tower
WX, WY, WW, WD, WH = -LOW_W / 2 - 15, 4, 30, 30, 10 * FH
bmw = bmesh.new(); uvw = bmw.loops.layers.uv.new('UVMap')
wr, _ = resample(rrect(WW, WD, 3), 1.0); wr = [(p + Vector((WX, WY)), s) for p, s in wr]
for L in range(10):
    extrude_ring(bmw, wr, L * FH + 0.4, (L + 1) * FH, 0, uv_v=(L + 0.05, L + 1), uvl=uvw)
    slab(bmw, [p + Vector((WX, WY)) for p in rrect(WW + 0.8, WD + 0.8, 3.4)], L * FH, L * FH + 0.4, 1)
slab(bmw, [p + Vector((WX, WY)) for p in rrect(WW + 1.2, WD + 1.2, 3.6)], WH, WH + 0.5, 1)
mesh_obj('wing', bmw, [M_fac_wing, M_white])
bmp = bmesh.new()
box(bmp, WX - 2, WY + 2, WH + 0.5, 16, 8, 0.05, 1); box(bmp, WX - 2, WY + 2, WH + 0.5, 22, 14, 0.04, 0)
for k in range(6): box(bmp, WX - 9 + k * 3, WY - 7, WH + 0.55, 0.8, 2.0, 0.35, 2)
box(bmp, WX, WY, WH + 0.5, WW - 1, WD - 1, 0.02, 0)
mesh_obj('pooldeck', bmp, [M_deck, M_water, M_lounger])
# parapet glass on wing
bmg = bmesh.new(); gr, _ = resample([p + Vector((WX, WY)) for p in rrect(WW + 0.9, WD + 0.9, 3.4)], 1.0)
extrude_ring(bmg, gr, WH + 0.5, WH + 1.6, 0); mesh_obj('wingrail', bmg, [M_rail])

# ---------------------------------------------------------------- palms (procedural)
def palm(bm, x, y, z, h, rnd):
    lean = Vector((rnd.uniform(-0.6, 0.6), rnd.uniform(-0.6, 0.6), 0))
    segs = 8; prev = None
    for i in range(segs + 1):
        t = i / segs; c = Vector((x, y, z)) + lean * (t * t) + Vector((0, 0, h * t)); r = 0.22 - 0.08 * t
        ring = [bm.verts.new(c + Vector((r * math.cos(a), r * math.sin(a), 0))) for a in [k * math.pi / 3 for k in range(6)]]
        if prev:
            for k in range(6): bm.faces.new((prev[k], prev[(k + 1) % 6], ring[(k + 1) % 6], ring[k])).material_index = 0
        prev = ring
    top = Vector((x, y, z)) + lean + Vector((0, 0, h))
    nf = 13
    for k in range(nf):
        a = k / nf * 2 * math.pi + rnd.uniform(-0.2, 0.2); L = rnd.uniform(2.6, 3.6); droop = rnd.uniform(0.6, 1.3)
        d = Vector((math.cos(a), math.sin(a), 0)); side = Vector((-d.y, d.x, 0)); pts = []
        for i in range(9):
            t = i / 8; p = top + d * L * t + Vector((0, 0, 0.9 * t - droop * t * t * 1.8)); wdt = 0.55 * math.sin(math.pi * min(1, t * 1.15 + 0.05))
            pts.append((bm.verts.new(p - side * wdt), bm.verts.new(p + Vector((0, 0, 0.05)) ), bm.verts.new(p + side * wdt)))
        for i in range(8):
            a0, m0, b0 = pts[i]; a1, m1, b1 = pts[i + 1]
            bm.faces.new((a0, m0, m1, a1)).material_index = 1; bm.faces.new((m0, b0, b1, m1)).material_index = 1
rnd = random.Random(3)
bmpal = bmesh.new()
for p in rrect(LOW_W - 2.5, LOW_D - 2.5, LOW_R - 1)[::5]:
    if p.x < UP_X - UP_W / 2 + 4 or p.x > UP_X + UP_W / 2 - 1 or abs(p.y) > UP_D / 2 - 1:
        palm(bmpal, p.x, p.y, TZ + 0.5, rnd.uniform(4.5, 6.5), rnd)
for k in range(9):
    palm(bmpal, WX + rnd.uniform(-13, 13), WY + rnd.choice([-1, 1]) * rnd.uniform(9, 13), WH + 0.5, rnd.uniform(4, 6), rnd)
for k in range(7):  # street palms in front
    palm(bmpal, -20 + k * 7.5, -LOW_D / 2 - 6.5, 0.15, rnd.uniform(7, 9.5), rnd)
mesh_obj('palms', bmpal, [M_palm_trunk, M_palm_leaf])
bmpl = bmesh.new()
for p in rrect(LOW_W - 2.5, LOW_D - 2.5, LOW_R - 1)[::3]: box(bmpl, p.x, p.y, TZ + 0.5, 1.4, 1.4, 0.6, 0)
mesh_obj('planters', bmpl, [M_planter])

# ---------------------------------------------------------------- ground, roads, city blocks
bmg = bmesh.new(); box(bmg, 0, 0, -0.2, 3000, 3000, 0.2, 0); mesh_obj('ground', bmg, [M_grass])
BLOCK, ROAD = 110.0, 16.0
def block_origin(i, j): return i * (BLOCK + ROAD), j * (BLOCK + ROAD)
bm_roads = bmesh.new(); bm_walk = bmesh.new(); bm_lines = bmesh.new()
N = 9
for i in range(-N, N + 1):
    x = i * (BLOCK + ROAD) + BLOCK / 2 + ROAD / 2
    box(bm_roads, x, 0, 0, ROAD, 2 * N * (BLOCK + ROAD) + BLOCK, 0.02, 0)
    box(bm_roads, 0, x, 0, 2 * N * (BLOCK + ROAD) + BLOCK, ROAD, 0.02, 0)
    box(bm_lines, x, 0, 0.022, 0.25, 2 * N * (BLOCK + ROAD) + BLOCK, 0.005, 0)
    box(bm_lines, 0, x, 0.022, 2 * N * (BLOCK + ROAD) + BLOCK, 0.25, 0.005, 0)
for i in range(-N, N + 1):
    for j in range(-N, N + 1):
        ox, oy = block_origin(i, j); box(bm_walk, ox, oy, 0, BLOCK + 3.5, BLOCK + 3.5, 0.15, 0)
mesh_obj('roads', bm_roads, [M_asph]); mesh_obj('walks', bm_walk, [M_walk]); mesh_obj('lines', bm_lines, [M_yellow])
# grass inside blocks (inset) so trees sit on lawns
bm_lawn = bmesh.new()
for i in range(-N, N + 1):
    for j in range(-N, N + 1):
        ox, oy = block_origin(i, j); box(bm_lawn, ox, oy, 0.15, BLOCK - 6, BLOCK - 6, 0.03, 0)
mesh_obj('lawns', bm_lawn, [M_grass])

TREE_SPOTS = []
bm_city = bmesh.new(); bm_roofs = bmesh.new()
for i in range(-N, N + 1):
    for j in range(-N, N + 1):
        if (i, j) == (0, 0):
            box(bm_roofs, 0, 0, 0.16, BLOCK - 4, BLOCK - 4, 0.04, 3)
            for (lx, ly, lw, ld) in ((-38, -40, 26, 18), (38, -40, 26, 18), (38, 40, 26, 18), (-40, 42, 22, 14)):
                box(bm_roofs, lx, ly, 0.2, lw, ld, 0.05, 4)
            # our site: trees around the edges
            for k in range(14):
                TREE_SPOTS.append((rnd.uniform(-50, 50), rnd.choice([-1, 1]) * rnd.uniform(40, 50)))
            for k in range(22):
                a_ = rnd.uniform(0, 6.283); r_ = rnd.uniform(30, 44); TREE_SPOTS.append((-6 + 1.25 * r_ * math.cos(a_), r_ * 0.8 * math.sin(a_)))
            continue
        ox, oy = block_origin(i, j); dist = math.hypot(i, j)
        kind = rnd.random()
        if kind < 0.35:   # big mid-rise courtyard block
            h = rnd.choice([4, 5, 6, 7, 8]) * 3.2 + (rnd.uniform(0, 25) if dist < 3 and rnd.random() < 0.3 else 0)
            for (bx, by, bw, bd) in ((0, 35, 96, 26), (0, -35, 96, 26), (35, 0, 26, 44), (-35, 0, 26, 44)):
                hh = h * rnd.uniform(0.8, 1.1); mi = rnd.randrange(4)
                box(bm_city, ox + bx, oy + by, 0.15, bw, bd, hh, mi); box(bm_roofs, ox + bx, oy + by, 0.15 + hh, bw - 1, bd - 1, 0.25, 0)
                for q in range(rnd.randint(3, 9)):
                    box(bm_roofs, ox + bx + rnd.uniform(-bw / 2 + 3, bw / 2 - 3), oy + by + rnd.uniform(-bd / 2 + 2, bd / 2 - 2), 0.4 + hh, rnd.uniform(1.2, 4), rnd.uniform(1.2, 3), rnd.uniform(0.8, 2.6), rnd.choice([1, 1, 2]))
        elif kind < 0.43 and dist < 5:  # a mid-rise apartment slab
            hh = rnd.choice([10, 12, 14]) * 3.2
            for (bx, by) in ((rnd.uniform(-20, 20), rnd.uniform(-20, 20)),):
                box(bm_city, ox + bx, oy + by, 0.15, 58, 18, hh, rnd.randrange(4), rnd.choice([0, math.pi / 2])); box(bm_roofs, ox + bx, oy + by, 0.15 + hh, 18, 18, 3.2, 1)
            for k in range(20): TREE_SPOTS.append((ox + rnd.uniform(-48, 48), oy + rnd.uniform(-48, 48)))
        elif kind < 0.55:  # warehouse / mall
            hh = rnd.uniform(9, 14); w_ = rnd.uniform(70, 96); d_ = rnd.uniform(60, 90)
            box(bm_city, ox, oy, 0.15, w_, d_, hh, 3); box(bm_roofs, ox, oy, 0.15 + hh, w_ - 1, d_ - 1, 0.3, 1)
        elif kind < 0.85:  # houses + trees
            for a in range(4):
                for b in range(3):
                    if rnd.random() < 0.8:
                        hx, hy = ox - 40 + a * 27 + rnd.uniform(-3, 3), oy - 35 + b * 35 + rnd.uniform(-3, 3); hw_, hd_ = rnd.uniform(11, 16), rnd.uniform(10, 14)
                        box(bm_city, hx, hy, 0.15, hw_, hd_, rnd.uniform(6, 8), rnd.randrange(4)); box(bm_roofs, hx, hy, rnd.uniform(6, 8) + 0.15, hw_ + 0.6, hd_ + 0.6, 0.4, 2)
                    TREE_SPOTS.append((ox - 45 + a * 27 + rnd.uniform(0, 10), oy - 50 + b * 35 + rnd.uniform(0, 8)))
        else:   # park
            for k in range(40): TREE_SPOTS.append((ox + rnd.uniform(-48, 48), oy + rnd.uniform(-48, 48)))
        # street trees along the block edge
        for k in range(9):
            t = -48 + k * 12
            TREE_SPOTS.append((ox + t, oy - BLOCK / 2 + 3)); TREE_SPOTS.append((ox - BLOCK / 2 + 3, oy + t))
M_roof2 = P('roof2', (0.28, 0.27, 0.25), 0.8); M_roof3 = P('roof3', (0.48, 0.3, 0.24), 0.7)
mesh_obj('city', bm_city, CITY_M); mesh_obj('roofs', bm_roofs, [M_roof, M_roof2, M_roof3, M_walk, M_grass])

# cars on the roads near the site
M_cars = [P(f'car{i}', c, 0.25, 0.0, **{'Coat Weight': 1.0}) for i, c in enumerate([(0.02, 0.02, 0.02), (0.7, 0.7, 0.7), (0.15, 0.15, 0.17), (0.35, 0.03, 0.03), (0.8, 0.8, 0.78), (0.05, 0.08, 0.2)])]
M_carglass = P('carglass', (0.01, 0.01, 0.012), 0.05)
bm_car = bmesh.new()
for k in range(70):
    along = rnd.uniform(-400, 400); lane = rnd.choice([-3.5, 3.5])
    road = rnd.choice([(BLOCK / 2 + ROAD / 2, 'x'), (-(BLOCK / 2 + ROAD / 2), 'y'), (BLOCK / 2 + ROAD / 2, 'y'), (-(BLOCK / 2 + ROAD / 2) - (BLOCK + ROAD), 'x')])
    if road[1] == 'x': x, y, rot = road[0] + lane, along, math.pi / 2
    else: x, y, rot = along, road[0] + lane, 0
    mi = rnd.randrange(6); box(bm_car, x, y, 0.35, 4.5, 1.85, 0.75, mi, rot); box(bm_car, x, y, 1.1, 2.6, 1.7, 0.5, 6, rot)
mesh_obj('cars', bm_car, M_cars + [M_carglass])

# ---------------------------------------------------------------- real trees (Poly Haven, instanced)
def load_coll(name, coll):
    with bpy.data.libraries.load(f'{A}/{name}/{name}.blend', link=False) as (src, dst): dst.collections = [coll]
    c = dst.collections[0]; return c
TREES = []
for n, cname, sc_ in (('island_tree_01', 'island_tree_01_LOD1', 2.3), ('island_tree_02', 'island_tree_02_LOD1', 3.0), ('island_tree_03', 'island_tree_03_LOD1', 4.0), ('tree_small_02', 'tree_small_02_LOD1', 2.2)):
    try:
        c = load_coll(n, cname); TREES.append((c, sc_))
    except Exception as e: print('tree load fail', n, e)
tree_root = bpy.data.collections.new('tree_inst'); sc.collection.children.link(tree_root)
for k, (x, y) in enumerate(TREE_SPOTS):
    if math.hypot(x, y) > 900: continue
    c, s = TREES[k % len(TREES)] if TREES else (None, 1)
    if not c: break
    e = bpy.data.objects.new(f't{k}', None); e.instance_type = 'COLLECTION'; e.instance_collection = c
    e.location = (x, y, 0.15); e.rotation_euler.z = rnd.uniform(0, 6.28); f = s * 1.45 * rnd.uniform(0.8, 1.25); e.scale = (f, f, f)
    tree_root.objects.link(e)

# ---------------------------------------------------------------- aerial perspective (haze) on every material except the sky
def add_haze(m, k=1400.0, cap=0.7, col=(0.92, 0.84, 0.72), strength=1.6):
    if not m.use_nodes: return
    nt = m.node_tree; out = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'), None)
    if not out or not out.inputs['Surface'].links: return
    src = out.inputs['Surface'].links[0].from_socket
    cam = nt.nodes.new('ShaderNodeCameraData'); d = nt.nodes.new('ShaderNodeMath'); d.operation = 'DIVIDE'; d.inputs[1].default_value = -k
    nt.links.new(cam.outputs['View Distance'], d.inputs[0])
    ex = nt.nodes.new('ShaderNodeMath'); ex.operation = 'EXPONENT'; nt.links.new(d.outputs[0], ex.inputs[0])
    one = nt.nodes.new('ShaderNodeMath'); one.operation = 'SUBTRACT'; one.inputs[0].default_value = 1.0; nt.links.new(ex.outputs[0], one.inputs[1])
    mn = nt.nodes.new('ShaderNodeMath'); mn.operation = 'MINIMUM'; mn.inputs[1].default_value = cap; nt.links.new(one.outputs[0], mn.inputs[0])
    em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Color'].default_value = (*col, 1); em.inputs['Strength'].default_value = strength
    mx = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(mn.outputs[0], mx.inputs[0]); nt.links.new(src, mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs['Surface'])
HAZE_ON = os.environ.get('HAZE','1') == '1'
if HAZE_ON:
    for m in list(bpy.data.materials): add_haze(m, k=float(os.environ.get('HK','4000')), cap=float(os.environ.get('HC','0.55')), strength=float(os.environ.get('HS','0.9')))

# ---------------------------------------------------------------- camera: drone shot, sun from the left
cam_d = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cam_d); sc.collection.objects.link(cam); sc.camera = cam
view_az = sun_az - math.radians(118)               # we look along view_az; sun sits ~118° to our left
dist, height = float(os.environ.get('CD','175')), float(os.environ.get('CH','80'))
cam.location = Vector((-math.cos(view_az) * dist, -math.sin(view_az) * dist, height))
target = Vector((UP_X * 0.5, 0, 58.0))
d = (target - cam.location); cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
cam_d.lens = float(os.environ.get('LENS','32')); cam_d.sensor_width = 36; cam_d.clip_end = 6000
# keep verticals straight: level the camera and use lens shift instead of tilt
pitch_target = math.atan2(d.z, math.hypot(d.x, d.y))
level_pitch = math.radians(float(os.environ.get('PITCH','-12')))
cam.rotation_euler = Vector((math.cos(view_az), math.sin(view_az), math.tan(level_pitch))).to_track_quat('-Z', 'Y').to_euler()
cam_d.shift_y = float(os.environ.get('SHY','0.2'))

if os.environ.get('COMP') == '1':
    keep = {'retail', 'lower', 'terrace', 'deck', 'upper', 'crown', 'wing', 'pooldeck', 'wingrail', 'palms', 'planters', 'sun', 'cam', 'plaza', 'catcher'}
    for o in sc.objects:
        if o.name.startswith('t') and o.name[1:].isdigit() and o.instance_type == 'COLLECTION':
            o.hide_render = math.hypot(o.location.x, o.location.y) > float(os.environ.get('TREER', '0'))
        elif o.name not in keep and not o.name.startswith(('lower', 'upper')): o.hide_render = True
    if os.environ.get('PLAZA') == '1':
        bpz = bmesh.new(); box(bpz, -8, 0, 0.0, 104, 64, 0.18, 0)
        for (lx, ly, lw, ld) in ((-8, -27, 96, 5), (-8, 27, 96, 5), (-56, 0, 5, 54), (40, 0, 5, 54)): box(bpz, lx, ly, 0.18, lw, ld, 0.08, 1)
        mesh_obj('plaza', bpz, [M_walk, M_grass])
    if os.environ.get('CATCH') == '1':
        bct = bmesh.new(); box(bct, 0, 0, -0.05, 900, 900, 0.05, 0); ct = mesh_obj('catcher', bct, [M_walk]); ct.is_shadow_catcher = True
    sc.render.film_transparent = True
    fpx = float(os.environ.get('FPX', '1714')); W_ = sc.render.resolution_x
    cam_d.lens = fpx * 36 / 2400.0; cam_d.shift_y = 0; cam_d.shift_x = 0
    off = math.radians(float(os.environ.get('TOFF', '6.65'))); D = float(os.environ.get('TD', '450')); Hc = float(os.environ.get('TH', '60'))
    theta = sun_az + math.radians(float(os.environ.get('SUNR', '14.8')))
    cam_d.sensor_width = 36
    b = theta + off
    cam.location = Vector((-D * math.cos(b), -D * math.sin(b), Hc))
    pitch = math.radians(float(os.environ.get('PITCH', '-7.1')))
    cam.rotation_euler = Vector((math.cos(theta), math.sin(theta), math.tan(pitch))).to_track_quat('-Z', 'Y').to_euler()
    sd = Vector((math.cos(sun_az), math.sin(sun_az), math.tan(math.radians(float(os.environ.get('SUNEL', '5'))))))
    so.rotation_euler = sd.normalized().to_track_quat('Z', 'Y').to_euler()
os.makedirs(os.path.dirname(OUT), exist_ok=True)
sc.render.filepath = OUT
import time; t0 = time.time()
bpy.ops.render.render(write_still=True)
print('DONE', OUT, round(time.time() - t0, 1), 'trees', len(TREE_SPOTS), flush=True)
