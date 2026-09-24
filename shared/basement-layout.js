const p=(x,z)=>({f:-1,x,z});
export const BASEMENT={pieces:[p(18,14),p(43,14),p(18,32),p(43,32)],splicer:p(30,28),drone:p(42,39),window:p(47,40),return:{f:0,x:54,z:45.6},blocks:[{x:30,z:26,w:3.2,d:1.2},{x:18,z:12,w:3,d:1.2},{x:43,z:12,w:3,d:1.2},{x:18,z:30,w:3,d:1.2},{x:43,z:30,w:3,d:1.2}],bounds:{x0:12,x1:48,z0:6,z1:44}};
for(const [x,z]of [[18,12],[43,12],[18,30],[43,30]])BASEMENT.blocks.push({x,z:z-.86,w:.6,d:.6},{x:x+2,z,w:.9,d:.6});
for(const [x,z]of [[14,18],[14,24],[14,37],[46,18],[46,24],[46,35]])BASEMENT.blocks.push({x,z,w:.85,d:1.2});
for(const x of [24,36])for(const z of [15,32])BASEMENT.blocks.push({x,z,w:.55,d:.55});
export function basementFits(p,r=0){const b=BASEMENT.bounds;return p.x-r>b.x0&&p.x+r<b.x1&&p.z-r>b.z0&&p.z+r<b.z1&&!BASEMENT.blocks.some(b=>Math.abs(p.x-b.x)<b.w/2+r&&Math.abs(p.z-b.z)<b.d/2+r);}
