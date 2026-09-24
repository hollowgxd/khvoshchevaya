import {basementFits} from './basement-layout.js';
import {roomPlan,ROOM_PROPS,FLOOR_ROOMS} from './office-layout.js';
import {exteriorFits} from './exterior.js';
import {propFootprints} from './props.js';
export const SIZE=21, CELL=2.4, CELL_X=3, FLOOR_HEIGHT=5, DOOR_WIDTH=1.32, DOOR_HEIGHT=2.42, WALL_THICKNESS=.32;
export const STAIR_HALF_RUN=4.5,STAIR_HALF_WIDTH=2.6,STAIR_LANE_OFFSET=1.3,STAIR_LANDING_DEPTH=3,LIFT_HALF_SIZE=2.3;
export const FLOOR_NAMES=['Склад / производство','Бухгалтерия / переговорные','Разработка / серверная','Чердак / фотостудия'];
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
 const floors=[],spawns=[],hides=[],doors=[],props=[],structures=[],signs=[],stairs=[],elevators=[];
 const spawnCoords=Array.from({length:4},()=>[[4,3],[7,7],[15,3],[17,7],[4,16],[10,17],[17,18]]);
 for(let f=0;f<4;f++){
  const g=Array.from({length:SIZE},(_,z)=>Array.from({length:SIZE},(_,x)=>x===0||z===0||x===20||z===20?'#':'.'));
  function wall(x,z,len,axis,gaps=[]){for(let i=0;i<len;i++){const a=x+(axis==='x'?i:0),b=z+(axis==='z'?i:0);if(!gaps.includes(i))g[b][a]='#';}}
  function door(x,z){g[z][x]='D';doors.push({...pos(x,z,f),id:id(f,x,z),axis:g[z-1]?.[x]==='#'?'z':'x'});}
  roomPlan(f,wall,door);
  const reserved=new Set();
  for(const [x,z] of spawnCoords[f]){g[z][x]='.';spawns.push({...pos(x,z,f),id:`fragment-${f}-${x}-${z}`});reserved.add(`${x},${z}`);}
  const hideCoords=[[2,7],[18,7],[8,19],[12,19],[2,19]];
  for(const [x,z] of hideCoords){g[z][x]='.';hides.push({...pos(x,z,f),z:z*CELL+.6,id:`hide-${f}-${x}-${z}`,kind:x===2&&z===19?'кабинка':'шкаф'});reserved.add(`${x},${z}`);}
  for(const [x,z] of [[3,10],[17,10]]){stairs.push({...pos(x,z,f),id:`stairs-${f}-${x}`,up:x===3});const from=x===3?1:15,to=x===3?5:19;for(let cz=z-1;cz<=z+1;cz++)for(let cx=from;cx<=to;cx++){g[cz][cx]='.';reserved.add(`${cx},${cz}`);}}
  // A former corridor door can remain in the door list after its tile is opened
  // for the extended stair landing. Remove that geometry and collision as well.
  for(let i=doors.length-1;i>=0;i--){const d=doors[i],c=cell(d),inStair=d.f===f&&c.z>=9&&c.z<=11&&(c.x>=1&&c.x<=5||c.x>=15&&c.x<=19);if(inStair)doors.splice(i,1);}
  for(let z=1;z<=3;z++)for(let x=9;x<=11;x++){g[z][x]='.';reserved.add(`${x},${z}`);}
  for(let z=3;z<=10;z++)g[z][10]='.';
  elevators.push({...pos(10,2,f),id:`lift-${f}`});
  for(const [x,z,kind,rot=0] of [...ROOM_PROPS[f],[3,19,'toilet'],[1,17,'basin']]){
   if(g[z][x]!=='.'||reserved.has(`${x},${z}`))throw Error(`Blocked authored prop ${f}:${x},${z} ${kind}`);
   g[z][x]='B';props.push({...pos(x,z,f),kind,rot});
  }
  // Keep soldering room and starting area navigable.
  if(f===3){g[3][18]='.';g[3][17]='.';g[2][20]='.';
   structures.push({f,x:54,z:3.6,w:6,d:1.2,rot:0,kind:'lab-table'});
   for(const x of [51,54,57])structures.push({f,x,z:1.7,w:1.4,d:.6,rot:0,kind:'lab-rack'});
  }
  // A real, framed exterior window for the GPON objective. The thin collision plane keeps players inside while the renderer leaves a visible aperture.
  if(f===0)g[20][18]='.';
  if(f===2){g[7][20]='.';structures.push({f,x:58.55,z:16.8,w:.18,d:2.4,rot:0,kind:'gpon-window'});}
  for(let i=0;i<4;i++)signs.push({...pos([4,10,16,19][i],[8,12,9,5][i],f),asset:POSTER_ASSETS[(f*4+i)%POSTER_ASSETS.length]});
  floors.push(g);
 }
 return {rooms:FLOOR_ROOMS,floors,spawns,hides,doors,props,structures,signs,stairs,elevators,final:{x:45.8,z:9.6,f:3},start:pos(10,4,0)};
}
export const WORLD=makeWorld();
export function stairEndpoints(stair){const inward=stair.up?1:-1,innerX=stair.x+inward*STAIR_HALF_RUN,landingX=stair.x-inward*STAIR_HALF_RUN,outerEdgeX=landingX-inward*STAIR_LANDING_DEPTH,turnX=(landingX+outerEdgeX)/2;return {innerX,landingX,outerX:turnX,outerEdgeX,lowerX:innerX,upperX:innerX,lowerZ:stair.z-STAIR_LANE_OFFSET,upperZ:stair.z+STAIR_LANE_OFFSET};}
export function stairBounds(stair,margin=0){const {innerX,outerEdgeX}=stairEndpoints(stair);return {x0:Math.min(innerX,outerEdgeX)-margin,x1:Math.max(innerX,outerEdgeX)+margin,z0:stair.z-STAIR_HALF_WIDTH-margin,z1:stair.z+STAIR_HALF_WIDTH+margin};}
export function stairShaftAt(p,margin=0){return WORLD.stairs.find(s=>{if(s.f!==p.f)return false;const b=stairBounds(s,margin);return p.x>b.x0&&p.x<b.x1&&p.z>b.z0&&p.z<b.z1;});}
export function stairRoute(stair,ascending=true){const {innerX,landingX,outerX,lowerZ,upperZ}=stairEndpoints(stair),points=[{x:innerX,z:lowerZ},{x:landingX,z:lowerZ},{x:outerX,z:lowerZ},{x:outerX,z:upperZ},{x:landingX,z:upperZ},{x:innerX,z:upperZ}];return ascending?points:points.reverse();}
export function stairProgress(stair,ascending,p){const points=stairRoute(stair,ascending);let best={distance:Infinity,segment:0,t:0};for(let i=0;i<points.length-1;i++){const a=points[i],b=points[i+1],dx=b.x-a.x,dz=b.z-a.z,length2=dx*dx+dz*dz,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/length2)),x=a.x+dx*t,z=a.z+dz*t,distance=Math.hypot(p.x-x,p.z-z);if(distance<best.distance)best={distance,segment:i,t};}if(best.segment===0)return best.t*.5;if(best.segment<4)return .5;return .5+best.t*.5;}
export function walkable(f,x,z,open={},ignoreDoors=false){const t=WORLD.floors[f]?.[z]?.[x];return !!t&&t!=='#'&&t!=='B'&&(t!=='D'||ignoreDoors||open[id(f,x,z)]);}
export const PLAYER_RADIUS=.24;
const rotateBox=(p,b)=>{const rot=p.rot||0,c=Math.cos(rot),s=Math.sin(rot);return {x:p.x+b.x*c+b.z*s,z:p.z-b.x*s+b.z*c,w:b.w,d:b.d,rot};};
const furniture=WORLD.floors.map((_,f)=>WORLD.props.filter(p=>p.f===f).flatMap(p=>propFootprints(p.kind).map(b=>rotateBox(p,b))));
const hideArchitecture=WORLD.floors.map((_,f)=>WORLD.hides.filter(h=>h.f===f).flatMap(h=>[
 {x:h.x,z:h.z+.6,w:1.55,d:.08,rot:0},
 {x:h.x-.75,z:h.z,w:.1,d:1.2,rot:0},
 {x:h.x+.75,z:h.z,w:.1,d:1.2,rot:0},
 {x:h.x-.52,z:h.z-.55,w:.4,d:.08,rot:0}
]));
const architecture=WORLD.floors.map((_,f)=>[
 ...WORLD.structures.filter(p=>p.f===f),
 ...hideArchitecture[f],
 ...WORLD.doors.filter(p=>p.f===f).flatMap(p=>{const span=p.axis==='x'?CELL_X:CELL,side=(span-DOOR_WIDTH)/2,offset=(DOOR_WIDTH+side)/2;return p.axis==='x'?[{x:p.x-offset,z:p.z,w:side,d:WALL_THICKNESS,rot:0},{x:p.x+offset,z:p.z,w:side,d:WALL_THICKNESS,rot:0}]:[{x:p.x,z:p.z-offset,w:WALL_THICKNESS,d:side,rot:0},{x:p.x,z:p.z+offset,w:WALL_THICKNESS,d:side,rot:0}];})
]);
function hitsBox(p,b,r){const dx=p.x-b.x,dz=p.z-b.z,c=Math.cos(b.rot||0),s=Math.sin(b.rot||0),x=dx*c-dz*s,z=dx*s+dz*c,qx=Math.max(Math.abs(x)-b.w/2,0),qz=Math.max(Math.abs(z)-b.d/2,0);return qx*qx+qz*qz<r*r||(r===0&&Math.abs(x)<b.w/2&&Math.abs(z)<b.d/2);}
function clearPoint(p,open,ignoreDoors=false,r=0){
 if(!Number.isFinite(p.x)||!Number.isFinite(p.z))return false;if(p.f===-1)return basementFits(p,r);if(p.f===2&&Math.abs(p.x-30)<.475+r&&Math.abs(p.z-30)<.44+r)return false;
 if(p.f===0&&p.escaped)return exteriorFits(p,r);
 // Detached camera room across the visible fibre span; reachable only by rope.
 if(p.f===3&&p.x>65)return p.x-r>=70.5&&p.x+r<=81.5&&p.z-r>=1.5&&p.z+r<=10.5&&!(p.x+r>77&&p.x-r<80&&p.z+r>2&&p.z-r<4);
 const tiles=WORLD.floors[p.f];if(!tiles)return false;
 for(const dx of [-r,r])for(const dz of [-r,r]){
  const x=Math.round((p.x+dx)/CELL_X),z=Math.round((p.z+dz)/CELL),tile=tiles[z]?.[x];
  if(!tile||tile==='#'||(tile==='D'&&!ignoreDoors&&!open[id(p.f,x,z)]))return false;
 }
 return !furniture[p.f].some(b=>hitsBox(p,b,r))&&!architecture[p.f].some(b=>hitsBox(p,b,r));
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
