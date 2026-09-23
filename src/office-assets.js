import * as THREE from 'three';
import {fittedAsset} from './horror-assets.js';
const asset=(name,size,x=0,y=0,z=0,yaw=0)=>({name:'ph-'+name,size,x,y,z,yaw});
const desk=()=>asset('metal_office_desk',[1.7,.845,.85],0,0,0,Math.PI);
const chair=(z=0)=>asset('SchoolChair_01',[.60,1.10,.57],0,0,z,0);
const computer=()=>asset('classic_laptop',[.55,.36,.39],.25,.85,.06,Math.PI);
export function officeSpecs(kind,p={}){
 const desks=['desk','reception','table','tools','workbench'];
 if(desks.includes(kind)){const top=desk();if(kind==='reception')top.size[0]=2.2;return [top,chair(-.84),...(kind==='table'?[]:kind==='workbench'?[asset('television_02',[.58,.46,.40],.25,.85,.04,Math.PI)]:[computer()])];}
 if(kind==='crate')return [asset('wooden_crate_01',[.98,.98,.98])];
 if(kind==='panel')return [asset('power_box_01',[1.16,2.52,.86])];
 if(kind==='chair')return [chair()];
 if(kind==='shelf')return [asset('worn_metal_rack',[1.16,2.55,.86])];
 if(['cabinet','locker'].includes(kind))return [asset('drawer_cabinet',[kind==='locker'?1.4:1.16,kind==='locker'?2.2:2.58,kind==='locker'?.56:.86])];
 if(kind==='sofa')return [asset('sofa_03',[1.88,1.20,.80])];
 if(kind==='bench')return [asset('painted_wooden_bench',[1.52,1.15,.56])];
 if(kind==='plant')return [asset('potted_plant_01',[.78,1.78,.76])];
 if(kind==='trolley')return [asset('portable_welding_cart',[1.08,1.25,.63])];
 return null;
}
export function installOfficeProp(view,parent,p,fallback,specs){
 const root=new THREE.Group();root.name='office-'+p.kind;root.position.set(p.x,0,p.z);root.rotation.y=p.rot||0;root.userData.skipLightmap=true;parent.add(root);
 const task=Promise.all(specs.map(async spec=>{
  const model=await fittedAsset(spec.name,spec.size,spec.yaw,{preserveMaterials:true});model.root.position.set(spec.x,spec.y,spec.z);return model.root;
 })).then(models=>{root.add(...models);root.userData.ready=true;fallback.visible=false;}).catch(error=>{root.userData.assetError=String(error);console.error('Office model failed',p.kind,error);});
 view.assetTasks.push(task);return root;
}
