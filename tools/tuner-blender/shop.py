"""The workshop around the rigs. Everything here is static, so Cycles bakes its light once into two pictures."""
import math, random
from lib import *

ROBOT, ELEV, BENCH = (0, 8, 0), (80, 0, -10), (-84, 34, -14)
random.seed(9609)


def noise_mat(name, a, b, scale, rough, detail=6, metal=0, stretch=(1, 1, 1), bump=0.0):
    m = mat(name, a, rough, metal)
    nt = m.node_tree
    bs = nt.nodes['Principled BSDF']
    tc, mp, nz, cr = [nt.nodes.new(t) for t in ('ShaderNodeTexCoord', 'ShaderNodeMapping', 'ShaderNodeTexNoise', 'ShaderNodeValToRGB')]
    mp.inputs['Scale'].default_value = [scale * q for q in stretch]
    nz.inputs['Scale'].default_value = 1
    nz.inputs['Detail'].default_value = detail
    nz.inputs['Roughness'].default_value = 0.65
    cr.color_ramp.elements[0].color, cr.color_ramp.elements[1].color = (*a, 1), (*b, 1)
    cr.color_ramp.elements[0].position, cr.color_ramp.elements[1].position = 0.35, 0.68
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    nt.links.new(mp.outputs['Vector'], nz.inputs['Vector'])
    nt.links.new(nz.outputs['Fac'], cr.inputs['Fac'])
    nt.links.new(cr.outputs['Color'], bs.inputs['Base Color'])
    if bump:
        bp = nt.nodes.new('ShaderNodeBump')
        bp.inputs['Strength'].default_value = bump
        nt.links.new(nz.outputs['Fac'], bp.inputs['Height'])
        nt.links.new(bp.outputs['Normal'], bs.inputs['Normal'])
    return m


def text(s, size, m, at, parent, ext=0.05, align='CENTER'):
    cu = bpy.data.curves.new('text', 'FONT')
    cu.body, cu.size, cu.extrude, cu.align_x = s, size, ext, align
    cu.offset = size * 0.012
    o = bpy.data.objects.new('text', cu)
    bpy.context.scene.collection.objects.link(o)
    o.parent = parent
    o.matrix_local = Matrix.Translation(P(*at)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    q = bpy.data.objects.new('text', me)
    bpy.context.scene.collection.objects.link(q)
    q.parent, q.matrix_local = parent, o.matrix_local
    me.materials.clear()
    me.materials.append(m)
    bpy.data.objects.remove(o)
    return q


def build():
    root = empty('shop')
    W, H, B, F = 150, 128, -78, 150  # half width, height, back wall, front wall
    floor_m = noise_mat('floor', (0.19, 0.2, 0.21), (0.27, 0.28, 0.29), 0.05, 0.38)
    wall = noise_mat('wall', (0.62, 0.63, 0.62), (0.7, 0.7, 0.69), 0.03, 0.8)
    navy = mat('navy', (0.022, 0.06, 0.25), 0.55)
    dark = mat('dark', (0.03, 0.033, 0.04), 0.6)
    grey = mat('grey', (0.23, 0.25, 0.28), 0.5)
    red = mat('chest', (0.5, 0.012, 0.012), 0.3, coat=0.4)
    peg = mat('peg', (0.5, 0.36, 0.22), 0.75)
    wood = noise_mat('wood', (0.42, 0.25, 0.12), (0.62, 0.41, 0.22), 0.12, 0.5, stretch=(0.25, 6, 6))
    pine = noise_mat('pine', (0.5, 0.33, 0.16), (0.7, 0.5, 0.28), 0.2, 0.7, stretch=(0.3, 4, 4))
    yellow = mat('yellow', (0.85, 0.56, 0.01), 0.5)
    white = mat('white', (0.78, 0.8, 0.82), 0.6)
    cyan = mat('cyan', (0.01, 0.4, 0.55), 0.5)
    steel = mat('shopsteel', (0.4, 0.42, 0.45), 0.35, 0.9)
    lamp = mat('lamp', (1, 0.97, 0.92), 0.5, 0, 17)

    fl = empty('floorset', (0, 0, 0), root)
    box(2 * W, 0.5, F - B, floor_m, (0, -0.25, (F + B) / 2), 0, fl, 'floor')
    room = empty('room', (0, 0, 0), root)
    box(2 * W, H, 1, wall, (0, H / 2, B - 0.5), 0, room, 'back')
    for s in (-1, 1):
        box(1, H, F - B, wall, (s * (W + 0.5), H / 2, (F + B) / 2), 0, room, 'side')
        box(0.3, 30, F - B, navy, (s * (W - 0.1), 15, (F + B) / 2), 0, room, 'band')
    box(2 * W, H, 1, wall, (0, H / 2, F + 0.5), 0, room, 'frontwall')
    box(2 * W, 30, 0.3, navy, (0, 15, B + 0.1), 0, room, 'band')
    box(2 * W, 0.7, 0.4, cyan, (0, 30.3, B + 0.15), 0, room, 'stripe')
    box(2 * W, 4, 0.5, dark, (0, 2, B + 0.3), 0.1, room, 'skirt')
    box(2 * W, 1, F - B, dark, (0, H + 0.5, (F + B) / 2), 0, room, 'ceiling')
    text('9609  PARADUCKS', 13, navy, (0, 91, B + 0.3), room, 0.25)
    text('ROBOTICS WORKSHOP', 4.4, cyan, (0, 82.5, B + 0.3), room, 0.12)
    # Roof trusses and lamps
    for z in (-50, -5, 40, 85, 130):
        for y in (H - 3, H - 13):
            box(2 * W, 1.6, 1.6, steel, (0, y, z), 0, room, 'truss')
        for i in range(-9, 10):
            box(0.9, 12.5, 0.9, steel, (i * 16, H - 8, z), 0, room, 'web', rot=(0, 0, 38 if i % 2 else -38))
    lamps = empty('lamps', (0, 0, 0), room)
    for x in (-84, 0, 84):
        for z in (-28, 34, 96):
            box(52, 1.4, 9, white, (x, H - 18, z), 0.2, room, 'housing')
            box(50, 0.3, 7.5, lamp, (x, H - 18.9, z), 0, lamps, 'lamp')

    # Tool board
    board = empty('board', (-84, 58, B + 1.4), room)
    box(78, 30, 0.6, peg, (0, 0, 0), 0.1, board)
    for s in (-1, 1):
        box(80, 1.4, 1.4, dark, (0, s * 15.4, 0.2), 0.15, board)
        box(1.4, 32, 1.4, dark, (s * 39.4, 0, 0.2), 0.15, board)
    for i in range(9):  # spanners
        L = 13 - i * 0.8
        x = -34 + i * 3
        box(0.7, L, 0.3, steel, (x, 9 - L / 2, 0.9), 0.1, board)
        for t in (0, -L):
            lathe([[0.35, -0.18], [0.85, -0.18], [0.85, 0.18], [0.35, 0.18]], steel, (x, 9 + t, 0.9), 'z', 20, board)
    for i, c in enumerate((red, yellow, navy, cyan, red, yellow)):  # screwdrivers
        x = -4 + i * 3
        cyl(0.55, 4, c, (x, 8, 1.2), 'y', 14, board, bev=0.2)
        cyl(0.16, 6, steel, (x, 3, 1.2), 'y', 10, board)
    for x in (18, 25.5, 33):  # drills on hooks
        box(2.6, 2.8, 7.5, yellow if x != 25.5 else cyan, (x, 5, 4.2), 0.7, board)
        cyl(0.9, 2.4, dark, (x, 5, 9), 'z', 20, board)
        box(1.8, 6.5, 2.2, dark, (x, 0.6, 2.6), 0.5, board)
        box(3, 2, 4.4, dark, (x, -3, 3), 0.4, board)
    for i in range(12):  # small bins
        box(5.4, 3.6, 5, [cyan, navy, yellow, red][i % 4], (-33 + i * 6, -10.6, 3), 0.3, board)
        box(4.8, 0.4, 4.4, dark, (-33 + i * 6, -8.9, 3), 0.05, board)

    # Rolling tool chest and shelving
    ch = empty('chest', (-134, 0, -46), room)
    box(26, 34, 42, red, (0, 22, 0), 0.6, ch)
    for i in range(6):
        h = [3.4, 3.4, 4.4, 5, 6, 7.2][i]
        y = 36.4 - sum([3.4, 3.4, 4.4, 5, 6, 7.2][:i]) - h / 2 - i * 0.25
        box(0.6, h, 39, red, (13.2, y, 0), 0.15, ch)
        box(0.7, 0.5, 36, steel, (13.8, y + h / 2 - 0.8, 0), 0.15, ch)
    box(26.5, 0.5, 42.5, dark, (0, 39.4, 0), 0.2, ch)
    for a in (-10, 10):
        for b in (-17, 17):
            cyl(2.3, 1.4, dark, (a, 2.3, b), 'x', 24, ch)
    sh = empty('shelf', (133, 0, -20), room)
    for a in (-11, 11):
        for b in (-30, 30):
            box(1.5, 84, 1.5, dark, (a, 42, b), 0.1, sh)
    cols = [navy, cyan, yellow, grey, red, white]
    for k, y in enumerate((8, 30, 52, 74)):
        box(24, 1, 62, pine, (0, y, 0), 0.1, sh)
        z = -28
        while z < 24:
            d = random.choice((9, 11, 14))
            h = random.choice((7, 9, 12, 14))
            box(18, h, d - 1, random.choice(cols), (0.5, y + 0.5 + h / 2, z + d / 2), 0.5, sh)
            box(18.6, 1, d - 0.4, dark, (0.5, y + 0.5 + h, z + d / 2), 0.3, sh)
            z += d + 0.6
    # Field parts leaning in the corner, and spare bumpers
    for i in range(5):
        box(2, 78 - i * 6, 1, steel, (44 + i * 3.2, 38 - i * 3, B + 5), 0.05, room, rot=(-5, 0, (i - 2) * 1.2))
    for i in range(3):
        box(30, 5, 5, [navy, red, navy][i], (18, 3 + i * 5.4, B + 6), 1.4, room)
    # Back work counter behind the robot
    ct = empty('counter', (-18, 0, B + 13), room)
    box(62, 1.8, 24, wood, (0, 35, 0), 0.15, ct)
    for i in range(3):
        box(19.6, 30, 21, grey, (-20.4 + i * 20.4, 18, 0), 0.3, ct)
        box(18.4, 13.6, 0.5, white, (-20.4 + i * 20.4, 25, 10.8), 0.2, ct)
        box(18.4, 13.6, 0.5, white, (-20.4 + i * 20.4, 10.6, 10.8), 0.2, ct)
        for y in (30, 15.6):
            cyl(0.35, 7, steel, (-20.4 + i * 20.4, y, 11.8), 'x', 12, ct)
    box(60, 3, 24, dark, (0, 1.5, -1), 0.1, ct)
    for i in range(3):  # battery chargers
        box(7.1, 6.6, 3.2, dark, (-24 + i * 8.6, 39.2, 0), 0.25, ct)
        box(7.0, 0.3, 3.1, red if i == 1 else navy, (-24 + i * 8.6, 42.6, 0), 0.1, ct)
    box(11, 7, 8, grey, (12, 39.4, -2), 0.5, ct)
    box(9, 2.4, 0.3, cyan, (12, 40.5, 2.1), 0.1, ct)
    cyl(1.6, 5, white, (24, 38.5, 1), 'y', 24, ct, bev=0.2)

    # Work bench for the flywheel stand
    bx, by, bz = BENCH
    bn = empty('bench', (bx, 0, bz), room)
    box(66, 2, 30, wood, (0, by - 1, 0), 0.18, bn, 'benchtop')
    for a in (-30, 30):
        for b in (-12, 12):
            box(2.4, by - 2, 2.4, dark, (a, (by - 2) / 2, b), 0.12, bn)
    box(60, 2.4, 1.6, dark, (0, 8, 12), 0.1, bn)
    box(60, 1, 24, pine, (0, 9.6, 0), 0.1, bn)
    for i, c in enumerate((navy, yellow, grey)):
        box(15, 9, 17, c, (-20 + i * 19, 14.7, 0), 0.7, bn)
        box(15.6, 1, 17.6, dark, (-20 + i * 19, 19.4, 0), 0.3, bn)
    # Wood blocks that hold the robot off the floor
    for x in (-5.2, 5.2):
        for z in (-9, 9):
            for i in range(2):
                box(7.2, 3.3, 3.4, pine, (x, 1.65 + i * 3.32, z), 0.15, room, 'block')
    # Yellow safety line on the floor
    for x0, x1, z in ((-30, 30, 30), (-30, 30, -30)):
        box(x1 - x0, 0.04, 1.6, yellow, ((x0 + x1) / 2, 0.02, z), 0, fl, 'line')
    for x in (-30, 30):
        box(1.6, 0.04, 61.6, yellow, (x, 0.02, 0), 0, fl, 'line')
    return root


