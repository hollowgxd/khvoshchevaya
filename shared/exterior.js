// One source for visible street furniture and authoritative player collision.
// South service exit -> southeast corner -> east GPON window. No yard teleport.
export const EXTERIOR={minX:-7,maxX:87,minZ:-7,maxZ:62,building:{minX:-1.5,maxX:61.5,minZ:-1.2,maxZ:49.2},exit:{x:54,z:51},anchor:{x:64,z:17},block:{x:72,z:22}};
export const STREET_PROPS=[
 {kind:'bin',x:49,z:51.7,w:2.3,d:1.3},{kind:'bin',x:46,z:51.7,w:2.3,d:1.3},
 {kind:'bench',x:58,z:55.5,w:2.4,d:.8},{kind:'bench',x:66,z:31,w:.8,d:2.4},
 {kind:'planter',x:65,z:43,w:1.5,d:1.5},{kind:'planter',x:65,z:8,w:1.5,d:1.5},
 {kind:'lamp',x:67,z:49,w:.3,d:.3},{kind:'lamp',x:67,z:17,w:.3,d:.3},
 {kind:'transformer',x:74,z:22,w:2.4,d:3},
 ...[12,30,47,65,80].map(x=>({kind:'lamp',x,z:58,w:.3,d:.3})),
 ...[4,19,37].map(z=>({kind:'lamp',x:81,z,w:.3,d:.3})),
 ...[17,29,40].map(x=>({kind:'car',x,z:57,w:4.2,d:1.9})),
 {kind:'car',x:77,z:39,w:1.9,d:4.2}
];
export function exteriorFits(p,r=.28){
 const e=EXTERIOR,b=e.building;
 if(p.x+r>70&&p.x-r<82&&p.z+r>1&&p.z-r<11)return false;
 if(p.x-r<e.minX||p.x+r>e.maxX||p.z-r<e.minZ||p.z+r>e.maxZ)return false;
 if(p.x+r>b.minX&&p.x-r<b.maxX&&p.z+r>b.minZ&&p.z-r<b.maxZ)return false;
 return !STREET_PROPS.some(o=>Math.abs(p.x-o.x)<o.w/2+r&&Math.abs(p.z-o.z)<o.d/2+r);
}

// Approach the existing west-facing annex window at full height, then descend
// outside. Shared by first-person and remote-player rendering.
export function rescuePosition(q,t){
 const k=Math.max(0,Math.min(1,t)),a=Math.min(1,k/.25),b=Math.max(0,(k-.25)/.75);
 return k<.25?{x:q.fromX+(70.0-q.fromX)*a,z:q.fromZ+(4.8-q.fromZ)*a,y:15}:
  {x:70+(q.x-70)*b,z:4.8+(q.z-4.8)*b,y:15*(1-b)};
}
