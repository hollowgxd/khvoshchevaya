import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
// Authored solid equipment for categories without a matching licensed donor.
// Recessed bowls, controls, trays and glass are actual geometry, never decals.
export function equipmentProp(view,parent,p){
 if(!['water','vending','printer','toilet','basin','rack','ups','console'].includes(p.kind))return false;
 const g=new THREE.Group();g.name='equipment-'+p.kind;g.position.set(p.x,0,p.z);g.rotation.y=p.rot||0;g.userData.skipLightmap=true;parent.add(g);
 const ivory=new THREE.MeshStandardMaterial({color:0xb3b5ad,roughness:.48}),dark=view.mat(0x202a2c,false,'plastic'),metal=view.mat(0x89969a,false,'metal'),rubber=view.mat(0x222625);
 const put=(geo,mat,x,y,z)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m);return m;};
 const box=(x,y,z,w,h,d,mat=ivory,r=.025)=>put(new RoundedBoxGeometry(w,h,d,3,Math.min(r,w/3,h/3,d/3)),mat,x,y,z);
 const cyl=(x,y,z,r,h,mat=metal)=>put(new THREE.CylinderGeometry(r,r,h,32),mat,x,y,z);
 const glass=new THREE.MeshStandardMaterial({color:0x93b7bc,roughness:.16,transparent:true,opacity:.26,depthWrite:false});
 if(['rack','ups','console'].includes(p.kind)){
  const short=p.kind==='console',height=short?1.16:2.58,width=short?1.40:1.16,depth=short?.67:.86;
  const steel=view.mat(0x465151,false,'metal'),face=new THREE.MeshStandardMaterial({color:0x303b3e,roughness:.52,metalness:.65});
  for(const x of [-width/2+.035,width/2-.035])for(const z of [-depth/2+.04,depth/2-.04])box(x,height/2,z,.065,height,.065,steel,.012);
  for(const y of [.055,height-.04])box(0,y,0,width,.08,depth,steel);
  for(const x of [-width/2+.04,width/2-.04])box(x,height/2,.05,.035,height-.14,depth-.12,face,.01);
  box(0,height/2,depth/2-.025,width-.1,height-.13,.035,dark);
  const count=short?3:8;
  for(let row=0;row<count;row++){
   const y=.24+row*.285;box(0,y,0,width-.16,.24,depth-.14,face,.012);
   box(0,y,-depth/2+.008,width-.11,.225,.045,dark,.008);
   for(const x of [-width/2+.09,width/2-.09]){box(x,y,-depth/2-.034,.025,.14,.035,metal,.008);}
   // Recessed vent channels and distinct paired Ethernet sockets.
   for(let j=0;j<13;j++)box(-width*.28+j*.025,y,-depth/2-.018,.009,.14,.010,metal,.002);
   for(let j=0;j<4;j++){const x=.10+j*.07;box(x,y,-depth/2-.025,.057,.053,.013,metal,.002);box(x,y,-depth/2-.034,.039,.033,.008,rubber,.001);}
   const led=new THREE.MeshStandardMaterial({color:row%3?0x4eaf76:0xb89948,emissive:row%3?0x226b3c:0x79500b,emissiveIntensity:.6});
   for(let j=0;j<2;j++)box(width/2-.18,y-.05+j*.055,-depth/2-.026,.012,.012,.009,led,.002);
  }
  if(short){box(0,1.25,.11,.65,.37,.10,dark);box(0,1.25,.052,.55,.28,.012,new THREE.MeshStandardMaterial({color:0x395e53,emissive:0x152f25,emissiveIntensity:.35}));}
 }
 if(p.kind==='water'){
  box(0,.58,0,.55,1.12,.54);box(0,.89,-.278,.40,.29,.032,dark);box(0,.67,-.28,.42,.055,.05,metal);
  for(const s of [-1,1]){const tap=cyl(s*.12,.88,-.29,.026,.11);tap.rotation.x=Math.PI/2;box(s*.12,.96,-.29,.045,.018,.05,new THREE.MeshStandardMaterial({color:s<0?0x426798:0x983e35}));}
  cyl(0,1.20,0,.075,.20,dark);cyl(0,1.49,0,.20,.48,glass);put(new THREE.SphereGeometry(.20,32,16),glass,0,1.73,0).scale.y=.30;
  for(let i=0;i<6;i++)put(new THREE.TorusGeometry(.202,.009,8,32),glass,0,1.30+i*.065,0).rotation.x=Math.PI/2;
  for(let i=0;i<12;i++)box(-.17+i*.031,.67,-.295,.012,.013,.032,dark);
 }
 if(p.kind==='printer'){
  box(0,.58,0,.81,1.10,.75);box(0,.45,-.383,.66,.035,.018,dark);box(0,.72,-.383,.66,.025,.018,dark);
  for(const y of [.36,.65])box(0,y,-.39,.20,.04,.03,metal);
  box(0,1.19,.05,.87,.16,.72);box(0,1.29,.10,.75,.055,.56,dark);box(0,1.34,.12,.73,.075,.51);
  box(.25,1.30,-.29,.23,.055,.16,dark);box(.25,1.33,-.29,.16,.012,.105,new THREE.MeshStandardMaterial({color:0x568b82,emissive:0x173c30,emissiveIntensity:.4}));
  box(-.06,.98,-.34,.56,.14,.04,dark);box(-.06,.92,-.40,.57,.03,.20);
  for(let i=0;i<5;i++)box(-.06,.942+i*.003,-.39,.44,.002,.18,ivory,.0005);
  for(let i=0;i<14;i++)box(.409,.28+i*.03,.12,.01,.009,.26,dark);
  for(const x of [-.32,.32])for(const z of [-.28,.28])cyl(x,.055,z,.045,.10,rubber);
 }
 if(p.kind==='vending'){
  box(0,1.13,0,1.27,2.26,.77,view.mat(0x485d58,false,'metal'));
  box(-.14,1.35,-.398,.83,1.28,.025,dark);
  for(let j=0;j<3;j++)for(let i=0;i<4;i++){
   cyl(-.44+i*.19,.91+j*.35,-.44,.055,.20,new THREE.MeshStandardMaterial({color:[0x8c3834,0xb1a063,0x597d61,0x526e8a][i],roughness:.45,metalness:.35}));
   cyl(-.44+i*.19,1.017+j*.35,-.44,.053,.01,metal);
  }
  box(-.14,1.35,-.515,.86,1.33,.015,glass,.003);
  for(let j=0;j<3;j++)box(-.14,.78+j*.35,-.46,.88,.03,.12,metal);
  box(.48,1.54,-.407,.16,.20,.02,dark);for(let i=0;i<6;i++)box(.45+i%2*.063,1.3-Math.floor(i/2)*.08,-.413,.045,.045,.02,metal);
  box(0,.40,-.405,.78,.23,.025,dark);box(0,.27,-.42,.82,.045,.10,metal);
 }
 if(p.kind==='toilet'||p.kind==='basin'){
  const toilet=p.kind==='toilet',cy=toilet?.48:.76;
  // Lathed cross-section includes outer lip and concave interior in one shell.
  const profile=[[.06,-.23],[.16,-.21],[.26,-.10],[.30,.02],[.29,.06],[.265,.055],[.235,-.02],[.15,-.13],[.06,-.15]].map(([r,y])=>new THREE.Vector2(r,y));
  const bowl=put(new THREE.LatheGeometry(profile,48),ivory,0,cy,-.04);bowl.scale.set(toilet?.94:1.28,1,toilet?1.18:.95);
  cyl(0,toilet?.16:.36,0,toilet?.14:.09,toilet?.29:.68,ivory);
  if(toilet){box(0,.70,.28,.57,.68,.18);box(0,1.05,.28,.60,.035,.21);cyl(.17,1.078,.28,.025,.014);const seat=put(new THREE.TorusGeometry(.272,.022,12,48),ivory,0,.55,-.04);seat.rotation.x=Math.PI/2;seat.scale.y=1.22;}
  else{cyl(.18,.96,.19,.022,.28);const spout=cyl(.18,1.08,.12,.02,.16);spout.rotation.x=Math.PI/2;cyl(0,.622,-.04,.04,.009,metal);}
 }
 return true;
}
