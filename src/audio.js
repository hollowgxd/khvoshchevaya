export class Sound {
 constructor(){this.volume=.55;this.seen=0;this.muted=false;}
 async start(){
  if(this.ctx){await this.ctx.resume();return;}
  this.ctx=new (window.AudioContext||window.webkitAudioContext)();const c=this.ctx;this.master=c.createGain();this.master.gain.value=this.volume*.55;const limiter=c.createDynamicsCompressor();limiter.threshold.value=-12;limiter.knee.value=12;limiter.ratio.value=12;this.master.connect(limiter);limiter.connect(c.destination);
  const buffer=c.createBuffer(1,c.sampleRate*2,c.sampleRate);const data=buffer.getChannelData(0);let smooth=0;for(let i=0;i<data.length;i++){smooth=(smooth+(Math.random()*2-1)*.06)/1.03;data[i]=smooth*4;}this.noiseBuffer=buffer;
  const noise=c.createBufferSource();noise.buffer=buffer;noise.loop=true;const filter=c.createBiquadFilter();filter.type='lowpass';filter.frequency.value=240;this.ambient=c.createGain();this.ambient.gain.value=.12;noise.connect(filter);filter.connect(this.ambient);this.ambient.connect(this.master);noise.start();
  const hum=c.createOscillator();hum.frequency.value=50;const hg=c.createGain();hg.gain.value=.025;hum.connect(hg);hg.connect(this.master);hum.start();
  for(let f=0;f<4;f++){const fan=c.createBufferSource();fan.buffer=buffer;fan.loop=true;const filter=c.createBiquadFilter();filter.type='bandpass';filter.frequency.value=90+f*70;filter.Q.value=.7;const gain=c.createGain();gain.gain.value=f===3?.65:.18;const pan=c.createPanner();pan.panningModel='HRTF';pan.refDistance=3;pan.rolloffFactor=1;pan.positionX.value=f===3?14.4:36;pan.positionY.value=f*5+2;pan.positionZ.value=12;fan.connect(filter);filter.connect(gain);gain.connect(pan);pan.connect(this.master);fan.start();}

 }
 setVolume(v){this.volume=v;if(this.master)this.master.gain.setTargetAtTime(v*.55,this.ctx.currentTime,.1);if(this.intro)this.intro.volume=v*.85;}
 briefing(){if(!this.ctx)return;this.intro?.pause();this.intro=new Audio(import.meta.env.BASE_URL+'audio/sasha-intro.mp3');this.intro.volume=this.volume*.85;this.intro.play().catch(()=>{});}
 stopBriefing(){this.intro?.pause();}
 tone(freq,duration=.2,gain=.12,position=null,noise=false){if(!this.ctx)return;const c=this.ctx,t=c.currentTime,src=noise?c.createBufferSource():c.createOscillator();if(noise)src.buffer=this.noiseBuffer;else{src.type='sine';src.frequency.setValueAtTime(freq,t);src.frequency.exponentialRampToValueAtTime(Math.max(20,freq*.6),t+duration);}
 const env=c.createGain();env.gain.setValueAtTime(.001,t);env.gain.linearRampToValueAtTime(gain,t+.01);env.gain.exponentialRampToValueAtTime(.001,t+duration);src.connect(env);
 if(position){const pan=c.createPanner();pan.panningModel='HRTF';pan.distanceModel='inverse';pan.refDistance=2;pan.maxDistance=45;pan.rolloffFactor=1.4;pan.positionX.value=position.x;pan.positionY.value=position.f*5+1;pan.positionZ.value=position.z;env.connect(pan);pan.connect(this.master);src.onended=()=>{env.disconnect();pan.disconnect();};}else{env.connect(this.master);src.onended=()=>env.disconnect();}src.start();src.stop(t+duration);
 }
 scream(){if(!this.ctx)return;const c=this.ctx,t=c.currentTime;
  for(const [base,formant] of [[185,900],[271,1800],[390,2700]]){const osc=c.createOscillator(),filter=c.createBiquadFilter(),gain=c.createGain();osc.type='sawtooth';osc.frequency.setValueAtTime(base,t);osc.frequency.exponentialRampToValueAtTime(base*2.8,t+.13);osc.frequency.exponentialRampToValueAtTime(base*.65,t+1.4);filter.type='bandpass';filter.frequency.value=formant;filter.Q.value=3;gain.gain.setValueAtTime(.001,t);gain.gain.linearRampToValueAtTime(.21,t+.035);gain.gain.exponentialRampToValueAtTime(.001,t+1.5);osc.connect(filter);filter.connect(gain);gain.connect(this.master);osc.start(t);osc.stop(t+1.5);osc.onended=()=>{filter.disconnect();gain.disconnect();};}
  this.tone(45,1.3,.4);this.tone(900,.9,.23,null,true);
 }
 update(s,p){if(!this.ctx||!p)return;const l=this.ctx.listener,t=this.ctx.currentTime;for(const [key,value] of Object.entries({positionX:p.x,positionY:p.f*5+1.6,positionZ:p.z,forwardX:-Math.sin(p.yaw),forwardY:0,forwardZ:-Math.cos(p.yaw),upX:0,upY:1,upZ:0})){if(l[key])l[key].setTargetAtTime(value,t,.04);}this.ambient.gain.setTargetAtTime(.08+p.f*.05,t,.5);
 for(const e of s.events){if(e.id<=this.seen)continue;this.seen=e.id;
 if(e.type==='step')this.tone(95,.12,.08,e,true);
 if(e.type==='donStep'){this.tone(48,.35,.35,e);this.tone(100,.4,.18,e,true);}
 if(e.type==='door')this.tone(120,.55,.4,e,true);
 if(e.type==='metal'){this.tone(430,.8,.4,e);this.tone(69,.9,.3,e,true);}
 if(['fragment','key'].includes(e.type)){this.tone(760,.4,.15,e);setTimeout(()=>this.tone(540,.5,.1,e),130);}
 if(e.type==='lift')this.tone(130,1.8,.12,e);
 if(e.type==='collapse'){this.tone(38,2.8,.65);this.tone(580,.8,.4,null,true);setTimeout(()=>this.tone(160,2,.25),500);}
 if(e.type==='caught'&&e.text===p.id){this.scream();}
 if(e.type==='breath')this.tone(130,.9,.14,e,true);
 }
 }
}
