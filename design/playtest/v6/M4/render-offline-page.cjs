// This function runs entirely inside a fresh, silent evaluation page. Native OfflineAudioContext's
// real graph does the DSP. The adapter only supplies a virtual event clock between batched suspensions:
// nodes are scheduled on the native sample timeline, and onended/source limits are processed before
// the next one or two game frames. No final gain, normalization, compression or synthetic events added.
module.exports=async function renderOffline(options){
 const {entry,frames,meta,mode,variant,files,duration=60}=options;
 const native=new OfflineAudioContext(2,48000*duration,48000),rate=native.sampleRate,real=()=>native.currentTime;
 const T=(n)=>Math.round(n*1e6)/1e6,sha=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(n=>n.toString(16).padStart(2,'0')).join('');
 const hashes=Object.fromEntries(Object.entries(files).map(([k,v])=>[v,k])), stats={fetched:{},unrecognizedAudio:[],decoded:{},started:{},starts:[],oscillators:0,noise:0,queue:[],phase:[],gains:[],bgm:[],gate:[],sourceFallbacks:0};
 const rndOld=Math.random;let seed=0xabb167;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 let time=0,currentTick=-1,ready=false,observing=false;const names=new WeakMap(),ctx=native,originalDecode=ctx.decodeAudioData.bind(ctx);
 // Observation taps on decode, not a replacement decoder. The byte hash must be an actual project asset.
 let jobs=0;ctx.decodeAudioData=async function(bytes,...rest){jobs++;try{const digest=await sha(bytes.slice(0)),name=hashes[digest]||'unknown:'+digest.slice(0,12),buffer=await originalDecode(bytes,...rest);names.set(buffer,name);stats.decoded[name]={bytesHash:digest,channels:buffer.numberOfChannels,sampleRate:buffer.sampleRate,samples:buffer.length};if(!hashes[digest])stats.unrecognizedAudio.push(name);return buffer;}finally{jobs--;}};
 // Record actual AudioParam automation and genuine sample starts. Defaults are logged at start.
 const start0=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){const key=names.get(this.buffer);if(key){stats.started[key]=(stats.started[key]||0)+1;stats.starts.push([currentTick,T(a[0]??time),key,T(this.playbackRate.value),T(this.loopStart),T(this.loopEnd),!!this.loop]);}else stats.noise++;return start0.apply(this,a);};
 const osc0=OscillatorNode.prototype.start;OscillatorNode.prototype.start=function(...a){stats.oscillators++;return osc0.apply(this,a);};
 const targets=new WeakMap(),tg0=AudioParam.prototype.setTargetAtTime;AudioParam.prototype.setTargetAtTime=function(v,a,t){const k=targets.get(this);if(k)stats.gains.push([currentTick,T(time),k,T(v),T(a),T(t)]);return tg0.apply(this,[v,a,t]);};
 const ramp0=AudioParam.prototype.linearRampToValueAtTime;AudioParam.prototype.linearRampToValueAtTime=function(v,at){const k=targets.get(this);if(k)stats.gate.push([currentTick,T(time),k,T(v),T(at)]);return ramp0.apply(this,[v,at]);};
 // Recording ends at a native OfflineAudioContext destination; no system AudioContext, no hardware output.
 const web=ctx,readTime=Object.getOwnPropertyDescriptor(BaseAudioContext.prototype,'currentTime').get;
 const stateGet=Object.getOwnPropertyDescriptor(BaseAudioContext.prototype,'state').get;
 // The baseline predates OfflineAudioContext support and tests state==='running'. Synthetic adapter reports a running scheduling clock
 // while OfflineAudioContext.suspend has paused the DSP between game ticks; the actual renderer/state is logged separately.
 const facade=new Proxy(ctx,{get(t,k){if(k==='currentTime')return time;if(k==='state')return 'running';const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v;}});
 const out=ctx.createGain();out.gain.value=1;out.connect(ctx.destination);
 const mixerModule=await import(entry),Mixer=mixerModule.EvidenceSoundscape,scene={sound:{context:facade,destination:out}},mix=new Mixer(scene);
 const settings={...meta.settings,muted:false,musicVolume:mode==='sfx'?0:100,effectsVolume:mode==='music'?0:100};
 mix.configure(settings);mix.setRegion(mode==='score-demo'?'sanctuary':meta.region,mode!=='score-demo');mix.setScore?.(mode==='score-demo'?'town':'boss',false);mix.update(1/60,false);
 // Warm caches through the *production* Soundscape loader. Never supply invented decoded PCM.
 if(mix.prepareScore)await mix.prepareScore();const expected=Object.keys(files).filter(f=>f.includes('/sfx/')).length;
 for(let n=0;n<240;n++){if(jobs===0&&Object.keys(stats.decoded).filter(f=>f.includes('/sfx/')).length>=expected)break;await new Promise(resolve=>setTimeout(resolve,12));}
 if(!mix.bus||!mix.musicBus)throw Error('Cannot observe native sound buses');
 targets.set(mix.musicBus.gain,'duckBus');targets.set(mix.bus.gain,'master');
 let lastDeck=null,peakDebt=0;const score=()=>{const d=mix.score?.current;if(d&&lastDeck!==d){targets.set(d.filter.frequency,'scoreFilter-'+d.key);targets.set(d.level.gain,'deck-'+d.key);lastDeck=d;stats.bgm.push([currentTick,T(time),d.key,mix.score.state,T(d.level.gain.value),T(d.env.to),T(d.env.end-d.env.start),names.get(d.source.buffer)||null]);}return d;};score();
 if(mode!=='music'&&mode!=='score-demo')mix.playWorldCue('boss-intro');
 const firstState={native:ctx.state,virtual:facade.state,assetCount:Object.keys(stats.decoded).length,expectedSfx:expected,loadedSfx:Object.keys(stats.decoded).filter(f=>f.includes('/sfx/')).length,score:mix.score?.state||null};
 if(firstState.loadedSfx<expected)throw Error('Real Foley bank did not decode: '+JSON.stringify(firstState));
 const demo=['town','dungeon','vault','boss','ending'];let lastTrack,phaseOn=false;
 let f=0;const maxF=duration*60,batch=1;
 const fullMusicScore=mode!=='sfx'&&variant!=='baseline',originalCallback=ctx.resume.bind(ctx);
 function runOne(row){currentTick=f;time=f/60;const actual=row.events;
  if(mode==='score-demo'){const track=demo[Math.min(4,Math.floor(time/2))];if(track!==lastTrack){lastTrack=track;mix.setScore(track,false);return true;}mix.update(1/60,false);score();return false;}
  if(actual.length)mix.consume(actual.filter(e=>!(e.type==='phase'&&e.data?.cinematic)),settings,row.listener);
  const wanted=(phaseOn||row.shift==='return')&&row.bossHp!==undefined&&row.bossHp>0;
  if(wanted!==phaseOn){phaseOn=wanted;stats.phase.push([f,T(time),phaseOn,row.shift||null]);}
  mix.setPhaseTwo?.(wanted);mix.update(1/60,false);score();
  if(row.shift||f%60===0)stats.queue.push([f,T(time),T(real()),T(mix.musicBus.gain.value),mix.activeVoices,mix.score?.state||null,mix.score?.current?.key||null,mix.score?.current?.filter.frequency.value??null,mode]);
  if(mix.score?.state==='fallback')stats.sourceFallbacks++;
  return false;
 }
 // Suspend one render quantum *after* the previous event, well before the next one.
 // Some native AudioSources start with no explicit timestamp; at each stop the natural clock error is < one 128-frame quantum.
 // Map currentTime to the actual native suspension clock, not the nominal key edge (including implicit source.start()).
 const atFrame=(i)=>Math.floor((i/60)*rate/128+1e-8)*128/rate;
 let nextSuspend=ctx.suspend(atFrame(0));const rendered=ctx.startRendering();
 while(f<maxF){await nextSuspend;time=readTime.call(ctx);const nativeAt=time;let newTrack=false;
  for(let i=0;i<batch&&f<maxF;i++,f++){newTrack=runOne(frames[Math.min(f,frames.length-1)])||newTrack;peakDebt=Math.max(peakDebt,Math.abs(time-nativeAt));}
  if(newTrack){await mix.prepareScore();score();const d=score();stats.bgm.push(['crossfade',currentTick,T(time),lastTrack,d&&T(d.env.end-d.env.start),[...(mix.score?.tails||[])].map(t=>[t.key,T(t.env.to),T(t.env.end-t.env.start)])]);}
  if(f<maxF)nextSuspend=ctx.suspend(atFrame(f));
  await originalCallback();
 }
 const buffer=await rendered;
 const left=buffer.getChannelData(0),right=buffer.getChannelData(1);let peak=0;for(let k=0;k<buffer.length;k++)peak=Math.max(peak,Math.abs(left[k]),Math.abs(right[k]));
 // Exact stereo float WAV, not dithered/quantized/peak-normalized. Single predictable header.
 const blob=new ArrayBuffer(44+buffer.length*8),dv=new DataView(blob),outf=new Float32Array(blob,44),u8=new Uint8Array(blob);function chars(i,x){for(const c of x)u8[i++]=c.charCodeAt(0);}
 chars(0,'RIFF');dv.setUint32(4,blob.byteLength-8,true);chars(8,'WAVE');chars(12,'fmt ');dv.setUint32(16,16,true);dv.setUint16(20,3,true);dv.setUint16(22,2,true);dv.setUint32(24,rate,true);dv.setUint32(28,rate*8,true);dv.setUint16(32,8,true);dv.setUint16(34,32,true);chars(36,'data');dv.setUint32(40,buffer.length*8,true);
 for(let k=0;k<buffer.length;k++){outf[k*2]=left[k];outf[k*2+1]=right[k];}
 window.__pcm=u8;
 const summary={variant,mode,sampleRate:rate,samplesPerChannel:buffer.length,channels:2,seconds:buffer.duration,samplePeak:peak,peakNativeTimeErrorMs:T(1000*peakDebt),firstState,fullMusicScore,recording:'Native OfflineAudioContext stereo Float32, pristine unity capture output; no system audio context, no post normalization.',rngSeed:'0xabb167 for sample variation only, combat already captured',...stats};mix.destroy();Math.random=rndOld;AudioBufferSourceNode.prototype.start=start0;OscillatorNode.prototype.start=osc0;AudioParam.prototype.setTargetAtTime=tg0;AudioParam.prototype.linearRampToValueAtTime=ramp0;return summary;
};
