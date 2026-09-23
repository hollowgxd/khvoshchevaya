// Operator-supplied recordings. All routes terminate at Sound.master, including
// office-wide stun echoes, so the existing volume control/limiter still applies.
export class DonRecordings {
 constructor(sound){this.sound=sound;this.buffers={};this.voices=new Set();this.stepIndex=0;}
 load(){
  if(this.loading)return this.loading;
  this.loading=(async()=>{
   const base=import.meta.env.BASE_URL+'audio/don/';
   const response=await fetch(base+'recordings.json');if(!response.ok)throw Error('Don audio manifest '+response.status);this.info=await response.json();
   await Promise.all(Object.entries(this.info).map(async([name,info])=>{const r=await fetch(base+info.file);if(!r.ok)throw Error('Don audio '+name+' '+r.status);this.buffers[name]=await this.sound.ctx.decodeAudioData(await r.arrayBuffer());}));
  })().catch(error=>{console.warn('Recorded Don audio unavailable; retaining synthesis fallback',error);});
  return this.loading;
 }
 play(name,position=null,{gain=1,range=20,follow=false,offset=0,duration,echo=false}={}){
  const c=this.sound.ctx,buffer=this.buffers[name];if(!c||!buffer)return null;
  const t=c.currentTime,length=Math.min(duration??buffer.duration,buffer.duration-offset);
  if(length<=0)return null;
  const src=c.createBufferSource(),env=c.createGain(),filter=c.createBiquadFilter(),gate=c.createGain();src.buffer=buffer;
  env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(gain,t+.005);env.gain.setValueAtTime(gain,t+Math.max(.006,length-.035));env.gain.linearRampToValueAtTime(0,t+length);
  filter.type='lowpass';filter.frequency.value=18000;
  src.connect(env);env.connect(filter);filter.connect(gate);
  const nodes=[src,env,filter,gate],voice={src,gate,filter,position,follow,range,name};
  if(position){const pan=c.createPanner();pan.panningModel='HRTF';pan.rolloffFactor=0;pan.positionX.value=position.x;pan.positionY.value=(position.y??position.f*5)+(name==='steps'?.18:2.65);pan.positionZ.value=position.z;gate.connect(pan);pan.connect(this.sound.master);voice.pan=pan;nodes.push(pan);}
  else gate.connect(this.sound.master);
  if(echo){
   // Finite, filtered reflections: no feedback loop and no floor attenuation.
   for(const [seconds,level] of [[.19,.32],[.43,.23],[.79,.15],[1.27,.09]]){
    const delay=c.createDelay(2),wet=c.createGain(),damping=c.createBiquadFilter();delay.delayTime.value=seconds;wet.gain.value=level;damping.type='lowpass';damping.frequency.value=2200-seconds*600;gate.connect(delay);delay.connect(damping);damping.connect(wet);wet.connect(this.sound.master);nodes.push(delay,damping,wet);
   }
  }
  this.voices.add(voice);this.positionVoice(voice,this.state,this.player,true);
  src.onended=()=>{const cleanup=()=>{this.voices.delete(voice);for(const n of nodes)n.disconnect();};if(echo)setTimeout(cleanup,1500);else cleanup();};
  src.start(t,offset,length);return voice;
 }
 positionVoice(voice,state,player,immediate=false){
  if(!voice.position||!player)return;
  const c=this.sound.ctx,p=voice.follow?(state?.don||voice.position):voice.position;
  const distance=Math.hypot(p.x-player.x,p.z-player.z),u=Math.max(0,Math.min(1,(distance-2)/(voice.range-2))),fade=1-u*u*(3-2*u);
  const audible=p.f===player.f&&state?.phase==='playing'&&(!voice.follow||(p.state!=='STUNNED'&&!(p.stunnedUntil>state.time)));
  const level=audible?fade*fade:0;
  if(immediate)voice.gate.gain.setValueAtTime(level,c.currentTime);else voice.gate.gain.setTargetAtTime(level,c.currentTime,.035);
  voice.filter.frequency.setTargetAtTime(650+15000*fade,c.currentTime,.06);
  if(voice.pan){voice.pan.positionX.setTargetAtTime(p.x,c.currentTime,.025);voice.pan.positionY.setTargetAtTime((p.y??p.f*5)+(voice.name==='steps'?.18:2.65),c.currentTime,.025);voice.pan.positionZ.setTargetAtTime(p.z,c.currentTime,.025);}
 }
 update(state,player){this.state=state;this.player=player;for(const voice of this.voices)this.positionVoice(voice,state,player);}
 step(position){
  if(!this.buffers.steps)return false;
  const offsets=this.info.steps.offsets?.length?this.info.steps.offsets:[0],offset=offsets[this.stepIndex++%offsets.length];
  this.play('steps',position,{gain:1.1,range:18,offset,duration:.65});return true;
 }
 breath(position){if(!this.buffers.breath)return false;if(![...this.voices].some(v=>v.name==='breath'))this.play('breath',position,{gain:.85,range:20,follow:true});return true;}
 scare(){if(!this.buffers.scare)return false;this.play('scare',null,{gain:1.65});return true;}
 stun(){
  if(!this.buffers.stun)return false;
  const t=this.sound.ctx.currentTime;if(t-(this.lastStun??-Infinity)<.3)return true;this.lastStun=t;
  // A fresh hit may replace an old long screech; never stack unbounded loops.
  for(const v of this.voices)if(v.name==='stun')try{v.src.stop();}catch{}
  this.play('stun',null,{gain:1.05,echo:true});return true;
 }
}
