export const INTERPOLATION_DELAY=.1;

const lerp=(a,b,t)=>a+(b-a)*t;
const angle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;

function sameTransition(a,b){
 return a&&b&&a.from===b.from&&a.to===b.to&&a.kind===b.kind;
}

function entity(a,b,t){
 if(!a||!b||a.f!==b.f&&!sameTransition(a.transition,b.transition))return b||a;
 const result={...b,x:lerp(a.x,b.x,t),z:lerp(a.z,b.z,t),yaw:angle(a.yaw||0,b.yaw||0,t)};
 if(Number.isFinite(a.y)&&Number.isFinite(b.y))result.y=lerp(a.y,b.y,t);
 if(Number.isFinite(a.pitch)&&Number.isFinite(b.pitch))result.pitch=angle(a.pitch,b.pitch,t);
 if(sameTransition(a.transition,b.transition))result.transition={...b.transition,t:lerp(a.transition.t,b.transition.t,t)};
 return result;
}

function liftState(a,b,t){
 if(!a||!b)return b||a;
 if(a.moving&&b.moving&&a.floor===b.floor&&a.to===b.to&&a.duration===b.duration)return {...b,t:lerp(a.t,b.t,t)};
 return {...b};
}

export function addSnapshot(history,state,receivedAt){
 const previous=history.at(-1);
 const rosterChanged=previous&&Object.keys(state.players).sort().join(',')!==Object.keys(previous.state.players).sort().join(',');
 if(previous&&(state.phase!==previous.state.phase||state.time<previous.state.time||rosterChanged))history.length=0;
 history.push({state,receivedAt});
 while(history.length>30||history.length>2&&receivedAt-history[0].receivedAt>2000)history.shift();
}

export function renderSnapshot(history,localId,now,delay=INTERPOLATION_DELAY){
 const latest=history.at(-1);
 if(!latest||history.length<2)return latest?.state||null;
 const serverNow=latest.state.time+Math.max(0,Math.min(.25,(now-latest.receivedAt)/1000));
 const target=serverNow-delay;
 let before=history[0],after=history[0];
 for(const sample of history){
  if(sample.state.time<=target)before=sample;
  if(sample.state.time>=target){after=sample;break;}
  after=sample;
 }
 const span=after.state.time-before.state.time;
 const t=span>0?Math.max(0,Math.min(1,(target-before.state.time)/span)):1;
 const state={...latest.state,players:{...latest.state.players}};
 for(const id of Object.keys(state.players)){
  if(id===localId)continue;
  state.players[id]=entity(before.state.players[id],after.state.players[id],t)||latest.state.players[id];
 }
 state.don=entity(before.state.don,after.state.don,t);
 state.lift=liftState(before.state.lift,after.state.lift,t)||latest.state.lift;
 return state;
}
