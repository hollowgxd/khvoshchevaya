"""Authored reference-inspired Sasha, editable mesh + sampled skeletal clips.
Run Blender 4.5: blender -b -t 2 --python-exit-code 1 --python scripts/prepare-sasha-reference.py
No reference pixels, external geometry or runtime procedural shaders.
"""
import bpy, math, random, json
from pathlib import Path
from mathutils import Vector, Quaternion
from math import sin, cos, pi
random.seed(2409)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
mats={}
def material(name,color,rough=.8,metal=0,emission=None):
 m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
 a=m.node_tree.nodes.new('ShaderNodeVertexColor');a.layer_name='Pigment';m.node_tree.links.new(a.outputs['Color'],p.inputs['Base Color'])
 if emission:p.inputs['Emission Color'].default_value=(*emission,1);p.inputs['Emission Strength'].default_value=2
 mats[name]=(m,color);return name
cloth=material('Scorched charcoal canvas',(.046,.048,.052),.94)
black=material('Rubber and glove leather',(.027,.029,.031),.76)
steel=material('Scratched gunmetal',(.13,.14,.15),.76,.5)
edge=material('Exposed steel edges',(.35,.34,.30),.48,.65)
skin=material('Ash stained skin',(.30,.22,.18),.83)
strap=material('Worn webbing',(.105,.105,.097),.96)
glass=material('Violet welding visor',(.026,.02,.06),.22,.45)
pink=material('Dusty rose robot',(.42,.16,.27),.65,.22)
enamel=material('Chipped heater enamel',(.38,.365,.33),.84,.20)
screen=material('Optical diagnostic display',(.025,.11,.19),.33,.15,(.015,.14,.32))
heat=material('Heater ceramic coils',(.47,.055,.008),.68,0,(1,.10,.008))
light=material('Arc and status LEDs',(.18,.35,.48),.28,0,(.14,.48,.8))
rigData=bpy.data.armatures.new('Sasha skeletal rig');rig=bpy.data.objects.new('Sasha_Rig',rigData);scene.collection.objects.link(rig);bpy.context.view_layer.objects.active=rig;rig.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
bones={}
def B(name,h,t,parent=None):
 b=rigData.edit_bones.new(name);b.head=h;b.tail=t
 if parent:b.parent=rigData.edit_bones[parent]
 bones[name]=(Vector(h),Vector(t))
B('Hips',(0,0,1.02),(0,0,1.24));B('Spine',(0,0,1.24),(0,0,1.54),'Hips');B('Chest',(0,0,1.54),(0,0,1.89),'Spine');B('Neck',(0,0,1.89),(0,0,2.02),'Chest');B('Head',(0,0,2.02),(0,0,2.28),'Neck')
for side,sg in [('Left',1),('Right',-1)]:
 B(side+' shoulder',(0,0,1.83),(sg*.38,0,1.83),'Chest');B(side+' arm',(sg*.38,0,1.83),(sg*.55,-.02,1.42),side+' shoulder');B(side+' elbow',(sg*.55,-.02,1.42),(sg*.65,-.07,1.02),side+' arm');B(side+' wrist',(sg*.65,-.07,1.02),(sg*.67,-.09,.85),side+' elbow')
 B(side+' leg',(sg*.18,0,1.08),(sg*.22,0,.60),'Hips');B(side+' knee',(sg*.22,0,.60),(sg*.23,0,.17),side+' leg');B(side+' ankle',(sg*.23,0,.17),(sg*.23,-.16,.07),side+' knee')
 B(side+' tool',(sg*.67,-.09,.88),(sg*.67,-.09,.68),side+' wrist')
B('Robot',( -.22,-.24,1.72),(-.22,-.24,1.9),'Chest')
bpy.ops.object.mode_set(mode='OBJECT')
objects=[]
def weights(p,names):
 if isinstance(names,str):return [(names,1)]
 ds=[]
 for n in names:
  a,b=bones[n];v=b-a;t=max(0,min(1,(p-a).dot(v)/v.length_squared));ds.append(((p-a-t*v).length,n))
 ds.sort();ds=ds[:2];w=[1/(d+.035)**5 for d,n in ds];return [(ds[i][1],a/sum(w)) for i,a in enumerate(w)]
def mesh(name,verts,faces,mat,bind):
 data=bpy.data.meshes.new(name);data.from_pydata(verts,[],faces);data.update();o=bpy.data.objects.new(name,data);scene.collection.objects.link(o);o.data.materials.append(mats[mat][0]);o.parent=rig
 # Pigment is true vertex color: no projected face, alpha cards or texture planes.
 groups={n:o.vertex_groups.new(name=n) for n in ([bind] if isinstance(bind,str) else bind)}
 for i,co in enumerate(verts):
  for b,w in weights(Vector(co),bind):groups[b].add([i],w,'REPLACE')
 ca=data.color_attributes.new(name='Pigment',type='BYTE_COLOR',domain='POINT');base=mats[mat][1]
 for i,v in enumerate(data.vertices):
  x,y,z=v.co;n=(sin(x*113+sin(z*47))*sin(z*87+y*113)+sin(y*251+x*157+z*67))*.12
  grime=.73+.19*sin(z*16+x*29)*sin(y*30+z*11)+n
  if mat==skin:grime+=.13*sin(x*52+z*39)
  ca.data[i].color=(*(max(.001,c*grime) for c in base),1)
 for p in data.polygons:p.use_smooth=True
 mod=o.modifiers.new('Anatomical skin','ARMATURE');mod.object=rig;objects.append(o);return o

def tube(name,points,radii,mat,bind,sides=16,noise=.04):
 pts=[Vector(p) for p in points];vs=[];fs=[]
 for j,p in enumerate(pts):
  axis=(pts[min(j+1,len(pts)-1)]-pts[max(0,j-1)]).normalized();u=axis.cross(Vector((0,1,0))).normalized()
  if u.length<.1:u=Vector((1,0,0))
  v=axis.cross(u).normalized();r=radii[j] if isinstance(radii,list) else radii;rx,ry=r if isinstance(r,tuple) else (r,r)
  for i in range(sides):
   a=i*2*pi/sides;rough=1+noise*sin(i*7.4+j*2.3)+noise*.4*cos(i*3+j*5);vs.append(p+(u*rx*cos(a)+v*ry*sin(a))*rough)
  if j:
   for i in range(sides):a=(j-1)*sides+i;b=(j-1)*sides+(i+1)%sides;fs.append((a,b,b+sides,a+sides))
 fs.extend([tuple(reversed(range(sides))),tuple((len(pts)-1)*sides+i for i in range(sides))]);return mesh(name,vs,fs,mat,bind)
def curve(name,pts,r,mat,bind,sides=10,steps=5):
 # Catmull-Rom tapered volume, not billboard strands.
 p=[Vector(a) for a in pts];out=[]
 for i in range(len(p)-1):
  a=p[max(0,i-1)];b=p[i];c=p[i+1];d=p[min(i+2,len(p)-1)]
  for k in range(steps):
   t=k/steps;out.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t))
 out.append(p[-1]);rr=[r*(.85+.15*sin(i/len(out)*pi)) for i in range(len(out))];return tube(name,out,rr,mat,bind,sides,.04)
def ell(name,c,r,mat,bind,seg=32,rings=20):
 vs=[];fs=[]
 for j in range(rings+1):
  ph=pi*j/rings
  for i in range(seg):
   a=2*pi*i/seg;dis=1+.008*sin(a*9+ph*17)+.004*cos(a*17-ph*11);vs.append((c[0]+r[0]*sin(ph)*cos(a)*dis,c[1]+r[1]*sin(ph)*sin(a)*dis,c[2]+r[2]*cos(ph)*dis))
 for j in range(rings):
  for i in range(seg):
   a=j*seg+i;b=j*seg+(i+1)%seg
   if name=='Cranium':
    cx,cy,cz=[sum(vs[k][axis] for k in [a,b,b+seg,a+seg])/4 for axis in range(3)]
    if cz<2.956 and cy<.035:continue
    if cy<.015 and any(((cx-(-.045+sg*.083))/.053)**2+((cz-3.035)/.040)**2<1 for sg in [-1,1]):continue
   if name=='Occipital lower skull' and sum(vs[k][1] for k in [a,b,b+seg,a+seg])/4<.075:continue
   fs.append((a,a+seg,b+seg,b))
 return mesh(name,vs,fs,mat,bind)
# Bevelled solid hardware, converted to the same skinned vertex-color pipeline.
def block(name,c,size,mat,bind,bevel=.012):
 bpy.ops.mesh.primitive_cube_add(size=1,location=c);o=bpy.context.object;o.scale=size;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 if bevel:
  m=o.modifiers.new('Machined edge','BEVEL');m.width=bevel;m.segments=2;bpy.ops.object.modifier_apply(modifier=m.name)
 verts=[o.matrix_world@v.co for v in o.data.vertices];faces=[tuple(p.vertices) for p in o.data.polygons];bpy.data.objects.remove(o,do_unlink=True);return mesh(name,verts,faces,mat,bind)
# Broad chest, trapezius, substantial sleeves; irregular longitudinal cloth folds.
tube('Continuous work jacket',[(0,0,z)for z in [1.02,1.12,1.27,1.46,1.66,1.80,1.87]],[(.25,.16),(.27,.17),(.25,.155),(.32,.185),(.39,.20),(.39,.17),(.21,.13)],cloth,['Hips','Spine','Chest'],48,.075)
ell('Collar neck',(0,0,1.95),(.135,.13,.16),black,['Neck','Head'],24,14)
for sg in [-1,1]:
 side='Left' if sg==1 else 'Right'
 ell('Trapezius',(sg*.22,.005,1.81),(.25,.16,.16),cloth,'Chest',28,18)
 tube('Heavy rolled sleeve',[(sg*.25,0,1.83),(sg*.36,0,1.81),(sg*.44,0,1.70),(sg*.51,-.005,1.57),(sg*.55,-.02,1.45)],[(.105,.11),(.175,.17),(.18,.18),(.155,.155),(.14,.14)],cloth,[side+' arm',side+' elbow'],32,.08)
 tube('Rolled cuff',[(sg*.54,-.02,1.50),(sg*.55,-.02,1.46),(sg*.56,-.025,1.42)],[.15,.16,.139],strap,side+' elbow',28,.07)
 tube('Muscular forearm',[(sg*.55,-.02,1.43),(sg*.59,-.035,1.33),(sg*.62,-.05,1.20),(sg*.65,-.07,1.04)],[.12,.135,.115,.072],skin,side+' elbow',36,.025)
 for j in range(3):curve('Forearm tendon',[(sg*(.54+j*.035),-.115,1.39),(sg*(.58+j*.026),-.155,1.26),(sg*(.63+j*.012),-.128,1.08)],.0045,skin,side+' elbow',8)
 tube('Glove cuff',[(sg*.65,-.07,1.09),(sg*.65,-.075,1.00)],[.091,.094],black,side+' wrist',24)
 ell('Leather glove',(sg*.67,-.085,.93),(.095,.09,.125),black,side+' wrist',24,16)
 for j in range(4):
  x=sg*(.61+j*.035);curve('Gripping finger',[(x,-.105,.96),(x,-.17,.92),(x,-.165,.855),(x,-.105,.855)],.021,black,side+' wrist',10)
  ell('Knuckle guard',(x,-.164,.956),(.024,.021,.027),steel,side+' wrist',12,8)
 curve('Thumb',[(sg*.59,-.065,.99),(sg*.58,-.14,.93),(sg*.615,-.165,.90)],.032,black,side+' wrist',12)
 tube('Cargo trouser leg',[(sg*.18,0,1.09),(sg*.20,0,.95),(sg*.21,0,.80),(sg*.22,0,.63),(sg*.23,.015,.48),(sg*.23,.01,.30),(sg*.23,0,.20)],[(.18,.19),(.18,.18),(.165,.16),(.16,.15),(.16,.15),(.145,.13),(.12,.105)],cloth,[side+' leg',side+' knee'],36,.1)
 # Curved folds crossing knees and cuffs; articulated patch pockets.
 for j,z in enumerate([.32,.40,.59,.69,.84]):
  curve('Fabric fold',[(sg*.23-.11,-.06,z+.02),(sg*.23,-.15,z),(sg*.23+.12,-.04,z-.025)],.009,strap,[side+' leg',side+' knee'],8)
 block('Cargo pocket',(sg*.345,-.02,.81),(.055,.20,.22),cloth,side+' leg')
 block('Knee reinforcement',(sg*.22,-.146,.59),(.22,.035,.19),strap,side+' knee',.025)
 ell('Boot leather',(sg*.23,-.09,.145),(.14,.255,.135),black,side+' ankle',28,16)
 block('Heavy tread sole',(sg*.23,-.085,.05),(.29,.48,.075),black,side+' ankle',.025)
 block('Steel toe',(sg*.23,-.235,.11),(.245,.13,.095),steel,side+' ankle',.035)
 for j in range(7):
  block('Sole tread',(sg*.23,-.29+j*.063,.018),(.295,.029,.025),strap,side+' ankle',.003)
 for j in range(6):curve('Crossed boot laces',[(sg*.23-.08,-.23+j*.024,.20-j*.003),(sg*.23+.08,-.215+j*.024,.21-j*.003)],.006,strap,side+' ankle',6)
 # Shoulder harness tracks front and back; no independent unbound accessories.
 curve('Harness strap',[(sg*.25,.16,1.15),(sg*.27,.18,1.64),(sg*.24,.04,1.89),(sg*.25,-.205,1.72),(sg*.24,-.205,1.25)],.033,strap,['Spine','Chest'],10)
 block('Harness buckle',(sg*.245,-.236,1.64),(.095,.03,.10),steel,'Chest',.008)
 block('Buckle opening',(sg*.245,-.255,1.64),(.054,.012,.063),black,'Chest',.004)
curve('Utility belt',[(-.25,-.06,1.1),(-.19,-.18,1.10),(0,-.19,1.10),(.19,-.18,1.10),(.25,-.06,1.10),(.20,.16,1.10),(0,.18,1.1),(-.25,.06,1.1)],.045,black,'Hips',12)
block('Belt lock',(0,-.22,1.10),(.13,.035,.075),steel,'Hips')
for j in range(5):
 x=-.30+j*.041;block('Tool pouch',(x,-.12,.96),(.039,.065,.24),strap,'Hips',.009);tube('Hand tool',[(x,-.15,.96),(x,-.15,1.18)],[.013,.013],steel,'Hips',8)
# True welding hood: wraparound shell, raised crown, recessed lens, vent slots.
ell('Head under balaclava',(0,0,2.10),(.155,.145,.215),black,'Head',32,22)
tube('Welding helmet shell',[(0,-.045,z)for z in [1.92,1.98,2.11,2.25,2.32]],[(.11,.125),(.17,.16),(.205,.18),(.185,.165),(.13,.11)],steel,'Head',40,.02)
block('Visor rim',(0,-.226,2.17),(.34,.055,.13),black,'Head',.018)
block('Optical violet lens',(0,-.257,2.175),(.276,.013,.082),glass,'Head',.007)
for sg in [-1,1]:
 ell('Helmet hinge',(sg*.20,-.015,2.15),(.026,.051,.053),edge,'Head',16,12)
 for z in [1.99,2.27]:ell('Mask rivet',(sg*.145,-.196,z),(.012,.013,.012),edge,'Head',12,8)
for j in range(7):block('Recessed mask vent',(-.09+j*.03,-.193,1.99),(.014,.025,.032),black,'Head',.003)
for j in range(13):
 x=random.uniform(-.14,.14);z=random.uniform(2.02,2.30)
 if abs(z-2.17)>.07:curve('Shield scrape',[(x,-.214,z),(x+.022,-.213,z+.021)],.0018,edge,'Head',5)
# Chest fusion splicer: latches, open fibre cradle, recessed LCD, controls.
block('Fusion splicer chassis',(.025,-.275,1.47),(.33,.16,.38),black,'Chest',.025)
block('Impact frame',(.025,-.367,1.48),(.295,.032,.31),steel,'Chest')
block('Display recess',(.025,-.388,1.50),(.245,.012,.185),black,'Chest',.005)
block('Diagnostic LCD',(.025,-.397,1.51),(.213,.006,.135),screen,'Chest',.003)
for j in range(5):block('LCD trace',(-.046,-.403,1.47+j*.022),(.11+(j%2)*.05,.002,.003),light,'Chest',0)
for j in range(4):ell('Splicer control',(-.065+j*.06,-.399,1.39),(.014,.009,.011),edge,'Chest',12,8)
for x in [-.115,.165]:
 block('Splicer corner guard',(x,-.34,1.48),(.037,.08,.38),black,'Chest')
 block('Fibre clamp',(x,-.29,1.685),(.05,.095,.043),steel,'Chest')
tube('Optical V groove',[(-.10,-.30,1.685),(.14,-.30,1.685)],[.012,.012],edge,'Chest',10)
curve('Orange fibre', [(-.13,-.31,1.69),(-.24,-.38,1.57),(-.19,-.36,1.30),(.18,-.34,1.23),(.20,-.28,1.67)],.004,strap,'Chest',7)
# Pink astronaut assistant, unmistakable volume and black spherical visor.
c=(-.22,-.29,1.82)
ell('Robot helmet',c,(.080,.061,.083),pink,'Robot',28,18)
ell('Robot dark visor',(-.22,-.344,1.827),(.059,.021,.056),glass,'Robot',24,16)
ell('Robot visor glint',(-.24,-.365,1.85),(.009,.003,.012),light,'Robot',10,8)
ell('Robot suit',(-.22,-.29,1.712),(.054,.045,.064),pink,'Robot',20,14)
block('Robot backpack',(-.22,-.252,1.73),(.075,.035,.11),black,'Robot')
for sg in [-1,1]:
 curve('Robot arm',[(-.22+sg*.05,-.28,1.74),(-.22+sg*.073,-.30,1.70),(-.22+sg*.067,-.32,1.68)],.019,pink,'Robot',10)
 ell('Robot boot',(-.22+sg*.031,-.315,1.65),(.025,.03,.026),pink,'Robot',16,10)
block('Robot chest panel',(-.22,-.335,1.72),(.041,.012,.035),steel,'Robot',.004)
# Right hand: cleaver/arc wand and insulated cable attached to the same tool bone.
curve('Welding handle',[(-.67,-.12,.94),(-.68,-.21,.80),(-.70,-.29,.66)],.035,black,'Right tool',14)
tube('Welding nozzle',[(-.70,-.29,.66),(-.71,-.38,.56)],[.029,.012],steel,'Right tool',16)
ell('Arc electrode',(-.71,-.385,.553),(.013,.013,.013),light,'Right tool',12,8)
curve('Coiled tool cable',[(-.64,-.07,.9),(-.83,.02,.65),(-.87,.08,.37),(-.69,.10,.30),(-.57,.12,.60),(-.58,.06,.91)],.012,black,'Right tool',10)
# Left hand: battered radiant heater with real front grille, ribs, coils, handle.
block('Heater rear case',(.77,-.045,.49),(.35,.18,.66),enamel,'Left tool',.025)
block('Heater dark cavity',(.77,-.145,.49),(.29,.035,.56),black,'Left tool')
for x in [.625,.915]:block('Heater frame',(x,-.16,.49),(.034,.028,.61),steel,'Left tool')
for z in [.185,.795]:block('Heater frame',(.77,-.16,z),(.30,.03,.025),steel,'Left tool')
for x in [.685,.77,.855]:
 tube('Radiant element',[(x,-.17,.23),(x,-.17,.75)],[.012,.012],heat,'Left tool',12)
 for j in range(23):
  z=.24+j*.021;curve('Coil turn',[(x-.018,-.177,z),(x,-.184,z+.004),(x+.018,-.177,z+.008)],.003,heat,'Left tool',6)
for j in range(19):tube('Horizontal safety grille',[(.62,-.202,.205+j*.032),(.92,-.202,.205+j*.032)],[.003,.003],steel,'Left tool',6)
for j in range(8):tube('Vertical safety grille',[(.64+j*.037,-.205,.20),(.64+j*.037,-.205,.78)],[.003,.003],steel,'Left tool',6)
curve('Heater carry handle',[(.62,-.045,.81),(.62,-.045,.91),(.81,-.045,.91),(.86,-.045,.81)],.019,black,'Left tool',12)
for j in range(4):block('Heater side vent',(.955,-.015,.3+j*.11),(.008,.095,.035),black,'Left tool',.004)
# Workwear seams, scorched patches and folds follow local deform bones.
for sg in [-1,1]:
 side='Left' if sg==1 else 'Right'
 curve('Jacket side seam',[(sg*.27,.03,1.13),(sg*.28,.09,1.36),(sg*.35,.08,1.65)],.007,strap,['Spine','Chest'],8)
 curve('Back shoulder seam',[(0,.17,1.77),(sg*.20,.175,1.79),(sg*.33,.12,1.79)],.007,strap,'Chest',8)
 curve('Sleeve sewn seam',[(sg*.32,-.105,1.86),(sg*.42,-.16,1.75),(sg*.51,-.14,1.56)],.006,strap,side+' arm',8)
 for j in range(8):
  z=1.19+j*.055;x=sg*(.16+.022*sin(j*1.7))
  curve('Jacket wrinkle',[(x,-.165,z),(x+sg*.055,-.172,z+.018),(x+sg*.073,-.135,z+.025)],.0045,strap,['Spine','Chest'],7)
 for j in range(15):
  z=.32+j*.042
  curve('Trouser stitching',[(sg*.33,-.035,z),(sg*.33,-.037,z+.018)],.0028,edge,[side+' leg',side+' knee'],5)
 for j in range(7):
  x=sg*.21+(j-3)*.017;z=.62+random.uniform(-.035,.035)
  curve('Abraded knee',[ (x,-.17,z),(x+.006,-.17,z+.045)],.0025,edge,side+' knee',5)
 # Overlapping fabric gathers hide the transition into the boot tongue.
 tube('Boot gaiter',[(sg*.23,0,.27),(sg*.23,0,.22)],[(.14,.125),(.135,.12)],cloth,side+' ankle',24,.045)
for j in range(21):
 x=.77+random.uniform(-.15,.15);z=random.choice([.19,.78])+random.uniform(-.018,.018)
 curve('Heater paint chip',[(x,-.18,z),(x+.01,-.181,z+.012)],.0025,edge,'Left tool',5)
# Reduce draw calls: one skinned mesh per material, rigid gear uses single-bone weights.
for key,(mat,_) in mats.items():
 obs=[o for o in scene.objects if o.type=='MESH' and o.data.materials[0]==mat]
 if not obs:continue
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.context.view_layer.objects.active=obs[0];bpy.ops.object.join();bpy.context.object.name='Sasha_'+key.replace(' ','_')
# Smooth the organic/workwear surface while retaining hard-edged equipment.
for o in list(scene.objects):
 if o.type=='MESH' and o.data.materials[0] in [mats[cloth][0],mats[skin][0]]:
  bpy.context.view_layer.objects.active=o
  m=o.modifiers.new('Tailored cloth smoothing','SUBSURF');m.levels=1;m.render_levels=1
  bpy.ops.object.modifier_apply(modifier=m.name)
def pose(name,axis,angle):
 b=rig.pose.bones[name];b.rotation_mode='QUATERNION';local=b.bone.matrix_local.to_quaternion().inverted()@Vector(axis);b.rotation_quaternion=Quaternion(local,angle)
scene.render.fps=30;rig.animation_data_create()
clips=[('Idle',120),('Walk',48),('Run',30),('Attack',36),('Stunned',90),('Weld',90),('Cool',60),('Revive',150),('Talk',120)]
for name,frames in clips:
 act=bpy.data.actions.new(name);act.use_fake_user=True;rig.animation_data.action=act
 for f in range(frames+1):
  scene.frame_set(f+1);t=f/frames*2*pi;q=f/frames
  for b in rig.pose.bones:b.rotation_mode='QUATERNION';b.rotation_quaternion=Quaternion();b.location=(0,0,0)
  breath=.017*sin(t);pose('Chest',(1,0,0),.045+breath);pose('Head',(0,0,1),.025*sin(t*2));pose('Robot',(0,1,0),.045*sin(t*2))
  stride=.38 if name=='Walk' else .62 if name=='Run' else 0
  for side,sg in [('Left',1),('Right',-1)]:
   ph=t+(0 if sg==1 else pi);g=sin(ph);lift=max(0,-g)
   pose(side+' leg',(1,0,0),g*stride);pose(side+' knee',(1,0,0),lift*stride*1.25);pose(side+' ankle',(1,0,0),-lift*stride*.55)
   pose(side+' arm',(1,0,0),-.035-g*stride*.26);pose(side+' elbow',(1,0,0),-.06-.06*(1+sin(ph)))
  if stride:pose('Chest',(0,0,1),.035*sin(t));pose('Head',(0,0,1),-.03*sin(t));pose('Spine',(1,0,0),.05 if name=='Walk' else .13)
  if name=='Attack':
   pulse=sin(pi*q)**2;pose('Chest',(0,0,1),-.28*pulse);pose('Right arm',(1,0,0),-1.1*pulse);pose('Right elbow',(1,0,0),-.45*pulse);pose('Head',(1,0,0),.14*pulse)
  if name=='Stunned':pose('Chest',(1,0,0),.25);pose('Head',(1,0,0),.31+.04*sin(t*13));pose('Right arm',(0,1,0),.09*sin(t*17));pose('Left arm',(0,1,0),-.06*sin(t*19))
  if name=='Weld':pose('Chest',(1,0,0),.16);pose('Head',(1,0,0),.30);pose('Right arm',(1,0,0),-.75);pose('Right elbow',(1,0,0),-.78+.06*sin(t*3));pose('Right wrist',(0,0,1),-.25)
  if name=='Cool':pose('Left arm',(1,0,0),-.80);pose('Left elbow',(1,0,0),-.25);pose('Left wrist',(0,0,1),.13);pose('Head',(0,0,1),-.12)
  if name=='Revive':
   # Bend from the waist while keeping equipment off the ground, hands reach toward the casualty.
   pose('Spine',(1,0,0),.30);pose('Chest',(1,0,0),.25);pose('Head',(1,0,0),.18);pose('Right arm',(1,0,0),-.65+.08*sin(t*2));pose('Right elbow',(1,0,0),-.75);pose('Left arm',(1,0,0),-.70);pose('Left elbow',(1,0,0),-.3)
  if name=='Talk':pose('Head',(0,0,1),.13*sin(t));pose('Head',(1,0,0),.04*sin(t*2));pose('Right elbow',(1,0,0),-.23-.12*sin(t*2))
  for b in rig.pose.bones:
   for ch in ['rotation_quaternion','location']:b.keyframe_insert(ch,frame=f+1,group=b.name)
rig.animation_data.action=bpy.data.actions['Idle'];scene.frame_start=1;scene.frame_end=121;scene.frame_set(1)
report={'source':'Authored geometry from user-supplied Sasha welding reference; no source image pixels or third-party meshes','bones':[b.name for b in rig.data.bones],'clips':[n for n,_ in clips],'materials':list(mats),'meshes':[o.name for o in scene.objects if o.type=='MESH'],'triangles':sum(len(p.vertices)-2 for o in scene.objects if o.type=='MESH' for p in o.data.polygons),'textures':0}
Path('docs/sasha-source-inventory.json').write_text(json.dumps(report,indent=2))
bpy.ops.object.select_all(action='SELECT');bpy.ops.export_scene.gltf(filepath=str(Path('public/models/horror/sasha-rigged.glb').resolve()),export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='ACTIONS',export_force_sampling=True,export_frame_range=False,export_cameras=False,export_lights=False)
Path('.art-staging/generated').mkdir(parents=True,exist_ok=True);bpy.ops.wm.save_as_mainfile(filepath=str(Path('.art-staging/generated/sasha-reference.blend').resolve()))
print('SASHA_EXPORTED',json.dumps(report))
