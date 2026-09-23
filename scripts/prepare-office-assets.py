"""Convert downloaded Poly Haven glTFs to self-contained runtime GLBs.
Sources and checksums: docs/office-asset-sources.json. All models CC0.
"""
import bpy,json,sys
from pathlib import Path
names=sys.argv[sys.argv.index('--')+1:]
for name in names:
 bpy.ops.wm.read_factory_settings(use_empty=True)
 folder=Path('.art-staging/polyhaven')/name
 bpy.ops.import_scene.gltf(filepath=str((folder/(name+'.gltf')).resolve()))
 inventory=[]
 for ob in list(bpy.context.scene.objects):
  if ob.type not in {'MESH','EMPTY'}:bpy.data.objects.remove(ob,do_unlink=True);continue
  if ob.type=='MESH':
   inventory.append({'name':ob.name,'vertices':len(ob.data.vertices),'dimensions':list(ob.dimensions),'materials':[m.name for m in ob.data.materials]})
   if name=='potted_plant_01' and len(ob.data.polygons)>15000:
    bpy.context.view_layer.objects.active=ob
    mod=ob.modifiers.new('Game foliage budget','DECIMATE');mod.ratio=.28
    bpy.ops.object.modifier_apply(modifier=mod.name)
   for mod in list(ob.modifiers):
    if mod.type=='SUBSURF':mod.levels=min(mod.levels,1);mod.render_levels=mod.levels
 for im in bpy.data.images:
  if im.source=='FILE':
   im.reload()
   if not Path(bpy.path.abspath(im.filepath)).exists():raise RuntimeError('Missing source texture '+im.filepath)
   im.pack()
 folder.joinpath('inventory.json').write_text(json.dumps(inventory,indent=2))
 bpy.ops.object.select_all(action='SELECT')
 bpy.ops.export_scene.gltf(filepath=str(Path('public/models/horror/ph-'+name+'.glb').resolve()),export_format='GLB',use_selection=True,export_animations=False,export_cameras=False,export_lights=False)
 print('OFFICE_EXPORTED',name,flush=True)
