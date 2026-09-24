import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {fittedAsset} from './horror-assets.js';
const kinds=new Set(['pallet','palletjack','towerstack','machine','microscope','packing','accountdesk','devdesk','meeting','merch','whiteboard','camera','softbox','backdrop','television']);
export function functionalProp(view,parent,p){
 if(!kinds.has(p.kind))return false;
 const g=new THREE.Group();g.name='equipment-'+p.kind;g.userData.skipLightmap=true;g.position.set(p.x,0,p.z);g.rotation.y=p.rot||0;parent.add(g);
 const steel=view.mat(0x656964,false,'metal'),black=view.mat(0x242725,false,'plastic'),wood=view.mat(0x8d806a,false,'wood'),ivory=view.mat(0xb2b0a4,false,'plastic'),paper=view.mat(0xbdb6a0),blue=view.mat(0x566366,false,'metal');
 const put=(geo,mat,x,y,z)=>{const m=new THREE.Mesh(geo.index?geo.toNonIndexed():geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;m.userData.box=true;g.add(m);return m;};
 const b=(x,y,z,w,h,d,mat=steel)=>put(new RoundedBoxGeometry(w,h,d,2,Math.min(.015,w/4,h/4,d/4)),mat,x,y,z);
 const rod=(a,c,r=.02,mat=steel)=>{a=new THREE.Vector3(...a);c=new THREE.Vector3(...c);const m=put(new THREE.CylinderGeometry(r,r,a.distanceTo(c),12),mat,...a.clone().add(c).multiplyScalar(.5).toArray());m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),c.sub(a).normalize());return m;};
 const asset=(name,size,x=0,y=0,z=0,yaw=0)=>{const task=fittedAsset('ph-'+name,size,yaw,{preserveMaterials:true}).then(a=>{a.root.position.set(x,y,z);g.add(a.root);}).catch(e=>{g.userData.assetError=String(e);throw e;});view.assetTasks.push(task);};
 const sign=(txt,x,y,z,w=.5,h=.12)=>{const m=view.text(txt,w,h,'#b8b5a5','#262a26');m.position.set(x,y,z);m.rotation.y=Math.PI;g.add(m);};
 const tower=(x,y,z)=>{b(x,y+.28,z,.24,.56,.48,black);b(x,y+.28,z-.245,.22,.52,.02,steel);for(let j=0;j<11;j++)b(x,y+.12+j*.014,z-.26,.17,.006,.008,black);b(x,y+.40,z-.26,.16,.016,.01,black);b(x+.07,y+.47,z-.265,.018,.018,.01,ivory);};
 const table=(w=1.7,d=.85)=>{b(0,.81,0,w,.065,d,wood);for(const x of [-w/2+.12,w/2-.12])for(const z of [-d/2+.10,d/2-.10])rod([x,.05,z],[x,.78,z],.035);rod([-w/2+.12,.35,d/2-.1],[w/2-.12,.35,d/2-.1],.025);};
 const screen=(x,z,angle=0)=>{const root=new THREE.Group();root.position.set(x,0,z);root.rotation.y=angle;g.add(root);const before=g.children.length;b(x,1.17,z,.59,.37,.045,black);const panel=b(x,1.17,z-.026,.54,.32,.009,new THREE.MeshStandardMaterial({color:0x30423d,roughness:.4,emissive:0x111d19,emissiveIntensity:.4}));b(x,.95,z,.045,.23,.04,steel);b(x,.865,z,.24,.018,.16,black);for(const ob of [...g.children].slice(before))root.attach(ob);root.position.set(x,0,z);};
 if(['accountdesk','devdesk','microscope','packing'].includes(p.kind)){
  asset('metal_office_desk',[1.7,.845,.85],0,0,0,Math.PI);asset('SchoolChair_01',[.60,1.1,.57],0,0,-.86);
  if(p.kind==='microscope'){asset('industrial_microscope',[.48,.62,.45],.15,.85,.03,Math.PI);b(-.53,.872,0,.37,.02,.28,blue);}
  else if(p.kind==='packing'){asset('cardboard_box_01',[.55,.42,.42],-.35,.85,.02);b(.4,.865,.0,.35,.02,.30,paper);put(new THREE.TorusGeometry(.065,.016,10,24),wood,.47,.90,-.18).rotation.x=Math.PI/2;}
  else{
   if(p.kind==='devdesk'){screen(-.34,.19);screen(.34,.19);tower(.60,0,.08);}
   else{asset('classic_laptop',[.52,.33,.36],.22,.85,.10,Math.PI);for(let i=0;i<5;i++)b(-.44,.863+i*.012,.1,.30,.011,.35,paper);}
   b(0,.867,-.20,.52,.024,.17,black);for(let row=0;row<3;row++)for(let i=0;i<13;i++)b(-.23+i*.038,.882,-.25+row*.048,.027,.005,.026,ivory);
   b(.37,.87,-.2,.065,.04,.1,black);put(new THREE.CylinderGeometry(.05,.045,.11,20),ivory,-.65,.905,-.16);
  }
 }
 if(p.kind==='pallet'){
  for(const x of [-.47,0,.47]){b(x,.11,0,.16,.17,1.05,wood);b(x,.025,0,.19,.05,1.12,wood);}
  for(let i=0;i<6;i++)b(0,.215,-.49+i*.195,1.30,.05,.15,wood);
  for(let i=0;i<3;i++)asset('cardboard_box_01',[.54,.46,.45],i===2?-.03:(i-.5)*.59,.245+(i===2?.46:0),i===2?.06:0,i===2?.15:0);
  sign('ХВОЩ / КОМПЛЕКТУЮЩИЕ',0,.48,-.232,.46,.1);
 }
 if(p.kind==='palletjack'){
  const ochre=view.mat(0x94833d,false,'metal');for(const x of [-.25,.25]){b(x,.12,-.18,.18,.14,1.3,ochre);for(const z of [-.72,.3]){const m=put(new THREE.CylinderGeometry(.08,.08,.13,16),black,x,.085,z);m.rotation.z=Math.PI/2;}}
  b(0,.24,.45,.70,.32,.33,ochre);rod([0,.35,.5],[0,1.18,.80],.04);rod([-.25,1.3,.86],[.25,1.3,.86],.035,black);rod([-.25,1.3,.86],[0,1.03,.73]);rod([.25,1.3,.86],[0,1.03,.73]);
 }
 if(p.kind==='towerstack'){for(const x of [-.3,.05,.4])tower(x,0,0);tower(-.3,.56,0);}
 if(p.kind==='machine'){asset('drill_press_01',[1.1,2.1,.95],0,0,0,Math.PI);b(.49,.8,-.42,.12,.2,.09,blue);}
 if(p.kind==='meeting'){
  table(1.65,4.5);for(const side of [-1,1])for(const z of [-1.45,0,1.45])asset('SchoolChair_01',[.60,1.1,.57],side*1.15,0,z,side*Math.PI/2);
  for(const z of [-1.4,0,1.4]){b(.2,.853,z,.30,.012,.38,paper);put(new THREE.CylinderGeometry(.045,.04,.1,16),ivory,-.30,.90,z);}
 }
 if(p.kind==='merch'){
  for(const x of [-.65,.65])rod([x,.06,0],[x,2,0],.03);rod([-.65,1.92,0],[.65,1.92,0],.035);
  for(let i=0;i<5;i++){const x=-.48+i*.24,cloth=view.mat([0x4c5550,0x817e72,0x45494d][i%3]);b(x,1.32,0,.18,.59,.20,cloth);rod([x-.1,1.70,0],[x,1.81,0],.009);rod([x,1.81,0],[x+.1,1.70,0],.009);}
  b(0,.38,0,1.4,.05,.55,wood);for(let i=0;i<4;i++)put(new THREE.CylinderGeometry(.055,.05,.12,16),ivory,-.47+i*.30,.465,-.1);sign('ХВОЩ / КОЛЛЕГАМ',0,2.05,-.02,1.05,.18);
 }
 if(p.kind==='whiteboard'){
  b(0,1.45,0,1.8,1.12,.06,steel);b(0,1.45,-.035,1.72,1.04,.015,ivory);for(const x of [-.70,.70]){rod([x,.05,0],[x,1.9,0]);rod([x,.06,-.3],[x,.06,.3]);}
  for(let i=0;i<7;i++)b(-.48+i*.12,1.35+(i%3)*.10,-.048,.085,.007,.004,black);
 }
 if(p.kind==='camera'||p.kind==='softbox'){
  const y=p.kind==='camera'?1.45:2.15;rod([0,.15,0],[0,y,0],.025);for(let i=0;i<3;i++){const a=i*Math.PI*2/3;rod([0,.7,0],[Math.cos(a)*.42,.04,Math.sin(a)*.42],.022);}
  if(p.kind==='camera')asset('Camera_01',[.28,.22,.24],0,y,-.03,Math.PI);
  else{b(0,y,0,.72,.62,.12,black);b(0,y,-.067,.65,.55,.01,paper);rod([0,y,.12],[.15,y-.4,.12],.012);}
 }
 if(p.kind==='backdrop'){
  for(const x of [-1.35,1.35]){rod([x,.05,0],[x,2.8,0],.027);rod([x,.06,-.4],[x,.06,.4],.025);}
  rod([-1.35,2.72,0],[1.35,2.72,0],.03);const mat=view.mat(0x8c887e,false,'wall');
  b(0,1.6,.04,2.45,2.25,.025,mat);b(0,.025,-.6,2.45,.018,1.3,mat);
 }
 if(p.kind==='television'){asset('television_02',[.8,.66,.54],0,.42,0,Math.PI);b(0,.21,0,.9,.4,.6,wood);}
 view.mergeStatic(g);g.userData.ready=true;return true;
}
