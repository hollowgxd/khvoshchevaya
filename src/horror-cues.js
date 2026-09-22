// Snapshot-driven audio timing. A reconnect/teleport must never dump queued steps.
export const DON_VOICE_PERIOD=5.6;
export function donVocalEnvelope(time){
 const t=((time%DON_VOICE_PERIOD)+DON_VOICE_PERIOD)%DON_VOICE_PERIOD;
 return [[0,.28,.4],[.38,.8,.7],[.95,2.15,1]].reduce((v,[a,b,g])=>v+(t>=a&&t<b?Math.sin(Math.PI*(t-a)/(b-a))*g:0),0);
}
export function donVoiceCue(previous,actor,time,player,phase){
 const cycle=Math.floor(time/DON_VOICE_PERIOD),state={cycle,time};
 if(!actor||phase!=='playing'||actor.f!==player.f||actor.state==='STUNNED'||actor.stunnedUntil>time||Math.hypot(actor.x-player.x,actor.z-player.z)>24)return {state,cue:null};
 const fresh=previous&&time>previous.time&&time-previous.time<1&&cycle>previous.cycle;
 return {state,cue:fresh?{x:actor.x,z:actor.z,f:actor.f}:null};
}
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
