import * as THREE from 'three';

// Tileable, deterministic material detail. Color, roughness and height share
// the same marks so scratches respond to a moving flashlight.
const SIZE=512;
const settings={
 concrete:{tile:2.2,roughness:.96,metalness:0,bump:.004},
 asphalt:{tile:3,roughness:.95,metalness:0,bump:.004},
 floor:{tile:5.5,roughness:.94,metalness:0,bump:.009},
 wall:{tile:3,roughness:.97,metalness:0,bump:.006},
 ceiling:{tile:1.2,roughness:1,metalness:0,bump:.008},
 metal:{tile:1.4,roughness:.62,metalness:.35,bump:.003},
 wood:{tile:1.5,roughness:.8,metalness:0,bump:.002},
 plastic:{tile:1,roughness:.78,metalness:0,bump:.002}
};
function random(seed){return()=>{seed=Math.imul(seed^seed>>>15,1|seed);seed^=seed+Math.imul(seed^seed>>>7,61|seed);return ((seed^seed>>>14)>>>0)/4294967296;};}
function noiseGrid(n,rand){return {n,data:Float32Array.from({length:n*n},rand)};}
function noise(grid,u,v){
 const {n,data}=grid,x=u*n,y=v*n,ix=Math.floor(x),iy=Math.floor(y),a=x-ix,b=y-iy,s=a*a*(3-2*a),t=b*b*(3-2*b);
 const at=(dx,dy)=>data[((iy+dy)%n)*n+(ix+dx)%n];return (at(0,0)*(1-s)+at(1,0)*s)*(1-t)+(at(0,1)*(1-s)+at(1,1)*s)*t;
}
// Blend three independently offset samples on a triangular lattice. No repeated
// patch boundary, and identical sampling for color, roughness and height.
const variationShader=`
vec2 surfaceHash(vec2 p) { return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
float surfaceWeather(vec2 uv) {
 vec2 p=uv*.17,i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
 return mix(mix(surfaceHash(i).x,surfaceHash(i+vec2(1,0)).x,f.x),mix(surfaceHash(i+vec2(0,1)).x,surfaceHash(i+vec2(1,1)).x,f.x),f.y);
}
vec4 ceilingSample(sampler2D tex,vec2 uv) {
 vec2 seed=surfaceHash(floor(uv)),f=fract(uv),dx=dFdx(uv),dy=dFdy(uv);
 if(seed.x>.5){f=f.yx;dx=dx.yx;dy=dy.yx;}
 if(seed.y>.5){f.x=1.0-f.x;dx.x=-dx.x;dy.x=-dy.x;}
 return textureGrad(tex,f,dx,dy);
}
vec3 ceilingWear(vec2 uv) {
 vec2 cell=floor(uv),f=fract(uv),seed=surfaceHash(cell),center=.2+.6*surfaceHash(cell+19.0);
 vec2 delta=(f-center)*vec2(3.5,5.0);
 float damp=seed.x<.32?exp(-dot(delta,delta)):0.0;
 float crack=seed.y<.1?(1.0-smoothstep(.002,.008,abs(f.y-(.1+.6*f.x))))*(1.0-smoothstep(.2,.8,f.x)):0.0;
 return vec3(mix(.83,1.08,seed.y))*(vec3(1.0)-damp*vec3(.15,.22,.32)-crack*.22);
}
vec4 surfaceSample(sampler2D tex,vec2 uv) {
 vec2 cell=floor(uv),f=fract(uv),a,b,c;vec3 weights;
 if(f.x+f.y<1.0){a=cell;b=cell+vec2(1,0);c=cell+vec2(0,1);weights=vec3(1.0-f.x-f.y,f.x,f.y);}
 else{a=cell+vec2(1,1);b=cell+vec2(0,1);c=cell+vec2(1,0);weights=vec3(f.x+f.y-1.0,1.0-f.x,1.0-f.y);}
 weights=pow(weights,vec3(3.0));weights/=dot(weights,vec3(1.0));
 vec2 dx=dFdx(uv),dy=dFdy(uv);
 return textureGrad(tex,uv+surfaceHash(a)*19.0,dx,dy)*weights.x+textureGrad(tex,uv+surfaceHash(b)*19.0,dx,dy)*weights.y+textureGrad(tex,uv+surfaceHash(c)*19.0,dx,dy)*weights.z;
}
`;
function varySurface(material,kind){
 material.onBeforeCompile=shader=>{
  shader.fragmentShader=variationShader+shader.fragmentShader;
  let map=THREE.ShaderChunk.map_fragment;
  const sampler=kind==='ceiling'?'ceilingSample':'surfaceSample';
  map=map.replace('texture2D( map, vMapUv )',`${sampler}( map, vMapUv )`);
  if(kind==='ceiling')map=map.replace('diffuseColor *= sampledDiffuseColor;','sampledDiffuseColor.rgb *= ceilingWear(vMapUv);\ndiffuseColor *= sampledDiffuseColor;');
  map=map.replace('diffuseColor *= sampledDiffuseColor;', 'sampledDiffuseColor.rgb *= mix(0.72,1.12,surfaceWeather(vMapUv));\ndiffuseColor *= sampledDiffuseColor;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',map);
  {
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',THREE.ShaderChunk.roughnessmap_fragment.replace('texture2D( roughnessMap, vRoughnessMapUv )',`${sampler}( roughnessMap, vRoughnessMapUv )`));
   shader.fragmentShader=shader.fragmentShader.replace('#include <bumpmap_pars_fragment>',THREE.ShaderChunk.bumpmap_pars_fragment.replaceAll('texture2D( bumpMap,',`${sampler}( bumpMap,`));
  }
 };
 material.customProgramCacheKey=()=>`surface-variation-2-${kind==='ceiling'?'grid':'organic'}`;
 return material;
}
export class Surfaces{
 constructor(renderer){this.renderer=renderer;this.cache=new Map();this.tasks=[];}
 get(kind){
  if(this.cache.has(kind))return this.cache.get(kind);
  const pbr={metal:'Metal046B',wood:'Wood051',concrete:'Concrete034',asphalt:'Asphalt012'};
  if(pbr[kind]){
   const name=pbr[kind],loader=new THREE.TextureLoader();
   const texture=(channel,srgb=false)=>{
    let resolve,reject;this.tasks.push(new Promise((a,b)=>{resolve=a;reject=b;}));
    const t=loader.load(import.meta.env.BASE_URL+`textures/pbr/${name}-${channel}.jpg`,resolve,undefined,reject);
    t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());return t;
   };
   const result={...settings[kind],map:texture('Color',true),normalMap:texture('NormalGL'),roughnessMap:texture('Roughness'),pbrSource:name};this.cache.set(kind,result);return result;
  }
  const config=settings[kind],rand=random(7351+Object.keys(settings).indexOf(kind)*197),grids=[4,16,64].map(n=>noiseGrid(n,rand));
  const color=document.createElement('canvas'),height=document.createElement('canvas');color.width=color.height=height.width=height.height=SIZE;
  const c=color.getContext('2d'),h=height.getContext('2d'),pixels=c.createImageData(SIZE,SIZE),heights=h.createImageData(SIZE,SIZE);
  for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
   const u=x/SIZE,v=y/SIZE,large=noise(grids[0],u,v),medium=noise(grids[1],u,v),fine=noise(grids[2],u,v),grain=rand();
   let shade=221+(large-.5)*30+(medium-.5)*15+(grain-.5)*8,relief=128+(fine-.5)*25;
   if(kind==='floor'){shade=190+(large-.5)*64+(medium-.5)*30+(fine-.5)*14+(grain-.5)*15;relief=128+(fine-.5)*22+(grain<.035?-35:0);}
   if(kind==='wall'){shade-=Math.max(0,.45-large)*130;relief+=(grain-.5)*28;}
   if(kind==='ceiling'){const edge=Math.min(x,y,SIZE-1-x,SIZE-1-y);shade-=edge<3?65:edge<8?18:0;shade-=Math.max(0,.45-large)*170;relief+=grain<.025?-65:0;}
   if(kind==='metal'){shade+=(noise(grids[1],u,.5)-.5)*15;relief+=(grain-.5)*10;}
   if(kind==='wood'){const stripe=Math.sin(u*150+noise(grids[0],u,v)*12);shade+=stripe*7;relief+=stripe*8;}
   const i=(y*SIZE+x)*4;pixels.data.set([shade,shade,shade,255],i);heights.data.set([relief,relief,relief,255],i);
  }
  c.putImageData(pixels,0,0);h.putImageData(heights,0,0);
  // Wrap each mark across tile boundaries to avoid visible texture seams.
  const mark=draw=>{for(const dx of [-SIZE,0,SIZE])for(const dy of [-SIZE,0,SIZE]){c.save();h.save();c.translate(dx,dy);h.translate(dx,dy);draw();c.restore();h.restore();}};
  if(['floor','metal','wood','plastic'].includes(kind))for(let i=0;i<(kind==='floor'?95:55);i++){
   const x=rand()*SIZE,y=rand()*SIZE,length=5+rand()*(kind==='floor'?70:40),angle=kind==='wood'?Math.PI/2+(rand()-.5)*.15:rand()*Math.PI;
   mark(()=>{for(const [ctx,stroke] of [[c,`rgba(45,43,36,${kind==='floor'?.12:.18})`],[h,'rgba(35,35,35,.45)']]){ctx.strokeStyle=stroke;ctx.lineWidth=kind==='floor'?1.5: .7;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(angle)*length,y+Math.sin(angle)*length);ctx.stroke();}});
  }
  if(kind==='floor'){
   // Irregular oil/damp halos and dragged cleaning streaks; no tile outlines.
   for(let i=0;i<19;i++){
    const x=rand()*SIZE,y=rand()*SIZE,radius=15+rand()*75;
    mark(()=>{c.save();c.translate(x,y);c.rotate(rand()*Math.PI);c.scale(1,.35+rand()*.7);const stain=c.createRadialGradient(0,0,radius*.14,0,0,radius);stain.addColorStop(0,'rgba(44,42,34,.23)');stain.addColorStop(.7,'rgba(69,60,45,.10)');stain.addColorStop(1,'rgba(69,60,45,0)');c.fillStyle=stain;c.fillRect(-radius,-radius,radius*2,radius*2);c.restore();});
   }
   for(let i=0;i<9;i++){
    const x=rand()*SIZE,y=rand()*SIZE;
    mark(()=>{c.strokeStyle='rgba(50,48,42,.18)';c.lineWidth=.8;c.beginPath();c.moveTo(x,y);c.lineTo(x+12,y+9);c.lineTo(x+23,y+7);c.lineTo(x+38,y+21);c.stroke();});
   }
  }
  if(kind==='wall')for(let i=0;i<12;i++){
   const x=rand()*SIZE,y=rand()*SIZE,length=18+rand()*95,width=1+rand()*3;
   mark(()=>{const stain=c.createLinearGradient(x,y,x,y+length);stain.addColorStop(0,'rgba(65,53,35,.13)');stain.addColorStop(1,'rgba(65,53,35,0)');c.fillStyle=stain;c.fillRect(x,y,width,length);});
  }
  if(kind==='wall'||kind==='metal')for(let i=0;i<18;i++){
   const x=rand()*SIZE,y=rand()*SIZE,w=1+rand()*5,h=1+rand()*3;
   mark(()=>{c.fillStyle='rgba(64,60,50,.22)';c.fillRect(x,y,w,h);c.fillStyle='rgba(255,255,240,.15)';c.fillRect(x,y+h,w,1);});
  }
  const rough=document.createElement('canvas');rough.width=rough.height=SIZE;const r=rough.getContext('2d');r.drawImage(color,0,0);r.fillStyle=kind==='metal'?'rgba(190,190,190,.3)':'rgba(255,255,255,.5)';r.fillRect(0,0,SIZE,SIZE);
  const texture=(canvas,srgb=false)=>{const t=new THREE.CanvasTexture(canvas);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=Math.min(4,this.renderer.capabilities.getMaxAnisotropy());return t;};
  const result={...config,map:texture(color,true),bumpMap:texture(height),roughnessMap:texture(rough)};this.cache.set(kind,result);return result;
 }
 material(color,kind){const surface=this.get(kind);
  if(surface.pbrSource){const material=new THREE.MeshStandardMaterial({color:new THREE.Color(color).lerp(new THREE.Color(0xffffff),.55),map:surface.map,normalMap:surface.normalMap,normalScale:new THREE.Vector2(.65,.65),roughnessMap:surface.roughnessMap,roughness:1,metalness:surface.metalness});
   // Worn painted steel: preserve scanned relief without crushing every panel to black.
   if(kind==='metal'){material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb = diffuseColor.rgb * .72 + vec3(.038, .043, .040);');};material.customProgramCacheKey=()=> 'painted-steel-v1';}
   return material;
  }
  if(kind==='floor')return varySurface(new THREE.MeshStandardMaterial({color,map:surface.map,roughnessMap:surface.roughnessMap,roughness:.96,bumpMap:surface.bumpMap,bumpScale:.009}),kind);
  return varySurface(new THREE.MeshStandardMaterial({color:new THREE.Color(color).multiplyScalar(1.2),map:surface.map,roughnessMap:surface.roughnessMap,bumpMap:surface.bumpMap,bumpScale:surface.bump,roughness:surface.roughness,metalness:surface.metalness}),kind);
 }
 geometry(unit,kind,x,y,z,w,h,d){
  const geometry=unit.clone(),p=geometry.attributes.position,n=geometry.attributes.normal,uv=geometry.attributes.uv,tile=settings[kind].tile;
  for(let i=0;i<p.count;i++){
   const px=p.getX(i)*w+x,py=p.getY(i)*h+y,pz=p.getZ(i)*d+z;
   if(Math.abs(n.getY(i))>.5)uv.setXY(i,px/tile,pz/tile);
   else if(Math.abs(n.getX(i))>.5)uv.setXY(i,pz/tile,py/tile);
   else uv.setXY(i,px/tile,py/tile);
  }
  return geometry;
 }
}
