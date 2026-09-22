// Object-space volumetric wear. No face photographs, alpha cards, UV projections
// or flat scar sprites; small-scale shading complements the sculpted silhouette.
export function finishDonMaterial(material){
 const kind=/parchment|sinew/.test(material.name)?'skin':/wool|shirt|tie/.test(material.name)?'cloth':/steel/.test(material.name)?'steel':null;
 if(!kind)return;
 material.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vDonSurface;').replace('#include <begin_vertex>','#include <begin_vertex>\nvDonSurface=position;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   varying vec3 vDonSurface;
   float donHash(vec3 p){p=fract(p*.3183099+vec3(.13,.71,.37));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
   float donNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(donHash(i),donHash(i+vec3(1,0,0)),f.x),mix(donHash(i+vec3(0,1,0)),donHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(donHash(i+vec3(0,0,1)),donHash(i+vec3(1,0,1)),f.x),mix(donHash(i+vec3(0,1,1)),donHash(i+vec3(1,1,1)),f.x),f.y),f.z);
   }
   vec3 donBump(vec3 n,float height){vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);vec3 r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1);return normalize(abs(det)*n-sign(det)*(dFdx(height)*r1+dFdy(height)*r2));}
  `);
  const skin=kind==='skin',cloth=kind==='cloth';
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float donStain=donNoise(vDonSurface*${skin?'23.':'12.'});
   float donGrain=donNoise(vDonSurface*${cloth?'370.':'210.'});
   diffuseColor.rgb *= ${skin?'mix(vec3(.38,.20,.17),vec3(1.13,1.04,.91),smoothstep(.2,.74,donStain))':cloth?'mix(vec3(.43,.40,.35),vec3(1.18,1.12,1.),donStain)':'mix(vec3(.45,.28,.17),vec3(1.1),smoothstep(.28,.55,donStain))'}*(.77+.38*donGrain);
  `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   float donRelief=${cloth?'(.0004*sin(vDonSurface.z*1600.)*sin(vDonSurface.x*1600.)+.0008*donGrain)':skin?'(.0012*donGrain+.0025*donNoise(vDonSurface*58.))':'(.00055*donGrain)'};
   normal=donBump(normal,donRelief);
  `);
 };
 material.customProgramCacheKey=()=>`don-volume-wear-v1-${kind}`;
}
