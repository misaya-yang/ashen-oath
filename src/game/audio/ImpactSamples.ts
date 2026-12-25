import banks from './impact-samples.json';

export type ImpactGroup=keyof typeof banks;
type Bytes=(name:string)=>Promise<ArrayBuffer>;
type StageCue='edge'|'omen'|'lamp';
type State={clips:Map<ImpactGroup,AudioBuffer[]>;cues:Map<string,AudioBuffer>;ready:Promise<void>};
const cache=new WeakMap<AudioContext,State>();

const PRIORITY_GROUPS:readonly ImpactGroup[]=[
  'parry-ring','shield-bash','blade-light','blade-heavy','blade-finish',
  'flesh-tear','flesh-heavy','hero-hurt','hero-effort',
  'body','flesh','bone','metal','swing','weight','wood','spirit',
];

/** Interleave take 0 of critical combat families first so first-frame impacts
 * and parries never wait behind later takes of unrelated cues. */
export function impactDecodePlan():{group:ImpactGroup;name:string;index:number}[]{
  const all=Object.keys(banks) as ImpactGroup[];
  const ordered=[...PRIORITY_GROUPS.filter(g=>Object.hasOwn(banks,g)),...all.filter(g=>!PRIORITY_GROUPS.includes(g))];
  const maxTakes=ordered.reduce((n,g)=>Math.max(n,banks[g].length),0);
  const jobs:{group:ImpactGroup;name:string;index:number}[]=[];
  for(let index=0;index<maxTakes;index++){
    for(const group of ordered){
      const name=banks[group][index];
      if(name)jobs.push({group,name,index});
    }
  }
  return jobs;
}

function start(ctx:AudioContext,read?:Bytes):State{
  const known=cache.get(ctx);
  if(known)return known;
  const clips=new Map<ImpactGroup,AudioBuffer[]>(),state:State={clips,cues:new Map(),ready:Promise.resolve()};
  cache.set(ctx,state);
  if(typeof ctx.decodeAudioData!=='function'||!read&&typeof document==='undefined')return state;
  const bank=read?undefined:import('./impactBank').catch(()=>null);
  const source:Bytes=read??(async name=>{
    const result=await fetch((await bank)?.sampleUrl(name)??new URL('assets/audio/sfx/'+name,document.baseURI));
    if(!result.ok)throw new Error(`音采样 ${result.status}`);
    return result.arrayBuffer();
  });
  // Keep the initial burst under six concurrent fetch/decode jobs on mobile.
  // Publish surviving takes in authored order as they arrive so one broken
  // or slow file cannot mute an otherwise ready family.
  const jobs=impactDecodePlan();
  const partial=new Map<ImpactGroup,(AudioBuffer|undefined)[]>();
  for(const group of Object.keys(banks) as ImpactGroup[])partial.set(group,[]);
  let next=0;
  async function worker(){
    while(next<jobs.length){
      const {group,name,index}=jobs[next++];
      let clip:AudioBuffer;
      try{clip=await ctx.decodeAudioData(await source(name));}catch{continue;}
      // Unlike round-robin materials these three have distinct meanings. A
      // missing warning must never move another sound into the warning slot.
      if(group==='stage-cues'){state.cues.set(name,clip);continue;}
      const takes=partial.get(group)!;takes[index]=clip;
      clips.set(group,takes.filter((take):take is AudioBuffer=>!!take));
    }
  }
  state.ready=Promise.all(Array.from({length:Math.min(6,jobs.length)},worker)).then(()=>{});
  return state;
}
/** Warm a real offline rendering context from the same encoded masters before scheduling its event tape. */
export function prepareImpactSamples(ctx:AudioContext,read?:Bytes):Promise<void>{return start(ctx,read).ready;}

export class ImpactSamples{
  private readonly samples:Map<ImpactGroup,AudioBuffer[]>;
  private readonly cues:State['cues'];
  private active=new Map<ImpactGroup,Set<AudioBufferSourceNode>>();
  private previous=new Map<ImpactGroup,number>();
  private lastContact=-Infinity;
  private lastRank=0;
  private streak=0;
  constructor(private ctx:AudioContext,private bus:GainNode,private readonly level:()=>number=()=>1){
    const bank=start(ctx);
    this.samples=bank.clips;this.cues=bank.cues;
  }
  has(group:ImpactGroup){return !!this.samples.get(group)?.length;}
  /** Physical contacts, not releases or cues: the highest-rank follow-up can still cut through that 30ms cluster. */
  contactPitch(rank:number):number|undefined{
    const t=this.ctx.currentTime;
    if(t-this.lastContact<.030-1e-7&&rank<=this.lastRank)return;
    this.streak=t-this.lastContact<.65?Math.min(9,this.streak+1):0;
    this.lastContact=t;this.lastRank=rank;return 1+this.streak*.028;
  }
  cue(name:StageCue,volume:number,pan:number,rate=1){
    const clip=this.cues.get('v72-'+name+'.ogg');
    return !!clip&&this.startClip('stage-cues',clip,volume,pan,rate);
  }
  play(group:ImpactGroup,volume:number,pan:number,rate=1){
    const clips=this.samples.get(group);
    if(!clips?.length)return false;
    let i=Math.floor(Math.random()*clips.length);
    if(clips.length>1&&this.previous.get(group)===i)i=(i+1)%clips.length;
    this.previous.set(group,i);
    return this.startClip(group,clips[i],volume,pan,rate);
  }
  private startClip(group:ImpactGroup,clip:AudioBuffer,volume:number,pan:number,rate:number){
    volume*=this.level();
    if(volume<=0)return true;
    let active=this.active.get(group);
    if(!active){active=new Set();this.active.set(group,active);}
    if(active.size>=4)return true;
    const node=this.ctx.createBufferSource(),gain=this.ctx.createGain();
    const stereo=typeof this.ctx.createStereoPanner==='function'?this.ctx.createStereoPanner():undefined;
    node.buffer=clip;
    node.playbackRate.value=rate*(.94+.12*Math.random());
    gain.gain.value=volume;
    node.connect(gain);
    if(stereo){gain.connect(stereo);stereo.pan.value=pan;stereo.connect(this.bus);}
    else gain.connect(this.bus);
    active.add(node);
    node.onended=()=>{active.delete(node);node.disconnect();gain.disconnect();stereo?.disconnect();};
    node.start();
    return true;
  }
  strike(material:string,heavy:boolean,pan:number,level:number){
    const group:ImpactGroup=material==='bone'||material==='wood'||material==='metal'||material==='spirit'?material:'flesh';
    if(!this.has(group)||!this.has('body')||heavy&&!this.has('weight'))return false;
    this.play('body',.70*level,pan);this.play(group,.60*level,pan);
    if(heavy)this.play('weight',.62*level,pan);
    return true;
  }
  destroy(){
    for(const list of this.active.values())for(const node of list){try{node.stop();}catch{}node.disconnect();}
    this.active.clear();this.previous.clear();
  }
}
