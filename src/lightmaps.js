import * as THREE from 'three';

export const LIGHTMAP_SIZE=2048;
export const LIGHTMAP_INTENSITY=4;
const DENSITY=8, GUTTER=3;

// Every box face gets its own chart. Keep the existing UVs for signs/posters.
// Layout is deterministic: the same procedural geometry reproduces the bake UVs.
export function prepareLightmap(group,excluded){
 const meshes=[],charts=[];group.updateMatrixWorld(true);
 group.traverse(mesh=>{
  if(!mesh.isMesh||mesh.material.transparent||mesh.material.emissive?.getHex()||!mesh.material.isMeshStandardMaterial)return;
  for(let node=mesh;node&&node!==group;node=node.parent)if(excluded.has(node)||node.userData.skipLightmap)return;
  const geometry=mesh.geometry.clone(),position=geometry.attributes.position;
  if(position.count%4!==0){geometry.dispose();return;}
  mesh.geometry=geometry;const uv=new THREE.BufferAttribute(new Float32Array(position.count*2),2);geometry.setAttribute('uv1',uv);
  const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
  for(let i=0;i<position.count;i+=4){
   a.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);b.fromBufferAttribute(position,i+1).applyMatrix4(mesh.matrixWorld);c.fromBufferAttribute(position,i+2).applyMatrix4(mesh.matrixWorld);
   charts.push({uv,i,w:Math.max(2,Math.ceil(a.distanceTo(b)*DENSITY)),h:Math.max(2,Math.ceil(a.distanceTo(c)*DENSITY))});
  }
  meshes.push(mesh);
 });
 charts.sort((a,b)=>b.h-a.h||b.w-a.w);
 let x=0,y=0,row=0;
 for(const chart of charts){
  const {uv,i,w,h}=chart,width=w+GUTTER*2,height=h+GUTTER*2;
  if(x+width>LIGHTMAP_SIZE){x=0;y+=row;row=0;}
  if(y+height>LIGHTMAP_SIZE)throw new Error('Lightmap atlas overflow; reduce texel density or increase atlas size.');
  const left=(x+GUTTER+.5)/LIGHTMAP_SIZE,right=(x+GUTTER+w-.5)/LIGHTMAP_SIZE,bottom=(y+GUTTER+.5)/LIGHTMAP_SIZE,top=(y+GUTTER+h-.5)/LIGHTMAP_SIZE;
  uv.setXY(i,left,top);uv.setXY(i+1,right,top);uv.setXY(i+2,left,bottom);uv.setXY(i+3,right,bottom);
  Object.assign(chart,{x:x+GUTTER,y:y+GUTTER});x+=width;row=Math.max(row,height);
 }
 return {meshes,charts,height:y+row};
}

export function attachLightmap(layout,texture){
 texture.channel=1;texture.colorSpace=THREE.LinearSRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;
 const materials=new Map();
 for(const mesh of layout.meshes){
  let material=materials.get(mesh.material);
  if(!material){material=mesh.material.clone();material.onBeforeCompile=mesh.material.onBeforeCompile;material.customProgramCacheKey=mesh.material.customProgramCacheKey;material.lightMap=texture;material.lightMapIntensity=LIGHTMAP_INTENSITY;materials.set(mesh.material,material);}
  mesh.material=material;
 }
 return [...materials.values()];
}

// Development-only GPU bake. Lambert's output is converted back to irradiance,
// independent of surface color, exposure and the player's flashlight.
export async function bakeLightmap(renderer,layout,lamps){
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(70,1,.05,100);
 camera.position.set(30,20,60);camera.lookAt(30,0,24);
 const material=new THREE.MeshLambertMaterial({color:0xffffff,side:THREE.DoubleSide,depthTest:false,depthWrite:false});
 material.shadowSide=THREE.FrontSide;
 material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec2 bakeUv;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\ngl_Position = vec4(bakeUv * 2.0 - 1.0, 0.0, 1.0);');
  // UV chart winding is unrelated to physical front/back facing.
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`outgoingLight *= ${Math.PI/LIGHTMAP_INTENSITY};\n#include <opaque_fragment>`);
 };
 const geometries=[];
 for(const source of layout.meshes){
  const geo=source.geometry.clone();geo.setAttribute('bakeUv',geo.attributes.uv1);geometries.push(geo);
  const mesh=new THREE.Mesh(geo,material);mesh.matrix.copy(source.matrixWorld);mesh.matrixAutoUpdate=false;mesh.frustumCulled=false;mesh.castShadow=source.castShadow;mesh.receiveShadow=true;scene.add(mesh);
 }
 for(const lamp of lamps){
  const light=new THREE.SpotLight(lamp.color,lamp.intensity,12,1.15,.65,2);
  light.position.copy(lamp.position);light.target.position.copy(lamp.position).add(new THREE.Vector3(0,-1,0));light.castShadow=true;
  light.shadow.mapSize.set(1024,1024);light.shadow.camera.near=.03;light.shadow.bias=-.0001;light.shadow.normalBias=.015;
  scene.add(light,light.target);
 }
 const target=new THREE.WebGLRenderTarget(LIGHTMAP_SIZE,LIGHTMAP_SIZE,{depthBuffer:false});target.texture.colorSpace=THREE.LinearSRGBColorSpace;
 const oldTarget=renderer.getRenderTarget(),oldTone=renderer.toneMapping,oldColor=renderer.getClearColor(new THREE.Color()),oldAlpha=renderer.getClearAlpha();
 const pixels=new Uint8Array(LIGHTMAP_SIZE*LIGHTMAP_SIZE*4);
 try{
  renderer.toneMapping=THREE.NoToneMapping;renderer.setClearColor(0x000000,1);renderer.setRenderTarget(target);renderer.render(scene,camera);
  await renderer.readRenderTargetPixelsAsync(target,0,0,LIGHTMAP_SIZE,LIGHTMAP_SIZE,pixels);
 }finally{
  renderer.setRenderTarget(oldTarget);renderer.toneMapping=oldTone;renderer.setClearColor(oldColor,oldAlpha);target.dispose();material.dispose();geometries.forEach(g=>g.dispose());scene.traverse(o=>o.shadow?.map?.dispose());
 }
 // Extend chart edge texels into a gutter to prevent dark seams with bilinear filtering.
 for(const {x,y,w,h} of layout.charts)for(let dy=-GUTTER;dy<h+GUTTER;dy++)for(let dx=-GUTTER;dx<w+GUTTER;dx++){
  if(dx>=0&&dx<w&&dy>=0&&dy<h)continue;
  const source=((y+Math.max(0,Math.min(h-1,dy)))*LIGHTMAP_SIZE+x+Math.max(0,Math.min(w-1,dx)))*4;
  const dest=((y+dy)*LIGHTMAP_SIZE+x+dx)*4;pixels.copyWithin(dest,source,source+4);
 }
 const canvas=document.createElement('canvas');canvas.width=canvas.height=LIGHTMAP_SIZE;const ctx=canvas.getContext('2d'),data=ctx.createImageData(LIGHTMAP_SIZE,LIGHTMAP_SIZE);
 for(let y=0;y<LIGHTMAP_SIZE;y++)data.data.set(pixels.subarray(y*LIGHTMAP_SIZE*4,(y+1)*LIGHTMAP_SIZE*4),(LIGHTMAP_SIZE-y-1)*LIGHTMAP_SIZE*4);
 ctx.putImageData(data,0,0);return canvas.toDataURL('image/png');
}
