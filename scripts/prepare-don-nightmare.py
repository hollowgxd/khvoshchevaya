"""Blender 4.5: licensed Teh_Bucket Crawlmaster -> Don full skinned derivative.
Usage: blender -b --python scripts/prepare-don-nightmare.py -- SOURCE_DIR OUT.glb
Original source has no clips. The four FK clips below are authored for this game.
"""
import bpy,sys,math,json
from pathlib import Path
from mathutils import Quaternion,Vector
source,out=map(Path,sys.argv[sys.argv.index('--')+1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str((source/'crawlmaster deluxe.fbx').resolve()))
rig=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
body=next(o for o in bpy.context.scene.objects if o.type=='MESH')
body.name='Don_Crawlmaster_Skinned';rig.name='Don_Deform_Rig'
bpy.context.view_layer.objects.active=rig;rig.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
jaw=rig.data.edit_bones.new('Jaw');jaw.head=(0,.025,1.67);jaw.tail=(0,-.075,1.58);jaw.parent=rig.data.edit_bones['Head'];bpy.ops.object.mode_set(mode='OBJECT')
for c in bpy.data.collections:c.hide_viewport=False;c.hide_render=False
for o in [rig,body]:o.hide_set(False);o.hide_viewport=False;o.hide_render=False;o.hide_select=False
# Real diffuse/normal from the source's licensed organic-matter material, not the
# FBX's missing alpha and coffee normal. Portable opaque Principled material.
m=bpy.data.materials.new('Don_Organic_Necrosis_PBR');m.use_nodes=True
bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=.88
for channel,file in [('Base Color','Organic_Matter_002_COLOR.jpg'),('Normal','Organic_Matter_002_NORM.jpg')]:
 image=bpy.data.images.load(str((source/'textures/crawlmaster'/file).resolve()));
 if max(image.size)>1024:image.scale(1024,1024)
 if channel=='Normal':image.colorspace_settings.name='Non-Color'
 image.pack();tex=m.node_tree.nodes.new('ShaderNodeTexImage');tex.image=image
 if channel=='Normal':
  normal=m.node_tree.nodes.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.5;m.node_tree.links.new(tex.outputs['Color'],normal.inputs['Color']);m.node_tree.links.new(normal.outputs['Normal'],bs.inputs['Normal'])
 else:
  import numpy as np
  pixels=np.array(image.pixels[:],dtype=np.float32).reshape(-1,4);lum=np.clip((pixels[:,:3]@[.2126,.7152,.0722])/.42,0,1)
  pixels[:,:3]=np.array([.43,.38,.32])+lum[:,None]*np.array([.29,.26,.24]);image.pixels.foreach_set(pixels.ravel());image.update()
  generated=Path('.art-staging/generated');generated.mkdir(exist_ok=True);image.filepath_raw=str((generated/'don-necrosis.png').resolve());image.file_format='PNG';image.save();image.pack()
  m.node_tree.links.new(tex.outputs['Color'],bs.inputs[channel])
body.data.materials.clear();body.data.materials.append(m)
for poly in body.data.polygons:poly.material_index=0;poly.use_smooth=True
sub=body.modifiers.new('Organic silhouette smoothing','SUBSURF');sub.levels=1;sub.render_levels=1
bpy.ops.object.select_all(action='DESELECT');body.select_set(True);bpy.context.view_layer.objects.active=body;bpy.ops.object.modifier_apply(modifier=sub.name)
# Short torn strips / wet grey hairs follow the Head deform bone. They are
# exported as weighted mesh, not unparented runtime accessories.
hairmat=bpy.data.materials.new('Don_Mould_Grey_Hair');hairmat.diffuse_color=(.19,.23,.19,1);hairmat.use_nodes=True;hairmat.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.98;hairmat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.12,.15,.12,1)
for i in range(28):
 a=2*math.pi*i/28;x=math.cos(a)*.10;y=.065+math.sin(a)*.10
 if y<0 and abs(x)<.07:continue
 c=bpy.data.curves.new('wet strand','CURVE');c.dimensions='3D';c.bevel_depth=.0035;c.bevel_resolution=1
 spline=c.splines.new('POLY');spline.points.add(3)
 for p,co in zip(spline.points,[(x*.7,y,1.83,1),(x*1.1,y,1.72,1),(x*1.3,y+.02,1.55,1),(x*1.35,y+.04,1.38+(i%4)*.045,1)]):p.co=co
 o=bpy.data.objects.new('Don_skinned_hair',c);bpy.context.collection.objects.link(o);o.data.materials.append(hairmat)
 bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.convert(target='MESH');o=bpy.context.object
 group=o.vertex_groups.new(name='Head');group.add(list(range(len(o.data.vertices))),1,'REPLACE');mod=o.modifiers.new('Head skin','ARMATURE');mod.object=rig;o.parent=rig
# A curved, weighted human face graft preserves Don's existing identity. This
# is part of the exported skin, not a floating billboard or runtime primitive.
verts=[];uvs=[];faces=[];rows=18;cols=14
for j in range(rows+1):
 for i in range(cols+1):
  u=i/cols;v=j/rows;phi=v*math.pi;theta=(u-.5)*math.pi
  x=.12*math.sin(phi)*math.sin(theta);z=1.70+.19*math.cos(phi)
  y=.025-.13*math.sin(phi)*math.cos(theta)-.026*math.exp(-((x/.035)**2+((z-1.73)/.065)**2))
  verts.append((x,y,z));uvs.append((.50+x*2.6,.51+(z-1.69)*2.6))
  if j<rows and i<cols:
   n=j*(cols+1)+i;faces.append((n,n+cols+1,n+cols+2,n+1))
mesh=bpy.data.meshes.new('Don face graft');mesh.from_pydata(verts,[],faces);mesh.update();uv=mesh.uv_layers.new()
for poly in mesh.polygons:
 poly.use_smooth=True
 for loop in poly.loop_indices:uv.data[loop].uv=uvs[mesh.loops[loop].vertex_index]
face=bpy.data.objects.new('Don_Weighted_Face',mesh);bpy.context.collection.objects.link(face)
faceMat=bpy.data.materials.new('Don_Identity_Face');faceMat.use_nodes=True;faceBS=faceMat.node_tree.nodes.get('Principled BSDF');faceBS.inputs['Roughness'].default_value=.9
image=bpy.data.images.load(str(Path('public/images/don-face-v2.png').resolve()));image.pack();tex=faceMat.node_tree.nodes.new('ShaderNodeTexImage');tex.image=image;faceMat.node_tree.links.new(tex.outputs['Color'],faceBS.inputs['Base Color']);face.data.materials.append(faceMat)
head=face.vertex_groups.new(name='Head');jaw=face.vertex_groups.new(name='Jaw')
for i,(_,_,z) in enumerate(verts):
 weight=max(0,min(1,(1.70-z)/.10));head.add([i],1-weight,'REPLACE');jaw.add([i],weight,'REPLACE')
mod=face.modifiers.new('Head skin','ARMATURE');mod.object=rig;face.parent=rig

# Ragged tailored collar and lapels, skinned into the same body rig. Cloth follows
# chest/spine instead of independent scene transforms.
cloth=bpy.data.materials.new('Don_Rotten_Suit');cloth.use_nodes=True
cb=cloth.node_tree.nodes.get('Principled BSDF');cb.inputs['Base Color'].default_value=(.024,.032,.028,1);cb.inputs['Roughness'].default_value=.95
for side in [-1,1]:
 points=[(side*.025,-.052,1.39),(side*.11,-.006,1.33),(side*.085,-.065,1.23),(side*.04,-.102,1.20),(side*.065,-.115,1.13),(side*.02,-.122,1.20)]
 fitted=[]
 for x,y,z in points:
  for attempt in range(12):
   hit,loc,normal,index=body.ray_cast(Vector((x,-3,z)),Vector((0,1,0)))
   if hit:break
   x*=.85
  fitted.append((x,loc.y-.007 if hit else y,z))
 points=fitted
 mesh=bpy.data.meshes.new('torn lapel');mesh.from_pydata(points,[],[(0,1,2,3,4,5)]);mesh.update()
 ob=bpy.data.objects.new('Don_Weighted_Lapel',mesh);bpy.context.collection.objects.link(ob);ob.data.materials.append(cloth)
 vg=ob.vertex_groups.new(name='Chest');vg.add(list(range(len(points))),1,'REPLACE');mod=ob.modifiers.new('Chest skin','ARMATURE');mod.object=rig;ob.parent=rig
 mod=ob.modifiers.new('Tailored edge','SOLIDIFY');mod.thickness=.009

# Local rotation corresponding to a world-axis FK rotation in the bind frame.
def pose(name,axis,angle):
 b=rig.pose.bones.get(name)
 if b:
  local=b.bone.matrix_local.to_quaternion().inverted()@Vector(axis);b.rotation_mode='QUATERNION';b.rotation_quaternion=Quaternion(local,angle)
scene=bpy.context.scene;scene.render.fps=30;rig.animation_data_create()
for name,frames,stride in [('Idle',90,0),('Walk',48,.26),('Chase',30,.43),('Attack',36,0)]:
 action=bpy.data.actions.new(name);action.use_fake_user=True;rig.animation_data.action=action
 for f in range(1,frames+2):
  scene.frame_set(f);t=(f-1)/frames*2*math.pi
  for b in rig.pose.bones:b.rotation_mode='QUATERNION';b.rotation_quaternion=Quaternion();b.location=(0,0,0);b.scale=(1,1,1)
  for side,sgn in [('Left',1),('Right',-1)]:
   pose(side+' arm',(0,1,0),sgn*(1.1+.08*math.sin(t+sgn)))
   pose(side+' elbow',(0,1,0),sgn*(.18+.09*math.sin(t+sgn)))
   if stride:
    b=rig.pose.bones[side+' arm'];axis=b.bone.matrix_local.to_quaternion().inverted()@Vector((1,0,0));b.rotation_quaternion=Quaternion(axis,-math.sin(t+(0 if sgn==1 else math.pi))*stride*.8)@b.rotation_quaternion
   pose(side+' leg',(1,0,0),math.sin(t+(0 if sgn==1 else math.pi))*stride)
   pose(side+' knee',(1,0,0),max(0,-math.sin(t+(0 if sgn==1 else math.pi)))*stride*1.3)
   pose(side+' ankle',(1,0,0),-max(0,-math.sin(t+(0 if sgn==1 else math.pi)))*stride*.65)
  pose('Chest',(1,0,0),.08+(.08 if name=='Chase' else 0)+.025*math.sin(t))
  pose('Head',(0,0,1),.065*math.sin(t))
  pose('Jaw',(1,0,0),.025+.025*math.sin(t))
  if name=='Attack':
   pulse=math.sin((f-1)/frames*math.pi)**2
   pose('Chest',(1,0,0),.08+pulse*.3)
   pose('Jaw',(1,0,0),pulse*.65)
   for side,sgn in [('Left',1),('Right',-1)]:
    pose(side+' arm',(0,1,0),sgn*1.1)
    b=rig.pose.bones[side+' arm'];axis=b.bone.matrix_local.to_quaternion().inverted()@Vector((1,0,0));b.rotation_quaternion=Quaternion(axis,-pulse*(1.2 if sgn==1 else .95))@b.rotation_quaternion
  for b in rig.pose.bones:
   b.keyframe_insert('rotation_quaternion',frame=f,group=b.name)
 scene.frame_end=frames+1
rig.animation_data.action=bpy.data.actions['Idle'];scene.frame_start=1;scene.frame_end=91;scene.frame_set(1)
bpy.ops.object.select_all(action='DESELECT')
hairs=[o for o in scene.objects if o.type=='MESH' and o.name.startswith('Don_skinned_hair')]
for o in hairs:o.select_set(True)
if hairs:
 bpy.context.view_layer.objects.active=hairs[0];bpy.ops.object.join();bpy.context.object.name='Don_Weighted_Hair'
# Export bind + all authored actions. Keep expected inventory as durable evidence.
report={'source':'crawlmaster deluxe.fbx','meshes':[o.name for o in scene.objects if o.type=='MESH'],'bones':[b.name for b in rig.data.bones],'actions':[{'name':a.name,'range':list(a.frame_range)} for a in bpy.data.actions],'materials':[m.name for m in body.data.materials]}
Path('docs/don-source-inventory.json').write_text(json.dumps(report,indent=2))
bpy.ops.object.select_all(action='SELECT');out.parent.mkdir(parents=True,exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(out.resolve()),export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='ACTIONS',export_force_sampling=True,export_frame_range=False,export_cameras=False,export_lights=False)
print('EXPORTED',out)
