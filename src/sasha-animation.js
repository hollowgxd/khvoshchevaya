// Presentation only: authoritative combat/cooldown/revival rules remain on the server.
export const SASHA_CLIPS=['Idle','Walk','Run','Attack','Stunned','Weld','Cool','Revive','Talk'];
export function sashaAnimation({stage,elapsed=0,actor,ally=false,revive=0,cooling=false,moving=false,time=0}){
 if(actor&&(actor.stunnedUntil>time||actor.state==='STUNNED'))return 'Stunned';
 if(stage==='cinematic')return elapsed>=14&&elapsed<25?'Weld':elapsed>=26&&elapsed<36?'Stunned':'Talk';
 if(stage==='escape')return 'Stunned';
 if(ally&&revive>0)return 'Revive';
 if(ally&&cooling)return 'Cool';
 if(!ally&&actor?.attack>0)return 'Attack';
 if(moving||actor?.stair)return !ally&&actor?.state==='CHASE'?'Run':'Walk';
 return 'Idle';
}
