"""python bake_shop.py <rig folder> <parts folder> <output folder> <probe|floor|near|far> [samples]
probe: the HDR picture used for reflections. floor, near, far: baked light for the static room."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib, rigs, shop
from lib import *

rig, parts, out, job = sys.argv[1:5]
spp = int(sys.argv[5]) if len(sys.argv) > 5 else 64
os.makedirs(out, exist_ok=True)
s = lib.reset()
rigs.mats()
root = shop.build()


def bring(path, at):
    old = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    e = empty('occluder', at)
    new = [o for o in bpy.data.objects if o not in old and o is not e]
    for o in new:
        if o.parent is None:
            o.parent = e
    bpy.context.view_layer.update()
    return new


# These stands never move, so their soft contact shadows belong in the bake. The robot drives away, so it stays out
occ = bring(f'{rig}/elevator.glb', shop.ELEV) + bring(f'{rig}/flywheel.glb', shop.BENCH)
for o in occ:
    if o.name.split('.')[0] in ('carriage-mesh', 'ball-mesh', 'fly-mesh'):
        o.hide_render = True
s.render.engine = 'CYCLES'
s.render.threads_mode = 'FIXED'
s.render.threads = 4
c = s.cycles
c.samples, c.use_denoising, c.max_bounces, c.diffuse_bounces = spp, True, 6, 4
c.use_adaptive_sampling = False

if job == 'probe':
    cam = bpy.data.cameras.new('c')
    cam.type = 'PANO'
    cam.panorama_type = 'EQUIRECTANGULAR'
    o = bpy.data.objects.new('c', cam)
    s.collection.objects.link(o)
    o.location = P(0, 46, 26)
    o.rotation_euler = (math.pi / 2, 0, 0)
    for q in occ:
        q.hide_render = True
    s.camera = o
    s.render.resolution_x, s.render.resolution_y = 1024, 512
    s.render.image_settings.file_format = 'HDR'
    s.view_settings.view_transform = 'Standard'
    s.render.filepath = f'{out}/shop.hdr'
    bpy.ops.render.render(write_still=True)
    sys.exit()

blocks = join([o for o in root.children_recursive if o.name.startswith('block')], 'blocks')
if job == 'floor':
    save_glb(f'{out}/blocks.glb', [blocks])
bpy.data.objects.remove(blocks)
groups = {'floor': [], 'near': [], 'far': []}
NEAR = {'board', 'chest', 'shelf', 'counter', 'bench'}
for o in root.children_recursive:
    if o.type != 'MESH':
        continue
    p = o.parent.name
    groups['floor' if p == 'floorset' else 'near' if p in NEAR else 'far'].append(o)
size = {'floor': 2048, 'near': 2048, 'far': 1024}[job]
objs = {k: join(v, 'shop-' + k) for k, v in groups.items()}
o = objs[job]
bpy.context.view_layer.objects.active = o
bpy.ops.object.select_all(action='DESELECT')
o.select_set(True)
while o.data.uv_layers:
    o.data.uv_layers.remove(o.data.uv_layers[0])
uv = o.data.uv_layers.new(name='UVMap')
if job == 'floor':
    for lp in o.data.loops:
        v = o.data.vertices[lp.vertex_index].co
        uv.data[lp.index].uv = ((v.x + 150) / 300, (v.y + 150) / 300)
else:
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0012)
    bpy.ops.uv.pack_islands(margin=0.0012, rotate=True)
    bpy.ops.object.mode_set(mode='OBJECT')
img = bpy.data.images.new('bake', size, size, float_buffer=True)
for sl in o.material_slots:
    nt = sl.material.node_tree
    n = nt.nodes.new('ShaderNodeTexImage')
    n.image = img
    nt.nodes.active = n
b = s.render.bake
b.margin = 4
b.use_pass_glossy = b.use_pass_transmission = False
bpy.ops.object.bake(type='COMBINED', pass_filter={'DIRECT', 'INDIRECT', 'DIFFUSE', 'EMIT'}, margin=4)
import numpy as np
a = np.empty(size * size * 4, np.float32)
img.pixels.foreach_get(a)
np.save(f'{out}/{job}.npy', a.reshape(size, size, 4)[::-1])
# One plain material: the page adds the picture
m = bpy.data.materials.new('baked-' + job)
o.data.materials.clear()
o.data.materials.append(m)
for p in o.data.polygons:
    p.material_index = 0
save_glb(f'{out}/shop-{job}.glb', [o])
