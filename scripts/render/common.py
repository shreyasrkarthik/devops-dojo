"""Shared Blender helpers: scene reset, materials, lathe (revolve) meshes, render settings."""
import bpy, bmesh, math  # Blender 4.x/5.x (pip install bpy)
from mathutils import Vector, Matrix

ORANGE = (0.851, 0.467, 0.341)   # Anthropic orange #D97757 (sRGB)
IVORY = (0.980, 0.976, 0.961)    # #FAF9F5
BLACK = (0.078, 0.078, 0.075)    # #141413


def lin(c):
    """sRGB 0..1 -> linear, for shader colors."""
    f = lambda x: x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4
    return (f(c[0]), f(c[1]), f(c[2]), 1.0)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    return s


def render_settings(s, w, h, samples, out):
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.resolution_percentage = 100
    s.cycles.samples = samples
    s.cycles.use_adaptive_sampling = True
    s.cycles.adaptive_threshold = 0.02
    s.cycles.use_denoising = True
    try: s.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception: pass
    s.cycles.max_bounces = 8
    s.cycles.glossy_bounces = 4
    s.cycles.transmission_bounces = 6
    s.cycles.caustics_reflective = False
    s.cycles.caustics_refractive = False
    s.cycles.blur_glossy = 1.0
    for vt in ('AgX', 'Filmic'):
        try: s.view_settings.view_transform = vt; break
        except Exception: pass
    for look in ('AgX - Punchy', 'Punchy', 'AgX - Medium High Contrast', 'Medium High Contrast'):
        try: s.view_settings.look = look; break
        except Exception: pass
    s.render.image_settings.file_format = 'PNG'
    s.render.filepath = out


def world(color=(0.01, 0.01, 0.012), strength=1.0):
    w = bpy.data.worlds.new('W'); bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value = (*color, 1)
    bg.inputs[1].default_value = strength
    return w


def principled(name, color, rough=0.4, metal=0.0, coat=0.0, coat_rough=0.05, sss=0.0, spec=0.5):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = color if len(color) == 4 else lin(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    for k, v in (('Coat Weight', coat), ('Coat Roughness', coat_rough), ('Subsurface Weight', sss), ('Specular IOR Level', spec)):
        if k in b.inputs: b.inputs[k].default_value = v
    if sss and 'Subsurface Radius' in b.inputs:
        b.inputs['Subsurface Radius'].default_value = (0.02, 0.015, 0.01)
    return m, b


def emission(name, color, strength):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    e = nt.nodes.new('ShaderNodeEmission'); o = nt.nodes.new('ShaderNodeOutputMaterial')
    e.inputs[0].default_value = color if len(color) == 4 else lin(color)
    e.inputs[1].default_value = strength
    nt.links.new(e.outputs[0], o.inputs[0])
    return m


def link_obj(name, mesh):
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    return o


def arc(cz, R, a0, a1, n=12, cx=0.0):
    """Points of a circle arc in the (r, z) half-plane, angles in degrees from +r axis."""
    return [(cx + R * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cz + R * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def lathe(name, prof, mat, steps=96, subsurf=2):
    """Revolve an (r, z) profile around Z. The profile should start and end on the axis (r=0)."""
    bm = bmesh.new()
    vs = [bm.verts.new((max(r, 0.0), 0.0, z)) for r, z in prof]
    es = [bm.edges.new((vs[i], vs[i + 1])) for i in range(len(vs) - 1)]
    bmesh.ops.spin(bm, geom=vs + es, cent=(0, 0, 0), axis=(0, 0, 1), angle=math.tau, steps=steps, use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    try: me.set_sharp_from_angle(angle=math.radians(38))
    except Exception: pass
    o = link_obj(name, me)
    o.data.materials.append(mat)
    if subsurf:
        m = o.modifiers.new('sub', 'SUBSURF'); m.levels = m.render_levels = subsurf
    return o


def apply_all(o):
    bpy.context.view_layer.objects.active = o
    for o2 in bpy.context.view_layer.objects: o2.select_set(False)
    o.select_set(True)
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def cut(o, cutter):
    """Boolean-difference cutter out of o, then delete the cutter."""
    m = o.modifiers.new('cut', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.object = cutter
    try: m.solver = 'EXACT'
    except Exception: pass
    apply_all(o)
    bpy.data.objects.remove(cutter, do_unlink=True)


def box(name, size, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, bevel=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = link_obj(name, me); o.location = loc; o.rotation_euler = rot
    if mat: o.data.materials.append(mat)
    if bevel:
        b = o.modifiers.new('bev', 'BEVEL'); b.width = bevel; b.segments = 4; b.limit_method = 'ANGLE'
        for p in me.polygons: p.use_smooth = True
        try: o.data.set_sharp_from_angle(angle=math.radians(40))
        except Exception: pass
    return o


def sphere(name, r, loc, mat=None, seg=64):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    o = link_obj(name, me); o.location = loc
    if mat: o.data.materials.append(mat)
    return o


def cylinder(name, r, depth, loc, rot=(0, 0, 0), mat=None, seg=48):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=depth)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = link_obj(name, me); o.location = loc; o.rotation_euler = rot
    if mat: o.data.materials.append(mat)
    b = o.modifiers.new('bev', 'BEVEL'); b.width = min(r, depth) * 0.15; b.segments = 3; b.limit_method = 'ANGLE'
    for p in me.polygons: p.use_smooth = True
    try: o.data.set_sharp_from_angle(angle=math.radians(40))
    except Exception: pass
    return o


def area_light(name, loc, target, size, energy, color=(1, 1, 1), shape='RECTANGLE', size_y=None):
    d = bpy.data.lights.new(name, 'AREA'); d.energy = energy; d.color = color
    d.shape = shape; d.size = size
    if size_y: d.size_y = size_y
    o = bpy.data.objects.new(name, d); bpy.context.scene.collection.objects.link(o)
    o.location = loc
    look_at(o, target)
    return o


def look_at(o, target):
    d = Vector(target) - Vector(o.location)
    o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


def camera(loc, target, lens=50, fstop=None, focus=None):
    c = bpy.data.cameras.new('Cam'); c.lens = lens
    o = bpy.data.objects.new('Cam', c); bpy.context.scene.collection.objects.link(o)
    o.location = loc; look_at(o, target)
    bpy.context.scene.camera = o
    if fstop:
        c.dof.use_dof = True; c.dof.aperture_fstop = fstop
        c.dof.focus_distance = focus if focus else (Vector(target) - Vector(loc)).length
    return o


def chaikin(pts, iters=2, closed=False):
    """Corner-cutting smoothing: turns a coarse profile into a smooth turned-wood curve.
    Open curves keep their first and last points (they sit on the axis)."""
    for _ in range(iters):
        out = [] if closed else [pts[0]]
        n = len(pts)
        rng = range(n) if closed else range(n - 1)
        for i in rng:
            a, b = pts[i], pts[(i + 1) % n]
            out.append((0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]))
            out.append((0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]))
        if not closed: out.append(pts[-1])
        pts = out
    return pts
