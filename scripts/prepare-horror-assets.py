"""Blender 4.5: offline preparation of licensed sources (see docs/art-assets.md).
Run: blender -b SOURCE.blend --python scripts/prepare-horror-assets.py -- KIND OUT.glb
The source archive is not required to run the game.
"""
import bpy, bmesh, sys, math
from pathlib import Path
from mathutils import Vector

kind, output = sys.argv[sys.argv.index('--') + 1:]
scene = bpy.context.scene
if bpy.context.object and bpy.context.object.mode != 'OBJECT':
    bpy.ops.object.mode_set(mode='OBJECT')
scene.frame_set(1)
if kind == 'don':
    keep = [o for o in scene.objects if o.type == 'ARMATURE' or o.name.startswith('angler final')]
elif kind == 'sasha':
    keep = [o for o in scene.objects if o.type == 'ARMATURE' or o.name in ['LOW_body', 'LOW_eyes', 'LOW_leather_boots', 'LOW_leather_forearm', 'LOW_cloth_underpants']]
else:
    keep = [o for o in scene.objects if o.type == 'MESH']
for o in list(scene.objects):
    if o not in keep:
        bpy.data.objects.remove(o, do_unlink=True)
for collection in bpy.data.collections:
    collection.hide_viewport = False
    collection.hide_render = False
for o in keep:
    o.hide_set(False); o.hide_viewport=False; o.hide_render=False; o.hide_select=False
if kind == 'don':
    # The donor's fish silhouette is not Don. Reuse its toothed cavity as a
    # split ribcage under our original old-man head, coat and grounded limbs.
    for o in keep:
        if o.type != 'MESH': continue
        bm = bmesh.new(); bm.from_mesh(o.data)
        remove = [v for v in bm.verts if abs((o.matrix_world @ v.co).x)>1.25 or (o.matrix_world @ v.co).z>.64 or (o.matrix_world @ v.co).z< -1.12]
        bmesh.ops.delete(bm, geom=remove, context='VERTS')
        bm.to_mesh(o.data); bm.free(); o.data.update()

# Old Blender Internal materials have no portable glTF shading: rebuild a PBR
# material using the author's packed diffuse and normal maps. No remote loading.
def pbr(name, color, image=None, normal=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bs = m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = (*color, 1)
    bs.inputs['Roughness'].default_value = .86
    if image:
        tex = m.node_tree.nodes.new('ShaderNodeTexImage'); tex.image = image
        m.node_tree.links.new(tex.outputs['Color'], bs.inputs['Base Color'])
    if normal:
        normal.colorspace_settings.name = 'Non-Color'
        tex = m.node_tree.nodes.new('ShaderNodeTexImage'); tex.image = normal
        n = m.node_tree.nodes.new('ShaderNodeNormalMap'); n.inputs['Strength'].default_value = .65
        m.node_tree.links.new(tex.outputs['Color'], n.inputs['Color'])
        m.node_tree.links.new(n.outputs['Normal'], bs.inputs['Normal'])
    return m

if kind in ['don', 'sasha']:
    if kind == 'don':
        folder = Path(bpy.data.filepath).parent
        diffuse = bpy.data.images.load(str(folder / 'texture final.png'), check_existing=True)
        normal = bpy.data.images.load(str(folder / 'normal final.png'), check_existing=True)
    else:
        diffuse = bpy.data.images.get('diff_base.png'); normal = bpy.data.images.get('normal.png')
    for image in [diffuse, normal]:
        if image and image.packed_file:
            # Unpack before resizing: old packed images otherwise lose their
            # only source when modern Blender tries to repack scaled pixels.
            image.unpack(method='WRITE_LOCAL')
        if image and max(image.size) > 2048:
            image.scale(2048, 2048)
        if image: image.pack()
    material = pbr(kind + '-worn-skin', (.42,.43,.35), diffuse, normal)
    for o in keep:
        if o.type == 'MESH':
            o.data.materials.clear(); o.data.materials.append(material)
            for p in o.data.polygons: p.material_index = 0; p.use_smooth = True
    scene.frame_start = 1
    scene.frame_end = 60 if kind == 'don' else 21
else:
    # Shader-only prop sources: retain base colors, replace complex procedural
    # networks with deterministic game materials; grime is applied at runtime.
    for m in list(bpy.data.materials):
        color = tuple(m.diffuse_color[:3])
        if m.use_nodes:
            bs = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if bs: color = tuple(bs.inputs['Base Color'].default_value[:3])
        replacement = pbr(m.name + '-baked-base', color)
        for o in keep:
            for slot in o.material_slots:
                if slot.material == m: slot.material = replacement

bpy.ops.object.select_all(action='DESELECT')
for o in keep: o.select_set(True)
Path(output).parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=output, export_format='GLB', use_selection=True,
    use_active_scene=True,
    export_animations=kind in ['don','sasha'], export_animation_mode='SCENE',
    export_frame_range=True, export_force_sampling=True, export_cameras=False,
    export_lights=False, export_image_format='AUTO')
print('EXPORTED', kind, output)
