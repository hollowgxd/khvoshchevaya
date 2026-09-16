import {propFootprints} from './props.js';
export const SIZE=21, CELL=2.4, CELL_X=3, FLOOR_HEIGHT=5, DOOR_WIDTH=1.32, DOOR_HEIGHT=2.42, WALL_THICKNESS=.32;
export const LIFT_HALF_WIDTH=2.3,LIFT_HALF_DEPTH=2.3,STAIR_HALF_LENGTH=4.5,STAIR_HALF_WIDTH=3.05,STAIR_LANE_HALF_WIDTH=1.1,STAIR_LANDING_INNER_DEPTH=1.55,STAIR_WALL_CLEARANCE=.32;
export const FLOOR_NAMES=['Приёмная / администрация','Открытый офис','Архив / технические помещения','Серверная / режимная зона'];
// Atmospheric wall art only. Functional labels (floor, lift, stairs) are built separately.
export const POSTER_ASSETS=[
 'assets/posters/poster-01.jpg',
 'assets/posters/poster-02.jpg',
 'assets/posters/poster-03.jpg',
 'assets/posters/poster-04.jpg',
 'assets/posters/poster-05.jpg',
 'assets/posters/poster-06.png',
 'assets/posters/poster-07.jpg',
 'assets/posters/poster-08.png',
 'assets/posters/poster-09.jpg',
 'assets/posters/poster-10.png'
];
export function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export const pos=(x,z,f=0)=>({x:x*CELL_X,z:z*CELL,f});
export const cell=p=>({x:Math.round(p.x/CELL_X),z:Math.round(p.z/CELL)});
export const id=(f,x,z)=>`${f}:${x}:${z}`;
export const distance=(a,b)=>a.f===b.f?Math.hypot(a.x-b.x,a.z-b.z):Infinity;
export function makeWorld(){
 const floors=[],spawns=[],hides=[],doors=[],props=[],structures=[],solids=[],signs=[],stairs=[],elevators=[];
 const spawnCoords=[[[4,3],[8,6],[15,3],[17,7],[4,16],[10,17],[17,17]],[[3,3],[8,7],[15,4],[17,8],[3,17],[9,16],[17,17]],[[3,3],[9,5],[15,3],[17,7],[4,17],[10,17],[17,17]],[[3,4],[8,6],[14,3],[17,7],[4,17],[10,17],[17,16]]];
 for(let f=0;f<4;f++){
  const g=Array.from({length:SIZE},(_,z)=>Array.from({length:SIZE},(_,x)=>x===0||z===0||x===20||z===20?'#':'.'));
  function wall(x,z,len,axis,gaps=[]){for(let i=0;i<len;i++){const a=x+(axis==='x'?i:0),b=z+(axis==='z'?i:0);if(!gaps.includes(i))g[b][a]='#';}}
  function door(x,z){g[z][x]='D';doors.push({...pos(x,z,f),id:id(f,x,z),axis:g[z-1]?.[x]==='#'?'z':'x'});}
  if(f===0){
   wall(1,8,19,'x',[3,9,15]);wall(1,12,19,'x',[3,9,15]);
   wall(6,1,7,'z',[4]);wall(13,1,7,'z',[4]);wall(7,13,7,'z',[3]);wall(13,13,7,'z',[3]);
   door(4,8);door(16,12);door(6,5);door(13,5);
  } else if(f===1){
   wall(1,9,7,'x',[3]);wall(13,9,7,'x',[3]);wall(1,12,19,'x',[3,9,15]);
   wall(6,13,7,'z',[3]);wall(13,13,7,'z',[2]);wall(13,1,7,'z',[3]);
   for(const x of [3,6,9])for(const z of [3,6]){wall(x,z,2,'x');wall(x,z,2,'z');}
   door(4,12);door(13,4);door(16,9);
  } else if(f===2){
   wall(1,8,19,'x',[2,9,16]);wall(1,12,19,'x',[2,9,16]);
   for(const x of [5,11,14]){wall(x,1,7,'z',[4]);wall(x,13,7,'z',[2,5]);}
   wall(6,4,5,'x',[2]);wall(15,5,5,'x',[2]);
   door(3,8);door(17,12);door(11,5);door(14,15);
  } else {
   wall(1,9,19,'x',[3,9,15]);wall(1,12,19,'x',[3,9,15]);wall(12,1,8,'z',[4]);
   wall(7,13,7,'z',[3]);wall(14,13,7,'z',[3]);wall(16,1,5,'z',[2]);
   door(4,9);door(16,12);door(12,5);
  }
  // Extra internal walls turn the four broad rectangles into distinct, offset
  // routes. Objectives are cleared below, so no collectible can be sealed in.
  const mazeWalls=[
   [[1,4,5,'x',[1,4]],[16,14,5,'z',[2]]],
   [[14,5,6,'x',[2,5]],[8,16,5,'x',[1,4]]],
   [[6,14,6,'x',[2,5]],[16,15,5,'z',[2]]],
   [[1,4,7,'x',[2,5]],[15,14,5,'z',[2]]]
  ];
  for(const [x,z,len,axis,gaps] of mazeWalls[f])wall(x,z,len,axis,gaps);
  // Bathrooms are enclosed deliberately; each has a stall and a basin.
  wall(1,15,4,'x',[1]);wall(5,15,5,'z',[2]);door(2,15);
  const reserved=new Set();
  for(const [x,z] of spawnCoords[f]){g[z][x]='.';spawns.push({...pos(x,z,f),id:`fragment-${f}-${x}-${z}`});reserved.add(`${x},${z}`);}
  const hideCoords=[[2,6],[18,6],[8,14],[18,18],[2,18]];
  for(const [x,z] of hideCoords){g[z][x]='.';hides.push({...pos(x,z,f),id:`hide-${f}-${x}-${z}`,kind:x===2&&z===18?'кабинка':'шкаф'});reserved.add(`${x},${z}`);}
  // Wide switchback stairwells sit in open vestibules. Clear two rows around
  // the shaft as well as the old nearby room doors so no room facade can clip
  // the opening or appear to be a fake stair door.
  for(const x of [2,18]){
   const shaftX=x*CELL_X,side=x===2?-1:1,innerX=shaftX-side*3.05,outerX=shaftX+side*3.05;
   for(let zz=8;zz<=12;zz++)for(let xx=x===2?1:16;xx<=(x===2?4:19);xx++){g[zz][xx]='.';reserved.add(`${xx},${zz}`);}
   stairs.push({x:innerX-side*.62,z:10*CELL,f,id:`stairs-${f}-${x}`,up:x===2,side,shaftX,innerX,outerX,lowerZ:10*CELL-1.18,upperZ:10*CELL+1.18});
  }
  for(let i=doors.length-1;i>=0;i--){const d=doors[i],c=cell(d);if(d.f===f&&c.z>=8&&c.z<=12&&(c.x<=4||c.x>=16))doors.splice(i,1);}
  for(let z=1;z<=3;z++)for(let x=9;x<=11;x++){g[z][x]='.';reserved.add(`${x},${z}`);}
  for(let z=3;z<=10;z++)g[z][10]='.';
  const elevator={...pos(10,2,f),id:`lift-${f}`};elevators.push(elevator);
  // Permanent shaft shell. Only the front portal is open, and the simulation
  // closes it whenever the shared car is away from this floor.
  structures.push(
   {f,x:elevator.x-LIFT_HALF_WIDTH-.12,z:elevator.z,w:.24,d:LIFT_HALF_DEPTH*2+.48,rot:0,kind:'shaft-wall'},
   {f,x:elevator.x+LIFT_HALF_WIDTH+.12,z:elevator.z,w:.24,d:LIFT_HALF_DEPTH*2+.48,rot:0,kind:'shaft-wall'},
   {f,x:elevator.x,z:elevator.z-LIFT_HALF_DEPTH-.12,w:LIFT_HALF_WIDTH*2+.48,d:.24,rot:0,kind:'shaft-wall'},
   {f,x:elevator.x-2.08,z:elevator.z+LIFT_HALF_DEPTH+.12,w:.64,d:.24,rot:0,kind:'shaft-wall'},
   {f,x:elevator.x+2.08,z:elevator.z+LIFT_HALF_DEPTH+.12,w:.64,d:.24,rot:0,kind:'shaft-wall'}
  );
  // Fixed furniture arrangements; no random layout generation.
  const layouts=[
   [[3,4,'desk'],[8,3,'desk'],[10,5,'desk'],[15,5,'desk'],[18,3,'plant'],[8,10,'reception'],[12,10,'chair'],[14,10,'chair'],[7,2,'vending'],[10,14,'cabinet'],[15,15,'desk'],[18,14,'plant'],[6,18,'crate'],[2,2,'sofa'],[4,6,'locker'],[11,6,'bench'],[16,6,'water'],[5,10,'bench'],[15,10,'trolley'],[9,17,'sofa'],[16,18,'locker'],[4,2,'chair'],[2,4,'plant'],[9,6,'chair'],[12,6,'cabinet'],[18,10,'bench'],[11,17,'trolley'],[15,18,'crate']],
   [[4,4,'desk'],[7,4,'desk'],[10,4,'desk'],[4,7,'desk'],[7,7,'desk'],[10,7,'desk'],[15,2,'table'],[17,4,'chair'],[15,7,'printer'],[8,14,'desk'],[10,14,'desk'],[15,16,'crate'],[16,17,'crate'],[18,15,'desk'],[7,18,'vending'],[2,2,'locker'],[11,2,'water'],[15,5,'sofa'],[17,7,'chair'],[5,10,'bench'],[15,10,'bench'],[11,17,'trolley'],[18,14,'locker'],[5,2,'chair'],[8,2,'locker'],[11,5,'plant'],[2,7,'sofa'],[9,10,'trolley'],[12,10,'water'],[9,18,'chair']],
   [[3,2,'shelf'],[3,5,'shelf'],[7,2,'shelf'],[7,5,'shelf'],[9,2,'shelf'],[12,3,'cabinet'],[16,2,'shelf'],[18,4,'panel'],[3,14,'crate'],[8,16,'shelf'],[12,16,'shelf'],[16,14,'shelf'],[18,17,'panel'],[10,19,'crate'],[2,6,'locker'],[9,6,'trolley'],[12,7,'locker'],[2,10,'bench'],[18,10,'trolley'],[7,14,'workbench'],[17,18,'locker'],[2,4,'trolley'],[8,6,'crate'],[12,6,'workbench'],[6,10,'locker'],[14,10,'trolley'],[7,18,'bench'],[17,19,'crate']],
   [[3,2,'rack'],[3,6,'rack'],[6,2,'rack'],[6,5,'rack'],[9,2,'rack'],[9,5,'rack'],[14,2,'ups'],[14,6,'ups'],[17,5,'tools'],[9,14,'rack'],[9,16,'rack'],[12,14,'rack'],[12,18,'rack'],[16,14,'desk'],[18,18,'panel'],[2,4,'locker'],[5,7,'trolley'],[10,7,'console'],[15,3,'workbench'],[5,10,'bench'],[15,10,'trolley'],[10,15,'console'],[17,17,'locker'],[2,7,'console'],[7,7,'locker'],[15,7,'trolley'],[6,10,'console'],[14,10,'bench'],[10,17,'workbench'],[16,19,'crate']]
  ];
  for(const [x,z,kind] of [...layouts[f],[3,19,'toilet'],[1,17,'basin']]){
   if(g[z][x]==='.'&&!reserved.has(`${x},${z}`)){g[z][x]='B';props.push({...pos(x,z,f),kind,rot:(x+z)%4*Math.PI/2});}
  }
  // Keep soldering room and starting area navigable.
  if(f===3){g[3][18]='.';g[3][17]='.';}
  // Full-height diagonal cuts turn the outer rooms into irregular spaces. Their
  // collision is an oriented rectangle, so players cannot walk through the art.
  const cuts=[
   [{line:[[1.5,6],[6,1.2]],polygon:[[-1,-1],[6,-1],[6,1.2],[1.5,6],[-1,6]]},{line:[[54,1.2],[58.5,4.8]],polygon:[[54,-1],[61,-1],[61,4.8],[58.5,4.8],[54,1.2]]}],
   [{line:[[1.5,6],[6,1.2]],polygon:[[-1,-1],[6,-1],[6,1.2],[1.5,6],[-1,6]]},{line:[[58.5,42],[54,46.8]],polygon:[[61,42],[61,49],[54,49],[54,46.8],[58.5,42]]}],
   [{line:[[54,1.2],[58.5,4.8]],polygon:[[54,-1],[61,-1],[61,4.8],[58.5,4.8],[54,1.2]]},{line:[[1.5,42],[6,46.8]],polygon:[[-1,42],[1.5,42],[6,46.8],[6,49],[-1,49]]}],
   [{line:[[1.5,6],[6,1.2]],polygon:[[-1,-1],[6,-1],[6,1.2],[1.5,6],[-1,6]]},{line:[[58.5,42],[54,46.8]],polygon:[[61,42],[61,49],[54,49],[54,46.8],[58.5,42]]}]
  ];
  const bends=[
   [[[18,20.4],[22,24]],[[48,27.6],[45,24]]],
   [[[21,22.8],[24,25.4]],[[39,27.6],[42,25]]],
   [[[24,20.4],[28,24]],[[48,27.6],[45,24]]],
   [[[24,22.8],[27,25.5]],[[36,27.6],[39,25]]]
  ];
  for(const cut of cuts[f])solids.push({f,polygon:cut.polygon,line:cut.line,kind:'corner-fill'});
  // Interior diagonals are solid wedges tied back to an orthogonal wall, never
  // free-standing facades with an empty pocket behind them.
  for(const [[ax,az],[bx,bz]] of bends[f])solids.push({f,line:[[ax,az],[bx,bz]],polygon:[[ax,az],[bx,bz],[ax,bz]],kind:'wedge-fill'});
  for(let i=0;i<4;i++)signs.push({...pos([4,10,16,19][i],[8,12,9,5][i],f),asset:POSTER_ASSETS[(f*4+i)%POSTER_ASSETS.length]});
  floors.push(g);
 }
 return {floors,spawns,hides,doors,props,structures,solids,signs,stairs,elevators,final:pos(18,3,3),start:pos(10,4,0)};
}
export const WORLD=makeWorld();
// Stair openings are asymmetric: the inner edge meets the corridor floor
// exactly, while the outer edge clears the enclosing shaft wall.
export function stairOpening(stair){const outerEdge=stair.shaftX+stair.side*STAIR_HALF_LENGTH;return {x:(outerEdge+stair.innerX)/2,z:10*CELL,w:Math.abs(outerEdge-stair.innerX),d:STAIR_HALF_WIDTH*2};}
// The turn platform reaches into the shaft wall visually. Walking bounds keep
// a player-radius buffer from that wall, while leaving extra room on the inner
// side of the switchback.
export function stairLandingBounds(stair,clearance=0){const wall=stair.shaftX+stair.side*STAIR_HALF_LENGTH-stair.side*clearance,inner=stair.outerX-stair.side*STAIR_LANDING_INNER_DEPTH;return {min:Math.min(wall,inner),max:Math.max(wall,inner)};}
export function walkable(f,x,z,open={},ignoreDoors=false){const t=WORLD.floors[f]?.[z]?.[x];return !!t&&t!=='#'&&t!=='B'&&(t!=='D'||ignoreDoors||open[id(f,x,z)]);}
export const PLAYER_RADIUS=.24;
const rotateBox=(p,b)=>{const rot=p.rot||0,c=Math.cos(rot),s=Math.sin(rot);return {x:p.x+b.x*c+b.z*s,z:p.z-b.x*s+b.z*c,w:b.w,d:b.d,rot};};
const furniture=WORLD.floors.map((_,f)=>WORLD.props.filter(p=>p.f===f).flatMap(p=>propFootprints(p.kind).map(b=>rotateBox(p,b))));
const architecture=WORLD.floors.map((_,f)=>[
 ...WORLD.structures.filter(p=>p.f===f),
 ...WORLD.doors.filter(p=>p.f===f).flatMap(p=>{const span=p.axis==='x'?CELL_X:CELL,side=(span-DOOR_WIDTH)/2,offset=(DOOR_WIDTH+side)/2;return p.axis==='x'?[{x:p.x-offset,z:p.z,w:side,d:WALL_THICKNESS,rot:0},{x:p.x+offset,z:p.z,w:side,d:WALL_THICKNESS,rot:0}]:[{x:p.x,z:p.z-offset,w:WALL_THICKNESS,d:side,rot:0},{x:p.x,z:p.z+offset,w:WALL_THICKNESS,d:side,rot:0}];})
]);
function hitsBox(p,b,r){const dx=p.x-b.x,dz=p.z-b.z,c=Math.cos(b.rot||0),s=Math.sin(b.rot||0),x=dx*c-dz*s,z=dx*s+dz*c,qx=Math.max(Math.abs(x)-b.w/2,0),qz=Math.max(Math.abs(z)-b.d/2,0);return qx*qx+qz*qz<r*r||(r===0&&Math.abs(x)<b.w/2&&Math.abs(z)<b.d/2);}
function hitsPolygon(p,polygon,r=0){
 let inside=false,min=Infinity;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
  const a=polygon[j],b=polygon[i],cross=(a[1]>p.z)!==(b[1]>p.z)&&p.x<(b[0]-a[0])*(p.z-a[1])/(b[1]-a[1])+a[0];if(cross)inside=!inside;
  const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.z-a[1])*dz)/l)):0;min=Math.min(min,Math.hypot(p.x-a[0]-dx*t,p.z-a[1]-dz*t));
 }
 return inside||min<r;
}
function clearPoint(p,open,ignoreDoors=false,r=0){
 const tiles=WORLD.floors[p.f];if(!tiles||!Number.isFinite(p.x)||!Number.isFinite(p.z))return false;
 for(const dx of [-r,r])for(const dz of [-r,r]){
  const x=Math.round((p.x+dx)/CELL_X),z=Math.round((p.z+dz)/CELL),tile=tiles[z]?.[x];
  if(!tile||tile==='#'||(tile==='D'&&!ignoreDoors&&!open[id(p.f,x,z)]))return false;
 }
 return !furniture[p.f].some(b=>hitsBox(p,b,r))&&!architecture[p.f].some(b=>hitsBox(p,b,r))&&!WORLD.solids.some(s=>s.f===p.f&&hitsPolygon(p,s.polygon,r));
}
export function fits(p,open={},ignoreDoors=false){return clearPoint(p,open,ignoreDoors,PLAYER_RADIUS);}
function clearSegment(a,b,open,ignoreDoors=false,r=PLAYER_RADIUS){
 if(a.f!==b.f)return false;
 const steps=Math.max(1,Math.ceil(distance(a,b)/.12));
 for(let i=1;i<=steps;i++){const t=i/steps;if(!clearPoint({f:a.f,x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t},open,ignoreDoors,r))return false;}
 return true;
}
export function sight(a,b,open={}){return clearSegment(a,b,open,false,0);}
function gridPath(a,b,open={},ignoreDoors=true){
 if(a.f!==b.f)return [];
 const s=cell(a),t=cell(b),q=[s],seen=new Map([[`${s.x},${s.z}`,null]]);let end=null;
 for(let i=0;i<q.length;i++){const n=q[i];if(n.x===t.x&&n.z===t.z){end=n;break;}
 for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const v={x:n.x+dx,z:n.z+dz},k=`${v.x},${v.z}`;if(!seen.has(k)&&walkable(a.f,v.x,v.z,open,ignoreDoors)){seen.set(k,n);q.push(v);}}}
 const result=[];while(end){result.unshift(pos(end.x,end.z,a.f));end=seen.get(`${end.x},${end.z}`);}return result.slice(1);
}

// Keep cheap room-scale routes, refining only paths near furniture. This lets Don
// follow a player into the newly walkable parts of formerly blocked B cells.
export function path(a,b,open={},ignoreDoors=true){
 if(a.f!==b.f||!fits(b,open,ignoreDoors))return [];
 if(clearSegment(a,b,open,false))return [{...b}];
 const coarse=gridPath(a,b,open,ignoreDoors);
 if(coarse.length){const route=[...coarse,{...b}];let previous=a;if(route.every(q=>{const clear=clearSegment(previous,q,open,ignoreDoors);previous=q;return clear;}))return route;}
 const step=.3,key=(x,z)=>`${x},${z}`,point=(x,z)=>({x:x*step,z:z*step,f:a.f});
 const start={x:Math.round(a.x/step),z:Math.round(a.z/step),g:0,parent:null};
 start.h=Math.abs(start.x-b.x/step)+Math.abs(start.z-b.z/step);
 const heap=[],costs=new Map([[key(start.x,start.z),0]]);
 const push=n=>{heap.push(n);let i=heap.length-1;while(i>0){const p=(i-1)>>1;if(heap[p].g+heap[p].h<=n.g+n.h)break;heap[i]=heap[p];i=p;}heap[i]=n;};
 const pop=()=>{const first=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let c=i*2+1;if(c+1<heap.length&&heap[c+1].g+heap[c+1].h<heap[c].g+heap[c].h)c++;if(last.g+last.h<=heap[c].g+heap[c].h)break;heap[i]=heap[c];i=c;}heap[i]=last;}return first;};
 push(start);let end=null;
 while(heap.length){const n=pop();if(n.g!==costs.get(key(n.x,n.z)))continue;const from=n===start?a:point(n.x,n.z);
  if(distance(from,b)<step*2&&clearSegment(from,b,open,ignoreDoors)){end=n;break;}
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=n.x+dx,z=n.z+dz,k=key(x,z),g=n.g+1;
   if(x<0||z<0||x>60/step||z>48/step||g>=(costs.get(k)??Infinity))continue;
   const q=point(x,z);if(!fits(q,open,ignoreDoors)||!clearSegment(from,q,open,ignoreDoors))continue;
   costs.set(k,g);push({x,z,g,h:Math.abs(x-b.x/step)+Math.abs(z-b.z/step),parent:n});
  }
 }
 if(!end)return [];const result=[{...b}];while(end.parent){result.unshift(point(end.x,end.z));end=end.parent;}return result;
}
