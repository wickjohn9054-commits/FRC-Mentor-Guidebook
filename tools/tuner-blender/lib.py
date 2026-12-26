"""Small modelling kit for the Tuner walkthrough. Units are inches. Positions use the web page's axes:
x right, y up, z towards the viewer. P() turns them into Blender's z-up axes."""
import math
import bpy
from mathutils import Matrix, Vector

TAU = math.tau


def P(x, y, z):
    return Vector((x, -z, y))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


MATS = {}


def mat(name, color=(0.5, 0.5, 0.5), rough=0.5, metal=0.0, emit=0.0, coat=0.0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    if emit:
        b.inputs['Emission Color'].default_value = (*color, 1)
        b.inputs['Emission Strength'].default_value = emit
    MATS[name] = m
    return m


def empty(name, at=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    o.parent = parent
    o.location = P(*at)
    return o


def link(o, m, parent, name):
    o.name = name
    if m:
        o.data.materials.append(m)
    if parent:
        o.parent = parent
    return o


def bevel(o, w, seg=2):
    if w:
        b = o.modifiers.new('bevel', 'BEVEL')
        b.width = w
        b.segments = seg
        b.limit_method = 'ANGLE'
        b.harden_normals = False
    return o


def box(w, h, d, m, at, r=0.06, parent=None, name='box', rot=(0, 0, 0)):
    """w along x, h along y, d along z, centred on at. rot is degrees about the page's x, y, z axes."""
    me = bpy.data.meshes.new(name)
    v = [(sx * w / 2, sy * d / 2, sz * h / 2) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    me.from_pydata(v, [], f)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.location = P(*at)
    o.matrix_local = Matrix.Translation(P(*at)) @ turn(rot)
    return link(bevel(o, min(r, w / 2.2, h / 2.2, d / 2.2)), m, parent, name)


def turn(rot):
    rx, ry, rz = [math.radians(a) for a in rot]
    return Matrix.Rotation(rz, 4, 'Y').inverted() @ Matrix.Rotation(ry, 4, 'Z') @ Matrix.Rotation(rx, 4, 'X')


AX = {'x': Matrix.Rotation(math.pi / 2, 4, 'Y'), 'y': Matrix.Identity(4), 'z': Matrix.Rotation(math.pi / 2, 4, 'X')}


def lathe(pts, m, at, ax='y', seg=48, parent=None, name='turned', bev=0.0):
    """Turned part. pts are [radius, height]. Closed at both ends."""
    n = len(pts)
    v = [(r * math.cos(TAU * i / seg), r * math.sin(TAU * i / seg), h) for r, h in pts for i in range(seg)]
    f = [(k * seg + i, k * seg + (i + 1) % seg, (k + 1) * seg + (i + 1) % seg, (k + 1) * seg + i) for k in range(n - 1) for i in range(seg)]
    f += [tuple(reversed(range(seg))), tuple(range((n - 1) * seg, n * seg))]
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.matrix_local = Matrix.Translation(P(*at)) @ AX[ax]
    smooth(o)
    return link(bevel(o, bev), m, parent, name)


def cyl(r, h, m, at, ax='y', seg=32, parent=None, name='cyl', bev=0.03, r2=None):
    return lathe([[r, -h / 2], [r2 or r, h / 2]], m, at, ax, seg, parent, name, min(bev, h / 3, r / 3))


def smooth(o, ang=35):
    me = o.data
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.set_sharp_from_angle(angle=math.radians(ang))


def plate(outline, holes, t, m, at, ax='z', bev=0.02, parent=None, name='plate', res=6):
    """Flat sheet cut from an outline, with real holes. outline and holes are in the sheet's own plane.
    holes: [x, y, r] or [x, y, w, h]. ax is the direction the sheet faces."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '2D'
    cu.fill_mode = 'BOTH'
    cu.extrude = t / 2 - bev
    cu.bevel_depth = bev
    cu.bevel_resolution = 1
    cu.offset = -bev

    def poly(pts):
        s = cu.splines.new('POLY')
        s.points.add(len(pts) - 1)
        for q, (x, y) in zip(s.points, pts):
            q.co = (x, y, 0, 1)
        s.use_cyclic_u = True

    poly(outline)
    for h in holes:
        if len(h) == 3:
            n = res * 4
            poly([(h[0] + h[2] * math.cos(TAU * i / n), h[1] - h[2] * math.sin(TAU * i / n)) for i in range(n)])
        else:
            poly(list(reversed(rrect(h[2], h[3], 0.25, h[0], h[1]))))
    c = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(c)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(c.evaluated_get(dg))
    bpy.data.objects.remove(c)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    # sheet x stays x (or runs along z for ax='x'); sheet y is up, or runs away from the viewer for ax='y'
    face = {
        'z': Matrix.Rotation(math.pi / 2, 4, 'X'),
        'y': Matrix.Identity(4),
        'x': Matrix.Rotation(math.pi / 2, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X'),
    }[ax]
    o.matrix_local = Matrix.Translation(P(*at)) @ face
    o.data.materials.clear()
    smooth(o, 30)
    return link(o, m, parent, name)


def rrect(w, h, r=0.1, cx=0, cy=0, n=4):
    pts = []
    for qx, qy, a in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(n + 1):
            t = math.radians(a + 90 * i / n)
            pts.append((cx + qx * (w / 2 - r) + r * math.cos(t), cy + qy * (h / 2 - r) + r * math.sin(t)))
    return pts


def tube(L, w, d, m, at, ax='y', parent=None, name='tube', pitch=1.0, hole=0.19, wall=0.1, holes=(True, True)):
    """Rectangular tube with real drilled holes on all four faces. L runs along ax, w across the front face."""
    root = empty(name, (0, 0, 0), parent)
    n = int((L - 0.6) / pitch)
    hs = [(0, (i - (n - 1) / 2) * pitch, hole) for i in range(n)]
    front = rrect(w, L, 0.05)
    side = rrect(d, L, 0.05)
    parts = []
    for s in (-1, 1):
        parts.append(plate(front, hs if holes[0] else [], wall, m, (0, 0, s * (d - wall) / 2), 'z', 0.015, root, name + '-f'))
        parts.append(plate(side, hs if holes[1] else [], wall, m, (s * (w - wall) / 2, 0, 0), 'x', 0.015, root, name + '-s'))
    root.matrix_local = Matrix.Translation(P(*at)) @ {'y': Matrix.Identity(4), 'x': Matrix.Rotation(math.pi / 2, 4, 'Y'), 'z': Matrix.Rotation(-math.pi / 2, 4, 'X')}[ax]
    return root


def bolt(at, ax='z', r=0.16, h=0.14, m=None, parent=None):
    m = m or mat('gear')
    o = cyl(r, h, m, at, ax, 18, parent, 'bolt', 0.02)
    return o


def join(objs, name, parent=None):
    """Bake modifiers and merge into one mesh, keeping world placement relative to parent."""
    dg = bpy.context.evaluated_depsgraph_get()
    import bmesh

    bm = bmesh.new()
    mats = []
    inv = parent.matrix_world.inverted() if parent else Matrix.Identity(4)
    for o in objs:
        ev = o.evaluated_get(dg)
        me = bpy.data.meshes.new_from_object(ev)
        idx = []
        for mm in me.materials:
            if mm not in mats:
                mats.append(mm)
            idx.append(mats.index(mm))
        me.transform(inv @ o.matrix_world)
        n0 = len(bm.faces)
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        for f in bm.faces[n0:]:
            f.material_index = idx[f.material_index] if idx else 0
        bpy.data.meshes.remove(me)
    out = bpy.data.meshes.new(name)
    bm.to_mesh(out)
    bm.free()
    for m in mats:
        out.materials.append(m)
    j = bpy.data.objects.new(name, out)
    bpy.context.scene.collection.objects.link(j)
    j.parent = parent
    bpy.data.batch_remove(objs)
    bpy.context.view_layer.update()
    return j


def merge(root, name=None):
    """Merge every mesh under an empty into one mesh on that empty."""
    bpy.context.view_layer.update()
    ms = [o for o in root.children_recursive if o.type == 'MESH']
    es = [o for o in root.children_recursive if o.type == 'EMPTY' and not o.name.startswith('at-')]
    j = join(ms, name or root.name + '-mesh', root)
    for e in es:
        if not e.children:
            bpy.data.objects.remove(e)
    return j


def save_glb(path, objs=None, **kw):
    if objs is not None:
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs:
            o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=objs is not None, export_apply=True, export_yup=True, export_extras=False, export_animations=False, **kw)
