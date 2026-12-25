/** A score belongs to the game, not to the individual room that requested it. */
export type ScoreTrack='town'|'dungeon'|'vault'|'boss'|'ending';
export type ScoreArea='title'|'town'|'map'|'training'|'dungeon'|'results';
export function scoreForArea(area:ScoreArea,context:{boss?:boolean;vault?:boolean;victory?:boolean;ending?:boolean}={}):ScoreTrack|null{
  if(area==='title')return null;
  if(area==='results')return context.victory?'ending':null;
  if(area==='town'&&context.ending)return 'ending';
  if(area!=='dungeon')return 'town';
  return context.boss?'boss':context.vault?'vault':'dungeon';
}

// EndingChoice opens on top of the keeper's dialogue; both own a simulation
// pause lock. Neither is an audio pause when the ending is what is on screen.
export function scorePaused(focused:boolean,reasons:readonly string[],topPanel?:string):boolean{
  const ending=topPanel==='ending';
  return !focused||reasons.some(r=>r!=='transition'&&!(ending&&r.startsWith('panel:')));
}

// ?no-inline emits local, content-addressed binaries. Importing their URLs does
// not request a track: only the selected room spends bandwidth or decoded PCM.
const fileUrls=import.meta.glob<string>('/assets/audio/bgm/*.ogg',{eager:true,import:'default',query:'?url&no-inline'});
type Clip=ScoreTrack|'drum';
export function scoreUrl(key:Clip):string{
  const file=key==='drum'?'boss-phase-drum':`bgm-${key}`;
  return fileUrls[`/assets/audio/bgm/${file}.ogg`];
}
const FADE=.600, MASTER=1.32,BEAT=60/144, DOWNBEAT=.01025;
type Env={from:number;to:number;start:number;end:number};
interface Deck {
  key:ScoreTrack;source:AudioBufferSourceNode;filter:BiquadFilterNode;level:GainNode;
  started:number;offset:number;duration:number;env:Env;
}
function levelAt(env:Env,t:number){return env.end<=env.start?env.to:env.from+(env.to-env.from)*Math.min(1,Math.max(0,(t-env.start)/(env.end-env.start)));}
function ramp(deck:Deck,to:number,now:number,duration:number){
  const from=levelAt(deck.env,now),param=deck.level.gain;
  param.cancelScheduledValues(now);param.setValueAtTime(from,now);param.linearRampToValueAtTime(to,now+duration);
  deck.env={from,to,start:now,end:now+duration};
}
// The drum is an actual one-shot from the same score, not a second copy of
// the track. Lock to the original playhead even after pausing, or a late decode.
const accent:Readonly<Record<number,readonly [level:number,tuning:number]>>={2:[.38,.94],6:[.51,.96],7:[.25,1.045]};
export class ScorePlayer{
  private current:Deck|null=null;
  private tails=new Set<Deck>();
  private hits=new Map<AudioBufferSourceNode,GainNode>();
  private decoded=new Map<Clip,AudioBuffer>();private loads=new Map<Clip,Promise<AudioBuffer>>();
  private wanted:ScoreTrack|null=null;private on=false;private phase2=false;private generation=0;private disposed=false;
  private held:{key:ScoreTrack;offset:number}|undefined;private nextHalfBeat=0;
  // A failed main track enables the existing scene synth; a failed drum does not.
  state:'idle'|'loading'|'playing'|'fallback'='idle';
  preparation:Promise<void>=Promise.resolve();
  constructor(private readonly ctx:AudioContext,private readonly mix:GainNode){}
  private read(key:Clip):Promise<AudioBuffer>{
    const item=this.decoded.get(key);
    if(item){this.decoded.delete(key);this.decoded.set(key,item);return Promise.resolve(item);}
    const pending=this.loads.get(key);if(pending)return pending;
    const job=(async()=>{
      const url=scoreUrl(key);if(!url)throw new Error('Missing local score: '+key);
      const res=await fetch(url);if(!res.ok)throw new Error(`Cannot read local score ${res.status}`);
      const buffer=await this.ctx.decodeAudioData(await res.arrayBuffer());
      if(!(buffer.duration>0))throw new Error('Empty local score: '+key);
      if(!this.disposed){
        this.decoded.set(key,buffer);
        // The currently playing source/retiring source retain their own PCM.
        const full=[...this.decoded.keys()].filter(k=>k!=='drum');if(full.length>2)this.decoded.delete(full[0]);
      }
      return buffer;
    })().finally(()=>this.loads.delete(key));
    this.loads.set(key,job);return job;
  }
  select(key:ScoreTrack|null,phase2:boolean,on:boolean):void{
    if(this.disposed)return;
    const changed=this.wanted!==key||this.on!==on;
    const phase=this.phase2;this.phase2=key==='boss'&&phase2;
    if(!changed){if(phase!==this.phase2)this.setIntensity();return;}
    this.wanted=key;this.on=on;const token=++this.generation;
    this.preparation=Promise.resolve();
    if(!on||key===null){
      if(!on&&this.current&&this.current.key===key){const d=this.current;this.held={key,offset:(d.offset+this.ctx.currentTime-d.started)%d.duration};}
      if(this.held?.key!==key)this.held=undefined;
      this.stopDrums();this.fadeCurrent(on?FADE:.035);this.state='idle';return;
    }
    if(this.held?.key!==key)this.held=undefined;
    if(this.current?.key===key){this.state='playing';this.setIntensity();return;}
    if(typeof this.ctx.decodeAudioData!=='function'||typeof fetch!=='function'){this.fadeCurrent(FADE);this.state='fallback';return;}
    this.state='loading';
    const drum=key==='boss'?this.read('drum').then(()=>undefined,()=>undefined):undefined;
    const start=this.read(key).then(buffer=>{
      // Decoding is not cancelable in all browsers. Never attach a stale scene.
      if(this.disposed||token!==this.generation)return;
      const now=this.ctx.currentTime,source=this.ctx.createBufferSource(),filter=this.ctx.createBiquadFilter(),level=this.ctx.createGain();
      const offset=(this.held?.offset??0)%buffer.duration;this.held=undefined;
      source.buffer=buffer;source.loop=true;source.loopStart=0;source.loopEnd=buffer.duration;
      filter.type='lowpass';filter.Q.value=.65;filter.frequency.value=key==='boss'?(this.phase2?14500:3400):19000;
      level.gain.value=0;source.connect(filter);filter.connect(level);level.connect(this.mix);
      this.stopDrums();this.fadeCurrent(FADE);
      const d:Deck={key,source,filter,level,started:now,offset,duration:buffer.duration,env:{from:0,to:0,start:now,end:now}};
      this.current=d;source.onended=()=>this.cleanDeck(d);
      source.start(now,offset);ramp(d,MASTER,now,FADE);this.setIntensity();this.state='playing';
    }).catch(()=>{if(!this.disposed&&token===this.generation){this.stopDrums();this.fadeCurrent(FADE);this.state='fallback';}});
    this.preparation=drum?Promise.all([start,drum]).then(()=>undefined):start;
  }
  private cleanDeck(d:Deck){
    d.source.onended=null;d.source.disconnect();d.filter.disconnect();d.level.disconnect();this.tails.delete(d);
    if(this.current===d)this.current=null;
  }
  private fadeCurrent(duration:number){
    const d=this.current;if(!d)return;this.current=null;this.tails.add(d);
    const now=this.ctx.currentTime;ramp(d,0,now,duration);d.source.stop(now+duration);
  }
  private setIntensity(){
    const d=this.current;if(!d||d.key!=='boss')return;
    const now=this.ctx.currentTime,p=d.filter.frequency;
    p.cancelScheduledValues(now);p.setTargetAtTime(this.phase2?14500:3400,now,.105);
    this.stopDrums();this.nextHalfBeat=Math.max(0,Math.ceil((now-d.started+d.offset-DOWNBEAT)/(BEAT/2)-1e-7));
  }
  private stopDrums(){
    for(const [node,amp] of this.hits){node.onended=null;try{node.stop();}catch{/* already ended */}node.disconnect();amp.disconnect();}
    this.hits.clear();
  }
  tick(){
    const d=this.current,clip=this.decoded.get('drum');
    if(!this.on||!this.phase2||!d||d.key!=='boss'||!clip||this.state!=='playing')return;
    const now=this.ctx.currentTime,anchor=d.started-d.offset+DOWNBEAT,half=BEAT/2;
    this.nextHalfBeat=Math.max(this.nextHalfBeat,Math.ceil((now-anchor-.004)/half));
    while(anchor+this.nextHalfBeat*half<=now+.13){
      const n=this.nextHalfBeat++,voice=accent[n%8];if(!voice)continue;
      const at=Math.max(now,anchor+n*half),src=this.ctx.createBufferSource(),amp=this.ctx.createGain();
      src.buffer=clip;src.playbackRate.value=voice[1];amp.gain.value=voice[0];src.connect(amp);amp.connect(d.filter);
      this.hits.set(src,amp);src.onended=()=>{src.onended=null;this.hits.delete(src);src.disconnect();amp.disconnect();};src.start(at);
    }
  }
  dispose(){
    if(this.disposed)return;this.disposed=true;this.generation++;this.stopDrums();
    for(const d of [...this.tails,...(this.current?[this.current]:[])]){
      d.source.onended=null;try{d.source.stop();}catch{/* already ended */}this.cleanDeck(d);
    }
    this.loads.clear();this.decoded.clear();this.held=undefined;this.state='idle';
  }
}
