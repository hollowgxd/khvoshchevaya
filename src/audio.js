import {DonRecordings} from './don-recordings.js';
import {sashaStepCue,donVoiceCue,donVocalEnvelope} from './horror-cues.js';
export class Sound {
 constructor(){this.recordings=new DonRecordings(this);this.volume=.55;this.seen=0;this.muted=false;this.floorBeds=[];this.stats={steps:0,donSteps:0,sashaSteps:0,howls:0,screams:0};this.nextHowl=0;this.sashaAudio=null;}
 async start(){
  if(this.ctx){await this.ctx.resume();return;}
  this.ctx=new (window.AudioContext||window.webkitAudioContext)();const c=this.ctx;
  this.master=c.createGain();this.master.gain.value=this.volume*.55;
  const limiter=c.createDynamicsCompressor();limiter.threshold.value=-14;limiter.knee.value=12;limiter.ratio.value=16;limiter.attack.value=.003;limiter.release.value=.18;
  this.master.connect(limiter);limiter.connect(c.destination);
  const buffer=c.createBuffer(1,c.sampleRate*3,c.sampleRate),data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  this.noiseBuffer=buffer;
  this.recordings.load(); // Do not await fetch: preserve click gesture/pointer lock.
  // Continuous, floor-local machinery. No vertical panner bleed through ceilings.
  for(let f=0;f<4;f++){
   const bed=c.createGain();bed.gain.value=0;bed.connect(this.master);this.floorBeds.push(bed);
   const layer=(type,freq,q,level)=>{const src=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain();src.buffer=buffer;src.loop=true;filter.type=type;filter.frequency.value=freq;filter.Q.value=q;gain.gain.value=level;src.connect(filter);filter.connect(gain);gain.connect(bed);src.start(0,f*.47);return gain;};
   layer('lowpass',190+f*30,.7,.16); // air conditioning rumble
   const fan=layer('bandpass',480+f*90,.65,.055); // fan blades / air vents
   layer('highpass',2200,.7,f===3?.026:.009); // server cooling and CRT hiss
   const lfo=c.createOscillator(),depth=c.createGain();lfo.frequency.value=.7+f*.13;depth.gain.value=.016;lfo.connect(depth);depth.connect(fan.gain);lfo.start();
   for(const [freq,level] of [[50,.032],[100,.009],[f===3?840:15600,.0015]]){const hum=c.createOscillator(),gain=c.createGain();hum.frequency.value=freq;gain.gain.value=level;hum.connect(gain);gain.connect(bed);hum.start();}
  }
 }
 setVolume(v){this.volume=Math.max(0,Math.min(1,v));if(this.master)this.master.gain.setTargetAtTime(this.volume*.55,this.ctx.currentTime,.1);if(this.intro)this.intro.volume=this.volume*.85;}
 briefing(){if(!this.ctx)return;this.intro?.pause();this.intro=new Audio(import.meta.env.BASE_URL+'audio/sasha-intro.mp3');this.intro.volume=this.volume*.85;this.intro.play().catch(()=>{});}
 stopBriefing(){this.intro?.pause();}
 // One-shot voice with bounded gain, optional floor-local spatialisation and timbre.
 tone(freq,duration=.2,gain=.12,position=null,noise=false,options={}){
  if(!this.ctx)return;const c=this.ctx,t=c.currentTime+(options.delay||0),src=noise?c.createBufferSource():c.createOscillator();
  if(noise){src.buffer=this.noiseBuffer;src.loop=true;}else{src.type=options.wave||'sine';src.frequency.setValueAtTime(freq,t);src.frequency.exponentialRampToValueAtTime(Math.max(20,options.endFreq||freq*.6),t+duration);}
  const filter=c.createBiquadFilter();filter.type=options.filter||(noise?'lowpass':'allpass');filter.frequency.setValueAtTime(options.cutoff||freq,t);filter.Q.value=options.q||.7;
  if(options.endCutoff)filter.frequency.exponentialRampToValueAtTime(options.endCutoff,t+duration);
  const env=c.createGain();env.gain.setValueAtTime(.0001,t);env.gain.linearRampToValueAtTime(Math.min(.8,gain),t+Math.min(.012,duration*.2));env.gain.exponentialRampToValueAtTime(.0001,t+duration);src.connect(filter);filter.connect(env);
  let pan;
  if(position){pan=c.createPanner();pan.panningModel='HRTF';pan.distanceModel='inverse';pan.refDistance=3;pan.maxDistance=40;pan.rolloffFactor=1.1;pan.positionX.value=position.x;pan.positionY.value=position.f*5+1;pan.positionZ.value=position.z;env.connect(pan);pan.connect(this.master);}else env.connect(this.master);
  src.onended=()=>{src.disconnect();filter.disconnect();env.disconnect();pan?.disconnect();};src.start(t);src.stop(t+duration+.02);
 }
 footstep(e,p){
  this.stats.steps++;const own=e.actorId===p.id||(!e.actorId&&Math.hypot(e.x-p.x,e.z-p.z)<.65),pos=own?null:e;
  const crouch=e.crouch||e.crawling,level=crouch?.3:1;
  this.tone(86+Math.random()*12,.16,.26*level,pos,false,{endFreq:43});
  this.tone(1800,.095,.24*level,pos,true,{filter:'lowpass',cutoff:1800});
  this.tone(650,.15,.1*level,pos,true,{filter:'bandpass',cutoff:650,delay:.045});
 }
 donStep(e){
  this.stats.donSteps++;if(this.recordings.step(e))return;this.tone(62,.29,.43,e,false,{endFreq:28});
  // Inharmonic gliding partials and resonant noise: steel blade scraping steel.
  this.tone(2450,.54,.19,e,true,{filter:'bandpass',cutoff:2450,endCutoff:950,q:5});
  this.tone(1730,.48,.075,e,false,{wave:'sawtooth',endFreq:610,filter:'bandpass',cutoff:1700,q:2});
  this.tone(2870,.37,.035,e,false,{wave:'triangle',endFreq:1320,delay:.06});
  this.tone(431,.85,.085,e,false,{wave:'triangle',endFreq:428,delay:.12});
  this.tone(997,.65,.035,e,false,{wave:'sine',endFreq:1003,delay:.13});
  // Loose heel hardware: a second asymmetrical strike and a short chain rattle.
  this.tone(3180,.14,.10,e,true,{filter:'bandpass',cutoff:3180,q:6,delay:.075});
  this.tone(683,.4,.07,e,false,{endFreq:673,delay:.09});
 }
 donSob(e){
  if(!this.ctx)return;this.stats.donSobs=(this.stats.donSobs||0)+1;if(this.recordings.breath(e))return;
  const c=this.ctx,t=c.currentTime,duration=2.25;
  const voice=c.createOscillator(),flutter=c.createOscillator(),depth=c.createGain(),breath=c.createBufferSource(),pan=c.createPanner();
  voice.type='sawtooth';voice.frequency.setValueAtTime(109,t);
  for(const [at,hz] of [[.12,148],[.28,73],[.39,132],[.62,177],[.82,65],[1.04,123],[1.32,86],[1.72,57],[2.23,42]])voice.frequency.exponentialRampToValueAtTime(hz,t+at);
  flutter.frequency.value=31;depth.gain.value=8;flutter.connect(depth);depth.connect(voice.frequency);
  breath.buffer=this.noiseBuffer;breath.loop=true;
  pan.panningModel='HRTF';pan.distanceModel='inverse';pan.refDistance=2.3;pan.maxDistance=28;pan.rolloffFactor=1.6;pan.positionX.value=e.x;pan.positionY.value=e.f*5+2.65;pan.positionZ.value=e.z;
  const gate=c.createGain(),active={pan,gate};pan.connect(gate);gate.connect(this.master);(this.activeDonSobs??=new Set()).add(active);
  const nodes=[];
  for(const [source,freq,q,level] of [[voice,490,3.1,.28],[voice,1190,4,.14],[voice,2390,5,.055],[breath,780,1.2,.23]]){
   const filter=c.createBiquadFilter(),gain=c.createGain();filter.type='bandpass';filter.frequency.setValueAtTime(freq,t);filter.frequency.exponentialRampToValueAtTime(freq*.55,t+duration);filter.Q.value=q;
   for(let i=0;i<=90;i++)gain.gain.linearRampToValueAtTime(.00001+donVocalEnvelope(i/40)*level,t+i/40);
   source.connect(filter);filter.connect(gain);gain.connect(pan);nodes.push(filter,gain);
  }
  for(const source of [voice,flutter,breath]){source.start(t);source.stop(t+duration+.02);}
  voice.onended=()=>{this.activeDonSobs.delete(active);for(const n of [voice,flutter,depth,breath,pan,gate,...nodes])n.disconnect();};
 }
 sashaStep(e){
  this.stats.sashaSteps++;
  // Ordinary shoes: same dry heel/sole palette as players, no welding/metal.
  this.tone(90,.16,.26,e,false,{endFreq:43});
  this.tone(1800,.095,.24,e,true,{filter:'lowpass',cutoff:1800});
  this.tone(650,.15,.1,e,true,{filter:'bandpass',cutoff:650,delay:.045});
 }
 howl(p,time){
  this.stats.howls++;
  const a=time*.37,e={x:p.x+Math.sin(a)*13,z:p.z+Math.cos(a)*13,f:p.f};
  this.tone(104,5.8,.10,e,false,{wave:'sawtooth',endFreq:67,filter:'bandpass',cutoff:470,endCutoff:220,q:3});
  this.tone(157,5.2,.07,e,false,{wave:'triangle',endFreq:112,filter:'bandpass',cutoff:720,endCutoff:340,q:2,delay:.4});
  this.tone(950,4.8,.09,e,true,{filter:'bandpass',cutoff:950,endCutoff:280,q:3,delay:.2});
 }
 scream(){
  if(!this.ctx)return;this.stats.screams++;if(this.recordings.scare())return;const c=this.ctx,t=c.currentTime;
  // Dissonant voice formants, pitch spasms and tremolo; loudness remains limited.
  for(const [base,formant] of [[153,740],[229,1450],[311,2450]]){
   const osc=c.createOscillator(),filter=c.createBiquadFilter(),gain=c.createGain(),vibrato=c.createOscillator(),depth=c.createGain();
   osc.type='sawtooth';osc.frequency.setValueAtTime(base,t);osc.frequency.exponentialRampToValueAtTime(base*3.2,t+.09);osc.frequency.exponentialRampToValueAtTime(base*1.8,t+.65);osc.frequency.exponentialRampToValueAtTime(base*.72,t+2.3);
   vibrato.frequency.value=29;depth.gain.value=base*.2;vibrato.connect(depth);depth.connect(osc.frequency);
   filter.type='bandpass';filter.frequency.value=formant;filter.Q.value=2.1;
   gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(.26,t+.018);
   for(let i=1;i<=15;i++)gain.gain.linearRampToValueAtTime(i%2?.12:.24,t+.08+i*.09);
   gain.gain.exponentialRampToValueAtTime(.0001,t+2.4);
   osc.connect(filter);filter.connect(gain);gain.connect(this.master);osc.start(t);vibrato.start(t);osc.stop(t+2.4);vibrato.stop(t+2.4);
   osc.onended=()=>{osc.disconnect();vibrato.disconnect();depth.disconnect();filter.disconnect();gain.disconnect();};
  }
  this.tone(65,1.2,.55,null,false,{endFreq:25});
  // A dry impact arrives before the sustained voice; subharmonics are kept behind
  // the limiter so the scare feels physical without turning into a volume spike.
  this.tone(3600,.075,.58,null,true,{filter:'bandpass',cutoff:3600,q:1.4});
  this.tone(47,1.65,.62,null,false,{wave:'triangle',endFreq:23,delay:.025});
  this.tone(118,1.8,.22,null,false,{wave:'sawtooth',endFreq:39,filter:'bandpass',cutoff:520,endCutoff:180,q:1.6,delay:.11});
  this.tone(1600,.25,.46,null,true,{filter:'bandpass',cutoff:1600,q:.8});
  this.tone(950,2.2,.23,null,true,{filter:'bandpass',cutoff:950,endCutoff:2900,q:.8});
  this.tone(5100,1.9,.09,null,true,{filter:'highpass',cutoff:4200,endCutoff:7800,q:.7,delay:.32});
  // A second, lower throat voice beats against the scream instead of increasing
  // its master level; ragged exhalation trails off into the room.
  this.tone(197,1.75,.12,null,false,{wave:'sawtooth',endFreq:73,filter:'bandpass',cutoff:1130,endCutoff:390,q:4,delay:.16});
  for(let i=0;i<3;i++)this.tone(650+i*280,.38,.075,null,true,{filter:'bandpass',cutoff:650+i*280,endCutoff:220,q:2,delay:1.45+i*.20});
 }
 update(s,p){
  if(!this.ctx||!p)return;const l=this.ctx.listener,t=this.ctx.currentTime;
  for(const [key,value] of Object.entries({positionX:p.x,positionY:p.f*5+1.6,positionZ:p.z,forwardX:-Math.sin(p.yaw),forwardY:0,forwardZ:-Math.cos(p.yaw),upX:0,upY:1,upZ:0})){if(l[key])l[key].setTargetAtTime(value,t,.04);}
  this.recordings.update(s,p);if(s.basement?.stage==='fall'&&p.inLift&&t>(this.nextFallSound||0)){this.nextFallSound=t+.7;this.tone(45,.8,.15,null,true,{filter:'lowpass',cutoff:400});this.tone(700,.22,.06,null,true);}
  this.floorBeds.forEach((bed,f)=>bed.gain.setTargetAtTime(f===p.f?1:0,t,.3));
  const step=sashaStepCue(this.sashaAudio,s.story?.sasha,s.time,p.f,s.story?.stage);this.sashaAudio=step.state;if(step.cue)this.sashaStep(step.cue);
  const vocal=donVoiceCue(this.donVoice,s.don,s.time,p,s.phase);this.donVoice=vocal.state;if(vocal.cue)this.donSob(vocal.cue);
  // A sustained sob travels with the mouth, and cannot leak through a floor
  // transition or keep sounding after Don is stunned/the match has ended.
  for(const {pan,gate} of this.activeDonSobs||[]){const d=s.don,audible=d&&s.phase==='playing'&&d.f===p.f&&d.state!=='STUNNED'&&!(d.stunnedUntil>s.time);gate.gain.setTargetAtTime(audible?1:0,t,.025);if(d){pan.positionX.setTargetAtTime(d.x,t,.025);pan.positionY.setTargetAtTime((d.y??d.f*5)+2.65,t,.025);pan.positionZ.setTargetAtTime(d.z,t,.025);}}
  if(!this.nextHowl)this.nextHowl=t+8;
  if(s.phase==='playing'&&t>=this.nextHowl){this.howl(p,t);this.nextHowl=t+19+(p.f*3);}
  for(const e of s.events){
   if(!Number.isFinite(e.id)||e.id<=this.seen)continue;this.seen=e.id;
   // Never replay stale event history when joining a room or resuming audio.
   if(Number.isFinite(e.time)&&s.time-e.time>2.5)continue;
   const sameFloor=e.f===p.f;
   if(e.type==='donStunned'){this.stats.donStuns=(this.stats.donStuns||0)+1;if(!this.recordings.stun())this.tone(150,1.8,.3,null,false,{wave:'sawtooth',endFreq:55});continue;}
   if(e.type==='caught'&&e.text===p.id){this.scream();continue;}
   if(e.type==='collapse'){this.tone(38,2.8,.55);this.tone(580,.8,.3,null,true);this.tone(160,2,.2,null,false,{delay:.5});continue;}
   if(!sameFloor)continue;
   if(e.type==='bossAttack'){this.tone(72,.9,.14,e,false,{wave:'sawtooth',endFreq:42});this.tone(980,.25,.09,e,false,{delay:.35});}
   if(e.type==='bossDefeated'){this.tone(55,2,.18,e);this.tone(440,1,.12,e,false,{delay:.25});}
   if(e.type==='roll')this.tone(280,.28,.06,e,true,{filter:'lowpass',cutoff:700});
   if(e.type==='step')this.footstep(e,p);
   if(e.type==='donStep'||e.type==='donStairs')this.donStep(e);
   if(e.type==='siegeBang'){this.tone(90,.6,.18,e,true);this.tone(420,.3,.12,e);}
   if(e.type==='extinguisher'||e.type==='floorAC')this.tone(620,1,.1,e,true,{filter:'lowpass',cutoff:1100});
   if(e.type==='ac')this.tone(480,3,.15,e,true,{filter:'lowpass',cutoff:950,endCutoff:200});
   if(e.type==='camera'||e.type==='wire'||e.type==='usb')this.tone(960,.18,.1,e);
   if(e.type==='recheck')this.tone(170,.6,.12,e,false,{wave:'sawtooth',endFreq:80});
   if(e.type==='door')this.tone(850,.55,.28,e,true);
   if(e.type==='metal'){this.tone(430,.8,.3,e);this.tone(1600,.9,.2,e,true);}
   if(['fragment','key'].includes(e.type)){this.tone(760,.4,.15,e);this.tone(540,.5,.1,e,false,{delay:.13});}
   if(e.type==='energy'){this.tone(800,.15,.1,e);this.tone(180,.55,.12,e,true);}
   if(e.type==='splice')this.tone(1400,.6,.10,e,true);
   if(e.type==='fiber')this.tone(650,.2,.08,e);
   if(e.type==='drone')this.tone(180,2,.10,e,false,{wave:'sawtooth'});
   if(e.type==='lift')this.tone(130,1.8,.16,e);
   if(e.type==='liftArrive'){this.tone(740,.55,.18,e);this.tone(990,.65,.09,e,false,{delay:.1});}
   if(e.type==='breath')this.tone(850,.9,.14,e,true,{filter:'bandpass',cutoff:850});
  }
 }
}
