"""DevOps Gambit renders (Blender Cycles). One scene per call:

  python3 gambit.py SCENE OUT.png [SAMPLES] [SCALE]

SCENE: hero | endgame | clock | trophy | piece-<pawn|knight|bishop|rook|queen|king>-<ivory|orange>
Piece shapes come from web/src/world/pieces.json, the same file the 3D board uses.
Needs: pip install bpy pillow   (CPU rendering; ~1-7 min per image on 2 cores)
"""
import sys, os, math, json
sys.path.insert(0, os.path.dirname(__file__))
import bpy, bmesh
from mathutils import Vector, Matrix
from common import *

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SHAPES = json.load(open(os.path.join(ROOT, 'web/src/world/pieces.json')))
scene_name, out = sys.argv[1], sys.argv[2]
SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 128
SCALE = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
s = reset()
world((0.004, 0.004, 0.005))


# ---------------------------------------------------------------- materials
def marble(name, base, vein, rough, scale=1.6, vein_width=0.05, vein_mix=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links
    b = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord')
    n1 = N.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = scale; n1.inputs['Detail'].default_value = 12
    n1.inputs['Roughness'].default_value = 0.62; n1.inputs['Distortion'].default_value = 1.4
    L.new(tc.outputs['Object'], n1.inputs['Vector'])
    ramp = N.new('ShaderNodeValToRGB'); e = ramp.color_ramp.elements
    e[0].position = 0.5 - vein_width; e[0].color = (0, 0, 0, 1)
    mid = e.new(0.5); mid.color = (vein_mix, vein_mix, vein_mix, 1)
    e[1].position = 0.5 + vein_width; e[1].color = (0, 0, 0, 1)
    L.new(n1.outputs['Fac'], ramp.inputs['Fac'])
    n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 9; n2.inputs['Detail'].default_value = 6
    L.new(tc.outputs['Object'], n2.inputs['Vector'])
    cloud = N.new('ShaderNodeMix'); cloud.data_type = 'RGBA'
    cloud.inputs[6].default_value = lin(base); cloud.inputs[7].default_value = lin(tuple(c * 0.86 for c in base))
    L.new(n2.outputs['Fac'], cloud.inputs['Factor'])
    mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    L.new(ramp.outputs['Color'], mix.inputs['Factor']); L.new(cloud.outputs[2], mix.inputs[6])
    mix.inputs[7].default_value = lin(vein)
    L.new(mix.outputs[2], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    if 'Coat Weight' in b.inputs: b.inputs['Coat Weight'].default_value = 0.7; b.inputs['Coat Roughness'].default_value = 0.03
    return m


MAT = {}
def mats():
    MAT['ivory'] = principled('ivory', (0.95, 0.93, 0.89), rough=0.2, coat=1.0, sss=0.12)[0]
    MAT['black'] = principled('ebony', (0.025, 0.024, 0.023), rough=0.24, coat=1.0)[0]
    MAT['orange'] = principled('glaze', (0.93, 0.40, 0.17), rough=0.3, coat=1.0, coat_rough=0.02)[0]
    MAT['ivoryMarble'] = marble('ivoryMarble', (0.93, 0.91, 0.87), (0.50, 0.47, 0.43), 0.22)
    MAT['blackMarble'] = marble('blackMarble', (0.035, 0.035, 0.035), (0.36, 0.34, 0.32), 0.16, vein_width=0.035)
    MAT['frame'] = principled('frame', (0.03, 0.025, 0.022), rough=0.28, coat=1.0)[0]
    MAT['table'] = principled('table', (0.02, 0.02, 0.02), rough=0.8)[0]
mats()


# ---------------------------------------------------------------- pieces
def turned(name, prof, mat):
    return lathe(name, chaikin([tuple(p) for p in prof], 2), mat, steps=128, subsurf=0)


def pawn(mat): return turned('pawn', SHAPES['pawn'], mat)


def rook(mat):
    o = turned('rook', SHAPES['rook'], mat)
    n = SHAPES['rookNotches']
    for a in (0, 90):
        cut(o, box('c', (0.8, n['width'], n['depth']), (0, 0, n['z']), (0, 0, math.radians(a))))
    return o


def bishop(mat):
    o = turned('bishop', SHAPES['bishop'], mat)
    # the mitre slit: a thin diagonal groove cut into the front half only
    cut(o, box('slit', (0.26, 0.6, 0.028), (0.16, 0, 1.08), (0, math.radians(-36), 0)))
    return o


def queen(mat):
    o = turned('queen', SHAPES['queen'], mat)
    q = SHAPES['queenBalls']
    for k in range(q['count']):
        a = k / q['count'] * math.tau
        sphere('qb', q['radius'], (q['ring'] * math.cos(a), q['ring'] * math.sin(a), q['z']), mat, seg=32).parent = o
    return o


def king(mat):
    o = turned('king', SHAPES['king'], mat)
    v, h = SHAPES['kingCross']['vertical'], SHAPES['kingCross']['horizontal']
    box('kv', v[:3], (0, 0, v[3]), mat=mat, bevel=0.014).parent = o
    box('kh', h[:3], (0, 0, h[3]), mat=mat, bevel=0.014).parent = o
    return o


def knight(mat):
    o = turned('knight', SHAPES['knightBase'], mat)
    pts = chaikin([tuple(p) for p in SHAPES['knightHead']], 2, closed=True)
    d = SHAPES['knightDepth']
    bm = bmesh.new()
    vs = [bm.verts.new((x, -d / 2, z)) for x, z in pts]
    f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, d, 0), verts=[e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('head'); bm.to_mesh(me); bm.free()
    head = link_obj('head', me); head.data.materials.append(mat)
    bv = head.modifiers.new('bev', 'BEVEL'); bv.width = 0.06; bv.segments = 6; bv.limit_method = 'ANGLE'
    for p in me.polygons: p.use_smooth = True
    apply_all(head)
    try: head.data.set_sharp_from_angle(angle=math.radians(50))
    except Exception: pass
    for side in (-1, 1):   # eyes and nostrils, carved
        cut(head, sphere('eye', 0.045, (0.17, side * d / 2, 1.0), seg=24))
        cut(head, sphere('nostril', 0.025, (0.355, side * (d / 2 - 0.02), 0.86), seg=16))
    # mane: a row of shallow grooves down the back of the neck
    for k in range(5):
        t = k / 4
        cut(head, box('mane', (0.04, d + 0.1, 0.012), (-0.255 + 0.09 * t, 0, 0.62 + 0.42 * t), (0, math.radians(-25 - 25 * t), 0)))
    head.parent = o
    return o


MAKERS = {'pawn': pawn, 'rook': rook, 'bishop': bishop, 'queen': queen, 'king': king, 'knight': knight}


def place(o, x, y, rz=0, z=0):
    o.location = (x, y, z); o.rotation_euler = (0, 0, math.radians(rz)); return o


def board(extent=8):
    for i in range(8):
        for j in range(8):
            box(f'sq{i}{j}', (0.985, 0.985, 0.12), (i - 3.5, j - 3.5, -0.06), mat=MAT['blackMarble'] if (i + j) % 2 == 0 else MAT['ivoryMarble'], bevel=0.012)
    box('frame', (9.0, 9.0, 0.34), (0, 0, -0.2), mat=MAT['frame'], bevel=0.05)
    box('table', (80, 80, 0.2), (0, 0, -0.47), mat=MAT['table'])


def studio_lights(target, rim_energy=3800):
    area_light('key', (target[0] - 6.5, target[1] - 5, 7), target, 5, 2600, (1.0, 0.96, 0.9))
    area_light('rim', (target[0] + 4, target[1] + 7, 2.6), target, 3, rim_energy, (1.0, 0.55, 0.35))
    area_light('fill', (target[0] + 4.5, target[1] - 6.5, 3), target, 6, 500, (0.8, 0.85, 1.0))
    area_light('top', (0, 0, 9), (0, 0, 0), 8, 400)


def cam(loc, target, lens, fstop, focus_pt):
    c = camera(loc, target, lens=lens, fstop=fstop)
    c.data.dof.focus_distance = (c.location - Vector(focus_pt)).length
    return c


# ---------------------------------------------------------------- scenes
def scene_hero():
    board()
    place(king(MAT['orange']), 0.5, -1.5, 20)
    place(pawn(MAT['ivory']), -0.5, -0.5); place(pawn(MAT['ivory']), 1.5, -0.5); place(pawn(MAT['ivory']), 2.5, -1.5)
    place(knight(MAT['ivory']), -1.5, -2.5, 25); place(queen(MAT['ivory']), 2.5, -3.5); place(rook(MAT['ivory']), -3.5, -3.5, 10)
    place(pawn(MAT['ivory']), -2.5, -1.5)
    place(king(MAT['black']), 0.5, 3.5, -10); place(queen(MAT['black']), -0.5, 3.5); place(rook(MAT['black']), 3.5, 3.5)
    place(bishop(MAT['black']), -1.5, 2.5, 200); place(knight(MAT['black']), 1.5, 1.5, 215)
    for x in (-3.5, -2.5, 0.5, 2.5, 3.5):
        place(pawn(MAT['black']), x, 2.5 if x != 0.5 else 1.5)
    studio_lights((0.5, -1.5, 0.8))
    cam((3.2, -9.6, 1.7), (-1.1, -1.0, 0.75), 66, 0.9, (0.5, -1.5, 0.9))
    return 1600, 900


def scene_endgame():
    board()
    place(king(MAT['orange']), 0.5, -0.5, 15)
    toppled = king(MAT['black'])            # the black king, resigned, lying on its side
    toppled.rotation_euler = (math.radians(90), math.radians(4), math.radians(62))
    toppled.location = (-1.25, -1.55, 0.405)
    place(rook(MAT['ivory']), 1.5, 0.5, 8); place(pawn(MAT['ivory']), -0.5, 1.5); place(pawn(MAT['ivory']), 2.5, -1.5)
    place(queen(MAT['ivory']), -2.5, 2.5)
    studio_lights((0.3, -0.8, 0.6), rim_energy=4400)
    cam((-2.6, -8.8, 1.25), (0.2, -0.4, 0.65), 70, 0.8, (0.5, -0.5, 0.8))
    return 1600, 900


def scene_clock():
    board()
    wood = MAT['black']
    body = box('clockBody', (3.4, 1.25, 1.6), (0.0, 1.4, 0.8), mat=wood, bevel=0.08)
    dial, _ = principled('dial', (0.96, 0.95, 0.92), rough=0.35)
    ink, _ = principled('ink', (0.03, 0.03, 0.03), rough=0.5)
    glass, gb = principled('glass', (1, 1, 1), rough=0.02)
    if 'Transmission Weight' in gb.inputs: gb.inputs['Transmission Weight'].default_value = 1.0
    gb.inputs['IOR'].default_value = 1.45
    brass, _ = principled('bezel', (0.93, 0.40, 0.17), rough=0.22, metal=1.0)
    front = 1.4 - 0.625
    for side, cx in ((0, -0.85), (1, 0.85)):
        cz = 0.86
        cylinder(f'bezel{side}', 0.66, 0.08, (cx, front - 0.02, cz), (math.radians(90), 0, 0), mat=brass)
        cylinder(f'face{side}', 0.6, 0.02, (cx, front - 0.06, cz), (math.radians(90), 0, 0), mat=dial)
        for k in range(60):
            a = k / 60 * math.tau
            big = k % 5 == 0
            box('tick', (0.016 if not big else 0.032, 0.01, 0.05 if not big else 0.11),
                (cx + 0.5 * math.sin(a), front - 0.075, cz + 0.5 * math.cos(a)), (0, a, 0), mat=ink)
        # hands: one clock nearly out of time (minute hand just before 12), the other mid-game
        mins = (-0.10 if side == 0 else 1.9)
        hrs = (-0.5 if side == 0 else 0.6)
        box('min', (0.025, 0.01, 0.46), (cx + 0.2 * math.sin(mins), front - 0.09, cz + 0.2 * math.cos(mins)), (0, mins, 0), mat=ink)
        box('hr', (0.04, 0.01, 0.3), (cx + 0.13 * math.sin(hrs), front - 0.095, cz + 0.13 * math.cos(hrs)), (0, hrs, 0), mat=ink)
        sphere('pin', 0.035, (cx, front - 0.1, cz), MAT['orange'], seg=24)
        # the buttons on top: the left one is pressed down
        cylinder(f'btn{side}', 0.17, 0.36 if side else 0.16, (cx, 1.4, 1.6 + (0.18 if side else 0.08)), mat=MAT['orange'] if side == 0 else MAT['ivory'])
    # the flag on the left clock, lifted by the minute hand: about to fall
    bm = bmesh.new()
    v = [bm.verts.new(p) for p in ((0, 0, 0), (0.16, 0, 0.0), (0.0, 0, 0.22))]
    bm.faces.new(v); me = bpy.data.meshes.new('flag'); bm.to_mesh(me); bm.free()
    fl = link_obj('flag', me); fl.data.materials.append(MAT['orange'])
    fl.modifiers.new('sol', 'SOLIDIFY').thickness = 0.012
    fl.location = (-0.85 - 0.04, front - 0.085, 0.86 + 0.42); fl.rotation_euler = (0, math.radians(-20), 0)
    place(king(MAT['orange']), -1.5, -1.5, 18); place(pawn(MAT['ivory']), 0.5, -2.5); place(knight(MAT['black']), 2.5, -0.5, 200)
    studio_lights((0, 0.6, 0.9), rim_energy=3000)
    area_light('dialLight', (-0.5, -4.5, 2.4), (0, 1, 0.9), 2.5, 700, (1.0, 0.95, 0.9))
    cam((1.6, -7.4, 1.55), (-0.15, 0.6, 0.85), 58, 1.4, (-0.85, front, 0.95))
    return 1600, 900


def scene_trophy():
    copper, _ = principled('copper', (0.93, 0.50, 0.32), rough=0.14, metal=1.0)
    plinth = marble('plinthMarble', (0.035, 0.035, 0.035), (0.36, 0.34, 0.32), 0.16, vein_width=0.035)
    box('plinth', (1.5, 1.5, 0.55), (0, 0, 0.275), mat=plinth, bevel=0.03)
    prof = [(0, 0), (0.55, 0), (0.55, 0.06), (0.46, 0.1), (0.3, 0.16), (0.14, 0.28), (0.09, 0.45), (0.17, 0.53), (0.09, 0.62), (0.09, 0.74),
            (0.2, 0.82), (0.42, 0.95), (0.6, 1.2), (0.69, 1.5), (0.72, 1.72), (0.74, 1.76), (0.70, 1.77), (0.66, 1.56), (0.57, 1.24), (0.4, 1.06), (0, 1.0)]
    cup = lathe('cup', chaikin(prof, 2), copper, steps=128, subsurf=0)
    cup.location = (0, 0, 0.55)
    for side in (-1, 1):
        bm = bmesh.new()
        bmesh.ops.create_circle(bm, segments=64, radius=0.3)
        me = bpy.data.meshes.new('h'); bm.to_mesh(me); bm.free()
        h = link_obj('handle', me)
        sk = h.modifiers.new('skin', 'SKIN')
        for v in h.data.skin_vertices[0].data: v.radius = (0.045, 0.045)
        sub = h.modifiers.new('sub', 'SUBSURF'); sub.levels = sub.render_levels = 2
        h.data.materials.append(copper)
        h.location = (side * 0.72, 0, 1.95); h.rotation_euler = (math.radians(90), 0, 0); h.scale = (0.75, 1.15, 1)
    # a small orange king stands on top of the plinth, in front of the cup
    k = king(MAT['orange']); k.scale = (0.42,) * 3; k.location = (0.42, -0.5, 0.55); k.rotation_euler = (0, 0, math.radians(20))
    box('floor', (40, 40, 0.1), (0, 0, -0.05), mat=MAT['table'])
    studio_lights((0, 0, 1.4), rim_energy=3400)
    area_light('soft', (0, -6, 4), (0, 0, 1.2), 6, 900)
    cam((2.6, -6.6, 2.4), (0, 0, 1.25), 70, 2.8, (0, 0, 1.3))
    return 900, 900


def scene_piece(kind, color):
    floor, fb = principled('floor', (0.012, 0.012, 0.012), rough=0.12, coat=1.0)
    box('floor', (40, 40, 0.1), (0, 0, -0.05), mat=floor)
    o = MAKERS[kind](MAT[color]); o.rotation_euler = (0, 0, math.radians({'knight': -12, 'bishop': 30}.get(kind, 25)))
    h = {'pawn': 0.95, 'knight': 1.35, 'bishop': 1.35, 'rook': 1.0, 'queen': 1.5, 'king': 1.8}[kind]
    area_light('key', (-3.5, -3.5, 4.5), (0, 0, h * 0.5), 3.5, 900, (1.0, 0.96, 0.9))
    area_light('rim', (2.6, 3.4, 2.2), (0, 0, h * 0.55), 2, 1500, (1.0, 0.55, 0.35))
    area_light('fill', (3.5, -3.5, 1.5), (0, 0, h * 0.4), 4, 160, (0.8, 0.85, 1.0))
    cam((0.0, -5.2 * h / 1.4, h * 0.62 + 0.35), (0, 0, h * 0.5), 85, 2.0, (0, 0, h * 0.5))
    return 640, 640


if scene_name.startswith('piece-'):
    _, kind, color = scene_name.split('-')
    W, H = scene_piece(kind, color)
else:
    W, H = {'hero': scene_hero, 'endgame': scene_endgame, 'clock': scene_clock, 'trophy': scene_trophy}[scene_name]()
render_settings(s, int(W * SCALE), int(H * SCALE), SAMPLES, out)
bpy.ops.render.render(write_still=True)
print('wrote', out)
