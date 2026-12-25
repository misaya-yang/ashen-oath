import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {vi} from 'vitest';

// This adapter records *calls made by the shipped mixer*, not a parallel
// mixer. It never creates an OS audio device. Its fake decoder identifies a
// real local clip by the digest of the exact bytes requested. The separate
// native-codec / PCM and real loopback checks do not use this adapter.
const root=fileURLToPath(new URL('../../../',import.meta.url));
const hash=(v:Uint8Array)=>createHash('sha256').update(v).digest('hex');
export function fileBytes(s:string){return readFileSync(path.join(root,s));}
function walk(d:string):string[]{return readdirSync(path.join(root,d),{withFileTypes:true}).flatMap(p=>
  p.isDirectory()?walk(d+'/'+p.name):p.name.endsWith('.ogg')?[d+'/'+p.name]:[]);}
export const localClips=()=>walk('assets/audio');
function oggPackets(bytes:Uint8Array){
 const b=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength),packets:Buffer[]=[];
 let bits:Buffer[]=[];let off=0;let last=0n;let serial:number|undefined;let ix=0;let sawEOS=false;
 while(off<b.length){
  if(b.length-off<27||b.toString('ascii',off,off+4)!=='OggS'||b[off+4]!==0)throw Error('truncated Ogg page');
  if(serial===undefined){serial=b.readUInt32LE(off+14);if(!(b[off+5]&2))throw Error('no beginning of stream');}
  if(b.readUInt32LE(off+14)!==serial||b.readUInt32LE(off+18)!==ix++)throw Error('inconsistent Ogg stream');
  const n=b[off+26],size=off+27+n;let data=size,segments=off+27;
  if(size>b.length)throw Error('truncated Ogg segments');
  for(let j=0;j<n;j++){const span=b[segments+j];if(data+span>b.length)throw Error('truncated Ogg packet');
   if(packets.length<3)bits.push(b.subarray(data,data+span));data+=span;
   if(span<255&&packets.length<3){packets.push(Buffer.concat(bits));bits=[];}
  }
  const g=b.readBigInt64LE(off+6);if(g>=0)last=g;sawEOS=!!(b[off+5]&4);off=data;
 }
 if(packets.length<3||!sawEOS)throw Error('incomplete Ogg stream');
 return {first:packets[0],last:Number(last)};
}
export function clipFormat(bytes:Uint8Array){
 const {first,last}=oggPackets(bytes),opus=first.toString('ascii',0,8)==='OpusHead';
 if(!opus&&first.toString('ascii',1,7)!=='vorbis')throw Error('not Opus or Vorbis');
 const channels=opus?first[9]:first[11],rate=opus?48000:first.readUInt32LE(12);
 const duration=(last-(opus?first.readUInt16LE(10):0))/rate;
 return {codec:opus?'opus':'vorbis',channels,rate,duration,kbps:bytes.length*8/duration/1000};
}

type Schedule={op:string;v:number;t:number;tc?:number};
export class ProbeParam{
 events:Schedule[]=[];private base:number;
 constructor(value=0){this.base=value;}
 set value(v:number){this.base=v;}get value(){return this.base;}
 setValueAtTime(v:number,t:number){this.events.push({op:'set',v,t});return this;}
 setTargetAtTime(v:number,t:number,tc:number){this.events.push({op:'target',v,t,tc});return this;}
 linearRampToValueAtTime(v:number,t:number){this.events.push({op:'linear',v,t});return this;}
 exponentialRampToValueAtTime(v:number,t:number){this.events.push({op:'exp',v,t});return this;}
 setValueCurveAtTime(values:Float32Array,t:number,duration:number){
  Array.from(values).forEach((v,i)=>this.events.push({op:i?'linear':'set',v,t:t+i*duration/Math.max(1,values.length-1)}));return this;
 }
 cancelScheduledValues(t:number){this.events=this.events.filter(x=>x.t<t);return this;}
 cancelAndHoldAtTime(t:number){const v=this.at(t);this.cancelScheduledValues(t);return this.setValueAtTime(v,t);}
 at(t:number){
  let prev={op:'set',v:this.base,t:0,tc:0} as Schedule,start=this.base;
  const current=(at:number)=>prev.op==='target'?prev.v+(start-prev.v)*Math.exp(-(at-prev.t)/prev.tc!):prev.v;
  for(const e of [...this.events].sort((a,b)=>a.t-b.t)){
   if(e.t>t){
    if((e.op==='linear'||e.op==='exp')&&e.t>prev.t){const p=Math.max(0,(t-prev.t)/(e.t-prev.t));
     return e.op==='linear'?prev.v+(e.v-prev.v)*p:prev.v*(e.v/prev.v)**p;}
    break;
   }start=current(e.t);prev=e;
  }return current(t);
 }
}
type Decoded={file?:string;duration:number;length:number;sampleRate:number;numberOfChannels:number;getChannelData:(ch?:number)=>Float32Array};
type Kind='out'|'gain'|'filter'|'comp'|'buffer'|'osc'|'stereo'|'wave'|'delay'|'convolver';
export class ProbeNode{
 gain=new ProbeParam(1);frequency=new ProbeParam(350);detune=new ProbeParam(0);Q=new ProbeParam(1);pan=new ProbeParam();playbackRate=new ProbeParam(1);
 threshold=new ProbeParam(-24);knee=new ProbeParam(30);ratio=new ProbeParam(12);attack=new ProbeParam(.003);release=new ProbeParam(.25);delayTime=new ProbeParam();
 type='';curve:Float32Array|undefined;oversample='none';buffer:Decoded|null=null;loop=false;loopStart=0;loopEnd=0;
 to:ProbeNode[]=[];pathAtStart:ProbeNode[]=[];opens:number[]=[];stops:number[]=[];ended=false;onended:(()=>void)|null=null;offset=0;
 constructor(readonly typeOf:Kind,readonly now:()=>number){}
 connect(o:ProbeNode){this.to.push(o);return o;}disconnect(){this.to=[];}
 start(at=this.now(),offset=0){this.opens.push(at);this.offset=offset;this.pathAtStart=this.chain();}
 stop(at=this.now()){this.stops.push(at);}
 addEventListener(kind:string,handler:()=>void){if(kind==='ended')this.onended=handler;}
 removeEventListener(kind:string){if(kind==='ended')this.onended=null;}
 get file(){return this.buffer?.file;}
 chain(){const seen=new Set<ProbeNode>(),out:ProbeNode[]=[];const go=(n:ProbeNode)=>{if(seen.has(n))return;seen.add(n);out.push(n);n.to.forEach(go);};go(this);return out;}
}
export function audioProbe(){
 const known=new Map<string,string>(),ids=new Map<string,string>();
 for(const f of localClips()){ids.set(path.basename(f),f);known.set(hash(fileBytes(f)),f);}
 const fetched:string[]=[],decoded:string[]=[],nodes:ProbeNode[]=[],blocked=new Set<string>(),broken=new Set<string>(),delayed=new Map<string,(()=>void)[]>();
 let now=0;
 const mk=(t:Kind)=>{const n=new ProbeNode(t,()=>now);nodes.push(n);return n;};
 const out=mk('out');
 function unpack(url:string){
  if(url.startsWith('data:')){const base64=url.split(',')[1];return Uint8Array.from(Buffer.from(base64,'base64'));}
  const u=new URL(url,'http://127.0.0.1/');
  if(!['127.0.0.1','localhost','localhost:8080'].includes(u.hostname))throw Error('external URL: '+u.origin);
  const raw=decodeURIComponent(u.pathname),base=path.basename(raw),f=ids.get(base);if(!f)throw Error('no fixture at '+raw);return Uint8Array.from(fileBytes(f));
 }
 vi.stubGlobal('document',{baseURI:'http://127.0.0.1/',hidden:false});
 vi.stubGlobal('fetch',async(input:RequestInfo|URL)=>{
  const url=typeof input==='string'?input:input instanceof URL?input.href:input.url;
  const raw=unpack(url),name=known.get(hash(raw));if(!name)throw Error('unrecognized packed clip');
  fetched.push(name);
  if(blocked.has(name))await new Promise<void>(resolve=>{const pending=delayed.get(name)??[];pending.push(resolve);delayed.set(name,pending);});
  return new Response(raw.buffer,{status:broken.has(name)?404:200,headers:{'Content-Type':'audio/ogg'}});
 });
 const ctx={sampleRate:48000,state:'running',destination:out,get currentTime(){return now;},
  createGain:()=>mk('gain'),createBiquadFilter:()=>mk('filter'),createOscillator:()=>mk('osc'),createStereoPanner:()=>mk('stereo'),createDynamicsCompressor:()=>mk('comp'),
  createBufferSource:()=>mk('buffer'),createWaveShaper:()=>mk('wave'),createDelay:()=>mk('delay'),createConvolver:()=>mk('convolver'),
  createBuffer:(channels:number,frames:number,sampleRate:number)=>{const data=new Float32Array(frames);return {length:frames,sampleRate,numberOfChannels:channels,duration:frames/sampleRate,getChannelData:()=>data};},
  decodeAudioData:async(raw:ArrayBuffer)=>{const bytes=new Uint8Array(raw),name=known.get(hash(bytes));if(!name)throw Error('unknown clip');const m=clipFormat(bytes);decoded.push(name);
   return {file:name,sampleRate:m.rate,length:Math.round(m.duration*m.rate),duration:m.duration,numberOfChannels:m.channels,getChannelData:()=>new Float32Array(0)};}
 };
 const advance=(t:number)=>{if(t<now)throw Error('audio clock rewound');now=t;
  for(const n of nodes)if(!n.ended&&n.opens.length&&(n.stops.at(-1)??(!n.loop&&n.buffer?n.opens[0]+n.buffer.duration:Infinity))<=t){
   n.ended=true;n.onended?.();}};
 const listeners=new Map<string,Set<(...args:unknown[])=>void>>();
 const events={on(k:string,fn:(...args:unknown[])=>void){const bank=listeners.get(k)??new Set();bank.add(fn);listeners.set(k,bank);return this;},
  once(k:string,fn:(...args:unknown[])=>void){const wrap=(...args:unknown[])=>{this.off(k,wrap);fn(...args);};return this.on(k,wrap);},
  off(k:string,fn:(...args:unknown[])=>void){listeners.get(k)?.delete(fn);return this;},
  emit(k:string,...args:unknown[]){listeners.get(k)?.forEach(fn=>fn(...args));}};
 const sound={context:ctx,destination:out},game={sound,events};
 return {scene:{sound,game,sys:{game},events} as never,ctx,nodes,out,advance,fetches:fetched,decoded,block:(f:string)=>blocked.add(f),fail:(f:string)=>broken.add(f),
  unblock:(f:string)=>{blocked.delete(f);for(const r of delayed.get(f)??[])r();delayed.delete(f);},
  voices:()=>nodes.filter(n=>n.opens.length&&n.typeOf==='buffer'&&!!n.file),
  loops:()=>nodes.filter(n=>n.opens.length&&n.loop&&n.file),tones:()=>nodes.filter(n=>n.typeOf==='osc'&&n.opens.length),
  cleanup:()=>vi.unstubAllGlobals()};
}
export async function settleAudio(when:()=>boolean,deadline=2000){
 const end=Date.now()+deadline;
 while(!when()&&Date.now()<end)await new Promise(resolve=>setTimeout(resolve,3));return when();
}
