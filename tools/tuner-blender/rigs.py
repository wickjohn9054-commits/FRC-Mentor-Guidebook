"""The three rigs the walkthrough drives: a two-Kraken elevator, a flywheel test stand and a swerve chassis.
Every moving piece is its own named node, with its origin on its own axis."""
import math
from lib import *


def mats():
    # Names match the web page's material table (src/sim/kit.js), so both look alike
    for n, a in {
        'alu': ((0.48, 0.5, 0.52), 0.42, 1), 'bright': ((0.65, 0.67, 0.69), 0.28, 1), 'steel': ((0.33, 0.35, 0.37), 0.4, 1),
        'gear': ((0.024, 0.025, 0.027), 0.4, 0.85), 'anod': ((0.012, 0.012, 0.014), 0.5, 0.8), 'brass': ((0.68, 0.45, 0.1), 0.28, 1),
        'motor': ((0.007, 0.007, 0.008), 0.42, 0.35), 'rubber': ((0.006, 0.006, 0.007), 0.9, 0), 'nylon': ((0.01, 0.01, 0.011), 0.5, 0),
        'orange': ((0.8, 0.13, 0.012), 0.4, 0), 'wood': ((0.5, 0.31, 0.16), 0.5, 0), 'steelp': ((0.05, 0.06, 0.07), 0.5, 0.2),
        'rope': ((0.75, 0.72, 0.6), 0.8, 0), 'ball': ((0.85, 0.5, 0.02), 0.75, 0), 'hole': ((0.002, 0.002, 0.002), 0.9, 0),
        'poly': ((0.6, 0.75, 0.85), 0.05, 0), 'red': ((0.55, 0.01, 0.01), 0.35, 0), 'bumper': ((0.01, 0.04, 0.24), 0.9, 0),
        'lime': ((0.3, 0.55, 0.02), 0.45, 0), 'white': ((0.8, 0.82, 0.84), 0.5, 0),
    }.items():
        mat(n, *a)


def gear(teeth, t, m, at, ax='x', parent=None, name='gear', web=True):
    r = teeth / 40
    pts = []
    for i in range(teeth):
        for k, q in ((-0.5, -0.058), (-0.27, -0.058), (-0.13, 0.05), (0.13, 0.05), (0.27, -0.058)):
            a = TAU * (i + k) / teeth
            pts.append(((r + q) * math.cos(a), (r + q) * math.sin(a)))
    hs = [(0, 0, 0.18)]
    if web and r > 0.8:
        n = 6 if r > 1.2 else 5
        rc = (r - 0.2 + 0.42) / 2
        hr = min((r - 0.2 - 0.42) / 2 - 0.02, rc * math.sin(math.pi / n) - 0.09)
        hs += [(rc * math.cos(TAU * i / n), rc * math.sin(TAU * i / n), hr) for i in range(n)]
    return plate(pts, hs, t, MATS[m], at, ax, 0, parent, name, 5)


def elevator():
    root = empty('elevator')
    M = MATS
    f = empty('frame', (0, 0, 0), root)
    H = 66
    for s in (-1, 1):
        tube(H - 2, 1, 2, M['alu'], (s * 8.5, H / 2 + 1, 0), 'y', f, 'upright')
        tube(26, 1, 2, M['alu'], (s * 8.5, 1, 2), 'z', f, 'foot')
        for z, q in ((-6.4, 1), (9.4, -1)):  # diagonal braces
            L = 13.2 if q > 0 else 17
            box(0.12, L, 1, M['alu'], (s * 9.1, 6.6 if q > 0 else 8, z / 2 + (0.2 if q > 0 else 0.6)), 0.03, f, rot=(q * 29, 0, 0))
        # gussets
        for y in (H - 0.4, 3.2):
            plate([(-1.6, -1.6), (1.6, -1.6), (1.6, 1.6), (-1.6, 1.6)] if y > 9 else rrect(3.2, 3.2, 0.4), [(-1, 0, 0.09), (0, 1, 0.09), (1, 0, 0.09), (0, -1, 0.09)], 0.12, M['anod'], (s * 7.9, y - 0.4, 1.08), 'z', 0.02, f)
            for a, b in ((-1, 0), (0, 1), (1, 0), (0, -1)):
                bolt((s * 7.9 + a, y - 0.4 + b, 1.2), 'z', 0.15, 0.12, M['gear'], f)
        # hard stops
        cyl(0.45, 0.7, M['rubber'], (s * 7.2, 12.3, 0), 'y', 24, f)
        box(1.6, 0.3, 2.2, M['anod'], (s * 7.4, 11.8, 0), 0.05, f)
        cyl(0.45, 0.7, M['rubber'], (s * 7.2, H - 1.4, 0), 'y', 24, f)
    tube(16, 2, 1, M['alu'], (0, H + 0.1, -0.2), 'x', f, 'top')
    tube(16, 1, 1, M['alu'], (0, 3.5, -0.2), 'x', f, 'bottom')
    tube(16, 1, 2, M['alu'], (0, 1, -9.4), 'x', f, 'rear')
    tube(16, 1, 2, M['alu'], (0, 1, 13.6), 'x', f, 'front')
    # Pulley brackets
    for s in (-1, 1):
        plate(rrect(2.0, 3.4, 0.5, -1.0, 0), [(-1.4, -1, 0.2)], 0.19, M['anod'], (s * 0.62, H - 0.5, 0.2), 'x', 0.03, f)
        plate(rrect(1.6, 2.2, 0.4, -0.5, 0), [(-0.6, -0.2, 0.15)], 0.16, M['anod'], (s * 0.5, 2.9, 0), 'x', 0.03, f)
    cyl(0.18, 1.7, M['steel'], (0, H - 1.5, 1.2), 'x', 20, f)
    cyl(0.14, 1.4, M['steel'], (0, 2.7, 0.6), 'x', 20, f)
    # Gearbox base and plates. Drum, jackshaft and two motors
    box(9, 0.25, 12, M['anod'], (0, 2.12, 6), 0.08, f)
    D, J = (5.6, 4.2), (4.62, 5.2)
    m1, m2 = (J[0] + 1.38, J[1] + 1.157), (J[0] - 1.38, J[1] + 1.157)
    for x in (-1.75, 1.5, 2.75):
        out = [(-1.2, 2.24), (-8.6, 2.24), (-8.6, 6.4), (-7.6, 7.6), (-3.4, 7.6), (-1.2, 6.6)] if x > 0 else [(-1.2, 2.24), (-6.6, 2.24), (-6.0, 6.4), (-5, 7.4), (-3.4, 7.4), (-1.6, 6.6)]
        hs = [(-D[1], D[0], 0.44)]
        if x > 0:
            hs += [(-J[1], J[0], 0.36), (-2.1, 3.3, 0.55), (-8, 3, 0.09), (-8, 6, 0.09), (-1.8, 6.1, 0.12)]
        if x > 2:
            for q in (m1, m2):
                hs += [(-q[1], q[0], 0.39)]
        else:
            hs += [(-2.1, 3.3, 0.55), (-5.4, 3, 0.4)] if x < 0 else [(-7, 4.6, 0.9)]
        plate(out, hs, 0.19, M['alu'], (x, 0, 0), 'x', 0.025, f, 'gbx')
    for z, y in ((8, 3), (8, 6), (1.8, 6.1)):
        cyl(0.2, 1.06, M['bright'], (2.12, y, z), 'x', 20, f)
        bolt((2.9, y, z), 'x', 0.17, 0.14, M['gear'], f)
    for q in (D, J):
        lathe([[0.2, -0.1], [0.43, -0.1], [0.43, 0.1], [0.2, 0.1]], M['steel'], (2.78, q[0], q[1]), 'x', 28, f)
    lathe([[0.2, -0.1], [0.5, -0.1], [0.5, 0.1], [0.2, 0.1]], M['steel'], (-1.8, *D), 'x', 28, f)
    merge(f)
    # Turning parts
    dr = empty('drum', (0, *D), root)
    lathe([[1.5, -1.5], [1.5, -1.36], [1.0, -1.3], [1.0, 1.06], [1.5, 1.12], [1.5, 1.26]], M['anod'], (0, 0, 0), 'x', 64, dr, bev=0.03)
    for i in range(16):  # rope lying in the groove
        lathe([[0.99, -0.055], [1.07, 0], [0.99, 0.055]], M['rope'], (-0.92 + i * 0.112, 0, 0), 'x', 40, dr)
    for i in range(5):
        cyl(0.2, 0.02, M['hole'], (-1.505, 1.02 * math.cos(TAU * i / 5), 1.02 * math.sin(TAU * i / 5)), 'x', 20, dr, bev=0)
    box(0.03, 0.42, 0.14, M['lime'], (-1.51, 1.24, 0), 0.01, dr)
    cyl(0.25, 5.2, M['steel'], (0.5, 0, 0), 'x', 6, dr)
    gear(36, 0.36, 'gear', (1.86, 0, 0), 'x', dr)
    cyl(0.4, 0.5, M['bright'], (1.86, 0, 0), 'x', 24, dr)
    merge(dr)
    ja = empty('jack', (0, *J), root)
    gear(20, 0.36, 'steel', (1.86, 0, 0), 'x', ja)
    gear(60, 0.32, 'gear', (2.32, 0, 0), 'x', ja)
    cyl(0.36, 0.42, M['bright'], (2.32, 0, 0), 'x', 24, ja)
    cyl(0.18, 1.5, M['steel'], (2.15, 0, 0), 'x', 6, ja)
    merge(ja)
    for i, q in enumerate((m1, m2)):
        p = empty(f'pinion{i}', (0, *q), root)
        gear(12, 0.36, 'steel', (2.32, 0, 0), 'x', p, web=False)
        merge(p)
        empty(f'at-motor{i}', (2.85, *q), root)
    pu = empty('pulley', (0, H - 1.5, 1.2), root)
    lathe([[1.35, -0.3], [1.35, -0.2], [1.18, -0.06], [1.18, 0.06], [1.35, 0.2], [1.35, 0.3]], M['nylon'], (0, 0, 0), 'x', 56, pu)
    for i in range(6):
        cyl(0.24, 0.62, M['bright'], (0, 0.78 * math.cos(TAU * i / 6), 0.78 * math.sin(TAU * i / 6)), 'x', 20, pu)
    merge(pu)
    idl = empty('idler', (0, 2.7, 0.6), root)
    lathe([[0.62, -0.22], [0.62, -0.16], [0.5, -0.05], [0.5, 0.05], [0.62, 0.16], [0.62, 0.22]], M['nylon'], (0, 0, 0), 'x', 40, idl)
    cyl(0.12, 0.46, M['bright'], (0.3, 0.3, 0), 'x', 14, idl)
    merge(idl)
    # Carriage. Its origin is the carriage centre at the bottom of travel
    c = empty('carriage', (0, 17, 0), root)
    for s in (-1, 1):
        tube(8, 1, 1, M['alu'], (s * 5.9, 0, 0), 'y', c, 'cv')
        for t in (-1, 1):
            # Bearing block: two plates hugging the upright and three rollers
            for z in (-1.28, 1.28):
                plate(rrect(3.9, 1.9, 0.35), [(-0.9, 0, 0.3), (0.55, 0, 0.09)], 0.16, M['anod'], (s * 7.7, t * 3.0, z), 'z', 0.025, c)
                for a in (-1.4, 1.4):
                    bolt((s * 7.7 + a, t * 3.0 + 0.6, z + math.copysign(0.13, z)), 'z', 0.13, 0.1, M['gear'], c)
            cyl(0.44, 0.5, M['steel'], (s * 7.52, t * 3.0, 0), 'z', 28, c)
            cyl(0.16, 2.7, M['steel'], (s * 7.52, t * 3.0, 0), 'z', 16, c)
            cyl(0.44, 0.5, M['steel'], (s * 9.46, t * 3.0, 0), 'z', 28, c)
            cyl(0.16, 2.7, M['steel'], (s * 9.46, t * 3.0, 0), 'z', 16, c)
            box(1.2, 1.5, 2.4, M['anod'], (s * 6.7, t * 3.0, 0), 0.06, c)
    for y in (-3.5, 3.5):
        tube(10.8, 1, 1, M['alu'], (0, y, 0), 'x', c, 'ch')
    # Cradle for the game piece
    for s in (-1, 1):
        plate([(-0.5, -4), (-9, -3.3), (-9.6, -2.6), (-9.4, -1.9), (-4, 0.6), (-0.5, 3.6)], [(-2.2, -1.6, 1.0), (-4.6, -1.8, 0.75), (-6.7, -2.2, 0.5)], 0.19, M['anod'], (s * 3.7, 0, 0), 'x', 0.03, c)
    for z, y in ((9.0, -2.6), (3.4, -3.3)):
        cyl(0.32, 7.2, M['alu'], (0, y, z), 'x', 24, c)
    cyl(0.62, 6.9, M['orange'], (0, -2.6, 9.0), 'x', 32, c)
    cyl(0.62, 6.9, M['orange'], (0, -2.6, 3.4), 'x', 32, c)
    box(1.1, 0.7, 0.9, M['bright'], (0, 4.1, 0), 0.08, c)
    box(0.9, 0.6, 0.8, M['bright'], (0, -4.1, 0.3), 0.08, c)
    merge(c)
    b = empty('ball', (0, 1.05, 6.2), c)
    lathe([[3 * math.sin(math.pi * i / 24) or 0.01, -3 * math.cos(math.pi * i / 24)] for i in range(25)], M['ball'], (0, 0, 0), 'y', 48, b)
    merge(b)
    # Distance sensor that can act as the lower limit
    empty('at-canrange', (5.0, 2.3, 3.4), root)
    return root


def flywheel():
    """Test stand. The origin is the bench top under the middle of the base."""
    root = empty('flywheel')
    M = MATS
    f = empty('stand', (0, 0, 0), root)
    box(18, 0.375, 10, M['anod'], (0, 0.19, 0), 0.08, f)
    Y = 5.2
    for x, b in ((-3.4, 1), (4.4, 0)):
        hs = [(0, Y, 0.39 if b else 0.56), (-2.2, 1.3, 0.6), (2.2, 1.3, 0.6), (0, 1.8, 0.75)]
        plate([(-3.8, 0.38), (3.8, 0.38), (3.6, 1.6), (1.75, Y + 0.9), (0.95, Y + 1.65), (-0.95, Y + 1.65), (-1.75, Y + 0.9), (-3.6, 1.6)], hs, 0.25, M['alu'], (x, 0, 0), 'x', 0.03, f)
        for z in (-3, 3):
            box(1.3, 1.3, 0.25, M['alu'], (x + 0.7 * (1 if b else -1), 1.0, z), 0.05, f)
            bolt((x + (0.9 if b else -0.9), 0.46, z + 0.7), 'y', 0.2, 0.16, M['gear'], f)
    lathe([[0.28, -0.2], [0.56, -0.2], [0.56, 0.2], [0.28, 0.2]], M['steel'], (4.4, Y, 0), 'x', 36, f)
    for x in (-3.4, 4.4):
        cyl(0.2, 0.02, M['hole'], (x, 6.3, 0), 'x', 12, f)
    cyl(0.22, 7.6, M['bright'], (0.5, 1.0, -4.2 + 1), 'x', 18, f)
    for x in (-8, 8):
        for z in (-4, 4):
            cyl(0.42, 0.5, M['rubber'], (x, -0.02, z), 'y', 20, f)
            bolt((x, 0.44, z), 'y', 0.22, 0.16, M['gear'], f)
    merge(f)
    w = empty('fly', (0, Y, 0), root)
    cyl(0.25, 9.6, M['steel'], (1.2, 0, 0), 'x', 6, w)
    for x in (-1.9, -0.4):  # rubber shooter wheels
        lathe([[1.0, -0.5], [1.9, -0.5], [2.0, -0.4], [2.0, 0.4], [1.9, 0.5], [1.0, 0.5]], M['orange'], (x, 0, 0), 'x', 72, w)
        for i in range(6):
            cyl(0.27, 1.02, M['nylon'], (x, 1.45 * math.cos(TAU * i / 6), 1.45 * math.sin(TAU * i / 6)), 'x', 20, w, bev=0.01)
        cyl(0.98, 1.1, M['nylon'], (x, 0, 0), 'x', 40, w)
    for x in (1.35, 1.95):  # brass inertia discs
        plate([(2.9 * math.cos(TAU * i / 96), 2.9 * math.sin(TAU * i / 96)) for i in range(96)], [(1.95 * math.cos(TAU * i / 6), 1.95 * math.sin(TAU * i / 6), 0.55) for i in range(6)] + [(0, 0, 0.2)], 0.36, M['brass'], (x, 0, 0), 'x', 0.04, w, res=8)
    for x in (0.7, 2.6, 3.4):
        cyl(0.5, 0.5, M['bright'], (x, 0, 0), 'x', 28, w)
    for i in range(6):
        a = TAU * (i + 0.5) / 6
        bolt((2.2, 0.85 * math.cos(a), 0.85 * math.sin(a)), 'x', 0.15, 0.14, M['gear'], w)
    box(0.03, 0.7, 0.3, M['lime'], (2.145, 2.45, 0), 0.01, w)
    merge(w)
    empty('at-motor0', (-3.53, Y, 0), root)
    return root


def chassis():
    """29.5 in square swerve frame. y = 0 is the underside of the rails; modules drop into the corners."""
    root = empty('chassis')
    M = MATS
    for s in (-1, 1):
        tube(21, 2, 1, M['alu'], (0, 1, s * 14.25), 'x', root, 'rail', holes=(True, True)).matrix_local
        r = tube(21, 1, 2, M['alu'], (s * 14.25, 1, 0), 'z', root, 'rail')
        t = tube(27.4, 1, 1, M['alu'], (s * 5.2, -0.65, 0), 'z', root, 'cross')
    hs = []
    for i in range(-9, 10):
        for j in range(-9, 10):
            if (i + j) % 2 == 0 and not (abs(i) > 6 and abs(j) > 6):
                hs.append((i * 1.35, j * 1.35, 0.3 if (i * j) % 3 else 0.12))
    c = 13.2
    k = 6.4
    out = [(-k, -c), (k, -c), (k, -k), (c, -k), (c, k), (k, k), (k, c), (-k, c), (-k, k), (-c, k), (-c, -k), (-k, -k)]
    hs = [h for h in hs if (abs(h[0]) < k - 0.5 and abs(h[1]) < c - 0.5) or (abs(h[1]) < k - 0.5 and abs(h[0]) < c - 0.5)]
    plate(list(reversed(out)), hs, 0.125, M['alu'], (0, -0.08, 0), 'y', 0.015, root, 'pan', 4)
    # Front marker so students always know which way is forward
    plate([(-1.2, 0), (0, 1.7), (1.2, 0)], [], 0.06, M['lime'], (0, 2.04, -14.25), 'y', 0.01, root)
    merge(root)
    return root


def pigeon():
    root = empty('pigeon')
    M = MATS
    plate(rrect(1.6, 1.6, 0.16), [(-0.62, 0.62, 0.075), (0.62, -0.62, 0.075)], 0.36, M['motor'], (0, 0.2, 0), 'y', 0.04, root)
    for a, b in ((-0.62, 0.62), (0.62, -0.62)):
        bolt((a, 0.41, -b), 'y', 0.13, 0.1, M['steel'], root)
    for i in range(4):
        w = [(-0.3 + i * 0.2)]
        cyl(0.05, 0.5, M[['red', 'rubber', 'lime', 'ball'][i]], (w[0], 0.18, 0.98), 'z', 12, root)
    merge(root)
    return root
