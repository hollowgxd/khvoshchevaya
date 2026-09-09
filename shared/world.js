import {propFootprints} from './props.js';
export const SIZE=21, CELL=2.4, CELL_X=3, FLOOR_HEIGHT=5;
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
 const floors=[],spawns=[],hides=[],doors=[],props=[],signs=[],stairs=[],elevators=[];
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
  // Bathrooms are enclosed deliberately; each has a stall and a basin.
  wall(1,15,4,'x',[1]);wall(5,15,5,'z',[2]);door(2,15);
  const reserved=new Set();
  for(const [x,z] of spawnCoords[f]){g[z][x]='.';spawns.push({...pos(x,z,f),id:`fragment-${f}-${x}-${z}`});reserved.add(`${x},${z}`);}
  const hideCoords=[[2,6],[18,6],[8,14],[18,18],[2,18]];
  for(const [x,z] of hideCoords){g[z][x]='.';hides.push({...pos(x,z,f),id:`hide-${f}-${x}-${z}`,kind:x===2&&z===18?'кабинка':'шкаф'});reserved.add(`${x},${z}`);}
  for(const [x,z] of [[2,10],[18,10]]){g[z][x]='.';stairs.push({...pos(x,z,f),id:`stairs-${f}-${x}`,up:x===2});reserved.add(`${x},${z}`);}
  for(let z=1;z<=3;z++)for(let x=9;x<=11;x++){g[z][x]='.';reserved.add(`${x},${z}`);}
  for(let z=3;z<=10;z++)g[z][10]='.';
  elevators.push({...pos(10,2,f),id:`lift-${f}`});
  // Fixed furniture arrangements; no random layout generation.
  const layouts=[
   [[3,4,'desk'],[8,3,'desk'],[10,5,'desk'],[15,5,'desk'],[18,3,'plant'],[8,10,'reception'],[12,10,'chair'],[14,10,'chair'],[7,2,'vending'],[10,14,'cabinet'],[15,15,'desk'],[18,14,'plant'],[6,18,'crate']],
   [[4,4,'desk'],[7,4,'desk'],[10,4,'desk'],[4,7,'desk'],[7,7,'desk'],[10,7,'desk'],[15,2,'table'],[17,4,'chair'],[15,7,'printer'],[8,14,'desk'],[10,14,'desk'],[15,16,'crate'],[16,17,'crate'],[18,15,'desk'],[7,18,'vending']],
   [[3,2,'shelf'],[3,5,'shelf'],[7,2,'shelf'],[7,5,'shelf'],[9,2,'shelf'],[12,3,'cabinet'],[16,2,'shelf'],[18,4,'panel'],[3,14,'crate'],[8,16,'shelf'],[12,16,'shelf'],[16,14,'shelf'],[18,17,'panel'],[10,19,'crate']],
   [[3,2,'rack'],[3,6,'rack'],[6,2,'rack'],[6,5,'rack'],[9,2,'rack'],[9,5,'rack'],[14,2,'ups'],[14,6,'ups'],[17,5,'tools'],[9,14,'rack'],[9,16,'rack'],[12,14,'rack'],[12,18,'rack'],[16,14,'desk'],[18,18,'panel']]
  ];
  for(const [x,z,kind] of [...layouts[f],[3,19,'toilet'],[1,17,'basin']]){
   if(g[z][x]==='.'&&!reserved.has(`${x},${z}`)){g[z][x]='B';props.push({...pos(x,z,f),kind,rot:(x+z)%4*Math.PI/2});}
  }
  // Keep soldering room and starting area navigable.
  if(f===3){g[3][18]='.';g[3][17]='.';}
  for(let i=0;i<4;i++)signs.push({...pos([4,10,16,19][i],[8,12,9,5][i],f),asset:POSTER_ASSETS[(f*4+i)%POSTER_ASSETS.length]});
  floors.push(g);
 }
 return {floors,spawns,hides,doors,props,signs,stairs,elevators,final:pos(18,3,3),start:pos(10,4,0)};
}
export const WORLD=makeWorld();
export function walkable(f,x,z,open={},ignoreDoors=false){const t=WORLD.floors[f]?.[z]?.[x];return !!t&&t!=='#'&&t!=='B'&&(t!=='D'||ignoreDoors||open[id(f,x,z)]);}
export const PLAYER_RADIUS=.24;
const furniture=WORLD.floors.map((_,f)=>WORLD.props.filter(p=>p.f===f).flatMap(p=>propFootprints(p.kind).map(b=>({x:p.x+b.x,z:p.z+b.z,w:b.w,d:b.d}))));
function clearPoint(p,open,ignoreDoors=false,r=0){
 const tiles=WORLD.floors[p.f];if(!tiles||!Number.isFinite(p.x)||!Number.isFinite(p.z))return false;
 for(const dx of [-r,r])for(const dz of [-r,r]){
  const x=Math.round((p.x+dx)/CELL_X),z=Math.round((p.z+dz)/CELL),tile=tiles[z]?.[x];
  if(!tile||tile==='#'||(tile==='D'&&!ignoreDoors&&!open[id(p.f,x,z)]))return false;
 }
 return !furniture[p.f].some(b=>Math.abs(p.x-b.x)<b.w/2+r&&Math.abs(p.z-b.z)<b.d/2+r);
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
