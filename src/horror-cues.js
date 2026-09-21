// Snapshot-driven audio timing. A reconnect/teleport must never dump queued steps.
export function sashaStepCue(previous, actor, time, floor, stage){
 if(!actor)return {state:null,cue:null};
 const state={x:actor.x,z:actor.z,f:actor.f,time,lastStep:previous?.lastStep??time,distance:previous?.distance??0};
 if(!previous||time<=previous.time||time-previous.time>1||actor.f!==previous.f){state.distance=0;state.lastStep=time;return {state,cue:null};}
 const distance=Math.hypot(actor.x-previous.x,actor.z-previous.z);
 if(distance>3||actor.stunnedUntil>time||actor.state==='STUNNED'||!['hunt','fire'].includes(stage)){state.distance=0;return {state,cue:null};}
 state.distance+=distance;
 if(state.distance>=.85&&time-state.lastStep>=.32){state.distance=0;state.lastStep=time;return {state,cue:actor.f===floor?{x:actor.x,z:actor.z,f:actor.f}:null};}
 return {state,cue:null};
}
