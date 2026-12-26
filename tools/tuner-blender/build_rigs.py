"""python build_rigs.py <output folder>: writes one .glb per rig."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib, rigs
out = sys.argv[1]
os.makedirs(out, exist_ok=True)
for name in ('elevator', 'flywheel', 'chassis', 'pigeon'):
    lib.reset(); lib.MATS.clear(); rigs.mats()
    getattr(rigs, name)()
    lib.save_glb(f'{out}/{name}.glb')
    print(name, sum(len(o.data.polygons) for o in lib.bpy.data.objects if o.type == 'MESH'), os.path.getsize(f'{out}/{name}.glb'))
