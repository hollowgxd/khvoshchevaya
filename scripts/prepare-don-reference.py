"""Author Don's volumetric reference-inspired mesh and rig; no image planes/maps.
Blender 4.5: blender -b --python-exit-code 1 --python scripts/prepare-don-reference.py
All geometry, vertex pigmentation and clips below are authored for this game.
"""
import bpy, math, random, json
from pathlib import Path
from mathutils import Vector, Quaternion
from math import sin, cos, pi
random.seed(1703)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
mats={}
def material(name,color,rough=.8,metal=0,emission=None):
 m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
 if emission:p.inputs['Emission Color'].default_value=(*emission,1);p.inputs['Emission Strength'].default_value=2.1
 else:
  a=m.node_tree.nodes.new('ShaderNodeVertexColor');a.layer_name='Pigment';m.node_tree.links.new(a.outputs['Color'],p.inputs['Base Color'])
 mats[name]=(m,color);return name
skin=material('Necrotic parchment',(.235,.20,.164),.83)
tendon=material('Exposed sinew',(.16,.085,.06),.68)
gums=material('Recessed gum tissue',(.115,.018,.015),.48)
void=material('Deep oral cavity',(.009,.003,.004),.93)
bone=material('Stained ivory',(.43,.345,.235),.6)
cloth=material('Charcoal rotten wool',(.047,.053,.048),.96)
shirt=material('Decomposed shirt',(.29,.275,.22),.97)
tie=material('Oxide silk tie',(.19,.048,.026),.85)
steel=material('Scored oxidized steel',(.20,.19,.155),.43,.78)
black=material('Cable rubber and boots',(.028,.03,.027),.76)
hair=material('Grey sparse hair',(.29,.29,.25),.95)
eye=material('Coal red eyes',(.17,.002,.001),.32,0,(.7,.009,.002))
rigData=bpy.data.armatures.new('Don anatomical rig');rig=bpy.data.objects.new('Don_Deform_Rig',rigData);scene.collection.objects.link(rig);bpy.context.view_layer.objects.active=rig;rig.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
bones={}
def B(name,h,t,parent=None):
 b=rigData.edit_bones.new(name);b.head=h;b.tail=t
 if parent:b.parent=rigData.edit_bones[parent]
 bones[name]=(Vector(h),Vector(t));return name
B('Hips',(0,0,1.43),(0,0,1.68));B('Spine',(0,0,1.68),(0,.02,2.03),'Hips');B('Chest',(0,.02,2.03),(0,.025,2.46),'Spine');B('Neck',(0,.025,2.46),(-.045,-.015,2.72),'Chest');B('Head',(-.045,-.015,2.72),(-.045,-.015,3.15),'Neck');B('Jaw',(-.045,.0,2.86),(-.045,-.12,2.63),'Head')
for side,sg in [('Left',1),('Right',-1)]:
 shoulder=(sg*.34,.025,2.43);elbow=(sg*.56,.0,1.91);wrist=(sg*.68,-.045,1.25)
 B(side+' shoulder',(0,.025,2.43),shoulder,'Chest');B(side+' arm',shoulder,elbow,side+' shoulder');B(side+' elbow',elbow,wrist,side+' arm');B(side+' wrist',wrist,(sg*.7,-.08,1.03),side+' elbow')
 for j in range(5):
  x=sg*(.60+j*.052);z=1.12 if j==0 else 1.02
  B(f'{side} digit {j}',(x,-.07,z),(x+sg*.022,-.13,z-.24),side+' wrist')
 B(side+' leg',(sg*.185,.0,1.48),(sg*.235,.025,.83),'Hips');B(side+' knee',(sg*.235,.025,.83),(sg*.25,.005,.20),side+' leg');B(side+' ankle',(sg*.25,.005,.20),(sg*.25,-.19,.08),side+' knee')
B('Tongue base',(-.045,-.173,2.738),(-.045,-.39,2.72),'Jaw')
B('Tongue mid',(-.045,-.39,2.72),(-.045,-.60,2.64),'Tongue base')
B('Tongue tip',(-.045,-.60,2.64),(-.045,-.78,2.56),'Tongue mid')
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
# Continuous gaunt torso, flesh creases and vertebrae.
tube('Gaunt torso',[(0,0,z) for z in [1.42,1.5,1.65,1.83,2.02,2.2,2.36,2.44]],[(.22,.13),(.25,.15),(.20,.125),(.21,.115),(.25,.15),(.33,.17),(.39,.16),(.27,.11)],skin,['Hips','Spine','Chest'],64,.025)
tube('Corded neck',[(0,0,2.4),(-.005,0,2.49),(-.04,-.015,2.62),(-.045,-.015,2.65)],[(.13,.11),(.115,.10),(.095,.085),(.11,.085)],skin,['Neck','Head'],40)
for s in [-1,1]:
 for i in range(6):curve('Exposed ribs',[(s*.025,-.113,2.31-i*.09),(s*.13,-.13,2.29-i*.09),(s*(.27-i*.016),-.045,2.24-i*.09)],.013,bone,'Chest',12)
 for i in range(4):curve('Neck tendons',[(s*(.055+i*.012),-.035,2.73),(s*.078,-.086,2.59),(s*(.065+i*.034),-.085,2.43)],.006,skin,['Neck','Chest'],10)
for i in range(10):ell('Vertebral process',(0,.12,1.7+i*.075),(.035,.028,.032),bone,['Spine','Chest'],16,10)
# Skull: a real cranium, sunken sockets, exposed nasal cartilage and cheek arches.
ell('Cranium',(-.045,.004,3.005),(.165,.14,.224),skin,'Head',64,40)
ell('Occipital lower skull',(-.045,.065,2.79),(.127,.084,.18),skin,'Head',40,26)
for s in [-1,1]:
 x=-.045+s*.083
 # Orbital cavity is cut from the skull, with an inward bowl and inset eye.
 vs=[];fs=[];rim=[]
 for j in range(17):
  r=j/16
  for i in range(40):
   a=i*2*pi/40;xx=x+.053*r*cos(a);zz=3.035+.040*r*sin(a)
   surface=.004-.14*math.sqrt(max(.01,1-((xx+.045)/.165)**2-((zz-3.005)/.224)**2))
   yy=surface+.048*(1-r*r);vs.append((xx,yy,zz))
   if j==16:rim.append((xx,yy,zz))
  if j:
   for i in range(40):a=(j-1)*40+i;b=(j-1)*40+(i+1)%40;fs.append((a,a+40,b+40,b))
 mesh('Recessed orbital bowl',vs,fs,void,'Head');curve('Orbital edge',rim+[rim[0]],.005,skin,'Head',8,2)
 ell('Burnt sclera',(x,-.092,3.032),(.017,.010,.013),tendon,'Head',24,16)
 ell('Smouldering pupil',(x,-.106,3.032),(.006,.004,.006),eye,'Head',24,16)
 curve('Brow ridge',[(x-s*.069,-.14,3.073),(x,-.159,3.088),(x+s*.052,-.103,3.062)],.014,skin,'Head',16,9)
 curve('Zygomatic arch',[(x+s*.058,-.044,3.027),(x+s*.067,-.119,2.987),(x+s*.03,-.186,2.949),(x+s*.054,-.153,2.872)],.017,skin,'Head',16,8)
 for k in range(5):curve('Shrivelled facial cord',[(x+s*.042,-.09,2.977-k*.014),(x+s*.071,-.11,2.90-k*.016),(x+s*.048,-.14,2.80-k*.022)],.0045,tendon,'Head',8)
curve('Broken nose bridge',[(-.045,-.117,3.084),(-.04,-.177,3.024),(-.049,-.213,2.98),(-.042,-.197,2.947)],.025,skin,'Head',18,9)
for s in [-1,1]:ell('Nasal cavity',(-.045+s*.018,-.207,2.956),(.012,.01,.019),void,'Head',20,14)
curve('Desiccated upper lip',[(-.174,-.16,2.901),(-.125,-.184,2.925),(-.045,-.209,2.93),(.035,-.184,2.925),(.084,-.16,2.901)],.013,skin,'Head',18,10)
# Huge hollow mouth; geometry forms a cavity instead of a face texture.
vs=[];fs=[]
for j in range(25):
 r=j/24
 for i in range(64):
  a=i*2*pi/64;vs.append((-.045+.144*r*cos(a),.055-.22*r*r,2.809+.135*r*sin(a)))
 if j:
  for i in range(64):a=(j-1)*64+i;b=(j-1)*64+(i+1)%64;fs.append((a,a+64,b+64,b))
mesh('Recessed open oral bowl',vs,fs,void,['Head','Jaw'])
curve('Mandible',[(-.19,-.045,2.877),(-.174,-.108,2.766),(-.11,-.167,2.678),(-.045,-.181,2.663),(.025,-.16,2.694),(.086,-.1,2.773),(.104,-.045,2.88)],.020,skin,'Jaw',20,8)
tube('Muscular tongue',[(-.045,-.173,2.738),(-.045,-.28,2.74),(-.045,-.39,2.72),(-.045,-.50,2.69),(-.045,-.60,2.64),(-.045,-.70,2.59),(-.045,-.78,2.56)],[(.046,.03),(.045,.028),(.039,.024),(.032,.020),(.025,.016),(.017,.012),(.002,.002)],gums,['Tongue base','Tongue mid','Tongue tip'],24,.04)
# Exactly three physically separated upper AND lower dental arches; 84 teeth.
for row in range(3):
 width=.13-row*.026;y=-.228+row*.036
 for upper in [True,False]:
  bind='Head' if upper else 'Jaw';pts=[]
  for i in range(29):
   u=(i/28*2-1);pts.append((-.045+width*u,y+.055*u*u,(2.899-.030*u*u) if upper else (2.723+.030*u*u)))
  curve(f'Gum row {row+1}',pts,.014 if row==0 else .010,gums,bind,12,2)
  for i in range(14):
   u=(i/13*2-1)*.97;x=-.045+width*u;z=(2.899-.03*u*u) if upper else (2.723+.03*u*u);yy=y+.055*u*u
   length=(.044+random.random()*.024)*(1-row*.17);sg=-1 if upper else 1
   tube(f'Teeth row {row+1}',[(x,yy,z),(x,yy-.009,z+sg*length*.32),(x+.006*sin(i*5),yy-.004,z+sg*length*.75),(x+.007*sin(i*5),yy+.009,z+sg*length)],[(.0085-row*.001,.011),(.009-row*.001,.010),(.005,.006),(.0008,.001)],bone,bind,12,.06)
for s in [-1,1]:
 curve('Jaw hinge tendons',[(-.045+s*.15,-.045,2.943),(-.045+s*.166,-.084,2.82),(-.045+s*.132,-.124,2.716)],.012,tendon,['Head','Jaw'],12,12)
# Shredded cheek fascia closes the unnatural gap between skull and mandible.
for s in [-1,1]:
 tube('Torn cheek fascia',[(-.045+s*.13,-.079,2.993),(-.045+s*.145,-.10,2.912),(-.045+s*.138,-.117,2.822),(-.045+s*.116,-.135,2.731)],[(.028,.018),(.024,.014),(.021,.012),(.016,.012)],skin,['Head','Jaw'],32,.12)
 for j in range(4):
  curve('Cheek scars',[(-.045+s*(.127+j*.006),-.107,2.97),(-.045+s*(.142+j*.004),-.128,2.864),(-.045+s*.12,-.147,2.765)],.0025,tendon,['Head','Jaw'],7,5)
# Forehead wrinkles and scars are ridges, avoiding face cards entirely.
for j in range(4):
 pts=[(-.15+i*.013,-.088-.021*sin(i*pi/16),3.12+j*.012+.003*sin(i*.9+j)) for i in range(17)];curve('Forehead furrow',pts,.0014,skin,'Head',7,2)
for i in range(55):
 a=random.uniform(-.15,pi+ .15);x=-.045+.15*cos(a);y=.10*sin(a);z=3.1+random.random()*.085
 curve('Individual grey hair',[(x*.8,y,z),(x+random.uniform(-.035,.035),y+.02,z+.03),(x*1.12,y+.03,z-.14),(x*1.16,y+.065,z-random.uniform(.25,.49))],random.uniform(.0007,.0015),hair,'Head',6,6)
# Limbs: shaped sections, long articulated fingers, real tapered metal talons.
for side,s in [('Left',1),('Right',-1)]:
 arm=side+' arm';fore=side+' elbow';wrist=side+' wrist';leg=side+' leg';knee=side+' knee';ankle=side+' ankle'
 tube('Upper arm',[(s*.34,0,2.43),(s*.39,0,2.33),(s*.47,.0,2.12),(s*.56,0,1.91)],[(.095,.103),(.105,.094),(.075,.075),(.063,.068)],skin,[arm,fore],40,.07)
 tube('Forearm',[(s*.56,0,1.94),(s*.6,-.01,1.77),(s*.65,-.03,1.49),(s*.68,-.045,1.25)],[(.065,.069),(.076,.073),(.044,.049),(.043,.039)],skin,[fore,wrist],40,.07)
 ell('Elbow bone',(s*.56,.033,1.94),(.07,.067,.07),bone,fore,28,18)
 ell('Emaciated palm',(s*.70,-.052,1.14),(.115,.039,.145),skin,wrist,40,28)
 for j in range(5):
  x=s*(.6+j*.052);z=1.12 if j==0 else 1.02;digit=f'{side} digit {j}';end=z-(.19+.045*sin(j*pi/4))
  curve('Finger phalanges',[(x,-.05,z),(x+s*.014,-.09,z-.085),(x+s*.024,-.13,end)],.018,skin,digit,14,6)
  for k in range(2):ell('Finger knuckle',(x+s*.012*k,-.08-k*.03,z-.05-k*.08),(.023,.023,.022),skin,digit,16,10)
  tube('Curved steel claw',[(x+s*.024,-.13,end),(x+s*.045,-.18,end-.072),(x+s*.047,-.21,end-.155),(x+s*.018,-.245,end-.211)],[(.021,.015),(.017,.010),(.009,.006),(.0008,.0008)],steel,digit,18,.04)
  curve('Hand extensor',[(s*.68,-.088,1.27),(x,-.092,1.14),(x,-.085,z)],.005,tendon,[wrist,digit],8,6)
 tube('Thigh',[(s*.185,0,1.49),(s*.19,0,1.32),(s*.216,.015,1.05),(s*.235,.025,.83)],[(.13,.12),(.13,.12),(.091,.08),(.074,.067)],skin,[leg,knee],44,.04)
 tube('Calf',[(s*.235,.025,.85),(s*.238,.05,.69),(s*.246,.025,.43),(s*.25,.005,.2)],[(.072,.07),(.08,.095),(.045,.055),(.038,.04)],skin,[knee,ankle],40,.06)
 ell('Patella',(s*.235,-.046,.84),(.069,.035,.08),bone,knee,28,18)
 ell('Worn leather boot',(s*.25,-.086,.116),(.098,.215,.101),black,ankle,48,24)
 tube('Boot upper',[(s*.25,0,.16),(s*.25,.01,.25),(s*.25,.01,.32)],[(.085,.081),(.065,.066),(.068,.065)],black,ankle,36,.04)
 ell('Metal edged sole',(s*.25,-.095,.041),(.102,.22,.027),steel,ankle,40,12)
 for j in range(6):curve('Boot lace',[(s*.25-.045,-.11+j*.02,.204+j*.013),(s*.25+.045,-.09+j*.02,.21+j*.013)],.004,hair,ankle,6,2)
 # Flesh cords and cable bundles travel along forearm / shin; bone-weighted.
 for j in range(6):
  x=s*(.53+j*.012)
  curve('Forearm tendons',[(x,-.05,1.97),(s*(.59+j*.01),-.07,1.7),(s*(.65+j*.008),-.072,1.29)],.0055,tendon,[fore,wrist],8,9)
  if s==1:curve('Exposed shin sinew',[(s*(.19+j*.015),-.042,.86),(s*(.20+j*.013),-.039,.51),(s*(.22+j*.01),-.018,.21)],.006,tendon,[knee,ankle],8,9)
 for j in range(5):
  pts=[]
  for k in range(17):
   t=k/16;a=t*pi*3.1+j*1.4;x=s*(.38+.29*t)+.08*cos(a);y=.085*sin(a);z=2.41-1.14*t;pts.append((x,y,z))
  curve('Spiralling arm cable',pts,.008 if j%2 else .006,black if j%2 else steel,[arm,fore,wrist],10,3)
 for z in [1.91,1.49,1.27]:
  t=(2.43-z)/1.18;x=s*(.34+.34*t);rr=.078 if z>1.6 else .059
  pts=[(x+rr*cos(a*2*pi/40),-.02+rr*sin(a*2*pi/40),z+.014*sin(a*pi/20)) for a in range(41)];curve('Steel restraint',pts,.012,steel,fore if z>1.3 else wrist,12,2)
  for a in [0,pi*.5,pi]:ell('Restraint rivet',(x+rr*cos(a),-.025+rr*sin(a),z),(.019,.015,.018),steel,fore if z>1.3 else wrist,14,10)
# Torn garments are curved thick shells with open missing panels / ragged hems.
def garment(name,levels,mat,bind,segments=72,front_gap=.0,holes=False):
 vs=[];fs=[];n=len(levels)
 for j,(x,y,z,rx,ry) in enumerate(levels):
  for i in range(segments+1):
   a=-pi/2+front_gap+(2*pi-2*front_gap)*i/segments
   edge=z==min(q[2] for q in levels);tear=(.042*sin(i*.53)+.019*sin(i*1.7)) if edge else 0
   fold=1+.034*cos(a*13+j*.6)+.019*sin(a*27-j*.5)
   vs.append((x+rx*cos(a)*fold,y+ry*sin(a)*fold,z+tear))
 for j in range(n-1):
  for i in range(segments):
   if holes and any(((i-segments*cx)/(segments*rx))**2+((j-n*cy)/(n*ry))**2 < 1+.17*sin(i*2+j*3) for cx,cy,rx,ry in [(.18,.24,.044,.16),(.69,.58,.057,.13),(.88,.31,.035,.09)]):continue
   a=j*(segments+1)+i;fs.append((a,a+1,a+segments+2,a+segments+1))
 o=mesh(name,vs,fs,mat,bind);bpy.context.view_layer.objects.active=o;mod=o.modifiers.new('Fabric thickness','SOLIDIFY');mod.thickness=.005;bpy.ops.object.modifier_apply(modifier=mod.name);return o
levels=[]
for j in range(25):
 t=j/24;z=1.23+t*1.22;rx=.29+.11*t-.025*sin(t*pi*1.3);ry=.176+.024*sin(t*pi);levels.append((0,.02,z,rx,ry))
levels.append((0,.02,2.48,.125,.115))
garment('Tattered suit jacket',levels,cloth,['Hips','Spine','Chest'],96,.38,True)
garment('Torn dirty shirt',[(0,0,1.52+j*.037,.235+j*.005,.17+.015*sin(j/24*pi)) for j in range(25)],shirt,['Hips','Spine','Chest'],72,.13,True)
for s in [-1,1]:
 side='Left' if s==1 else 'Right'
 # Tailored lapels: mesh thickness, split corners, not textures.
 pts=[(s*.09,-.13,2.46),(s*.265,-.163,2.32),(s*.20,-.215,2.19),(s*.255,-.209,2.12),(s*.09,-.21,1.97),(s*.045,-.18,2.32)]
 o=mesh('Frayed tailored lapel',pts,[(0,1,2,3,4,5)],cloth,'Chest');bpy.context.view_layer.objects.active=o;mod=o.modifiers.new('Lapel thickness','SOLIDIFY');mod.thickness=.018;bpy.ops.object.modifier_apply(modifier=mod.name)
 garment('Ripped sleeve',[(s*(.36+.19*j/18),0,2.4-.44*j/18,.115-.04*j/18,.116-.035*j/18) for j in range(19)],cloth,[side+' arm',side+' elbow'],52,0,True)
 end=.96 if s==1 else .32
 garment('Torn trousers',[(s*(.25-.065*j/28),.012,end+(1.54-end)*j/28,.092+.049*j/28,.09+.047*j/28) for j in range(29)],cloth,[side+' leg',side+' knee'],64,0,True)
 # Fraying follows the actual lower jacket hem.
 for i in range(20):
  a=random.uniform(-pi/2+.5,pi/2);x=s*.3*cos(a);y=.02+.18*sin(a);z=1.23+random.uniform(-.025,.035)
  curve('Loose jacket threads',[(x,y,z),(x+s*.008,y-.01,z-.035),(x+s*.006,y-.008,z-.08)],.0015,cloth,'Hips',6,3)
for j in range(4):ell('Jacket buttons',(.077,-.184,1.5+j*.12),(.014,.009,.014),steel,['Spine','Hips'],16,12)
curve('Tie knot',[(0,-.14,2.4),(0,-.174,2.35),(0,-.184,2.32)],.028,tie,'Chest',16,5)
# A wrinkled solid tie, not a rectangular picture.
pts=[(-.018,-.19,2.33),(.018,-.19,2.33),(.05,-.215,1.81),(.005,-.229,1.71),(-.045,-.222,1.81)]
o=mesh('Torn tie',pts,[(0,1,2,3,4)],tie,['Chest','Spine']);bpy.context.view_layer.objects.active=o;mod=o.modifiers.new('Silk thickness','SOLIDIFY');mod.thickness=.008;bpy.ops.object.modifier_apply(modifier=mod.name)
# Shoulder metal implant, fasteners and trailing wiring.
for i in range(8):
 a=i*2*pi/8;x=-.36+.09*cos(a);y=.03+.09*sin(a)
 curve('Shoulder cage',[(x,y,2.48),(x-.035,y+.015,2.40),(x-.055,y,2.31)],.014,steel,'Right arm',12,6)
ell('Shoulder warning ember',(-.37,-.102,2.42),(.014,.009,.014),eye,'Right arm',20,14)
for i in range(6):
 curve('Back cables',[(.25*cos(i),.17,2.43),(.30*cos(i),.25,2.28),(.24*cos(i+1),.23,1.91),(.18*cos(i+2),.18,1.59)],.006,black,['Chest','Spine'],8,10)
# Aggregate by semantic material/name family; retain semantic dental row meshes.
bpy.ops.object.select_all(action='DESELECT')
groups={}
for o in objects:
 if o.name not in bpy.data.objects:continue
 key=o.data.materials[0].name
 if o.name.startswith('Teeth row'):key=o.name.split('.')[0]
 if o.name.startswith('Gum row'):key=o.name.split('.')[0]
 groups.setdefault(key,[]).append(o)
for key,obs in groups.items():
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.context.view_layer.objects.active=obs[0];bpy.ops.object.join();bpy.context.object.name='Don_'+key.replace(' ','_')
# Compress the exposed neck to the reference's hunched, head-on-shoulder silhouette.
def hunch(z):return z-.14*max(0,min(1,(z-2.45)/.26))
for ob in scene.objects:
 if ob.type=='MESH':
  for v in ob.data.vertices:v.co.z=hunch(v.co.z)
bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);bpy.context.view_layer.objects.active=rig;bpy.ops.object.mode_set(mode='EDIT')
for b in rig.data.edit_bones:
 b.head.z=hunch(b.head.z);b.tail.z=hunch(b.tail.z)
bpy.ops.object.mode_set(mode='OBJECT')
# Convulsive FK: alternating planted steps, delayed elbows, involuntary neck snaps.
# Gait period 1.6s matches authoritative .8s footfall cues at both half cycles.
def pose(name,axis,angle):
 b=rig.pose.bones[name];b.rotation_mode='QUATERNION';local=b.bone.matrix_local.to_quaternion().inverted()@Vector(axis);b.rotation_quaternion=Quaternion(local,angle)
# Two-link analytic IK baked to ordinary FK tracks. Target palm/sole positions
# keep contact arcs controlled while the torso convulses above them.
def aim(name,point):
 bpy.context.view_layer.update()
 b=rig.pose.bones[name];base=(b.parent.matrix @ b.parent.bone.matrix_local.inverted() @ b.bone.matrix_local) if b.parent else b.bone.matrix_local
 q=base.to_quaternion();direction=Vector(point)-b.head
 if direction.length>1e-6:b.rotation_quaternion=q.inverted() @ (q @ Vector((0,1,0))).rotation_difference(direction.normalized()) @ q
 bpy.context.view_layer.update()
def limb(upper,lower,target,pole):
 bpy.context.view_layer.update();a=rig.pose.bones[upper].head.copy();target=Vector(target);delta=target-a
 l1=rig.data.bones[upper].length;l2=rig.data.bones[lower].length;d=max(.001,min(delta.length,l1+l2-.002));axis=delta.normalized()
 along=(l1*l1-l2*l2+d*d)/(2*d);bend=Vector(pole);bend=(bend-axis*bend.dot(axis)).normalized()
 joint=a+axis*along+bend*math.sqrt(max(0,l1*l1-along*along))
 aim(upper,joint);aim(lower,target)
scene.render.fps=30;rig.animation_data_create()
for name,frames,stride in [('Idle',120,0),('Walk',48,.43),('Chase',24,.41),('Attack',42,0)]:
 act=bpy.data.actions.new(name);act.use_fake_user=True;rig.animation_data.action=act
 for f in range(frames+1):
  scene.frame_set(f+1);t=f/frames*2*pi
  for b in rig.pose.bones:b.rotation_mode='QUATERNION';b.rotation_quaternion=Quaternion();b.location=(0,0,0);b.scale=(1,1,1)
  snap=sin(t*3+.2)*abs(sin(t*3+.2))**12;shiver=.016*sin(t*23)+.009*sin(t*37)
  pose('Spine',(0,1,0),.025*sin(t)+.022*snap);pose('Chest',(1,0,0),.10+.025*sin(t*2)+.04*snap)
  pose('Neck',(0,1,0),-.23+.045*sin(t*2)+.13*snap);pose('Head',(0,0,1),.065*sin(t)+.09*snap+shiver)
  pose('Jaw',(1,0,0),.015+.025*(1+sin(t*2))+.035*abs(snap))
  for side,s in [('Left',1),('Right',-1)]:
   phase=t+(0 if s==1 else pi);g=sin(phase)+.14*sin(phase*3);lift=max(0,-sin(phase))
   pose(side+' leg',(1,0,0),g*stride);pose(side+' knee',(1,0,0),lift*stride*1.4);pose(side+' ankle',(1,0,0),-lift*stride*.7)
   pose(side+' arm',(1,0,0),-.1-g*stride*.95+.22*snap*s)
   pose(side+' elbow',(1,0,0),-.20-.26*sin(phase-.8)-.28*max(0,s*snap))
   pose(side+' wrist',(0,1,0),s*(.10+.08*sin(phase*2)+shiver*2))
   for j in range(5):pose(f'{side} digit {j}',(1,0,0),.04+.055*sin(t*3+j*.8)+shiver*2)
  extension=1 if name=='Chase' else (.85 if name=='Attack' else .10)
  rig.pose.bones['Tongue base'].scale=(extension,extension,extension)
  pose('Tongue base',(0,0,1),.20*sin(t*2))
  pose('Tongue mid',(1,0,0),.25*sin(t*2-1))
  pose('Tongue tip',(0,0,1),.35*sin(t*3-1.8))
  if name=='Chase':
   # Hips crouch, chest pitches forward; hands and feet alternate planted/swing.
   rig.pose.bones['Hips'].location=rig.data.bones['Hips'].matrix_local.to_quaternion().inverted() @ Vector((0,0,-.49+.025*sin(t*2)))
   pose('Spine',(1,0,0),.48);pose('Chest',(1,0,0),.76+.035*snap)
   pose('Neck',(1,0,0),-.60);pose('Head',(1,0,0),-.37+.06*snap)
   pose('Jaw',(1,0,0),.40+.08*sin(t*2))
   for side,sg in [('Left',1),('Right',-1)]:
    phase=t+(0 if sg==1 else pi);swing=max(0,sin(phase));rear=max(0,-sin(phase))
    limb(side+' arm',side+' elbow',(sg*.48,-.98+.27*cos(phase),.29+.25*swing),(sg,.2,.25))
    aim(side+' wrist',rig.pose.bones[side+' wrist'].head + Vector((0,-.22,.045+.04*swing)))
    limb(side+' leg',side+' knee',(sg*.30,.27-.24*cos(phase),.20+.19*rear),(sg*.25,1,0))
    aim(side+' ankle',rig.pose.bones[side+' ankle'].head + Vector((0,-.195,-.12)))
  if name=='Attack':
   # Asymmetric reach / freeze / recoil, not an evenly looping windmill.
   q=f/frames;p=sin(pi*q)**2
   pose('Chest',(1,0,0),.1+.30*p);pose('Head',(0,1,0),-.1+.18*snap);pose('Jaw',(1,0,0),.09+.64*p)
   pose('Left arm',(1,0,0),-1.2*p);pose('Right arm',(1,0,0),-.91*p);pose('Left elbow',(1,0,0),-.30*p);pose('Right elbow',(1,0,0),-.43*p)
  for b in rig.pose.bones:
   for channel in ['rotation_quaternion','location','scale']:b.keyframe_insert(channel,frame=f+1,group=b.name)
rig.animation_data.action=bpy.data.actions['Idle'];scene.frame_start=1;scene.frame_end=121;scene.frame_set(1)
# Actions retain original bind mesh. Rest bounds used by runtime uniformly.
report={'source':'Authored volumetric anatomy from user visual reference; no external face images','bones':[b.name for b in rig.data.bones],'actions':[{'name':a.name,'range':list(a.frame_range)} for a in bpy.data.actions],'meshes':[o.name for o in scene.objects if o.type=='MESH'],'teeth':84,'dentalRows':3,'bitmapTextures':0}
Path('docs/don-source-inventory.json').write_text(json.dumps(report,indent=2))
bpy.ops.object.select_all(action='SELECT');out=Path('public/models/horror/don-rigged.glb');bpy.ops.export_scene.gltf(filepath=str(out.resolve()),export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='ACTIONS',export_force_sampling=True,export_frame_range=False,export_cameras=False,export_lights=False)
# Save the editable mesh/rig, not only an opaque exported derivative.
Path('.art-staging/generated').mkdir(parents=True,exist_ok=True);bpy.ops.wm.save_as_mainfile(filepath=str(Path('.art-staging/generated/don-reference.blend').resolve()))
print('DON_REFERENCE_EXPORTED',json.dumps(report))
