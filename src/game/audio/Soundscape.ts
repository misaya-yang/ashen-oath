import {bossPhaseCue,type BossPhaseMotif} from '../../data/bossPhaseCues';
import {marshals} from './MarshalVoices';
import {heraldry} from '../vfx/NightHeraldry';
import {brokenRite,eliteSignal,gathering,mirrorCatch,nightCall,release} from './ThreatVoices';
import type {Relief} from '../../domain/homecoming';
import {levelOf} from '../../shared/audioMix';
import type {BellTone} from '../../data/bellScore';
import {ImpactSamples} from './ImpactSamples';
import {ScorePlayer, type ScoreTrack} from './ScorePlayer';
import {authoredSampleCue,awakeningCue,collapseCasts,combatFeedback,contactPriority,disciplineFoley,normalContactCue,professionChargeCue,shieldFoley,spellContactCue,type CombatCue} from './CombatVoices';
import Phaser from 'phaser';
import type { ActorViewState, CombatEvent, Vec3, VisualSettings } from '../../shared/types';

// Fundamental / resonant glint / breath. Lower register for stone, two
// inharmonic partials for bells; the actual director fires once at 350 ms.
const oathVoice:Record<BossPhaseMotif,readonly [number,number,number]>={
 roots:[62,177,420],tongues:[116,839,1180],tide:[86,260,820],standards:[103,880,2250],
 eclipse:[47,229,630],seal:[73,437,1050],antlers:[53,153,530],pall:[131,701,1450],
 keel:[77,206,720],sleet:[110,974,2800],slag:[42,187,470],erasures:[67,531,1600]
};
const themes:Record<string,[number,number,number[]]>={
 sanctuary:[146.83,.74,[0,7,10,12,7,3]],greyharbor:[130.81,.58,[0,3,7,10,14,7]],moonquay:[164.81,.69,[0,2,7,11,9,7]],
 frostwatch:[110,.64,[0,5,7,10,7,2]],ashwood:[110,.58,[0,3,7,5,10,3]],bellcrypt:[138.59,.70,[0,1,7,8,5,1]],
 drowned:[146.83,.65,[0,2,5,9,7,2]],frostpeak:[123.47,.74,[0,2,7,9,14,7]],sunforge:[82.41,.45,[0,1,7,6,3,1]],throne:[92.5,.65,[0,1,7,8,13,7]]
};
// Cast sounds are paid once on release. The impact mix below follows the
// actual recipients, so a fan of shots does not multiply the cast volume.
const castVoices:Readonly<Record<string,readonly [number,number,number,number,number]>>={
  'profession-fronts':[620,2840,.18,355,118],
  'profession-collapse':[1250,150,.33,213,46],
  'profession-cross':[1740,4680,.15,392,1180],
  'profession-echo':[2460,525,.24,680,205],
  'profession-shadow':[3140,510,.14,462,113],
  'profession-shield':[610,2270,.16,286,474],
  'profession-quake':[825,105,.23,136,38],
  'profession-fury':[1270,240,.34,107,51],
  'profession-stance':[520,1930,.28,246,493],
};
// Cut, back, thrust, lift, wheel and finish share one blade, not six volume
// steps. Each entry is air alone; it still plays on a real miss.
const groundCuts:Record<string,readonly [number,number,number,number,number?]>={
  ground_1:[2940,1400,.064,.108],ground_2:[1920,2860,.082,.104],ground_3:[3120,5460,.048,.108,1.8],
  ground_4:[1640,3900,.093,.102],ground_5:[3880,730,.130,.100],ground_6:[2240,335,.168,.135]
};
// Replace the common wound layer on direct body contact, not the dry swing
// or the target's armor/body response. Shape the transient and the tail
// instead of increasing loudness along the chain.
const groundCatch:Record<string,{
  scrape:readonly [number,number,number,number,number?];
  body:readonly [number,number,number,number,OscillatorType?,number?];
}>={
  ground_1:{scrape:[1805,715,.048,.184,1.45],body:[187,91,.063,.101,'triangle']},
  ground_2:{scrape:[790,1660,.102,.165,1.1],body:[286,121,.046,.083,'triangle',.019]},
  ground_4:{scrape:[1045,2580,.076,.157,1.52],body:[236,118,.071,.075,'triangle']},
  ground_5:{scrape:[1570,344,.136,.184,.67],body:[93,47,.156,.110,'sine',.022]}
};
const widowShadeRing=(e:CombatEvent)=>e.moveId==='drownedglider-1'&&e.actorId?.startsWith('chief/chief-shade-')===true;
const shadeRingBeat=(e:CombatEvent)=>widowShadeRing(e)&&(e.type==='action'&&e.kind==='ring'&&e.phase==='windup'
  ||e.type==='zone'&&e.kind==='ring'&&e.phase==='pulse');
const tidalRite=(e:CombatEvent)=>e.moveId==='tidalwidow-rite'&&!!e.actorId&&e.actorId!=='player';
const tideEye=(e:CombatEvent)=>e.type==='zone'&&e.kind==='ritual-safe'&&tidalRite(e);
const tideBeat=(e:CombatEvent)=>e.time+':'+e.actorId;
const frostRanks=(e:CombatEvent)=>e.actorId==='chief/chief'&&e.moveId==='frostking-rite';
const frostRankOpening=(e:CombatEvent)=>frostRanks(e)&&e.type==='action'&&e.kind==='ritual'&&e.phase==='opening'
  &&typeof e.duration==='number'&&Number.isFinite(e.duration)&&e.duration>0&&Number.isFinite(e.x)&&Number.isFinite(e.y);
const frostRankLine=(e:CombatEvent)=>frostRanks(e)&&e.type==='zone'&&e.kind==='ritual-line'&&e.phase==='pulse';
const ringlessEcho=(e:CombatEvent)=>e.actorId==='chief/chief'&&e.moveId==='ringless-rite';
const echoDescent=(e:CombatEvent)=>ringlessEcho(e)&&e.type==='zone'&&e.kind==='ritual-circle'&&e.phase==='pulse';
const herlRite=(e:CombatEvent)=>e.actorId==='chief/chief'&&e.moveId==='rootwarden-rite';
const herlKnotBirth=(e:CombatEvent)=>herlRite(e)&&e.type==='zone'&&e.kind==='ritual-anchor'&&e.phase==='mark';
const herlGroundSurge=(e:CombatEvent)=>herlRite(e)&&e.type==='zone'&&e.kind==='ritual-circle'&&e.phase==='pulse';
const shortSwordHeavy=(e:CombatEvent)=>e.actorId==='player'&&e.moveId==='sword_heavy'&&e.element==='sword';
const shortHeavyContact=(e:CombatEvent)=>shortSwordHeavy(e)&&e.type==='hit'&&!!e.targetId&&e.targetId!=='player'
  &&typeof e.amount==='number'&&e.amount>0&&Number.isFinite(e.amount)&&!e.data?.secondary;
const committedSwallow=(e:CombatEvent)=>e.type==='projectile'&&e.actorId==='player'
  &&e.moveId==='swallow_blades'&&e.kind==='blades'&&e.data?.committedReturn===true;
const starterEmber=(e:CombatEvent)=>e.actorId==='player'&&e.element==='fire'&&e.kind==='bolt'
  &&(e.moveId==='cinder_bolt'||e.moveId==='mage_spark');
const paidRime=(e:CombatEvent)=>e.actorId==='player'&&e.moveId==='rime_bolt'&&(e.element==='frost'||e.element==='ice');
const skyTakeoff=(e:CombatEvent)=>e.type==='action'&&e.actorId==='player'&&e.moveId==='sky_break'
  &&e.phase==='chase'&&!!e.targetId&&(e.z??0)>0;
const routineTell=(e:CombatEvent)=>!!e.actorId&&e.actorId!=='player'&&
  ((e.moveId==='ashbone-0'||(e.actorId==='kiln/mob1'&&e.moveId==='cinderbow-1'))&&(e.kind==='melee'||e.kind==='tell-melee')
   ||(e.moveId==='thornhound-0'||e.moveId==='ashbone-1')&&(e.kind==='charge'||e.kind==='tell-charge'));
const routineBeat=(e:CombatEvent)=>e.type==='action'&&routineTell(e)&&(e.phase==='windup'||e.phase==='strike');
const censerPrayer=(e:CombatEvent)=>e.moveId==='censer-0'&&!!e.actorId&&e.actorId!=='player';
const censerPrayerBeat=(e:CombatEvent)=>censerPrayer(e)&&e.type==='action'&&e.kind==='slam'
  &&(e.phase==='windup'||e.phase==='strike');
const frozenStar=(e:CombatEvent)=>e.moveId==='frostseer-0'&&!!e.actorId&&e.actorId!=='player';
const frozenStarBeat=(e:CombatEvent)=>frozenStar(e)&&e.type==='action'&&e.kind==='slam'
  &&(e.phase==='windup'||e.phase==='strike');
const kilnBow=(e:CombatEvent)=>e.actorId==='kiln/mob1'&&e.moveId==='cinderbow-0';
const kilnArrow=(e:CombatEvent)=>kilnBow(e)&&e.type==='projectile'&&e.kind==='enemy-bolt'&&e.phase==='release';
const playerSparkChain=(e:CombatEvent)=>e.actorId==='player'&&e.moveId==='spark_chain';
const realSparkArc=(e:CombatEvent)=>playerSparkChain(e)&&e.type==='projectile'&&e.kind==='chain'
  &&e.phase==='arc'&&e.element==='lightning'&&!!e.targetId&&e.targetId!==e.actorId
  &&[e.x,e.y,e.z,e.targetX,e.targetY,e.data?.targetZ].every(Number.isFinite);
const wireArrowContact=(e:CombatEvent)=>e.type==='action'&&e.phase==='intercept'&&e.kind==='frost-relay-arrow'
  &&e.actorId==='player'&&e.moveId==='spark_chain'&&e.element==='lightning'&&!!e.targetId&&e.targetId!=='player'
  &&typeof e.data?.arrow==='number'&&Number.isSafeInteger(e.data.arrow)&&e.data.arrow>0
  &&Number.isFinite(e.x)&&Number.isFinite(e.y)&&Number.isFinite(e.z);
type ListenerFoot=Readonly<Pick<Vec3,'x'|'y'>&Partial<Pick<ActorViewState,'z'|'action'|'classId'>>>;
function fromListener(e:Readonly<Partial<Vec3>>,listener?:ListenerFoot):readonly [pan:number,level:number]{
  if(!listener||e.x===undefined||e.y===undefined)return [0,1];
  const dx=e.x-listener.x,dy=e.y-listener.y;
  if(!Number.isFinite(dx)||!Number.isFinite(dy))return [0,1];
  const range=Math.hypot(dx,dy*1.6);
  return [Math.max(-.82,Math.min(.82,dx/190)),Math.max(.42,1/(1+Math.max(0,range-38)/220))];
}
const isOffline=(ctx:BaseAudioContext)=>typeof (ctx as OfflineAudioContext).startRendering==='function';
const noiseBank=new WeakMap<AudioContext,AudioBuffer>();
function roomNoise(ctx:AudioContext):AudioBuffer{
    const cached=noiseBank.get(ctx);
    if(cached)return cached;
    const buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.40),ctx.sampleRate);
    const out=buffer.getChannelData(0);let seed=12345;
    for(let i=0;i<out.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;out[i]=seed/2147483648-1;}
    noiseBank.set(ctx,buffer);
    return buffer;
}

// The listener is also the controlled actor. Older replay events lack the
// actorClass tag; never apply a player's timbre to enemy or ambient cues.
function castByMage(e:CombatEvent,listener?:ListenerFoot):boolean{
  return e.actorId==='player'&&['mage','elementalist'].includes(e.actorClass??listener?.classId??'');
}

const gameMixers=new WeakMap<Phaser.Game,Soundscape>();
export class Soundscape{
  static forGame(scene:Phaser.Scene){
    const game=scene.game;let mixer=gameMixers.get(game);
    if(!mixer){mixer=new Soundscape(scene);gameMixers.set(game,mixer);
      game.events.once('destroy',()=>{mixer!.destroy();gameMixers.delete(game);});}
    return mixer;
  }
  private score?:ScorePlayer;private wanted:ScoreTrack|null='town';private phaseTwo=false;
  private fallbackNotes=new Map<AudioScheduledSourceNode,GainNode>();
  private sfxLevel=1;
  private musicLevel=1;
  private samples?:ImpactSamples;
  private ctx:AudioContext|undefined;private bus:GainNode|undefined;private musicBus:GainNode|undefined;
  private limiter:DynamicsCompressorNode|undefined;private musicVoice=false;private duckUntil=0;private noise:AudioBuffer|undefined;
  private region='sanctuary';private boss=false;private step=0;private remaining=.2;private muted=false;private paused=false;
  private last=new Map<string,number>();
  private lastPunchTime=-9;
  private lastPunchRank=0;
  private punchStreak=0;
  private lastCoinTime=-9;
  private coinStreak=0;
  private voices=new Set<AudioScheduledSourceNode>();
  private skyAirborne=false;
  private ashFoot?:{x:number;y:number;lastX:number;lastY:number;driven:boolean};
  constructor(private readonly scene:Phaser.Scene){}
  setRegion(id:string,boss=false,choice?:ScoreTrack|null,phaseTwo=false):void{
    if(this.region!==id){this.region=id;this.step=0;this.remaining=.15;}
    this.setScore(choice!==undefined?choice:boss?'boss':id==='vault'||id==='endless'?'vault':id==='ending'?'ending':['sanctuary','greyharbor','moonquay','frostwatch'].includes(id)?'town':'dungeon',phaseTwo);
  }
  setScore(key:ScoreTrack|null,phaseTwo=false):void{
    if(key===this.wanted&&phaseTwo===this.phaseTwo)return;
    this.wanted=key;this.phaseTwo=key==='boss'&&phaseTwo;this.boss=key==='boss';
    this.chooseTransport();
  }
  setPhaseTwo(value:boolean):void{this.setScore(this.wanted,value);}
  private chooseTransport():void{
    this.score?.select(this.wanted,this.phaseTwo,!this.muted&&!this.paused&&this.musicLevel>0);
  }
  /** Optional readiness for offline export / preheating a known destination.
   * Normal interactive play does not block the render loop on a decoder. */
  async prepareScore():Promise<void>{
    if(this.muted||this.paused||this.musicLevel<=0&&this.sfxLevel<=0||!this.ready())return;
    this.chooseTransport();await this.score?.preparation;
  }
  private ready():boolean{
    if(this.ctx)return this.ctx.state==='running'||isOffline(this.ctx);
    const manager=this.scene.sound as Phaser.Sound.WebAudioSoundManager;
    const ctx=manager?.context as AudioContext|undefined;
    if(!ctx||(ctx.state!=='running'&&!isOffline(ctx)))return false;
    this.ctx=ctx;this.bus=ctx.createGain();this.bus.gain.value=this.muted||this.paused?0:.52;
    const output=manager.destination||ctx.destination;
    if(typeof ctx.createDynamicsCompressor==='function'){
      this.limiter=ctx.createDynamicsCompressor();this.limiter.threshold.value=-16;this.limiter.knee.value=12;
      this.limiter.ratio.value=4;this.limiter.attack.value=.003;this.limiter.release.value=.18;
      this.bus.connect(this.limiter);this.limiter.connect(output);
    }else this.bus.connect(output);
    this.musicBus=ctx.createGain();this.musicBus.gain.value=.74*this.musicLevel;this.musicBus.connect(this.bus);
    this.score=new ScorePlayer(ctx,this.musicBus);
    this.samples=new ImpactSamples(ctx,this.bus,()=>this.sfxLevel);
    this.noise=roomNoise(ctx);
    return true;
  }
  private note(freq:number,to:number,seconds:number,gain:number,wave:OscillatorType='triangle',delay=0):void{
    const ctx=this.ctx;if(!ctx||!this.bus)return;
    if(!this.musicVoice)gain*=this.sfxLevel;
    if(gain<=0)return;
    const at=ctx.currentTime+delay,osc=ctx.createOscillator(),amp=ctx.createGain();
    osc.type=wave;osc.frequency.setValueAtTime(freq,at);osc.frequency.exponentialRampToValueAtTime(Math.max(18,to),at+seconds);
    amp.gain.setValueAtTime(.0001,at);amp.gain.exponentialRampToValueAtTime(gain,at+Math.min(.017,seconds*.12));
    amp.gain.exponentialRampToValueAtTime(.0001,at+seconds);osc.connect(amp);amp.connect(this.musicVoice&&this.musicBus?this.musicBus:this.bus);
    if(this.musicVoice)this.fallbackNotes.set(osc,amp);
    this.voices.add(osc);osc.start(at);osc.stop(at+seconds+.012);osc.onended=()=>{this.fallbackNotes.delete(osc);this.voices.delete(osc);osc.disconnect();amp.disconnect();};
  }
  playWorldCue(kind:'coin'|'go-cue'|'boss-intro'|'abyss-wake'|'cage-break'):void{
    if(this.muted||!this.ready()||this.sfxLevel<=0||!this.ctx)return;
    const now=this.ctx.currentTime;
    if(kind==='coin'){
      if(now-this.lastCoinTime<.042)return;
      this.coinStreak=now-this.lastCoinTime<.45?Math.min(12,this.coinStreak+1):0;
      this.lastCoinTime=now;
      const mult=Math.pow(1.045,this.coinStreak);
      this.note(1318*mult,1760*mult,.095,.052,'sine');
      this.note(2636*mult,3136*mult,.055,.02,'triangle',.012);
    }else if(kind==='go-cue'){
      this.samples?.cue('lamp',.44,0,1.12);
      this.note(523.25,523.25,.14,.065,'triangle');
      this.note(659.25,659.25,.16,.07,'triangle',.08);
      this.note(783.99,1046.5,.28,.08,'sine',.16);
    }else if(kind==='boss-intro'){
      this.duckMusic(.28,.95);
      this.note(98,55,.68,.16,'sawtooth');
      this.note(146.83,110,.62,.11,'triangle',.04);
      this.rustle(1180,190,.46,.16,.85);
      this.ringBell('low');
    }else if(kind==='abyss-wake'){
      this.duckMusic(.30,.75);
      this.note(110,48,.48,.16,'sine');
      [293.66,440,587.33,880].forEach((f,i)=>this.note(f,f*1.04,.38,.065,'triangle',.06+i*.05));
      this.rustle(2600,420,.36,.15,1.1);
    }else if(kind==='cage-break'){
      this.duckMusic(.32,.85);
      this.samples?.cue('lamp',.72,0,.94);
      this.rustle(2100,260,.28,.26,1.1);
      this.note(148,46,.32,.20,'triangle');
      [523.25,659.25,783.99,1046.5].forEach((f,i)=>this.note(f,f*1.005,.52,.075,'sine',.10+i*.065));
    }
  }
  crewCue(aid:Relief):void{
    if(this.muted||this.sfxLevel<=0||!this.ready())return;
    if(aid==='peal'||aid==='light'){
      this.ringBell(aid==='peal'?'high':'low');
      this.note(563,558,.44,.083,'sine',.18);
      this.note(840,831,.46,.055,'sine',.25);
    }else if(aid==='haul'){
      this.rustle(390,1650,.24,.11,1.6);
      for(let i=0;i<4;i++)this.note(547+i*80,177,.068,.092,'triangle',i*.051);
      this.note(122,51,.18,.14,'sine',.21);
    }else if(aid==='vent'){
      this.rustle(4520,1030,.48,.17,.91);
      this.note(82,35,.19,.17,'triangle');
    }else{
      const chord=aid==='triage'?[330,494,659]:[196,392,588];
      chord.forEach((pitch,i)=>this.note(pitch,pitch*1.01,.41,.075,'sine',.053*i));
    }
  }
  riverTool(tool:'forge'|'rope'):void{
    if(this.muted||this.sfxLevel<=0||!this.ready())return;
    if(tool==='forge'){
      this.rustle(3600,340,.11,.15,.7);
      this.note(164,53,.16,.11,'triangle');
      this.note(1540,1450,.23,.05,'sine',.015);
      this.note(2380,2250,.18,.026,'sine',.026);
    }else{
      this.rustle(720,190,.19,.11,.65);
      this.note(165,320,.096,.047,'triangle');
      this.note(126,53,.11,.097,'sine',.108);
    }
  }
  ringBell(tone:BellTone):void{
    if(this.muted||!this.ready())return;
    if(tone==='low'){
      this.note(186,183,.39,.13,'sine');this.note(478,463,.23,.056,'sine');
    }else{
      this.note(421,413,.21,.11,'triangle');this.note(1136,1106,.115,.046,'sine');
    }
  }
  /** Two muffled knocks and a ringing third. Leave room for the dialogue
   * bus to fade back in. Scheduled voices follow the normal pause volume. */
  riverReply():void{
    if(this.muted||this.sfxLevel<=0||!this.ready())return;
    for(const at of [.12,.3,.62]){
      this.note(610,118,.049,.085,'triangle',at);
      this.note(243,159,.098,.10,'sine',at);
    }
    this.note(408,403,.66,.083,'sine',.63);
    this.note(1174,1140,.29,.037,'sine',.63);
  }
  private musicNote(freq:number,to:number,seconds:number,gain:number,wave:OscillatorType='triangle',delay=0):void{
    if(!this.musicBus){this.note(freq,to,seconds,gain,wave,delay);return;}
    this.musicVoice=true;try{this.note(freq,to,seconds,gain,wave,delay);}finally{this.musicVoice=false;}
  }
  private duckMusic(depth:number,hold:number):void{
    const ctx=this.ctx,gain=this.musicBus?.gain;if(!ctx||!gain)return;
    const now=ctx.currentTime,until=now+hold;if(until<this.duckUntil)return;
    this.duckUntil=until;gain.cancelScheduledValues?.(now);
    gain.setTargetAtTime(depth*this.musicLevel,now,.012);gain.setTargetAtTime(.74*this.musicLevel,until,.09);
  }
  private rustle(freq:number,to:number,length:number,volume:number,quality=.68,pan=0):void{
    volume*=this.sfxLevel;
    const ctx=this.ctx;if(!ctx||!this.bus||!this.noise||volume<=0)return;
    const at=ctx.currentTime,src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),amp=ctx.createGain();
    src.buffer=this.noise;filter.type='bandpass';filter.Q.value=quality;filter.frequency.setValueAtTime(freq,at);
    filter.frequency.exponentialRampToValueAtTime(Math.max(32,to),at+length);amp.gain.setValueAtTime(volume,at);
    amp.gain.exponentialRampToValueAtTime(.0001,at+length);src.connect(filter);filter.connect(amp);
    const stereo=pan!==0&&typeof ctx.createStereoPanner==='function'?ctx.createStereoPanner():undefined;
    if(stereo){stereo.pan.setValueAtTime(pan,at);amp.connect(stereo);stereo.connect(this.bus);}
    else amp.connect(this.bus);
    this.voices.add(src);src.start(at);src.stop(at+length);src.onended=()=>{
      this.voices.delete(src);src.disconnect();filter.disconnect();amp.disconnect();stereo?.disconnect();
    };
  }
  private playCue(cue:CombatCue,pan=0,level=1,pitch=1):void{
    if(cue.sweep){const [a,b,s,v,q]=cue.sweep;this.rustle(a*pitch,b*pitch,s,v*level,q,pan);}
    for(const [a,b,s,v,w,d] of cue.tones??[])this.note(a*pitch,b*pitch,s,v*level,w,d??0);
  }
  private ashSettle(events:readonly CombatEvent[],listener?:ListenerFoot):void{
    const a=listener?.action;
    if(listener?.z!==0||a?.id!=='ashen_step'){this.ashFoot=undefined;return;}
    const {x,y}=listener;
    if(a.phase==='startup'){
      const start=events.find(e=>e.type==='action'&&e.actorId==='player'&&e.moveId==='ashen_step'&&e.phase==='start'&&e.z===0);
      if(start)this.ashFoot={x:start.x??x,y:start.y??y,lastX:x,lastY:y,driven:false};
      return;
    }
    const track=this.ashFoot;
    if(!track)return;
    if(a.phase==='active'){track.driven=true;track.lastX=x;track.lastY=y;return;}
    // The authored dash has actually slowed into recovery while grounded.
    // A brake at a stationary wall, continuous walk, or missed phase has no sole.
    this.ashFoot=undefined;
    if(a.phase==='recovery'&&track.driven&&Math.hypot(x-track.x,(y-track.y)*1.6)>=48
      &&Math.hypot(x-track.lastX,(y-track.lastY)*1.6)<=1.1){
      this.rustle(1145,332,.110,.103,1.1);
    }
  }
  configure(settings:VisualSettings):void{
    this.sfxLevel=levelOf(settings,'effectsVolume');
    const oldMuted=this.muted;this.muted=settings.muted;
    const music=levelOf(settings,'musicVolume');
    if(this.musicLevel!==music){
      this.musicLevel=music;
      if(this.musicBus&&this.ctx){
        const now=this.ctx.currentTime;
        this.musicBus.gain.cancelScheduledValues?.(now);
        this.musicBus.gain.setTargetAtTime(.74*music,now,.025);
        this.duckUntil=0;
      }
      this.chooseTransport();
    }
    if(oldMuted===this.muted)return;
    if(this.muted){this.skyAirborne=false;this.ashFoot=undefined;}
    this.fade();this.chooseTransport();
  }
  private fade():void{if(this.ctx&&this.bus)this.bus.gain.setTargetAtTime(this.muted||this.paused?0:.52,this.ctx.currentTime,.025);}
  /** Shadow-Blade-grade escalating swing whoosh + metallic harmonic edge. */
  private playSwingWhoosh(moveId:string):void{
    if(!this.ctx||!this.bus)return;
    const pitches:Record<string,[number,'light'|'heavy'|'aerial'|'dash']>={
      ground_1:[1.08,'light'],ground_2:[1.16,'light'],ground_3:[.96,'light'],
      ground_4:[1.04,'aerial'],ground_5:[1.22,'light'],ground_6:[.78,'heavy'],
      air_1:[1.18,'aerial'],air_2:[1.28,'aerial'],air_3:[.82,'heavy'],
      sword_heavy:[.76,'heavy'],cinder_slash:[.74,'heavy'],grave_dive:[.72,'heavy'],
      sun_fall:[.70,'heavy'],root_shatter:[.74,'heavy'],sword_charge:[.72,'heavy'],
      sky_break:[1.12,'aerial'],sword_rise:[1.15,'aerial'],
      ashen_step:[1.24,'dash'],moon_thrust:[1.20,'dash'],sword_lunge:[1.18,'dash'],
    };
    const [pitch,kind]=pitches[moveId]??[1.0,'light'];
    const heavy=kind==='heavy',aerial=kind==='aerial';
    this.rustle((heavy?560:aerial?1420:1080)*pitch,(heavy?175:aerial?460:340)*pitch,heavy?.21:.13,heavy?.22:.14,heavy?1.6:aerial?3.0:2.3);
    this.note((aerial?1720:1420)*pitch,(aerial?780:590)*pitch,.105,heavy?.045:.032,aerial?'sine':'triangle');
  }
  /** Shadow-Blade-grade layered impact punch: sub-bass thump + flesh-slice transient + blade snap + break shatter. */
  private playImpactPunch(feel:string,blocked:boolean,isCrit:boolean,isBreak:boolean,spell?:CombatEvent):void{
    const ctx=this.ctx;if(!ctx||!this.bus)return;
    const now=ctx.currentTime;
    const isFinisher=feel==='finisher'||feel==='ultimate'||isBreak;
    const isHeavy=isFinisher||feel==='heavy'||feel==='slam'||feel==='launch';
    const rank=isFinisher?3:isHeavy?2:1;
    // Consolidate simultaneous multi-hit SFX within 30ms without swallowing a heavier impact.
    if(now-this.lastPunchTime<0.030&&rank<=this.lastPunchRank)return;
    this.punchStreak=now-this.lastPunchTime<0.65?Math.min(9,this.punchStreak+1):0;
    this.lastPunchTime=now;this.lastPunchRank=rank;
    const lift=1+this.punchStreak*.028;

    if(blocked){
      this.note(940,810,.15,.085,'square');
      this.note(1520,1340,.14,.065,'triangle');
      this.rustle(2350,1500,.08,.18,2.2);
      return;
    }
    // 1. Punchy low-end sub-bass chest thump + crisp mid-range crunch
    this.note(isFinisher?176:isHeavy?205:232,32,isFinisher?.24:isHeavy?.16:.095,isFinisher?.40:isHeavy?.33:.22,'sine');
    if(isHeavy||isCrit)this.note(680*lift,160,.055,isFinisher?.19:.13,'triangle');
    if(spell){
      // A pitched after-image is distinct from the dry blade transient.
      // The short low thump and armor-breaking cue remain shared.
      const ice=spell.element==='ice'||spell.element==='frost';
      const base=ice?1174.66:spell.element==='lightning'?880:spell.element==='fire'?293.66:587.33;
      this.note(base*1.045,base,isHeavy?.26:.14,isHeavy?.068:.049,'sine',.008);
      this.note(base*1.5,base*1.497,ice?.28:.15,.025,'sine',.032);
      this.rustle(ice?3410:1270,ice?2070:180,isHeavy?.13:.079,isHeavy?.14:.095,1.5);
    }else{
      this.rustle((isHeavy?1180:1820)*lift,(isHeavy?310:610)*lift,isHeavy?.12:.068,isHeavy?.28:.18,1.35);
      if(isHeavy||isCrit)this.note((isFinisher?1920:1540)*lift,240,.042,isFinisher?.15:.11,'triangle');
    }
    // 4. Poise break glass/armor shatter + heavy resonance
    if(isBreak){
      this.note(142,34,.32,.30,'sine');
      this.note(1080,660,.24,.065,'sawtooth',.012);
      this.note(1680,1040,.22,.055,'sawtooth',.024);
      this.note(2420,1480,.20,.042,'sawtooth',.036);
    }else if(isCrit){
      this.note(1120,1680,.06,.045,'triangle');
      this.note(1720,2140,.085,.055,'triangle');
    }
  }
  consume(events:readonly CombatEvent[],settings:VisualSettings,listener?:ListenerFoot):void{
    this.configure(settings);if(this.muted||this.sfxLevel===0||!this.ready()){this.skyAirborne=false;this.ashFoot=undefined;return;}
    const crest=events.find(e=>e.type==='parry'||e.type==='action'&&(e.kind==='blood-moon'||e.kind==='awakening'&&['formation','finisher'].includes(e.phase||''))||
      e.type==='clear'&&e.kind==='room_clear'||
      e.type==='hit'&&['break','finisher','ultimate'].includes(String(e.data?.feel??'')));
    if(crest)this.duckMusic(crest.type==='hit'?.40:.36,crest.type==='action'&&crest.phase==='formation'?.34:.16);
    else if(events.some(e=>e.type==='sound'&&e.kind==='enemy-danger'||e.type==='hit'&&e.targetId==='player'&&!e.data?.secondary))this.duckMusic(.48,.19);
    // One mixed-contact sound per player/element is intentional, but the
    // order of enemy simulation must not hide a genuine guard break.
    const sameHit=(e:CombatEvent)=>e.time+':'+(e.phase||'')+':'+(e.element||'');
    let bestContact:Map<string,CombatEvent>|undefined,tideFinals:Set<string>|undefined,swallowOutbound:Set<number>|undefined;
    let routineOwners:Map<number,Set<string>>|undefined,playerContact:Set<number>|undefined;
    for(const e of events){
      if((e.type==='action'&&e.actorId!=='player'&&(e.phase==='windup'||e.phase==='strike'))||kilnArrow(e)||frozenStarBeat(e)||censerPrayerBeat(e)||shadeRingBeat(e)||echoDescent(e)||herlKnotBirth(e)||herlGroundSurge(e)){
        routineOwners??=new Map();let owners=routineOwners.get(e.time);
        if(!owners){owners=new Set();routineOwners.set(e.time,owners);}
        owners.add(e.actorId!);
      }else if(e.type==='hit'&&e.targetId&&(e.actorId==='player'||e.targetId==='player')){
        playerContact??=new Set();playerContact.add(e.time);
      }
      // The eye and room-wide wave pulse in the same simulation batch.
      // Pair by owner and step, not array order, radius or a precomputed delay.
      if(tideEye(e)&&e.phase==='pulse'){
        tideFinals??=new Set();tideFinals.add(tideBeat(e));
      }else if(committedSwallow(e)&&e.phase==='release'){
        swallowOutbound??=new Set();swallowOutbound.add(e.time);
      }else if(e.type==='hit'&&e.actorId==='player'&&!e.data?.sharedImpact){
        const key=sameHit(e);bestContact??=new Map();
        const previous=bestContact.get(key);
        if(!previous||contactPriority(e)>contactPriority(previous))bestContact.set(key,e);
      }
    }
    // Essential windups remain audible through the player's own impact.
    // Count authored simultaneous enemies, not every visual zone receipt.
    const threatGain=(time:number,warning=false)=>
      (playerContact?.has(time)?(warning?.56:.30):1)*((routineOwners?.get(time)?.size??0)>1?.76:1);
    for(const event of events){
      // The harmless eye must not consume the owner's same-tick pulse slot.
      if(tideEye(event))continue;
      // Committing the echo sequence does not put the blade in its first
      // remembered footprint yet. Its actual ground pulse owns that sound.
      if(ringlessEcho(event)&&event.type==='action'&&event.kind==='ritual'&&event.phase==='strike')continue;
      // Neither the knot field's activation nor lifetime cleanup is a
      // physical strike. The cast pose likewise does not split the ground.
      if(herlRite(event)&&(event.type==='action'&&event.kind==='ritual'&&event.phase==='strike'
        ||event.type==='zone'&&event.phase==='pulse'&&(event.kind==='ritual-anchor'||event.kind==='anchor-life')))continue;
      // A projected footprint is silent, even when its last tick lands a
      // step before a canceled attack. Real projectiles and moving waves
      // already have their own release event.
      if(event.type==='zone'&&event.kind?.startsWith('tell-'))continue;
      if(event.type==='action'&&event.phase==='strike'&&event.actorId!=='player'&&
        (event.kind==='bolt'||event.kind==='ring'||event.kind==='judgment'||event.kind==='pincer'||event.kind==='salvo'))continue;
      // Spark's field ticks ask for a target; they can also tick after an
      // empty cast or after the last jump was spent. Only an actual arc speaks.
      if(playerSparkChain(event)&&event.kind==='chain'&&(event.type==='zone'&&event.phase==='pulse'
        ||event.type==='projectile'&&!realSparkArc(event)))continue;
      // Starter fire/ice has a release or formation receipt on this step.
      // Don't add a sword swish from the generic action-strike branch.
      if(event.type==='action'&&event.phase==='strike'&&
        (starterEmber(event)||paidRime(event)&&event.kind==='bolt'))continue;
      // The emitter's pulse is not a second cut. Preserve the ordinary hunt,
      // but let the committed blade flight alone describe its harmless exit.
      if(swallowOutbound?.has(event.time)&&event.type==='zone'&&event.phase==='pulse'
        &&event.actorId==='player'&&event.moveId==='swallow_blades'&&event.kind==='blades')continue;
      const e=event;
      if(e.type==='zone'&&e.kind==='partner-coda'){
        const chime=e.moveId==='assist-priest'?392:e.moveId==='assist-guardian'?196:659;
        this.note(chime,chime,.28,.095,'sine');
        this.note(chime*1.5,chime*1.5,.24,.067,'sine',.05);
        continue;
      }
      if(e.type==='zone'&&e.kind?.startsWith('assist-')){
        const heavy=e.kind==='assist-guardian'||e.kind==='assist-priest';
        const sharp=e.kind==='assist-swordsman'||e.kind==='assist-assassin';
        this.rustle(heavy?950:sharp?3590:1850,170,.17,.22,1.24,(e.dir??1)*.35);
        this.note(heavy?137:194,53,.19,.17,'sine');
        this.note(heavy?273:440,sharp?920:660,.17,.065,'triangle',.055);
        continue;
      }
      if(e.type==='hit'&&e.data?.crossLane)this.note(640,1120,.135,.07,'triangle');
      if(e.type==='hit'&&e.actorId==='player'&&e.data?.link){
        if(e.actorClass==='priest'||e.actorClass==='guardian'){
          this.note(e.actorClass==='priest'?138:176,45,.22,.13,'sine');
          this.note(e.actorClass==='priest'?372:553,228,.18,.052,'triangle',.035);
        }else if(e.actorClass==='assassin'){
          this.note(1510,508,.075,.047,'triangle');
          this.note(1140,335,.085,.046,'triangle',.052);
        }else{
          const f=e.actorClass==='mage'?659:784;
          this.note(f,f*1.48,.128,.059,'sine');
          this.note(f*1.5,f*2,.16,.04,'sine',.066);
        }
      }
      const wound=e.type==='hit'&&e.targetId==='player'&&!e.data?.secondary&&(e.amount??0)>0;
      if(e.type==='hit'){
        if(e.data?.secondary&&e.data.awakeningBeat===undefined||e.data?.sharedImpact)continue;
        if(e.actorId==='player'&&bestContact?.get(sameHit(e))!==e)continue;
      }
      // A plate and a dangerous pulse can be resolved by the same owner
      // on the same tick. Only the threat may occupy the pulse mix slot.
      if(e.type==='zone'&&e.phase==='pulse'&&(e.kind==='ritual-safe'||e.kind==='ritual-anchor')&&heraldry(e.moveId))continue;
      const wireArrow=wireArrowContact(e);
      const wake=awakeningCue(e);
      // Slow intro/hit-stop may leave two separately emitted beat receipts at
      // nearly the same simulation time. A replay of the same beat stays silent.
      const wall=e.type==='action'&&e.kind==='wall-slam';
      const kind=wall?'wall-slam':e.type==='sound'||e.type==='message'?e.kind:wake?'awakening:'+e.moveId+':'+String(e.data?.beat??''):wireArrow?'arrow-wire':e.kind==='blood-moon'?'blood-moon':'';
      // Arming is a visual invitation; only a successfully paid, executed branch rings out.
      if(e.type==='action'&&e.actorId==='player'&&e.phase==='class-link-ready')continue;
      const accent=authoredSampleCue(e),bank=this.samples;
      const sampledContact=accent?.rank!==undefined&&bank?.has(accent.group);
      const key=(wound?'hero-wound':e.type+':'+(e.phase||'')+':'+(e.element||'')+':'+(e.actorId||'')+':'+kind)
        +(sampledContact?':'+accent.rank:'');
      if(e.time-(this.last.get(key)??-9)<(sampledContact ? .030 : .033)-1e-7)continue;
      this.last.set(key,e.time);
      if(wall){
        const [pan,level]=fromListener(e,listener);
        bank?.play('stone-impact',.76*level,pan,.94);
        continue;
      }
      if(e.type==='action'&&e.phase==='windup'&&e.actorId!=='player'&&e.moveId?.endsWith('-breakline')){
        const [pan,level]=fromListener(e,listener);
        // Fit the rasp to the visible opening tell. Follow-up beats keep
        // their own cues, even when the first beat misses or is parried.
        bank?.cue('omen',.59*level,pan,Math.min(2.35,1.55/(e.duration||.8)));
      }
      if(wound&&e.heavy&&!e.data?.blocked&&e.data?.impact!=='guard'){
        const [pan,level]=fromListener(e,listener);
        bank?.play('stone-impact',.48*level,pan,.84);
      }
      if(accent?.group==='blade-light'||accent?.group==='blade-heavy'||accent?.group==='blade-finish'){
        const finish=accent.group==='blade-finish',light=accent.group==='blade-light';
        bank?.cue('edge',finish?.40:light?.21:.32,(e.dir??1)*.16,
          finish?.90:e.actorClass==='assassin'?1.87:light?1.55:1.10);
      }
      if(e.type==='action'&&e.phase==='class-link'&&e.text)bank?.cue('lamp',.32,0,1.4);
      if(e.type==='action'&&e.actorId==='player'&&e.phase==='class-link'&&e.text){
        // An E6→B6 crystal doublet, 125ms in all. Distinct from the lower, rising reprise.
        this.note(1318.51,1318.51,.056,.063,'triangle');
        this.note(1975.53,1975.53,.081,.048,'sine',.044);
        continue;
      }
      if(accent&&bank?.has(accent.group)){
        const [pan,level]=fromListener(e,listener);
        const pitch=accent.rank===undefined?1:bank.contactPitch(accent.rank);
        if(pitch!==undefined){
          const special=e.data?.impact==='break'||e.data?.earnedBreak===true||e.data?.crit===true||e.data?.shatter||e.data?.counterHit
           ||e.data?.link||e.data?.awakeningBeat!==undefined||e.data?.rush;
          bank.play(accent.group,accent.gain*level*(special ? .72 : 1),pan,pitch);
          // Keep earned break/crit/rune and profession detail if there is one. For a
          // routine landing replace the electronic punch with Foley + actual body/material.
          if(accent.replace&&!special){
            if(e.type==='hit'&&e.actorId==='player'&&!e.data?.blocked&&e.data?.impact!=='guard')
              bank.strike(String(e.data?.material??'flesh'),!!e.heavy,pan,level*(accent.group==='flesh-tear' ? .40 : .44));
            continue;
          }
        }else if(accent.replace)continue;
      }
      if(e.type==='action'&&e.kind==='company-cue'){
        if(e.moveId==='company-cover'&&e.targetId&&e.actorId!=='player'){
          const [pan,level]=fromListener(e,listener);
          this.rustle(950,260,.071,.10*level,1.2,pan);this.note(178,111,.089,.064*level,'triangle');
        }
        continue; // formation is never a damaging swing or a paid player's cue
      }
      if(e.type==='sound'&&e.kind==='oath-phase-impact'){
        const cue=e.moveId&&bossPhaseCue(e.moveId);if(!cue)continue;
        const [body,ring,breath]=oathVoice[cue.motif],[pan,level]=fromListener(e,listener);
        this.duckMusic(.40,.38);
        this.note(body*1.62,body*.61,.39,.20*level,'sine');
        this.note(ring,ring*.84,.37,.063*level,'triangle',.025);
        this.rustle(breath*.43,breath,.24,.13*level,.72,pan);
        this.note(body,body*.55,.48,.083*level,'triangle',.125);
        continue;
      }
      const night=heraldry(e.moveId);
      if(night){
        const marshal=night.rank===7?marshals[night.army]:undefined;
        if(marshal&&e.type==='sound'&&e.kind==='night-pulse'){
          const [pan,level]=fromListener(e,listener),beat=Number(e.data?.beat??1);
          this.playCue(marshal.warning,pan,Math.max(.81,level),2**((beat-1)/12));
          continue;
        }
        if(e.type==='sound'&&e.kind==='night-reflect'){
          const [pan,level]=fromListener(e,listener);
          this.playCue(mirrorCatch,pan,Math.max(.8,level));
          continue;
        }
        if(e.type==='action'&&e.kind==='ritual'){
          const [pan,level]=fromListener(e,listener);
          const final=e.moveId?.endsWith('-rite');
          if(e.phase==='windup'){
            if(marshal)this.playCue(marshal.call,pan,Math.max(.76,level),final?1:1.22);
            else this.playCue(nightCall[night.army],pan,Math.max(.76,level),2**((night.rank-3)/24)*(final?1:1.18));
          }
          if(e.phase==='opening')this.playCue(brokenRite,pan,final?.96:.78,final?1:1.19);
          continue;
        }
        if(e.type==='zone'&&e.kind?.startsWith('ritual-')){
          if(e.phase==='pulse'&&e.kind!=='ritual-safe'&&e.kind!=='ritual-anchor'&&
            !events.some(h=>h.actorId===e.actorId&&h.phase==='opening'&&h.time===e.time)){
            const [pan,level]=fromListener(e.kind==='ritual-line'?{}:e,listener);
            const cue=e.kind==='ritual-line'?release.beam:e.kind==='ritual-ring'?release.ring:release.slam;
            const pitch=e.kind==='ritual-line'?1.13:e.kind==='ritual-ring'?.89:1;
            this.playCue(marshal?.impact??cue,pan,level*threatGain(e.time),marshal?pitch:.86+night.army*.054);
          }
          continue;
        }
      }
      if(e.type==='hit'&&e.actorId==='player'&&(e.data?.link||e.data?.normalStage!==undefined)&&!e.data?.blocked){
        const [pan,level]=fromListener(e,listener);
        const metal=e.actorClass==='guardian'||e.actorClass==='priest';
        if(metal||e.actorClass==='assassin'){
          // Keep the cut or shield's own voice over the weight of the victim.
          this.samples?.strike(String(e.data.material??'flesh'),metal&&(!!e.data.link||!!e.heavy),pan,level*(metal?.74:.52));
          if(metal)this.samples?.play('metal',level*(e.actorClass==='priest'?.23:.32),pan);
          else if(e.data.link)this.samples?.play('swing',.31*level,-pan);
        }else if(castByMage(e,listener)){
          this.samples?.play(e.data.link?'weight':'spirit',(e.data.link?.45:.22)*level,pan);
        }
      }
      // One physical blade release, one voice; its original wind-cut note
      // (and the distinct manually steered variant) belongs to the projectile below.
      if(e.actorId==='player'&&e.moveId==='reed_wave'&&e.type==='action'&&e.phase==='strike')continue;
      if(e.actorId==='player'&&e.type==='zone'){
        if(e.phase==='pulse'&&e.kind==='fire-seam'){
          this.rustle(370,2400,.155,.18,.91);this.note(95,211,.132,.078,'triangle');continue;
        }
        if(e.phase==='pulse'&&(e.kind==='ice-ridge'||e.kind==='frost-gate')){
          this.rustle(4760,1180,.11,.106,1.55);
          for(let i=0;i<3;i++)this.note(1120+i*258,996+i*250,.121,.064,'sine',i*.035);
          continue;
        }
        if(e.phase==='pulse'&&e.kind==='sky-split'){
          this.rustle(5710,386,.109,.21,1.16);
          this.note(238,59,.192,.10,'triangle');this.note(104,38,.29,.145,'sine',.016);continue;
        }
        if(e.kind==='sanctuary-cleansing'&&e.phase==='burst'){
          this.note(658,713,.24,.073,'sine');this.note(929,997,.27,.049,'sine',.071);continue;
        }
        if(e.kind==='shadow-pinline'&&e.phase==='pulse'){
          this.rustle(1540,266,.081,.10,1.34);continue;
        }
      }
      if(e.actorId==='player'&&e.moveId==='hearth_pillar'){
        if(e.type==='action'&&e.phase==='start'){this.rustle(428,1255,.092,.072,.83);continue;}
        if(e.type==='action'&&e.phase==='strike')continue;
        if(e.type==='zone'&&e.kind==='pillar'){
          if(e.phase==='mark')this.rustle(290,650,.117,.061,1.18);
          if(e.phase==='pulse')this.rustle(630,2160,.171,.149,.78);
          continue;
        }
      }
      const chargeVoice=professionChargeCue(e);
      if(chargeVoice){this.playCue(chargeVoice);continue;}
      const weaponVoice=shieldFoley(e)??disciplineFoley(e);
      if(weaponVoice){this.playCue(weaponVoice);continue;}
      const authoredSword=e.actorId==='player'&&!!e.moveId&&(/^ground_[1-6]$/.test(e.moveId)||e.moveId==='sword_heavy');
      if(e.actorId==='player'&&e.type==='action'&&e.phase==='strike'&&e.moveId){
        if(e.kind==='profession-collapse'&&Object.hasOwn(collapseCasts,e.moveId)){
          this.playCue(collapseCasts[e.moveId]);continue;
        }
        const voice=castVoices[e.kind??''];
        if(voice){
          const [from,to,duration,attack,tail]=voice;
          const pitch=e.element==='frost'?2:e.element==='physical'?.72:1;
          this.rustle(from*pitch,to*pitch,duration,.15,1.17);
          this.note(attack*pitch,tail*pitch,duration,.073,'sine',.012);
          continue;
        }
        if(authoredSword||/^air_[1-3]$/.test(e.moveId)||['cinder_slash','sky_break','ashen_step','moon_thrust','grave_dive','root_shatter','sun_fall','sword_lunge','sword_charge'].includes(e.moveId)){
          this.playSwingWhoosh(e.moveId);
        }
        if(authoredSword&&this.samples?.play('swing',.43,0))continue;
      }
      if(e.actorId==='player'&&e.type==='action'&&e.phase==='start'&&e.moveId==='dodge'){
        this.rustle(760,1920,.12,.14,1.6);
      }
      if(e.actorId==='player'&&e.type==='action'&&e.kind==='blood-moon'){
        if(e.phase==='surge'){
          this.note(47,30,.44,.29,'sine');
          this.note(195,293,.40,.10,'triangle',.035);
          this.note(311,466,.35,.075,'triangle',.079);
          this.rustle(480,1860,.31,.11,1.1);
        }else if(e.phase==='finisher'){
          const contacts=events.filter(hit=>hit.type==='hit'&&hit.actorId===e.actorId&&hit.moveId===e.moveId
            &&hit.time===e.time&&hit.targetId&&(hit.amount??0)>0&&hit.data?.sharedImpact===true);
          if(contacts.length)this.playImpactPunch('ultimate',false,true,contacts.some(hit=>hit.data?.impact==='break'),castByMage(e,listener)?e:undefined);
          this.rustle(2860,180,.34,.31,1.2);
          if(contacts.length)this.note(81,25,.48,.28,'sine',.025);
        }
        continue;
      }
      if(wake){
        // This is a release, not a remote hit. Actual target materials and
        // breaks still use the separate hit below, even on the same step.
        this.playCue(wake,e.actorClass==='assassin'?(e.dir??0)*.52:0,e.data?.ult2?1.16:1);
        continue;
      }
      if(wound){
        this.playCue(combatFeedback.wound,0,e.heavy?1.25:1);
      }else if(e.type==='hit'){
        const [pan,level]=fromListener(e,listener);
        if(e.data?.awakeningBeat!==undefined||e.data?.rush){
          const rush=!!e.data.rush,beat=Number(e.data.awakeningBeat??0);
          if(rush)this.note(145,37,.105,.16,'triangle');
          else{
            this.samples?.strike(String(e.data.material??'flesh'),beat===3,pan,level*.52);
            // Give the transient room to clear before the weapon rings out.
            if(e.actorClass==='paladin'){
              const hz=[370,466,554,740][beat];
              this.note(hz,hz*.99,.35,.135,'sine',.042);
              this.note(hz*2.72,hz*2.67,.21,.058,'sine',.052);
            }else if(e.actorClass==='priest'){
              this.rustle(1380,146,.25,.35,.71,pan);
              this.note(114,42,.24,.18,'triangle',.027);
              this.note(1272,805,.084,.065,'triangle',.093);
            }else if(e.actorClass==='guardian'){
              this.note(203,67,.17,.175,'triangle');
              this.note(818,642,.093,.083,'triangle',.054);
            }else if(e.actorClass==='assassin'||e.actorClass==='swordsman'){
              this.rustle(3840,675,e.actorClass==='assassin'?.09:.18,.31,1.25,pan);
            }else this.note(395+beat*67,167,.18,.09,'sine',.029);
            continue;
          }
        }
        if(e.actorId==='player'){
          const blocked=e.data?.blocked===true||e.data?.impact==='guard';
          if(blocked){
            // A shield stopping the blow is not the same as it buckling.
            // Neither branch borrows the generic flesh wound or kill cue.
            this.playCue(e.data?.earnedBreak?combatFeedback.shieldBreak:combatFeedback.guard,pan,level);
            continue;
          }
          const feel=String(e.data?.feel??(e.heavy?'heavy':'light'));
          const isBreak=e.data?.impact==='break'||e.data?.earnedBreak===true||feel==='break';
          const isCrit=e.data?.crit===true||isBreak||feel==='finisher'||feel==='ultimate';
          if(e.data?.counterHit){
            this.note(1850,1210,.13,.072,'triangle');
            this.note(3290,2860,.16,.036,'sine',.012);
          }
          if(e.data?.shatter){
            this.rustle(4700,1460,.16,.16,2);
            this.note(3970,3050,.09,.04,'sine');
            this.note(2350,1820,.19,.047,'triangle',.032);
          }
          this.playImpactPunch(feel,blocked,isCrit,isBreak,castByMage(e,listener)?e:undefined);
        }
        const bodyContact=e.actorId==='player'&&!castByMage(e,listener)&&(e.moveId?.includes('_adv_')||e.moveId?.endsWith('_recast')||['cinder_slash','sky_break','ashen_step'].includes(e.moveId??''));
        if(authoredSword||bodyContact){
          const material=e.data?.blocked?'metal':String(e.data?.material??'flesh');
          const weight=bodyContact&&e.heavy===true||e.data?.feel==='break'||e.data?.feel==='finisher'||e.data?.earnedBreak===true;
          if(this.samples?.strike(material,weight,pan,level))continue;
        }
        const visual=String(e.data?.targetVisual??'').replace(/^(enemy|boss)[:-]/,'');
        if(['shield','bellsaint','frostking','swordsman'].includes(visual)){
          this.note(984,912,.18,.058,'sine');this.note(1623,1520,.11,.031,'sine');
        }else if(visual==='rootwarden'){
          this.rustle(980,420,.15,.22);this.note(223,112,.10,.085,'triangle');
        }else if(['flier','caster','charger','tidalwidow','sunbeast'].includes(visual))this.rustle(390,176,.083,.17);
        else if(visual)this.note(447,163,.061,.042,'triangle');
        const impact=e.data?.earnedBreak===true?'break':e.data?.impact;
        if(impact==='guard'){this.note(1390,1790,.11,.07,'sine');continue;}
        if(impact==='break'){this.rustle(3650,510,.145,.22);this.note(142,44,.195,.14,'triangle');}
        else if(impact==='launch')this.note(322,581,.12,.067,'triangle');
        else if(impact==='slam')this.note(87,33,.24,.145);
        const bodyBlade=e.actorId==='player'&&e.element==='sword'&&!!e.targetId&&!e.data?.secondary&&impact!=='break';
        const catchVoice=bodyBlade&&e.moveId&&Object.hasOwn(groundCatch,e.moveId)?groundCatch[e.moveId]:undefined;
        const hand=normalContactCue(e);
        if(hand){
          this.playCue(hand,pan,level);
        }else if(castByMage(e,listener)){
          // A fire/ice/arcane body catch never falls through to the cutting
          // Foley used by blade, hammer and fists. Guard and break stay legible.
          this.playCue(spellContactCue(e),pan,level*.7);
        }else if(catchVoice){
          this.rustle(...catchVoice.scrape);this.note(...catchVoice.body);
        }else if(bodyBlade&&e.moveId==='ground_3'){
          // Tip pops, close and dry. No such contact on air or a held shield.
          this.rustle(2190,875,.065,.19);this.note(705,312,.074,.092,'triangle');
        }else if(bodyBlade&&e.moveId==='ground_6'){
          this.rustle(1200,206,.205,.255);this.note(117,38,.185,.126,'triangle');
        }else if(shortHeavyContact(e)){
          // The planted single cut bites close and settles quickly. Keep the
          // target's armor and breakthrough already mixed above it.
          const [pan,level]=fromListener(e,listener);
          this.rustle(1185,461,.082,.171*level,1.12,pan);
          this.note(228,69,.116,.101,'triangle',.009);
        }else{
          const heavy=e.heavy?.19:.115;this.rustle(e.heavy?1100:1730,e.heavy?190:470,heavy,e.heavy?.32:.23);
          this.note(e.heavy?114:156,e.heavy?35:61,heavy,.14);
        }
        if(!castByMage(e,listener)){
          if(e.element==='frost'||e.element==='ice')this.note(1800,1420,.12,.036,'sine');
          else if(e.element==='lightning')this.note(910,204,.08,.046,'sawtooth');
        }
      }else if(e.type==='parry'){this.note(1320,1385,.38,.14,'sine');this.note(1980,2060,.34,.085,'sine',.012);this.note(2640,2750,.28,.05,'sine',.024);this.rustle(4900,1900,.085,.23);}
      else if(e.type==='action'&&e.actorId==='player'&&e.phase==='recast'){
        // Wind before contact. The landing, material and bass belong to the actual hit.
        const drop=e.kind==='slam'||e.kind==='quake-slam';
        if(!this.samples?.play('swing',drop?.32:.40,(e.dir??1)*.14))
          this.rustle(drop?920:3200,drop?230:860,drop?.145:.085,.17,1.35);
        this.note(1175,1130,.066,.036,'sine');
      }else if(e.type==='action'&&e.actorId==='player'&&e.phase==='cancel'&&e.data?.softCancel){
        this.note(1480,1510,.052,.045,'triangle');
        this.note(2217,2200,.073,.022,'sine',.013);
        this.rustle(3900,1750,.065,.11,1.35);
      }
      else if(e.type==='action'&&e.actorId==='player'&&e.phase==='ward-absorb'&&e.kind==='ward'&&e.moveId==='ward'
        &&e.targetId&&e.targetId!=='player'&&typeof e.amount==='number'&&Number.isFinite(e.amount)&&e.amount>0){
        const {enemyBolt,contactX:x,contactY:y,contactZ:z}=e.data??{};
        if(typeof enemyBolt==='number'&&Number.isSafeInteger(enemyBolt)&&enemyBolt>0
          &&typeof x==='number'&&typeof y==='number'&&typeof z==='number'
          &&Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(z)){
          // A dry ice snap and short shell resonance from the point that
          // actually stopped the arrow. This isn't a hit on flesh or a parry.
          const [pan,level]=fromListener({...e,x,y,z},listener);
          this.rustle(3805,1140,.064,.142*level,1.65,pan);
          this.rustle(1045,335,.119,.078*level,.96,pan*.55);
        }else{
          // Body/area contact stays a softer thump, not the high two-note L.
          this.rustle(1650,550,.086,.15);this.note(510,295,.102,.068,'triangle');
        }
      }
      else if(e.type==='clear'&&e.kind==='room_clear'){
        // A blood-moon finisher or last-foe death ring may not carry roomClear
        // on its kill event. Only the live encounter's clear signal closes it.
        this.playCue(combatFeedback.clearance);
        this.note(110,42,.36,.13,'sine');
        [392,493.88,587.33].forEach((f,idx)=>this.note(f,f*1.004,.46,.058,'triangle',.045+idx*.05));
      }
      else if(e.type==='message'&&e.kind&&Object.hasOwn(eliteSignal,e.kind)){
        const [pan,level]=fromListener(e,listener);
        this.playCue(eliteSignal[e.kind],pan,level*threatGain(e.time,true));
      }
      else if(e.type==='message'&&e.kind==='encounter-wave'){
        this.playCue(combatFeedback.arrival);
      }
      else if(e.type==='kill'||e.type==='player-death'){
        if(e.type==='player-death')this.skyAirborne=false;
        if(e.data?.roomClear!==true)this.note(e.type==='kill'?130:212,31,e.type==='kill'?.20:.7,.08);
      }
      else if(e.type==='action'&&e.phase==='intercept'&&e.kind==='bolt-cover'){
        // The arrow has actually hit a cleaver: short wooden snap followed by steel.
        this.rustle(2870,1160,.078,.125);this.note(752,502,.10,.062,'triangle');
      }
      else if(e.type==='action'&&e.phase==='intercept'&&e.kind==='lance-clash'){
        this.rustle(4400,2100,.061,.128);this.note(985,677,.12,.071,'triangle');
      }
      else if(wireArrow){
        // A pinched, local crack at the caught arrow, not another arc
        // or a prediction from the lit wire or the archer at its far end.
        const [pan,level]=fromListener(e,listener);
        this.rustle(5685,2760,.049,.077*level,1.90,pan);
      }
      else if(e.type==='action'&&e.phase==='intercept'&&e.kind==='bow-cut'){
        // An interrupted bow makes a dry, local string crack, not another thunder burst.
        this.rustle(3150,850,.066,.105);this.note(530,158,.08,.046,'triangle');
      }
      else if(kilnArrow(e)){
        const [pan,level]=fromListener(e,listener);
        // Dry string releasing at the live arrow socket. Not an impact: the
        // cleaver or the player's body may be several dozen steps away.
        this.rustle(4115,1545,.061,.109*level*threatGain(e.time),1.64,pan);
      }
      else if(frozenStarBeat(e)){
        const origin=e.phase==='windup'?e:{x:e.targetX,y:e.targetY};
        if(origin.x!==undefined&&origin.y!==undefined&&Number.isFinite(origin.x)&&Number.isFinite(origin.y)){
          const [pan,level]=fromListener(origin,listener),gain=level*threatGain(e.time);
          // Ice strains in the staff first, then fractures at the locked
          // floor point. The fracture still exists when you step clear.
          if(e.phase==='windup')this.rustle(740,2615,.158,.105*gain,1.22,pan);
          else{
            this.rustle(2770,770,.111,.136*gain,.89,pan);
            this.rustle(465,117,.133,.103*gain,.73,pan*.82);
          }
        }
      }
      else if(e.type==='action'&&routineTell(e)){
        if(routineBeat(e)){
          const [pan,level]=fromListener(e,listener);
          // Distinct attackers can speak together. The player's real contact
          // owns the foreground, regardless of event order. Do not pan it.
          const gain=level*threatGain(e.time,e.phase==='windup');
          const cleaver=e.moveId==='ashbone-0';
          if(e.moveId==='ashbone-1'){
            // Steel caught in the grit, then the boot actually driving off.
            // The painted lane pulse is not impact; real damage is mixed above.
            if(e.phase==='windup')this.rustle(1070,3060,.214,.098*gain,1.18,pan);
            else this.rustle(505,1315,.110,.121*gain,.81,pan);
          }else if(e.moveId==='cinderbow-1'){
            // Leather sliding over a braced bow, then the stock cutting air.
            // Only the actual sweep has weight; a canceled draw does not.
            if(e.phase==='windup')this.rustle(835,355,.083,.054*gain,.79,pan);
            else this.rustle(1935,455,.107,.116*gain,.95,pan);
          }else if(e.phase==='windup'){
            // Lifted steel versus claws raking grit; no oscillator warning.
            if(cleaver)this.rustle(2120,685,.106,.072*gain,1.5,pan);
            else this.rustle(655,245,.116,.085*gain,1.02,pan);
          }else{
            if(cleaver)this.rustle(2920,920,.090,.121*gain,1.15,pan);
            else this.rustle(1285,300,.112,.121*gain,1.05,pan);
          }
        }
      }
      else if(e.type==='action'&&e.actorId==='player'&&e.phase==='reprise'){
        this.note(524,784,.115,.048,'triangle');
        this.note(784,1047,.139,.035,'sine',.052);
      }
      else if(skyTakeoff(e)){
        // This is the player's boot driving off the floor and a longer lift
        // through air, not an extra hit. The enemy's contact is mixed above.
        this.skyAirborne=true;
        this.rustle(565,140,.064,.17);this.rustle(1320,4550,.17,.124,1.25);
      }
      else if(e.type==='action'&&e.actorId==='player'&&e.moveId==='sky_break'&&e.kind==='launch'&&e.phase==='strike'){
        // When lift and swing share a step, that larger gesture already
        // contains the air. A swing without player lift is only a dry cut.
        if(!events.some(v=>v.time===e.time&&skyTakeoff(v)))this.rustle(2060,4410,.080,.102,1.25);
      }
      else if(e.type==='action'&&e.actorId==='player'&&e.moveId==='jump'&&(e.phase==='start'||e.phase==='chase')){
        this.skyAirborne=false;
      }
      else if(e.type==='action'&&e.actorId==='player'&&e.phase==='evade'&&(e.moveId==='dodge'||e.moveId==='mage_blink')){
        this.playCue(combatFeedback.dodge);
      }
      else if(e.type==='action'&&e.actorId==='player'&&e.moveId==='cinder_slash'&&e.phase==='confirm'){
        // The compact blade click tells a grounded J->Q link from a plain Q.
        // A normal hit, guard, dodge, or merely pressing Q never plays this cue.
        this.note(1246,1010,.073,.042,'triangle');
        this.rustle(2290,1430,.051,.046);
      }
      else if(e.type==='action'&&e.phase==='stance-draw'){
        this.rustle(930,2300,.063,.065);
      }
      else if(e.type==='action'&&e.actorId==='player'&&e.moveId==='rime_step'){
        // Ignore the generic strike on this same step. Only the blink receipt
        // tells us where the player emerged, and whether a sole is on the floor.
        if(e.phase==='blink'&&e.kind==='frost-step'&&e.x!==undefined&&e.y!==undefined
          &&e.targetX!==undefined&&e.targetY!==undefined){
          const travel=Math.hypot(e.targetX-e.x,(e.targetY-e.y)*1.6);
          if(Number.isFinite(travel)&&travel>6){
            const [pan]=fromListener(e,listener);
            this.rustle(2415,3690,.062,.064,1.4,pan*.78);
            if(e.data?.targetZ===0)this.rustle(1685,432,.093,.124,1.42);
          }else if(Number.isFinite(travel)){
            // Wall-clamped, local frost without the fiction of a full footfall.
            this.rustle(2235,1040,.048,.047,1.28);
          }
        }
      }
      else if(e.moveId==='ember_hook'&&e.type==='projectile'&&e.kind==='hook'&&e.phase==='release'){
        // Short metal slips, not the continuous air sound of a sword wave.
        this.rustle(2830,1470,.095,.10);
        this.note(1040,710,.046,.039,'triangle');
        this.note(1530,1090,.037,.027,'sine',.046);
      }
      else if(e.moveId==='ember_hook'&&e.type==='zone'&&e.kind==='tether'&&e.phase==='mark'){
        // A second, lower catch cue only follows a real pull.
        this.rustle(2170,930,.070,.085);
        this.note(550,280,.077,.046,'triangle');
      }
      else if(censerPrayerBeat(e)){
        if(e.phase==='windup'&&Number.isFinite(e.x)&&Number.isFinite(e.y)){
          const [pan,level]=fromListener(e,listener);
          // Iron drawn through a hand, at the priest, before any ground impact.
          this.rustle(1065,685,.123,.116*level*threatGain(e.time),1.54,pan);
        }else if(e.phase==='strike'&&Number.isFinite(e.targetX)&&Number.isFinite(e.targetY)){
          // The committed coal falls at the locked foot point, even on a miss.
          // A short clay edge and dry coal tail leave the actual wound distinct.
          const [pan,level]=fromListener({x:e.targetX,y:e.targetY},listener),gain=level*threatGain(e.time);
          this.rustle(2375,423,.074,.157*gain,.94,pan);
          this.rustle(285,92,.155,.097*gain,.80,pan*.72);
        }
      }
      else if(e.moveId==='bellpilgrim-1'&&e.actorId&&e.actorId!=='player'&&(
        (e.type==='action'&&e.kind==='charge')||(e.type==='zone'&&e.kind==='tell-charge'))){
        // The planted board and the opposing moth's dive can wind up in the same
        // lane. Strap, sliding wood and the board coming to rest are three distinct
        // actions. Don't layer the old generic pulse from its warning on the rush.
        if(e.type!=='action')continue;
        if(e.phase==='windup'){
          this.rustle(795,340,.124,.108);this.note(313,185,.115,.074,'triangle',.021);
        }else if(e.phase==='strike'){
          this.rustle(1510,480,.155,.156);this.note(126,52,.153,.102,'triangle');
        }else if(e.phase==='opening'){
          this.rustle(495,115,.07,.112);this.note(267,142,.071,.076,'triangle');
        }
      }
      else if(shadeRingBeat(e)){
        if(Number.isFinite(e.x)&&Number.isFinite(e.y)){
          const [pan,level]=fromListener(e,listener),gain=level*threatGain(e.time);
          // Thin wing membrane tightening from this shade, not the Widow's
          // bass surf. Breathe out once from the live ring's own center.
          if(e.type==='action')this.rustle(3245,1995,.116,.087*gain,1.75,pan);
          else this.rustle(1280,2440,.157,.128*gain,.91,pan);
        }
      }
      else if(tidalRite(e)&&((e.type==='action'&&e.kind==='ritual')||(e.type==='zone'&&e.kind==='ritual-circle'))){
        // Pull, the short local splash, then the wide undertow. The visible
        // wave is not an audible impact until its damaging field really pulses.
        if(e.type==='action'&&e.phase==='windup')this.rustle(490,1380,.20,.104);
        else if(e.type==='zone'&&e.phase==='pulse'){
          if(tideFinals?.has(tideBeat(e))){
            this.rustle(970,175,.34,.23);this.note(83,38,.26,.115,'triangle');
          }else{
            this.rustle(3060,1290,.102,.145);this.note(343,189,.13,.073,'sine');
          }
        }
      }
      else if(herlKnotBirth(e)||herlGroundSurge(e)){
        if(e.x!==undefined&&e.y!==undefined&&Number.isFinite(e.x)&&Number.isFinite(e.y)){
          const [pan,level]=fromListener(e,listener),gain=level*threatGain(e.time);
          if(herlKnotBirth(e)){
            // Wood sprouting at the actual hittable knot, not a warning at
            // the boss and not a promise that the later attack will happen.
            if(events.some(w=>herlRite(w)&&w.time===e.time&&w.type==='action'
              &&w.kind==='ritual'&&w.phase==='windup'))this.rustle(875,232,.142,.107*gain,1.29,pan);
          }else{
            // The real rupture tears dirt at the ritual center. Healing from
            // the root and any actual wound retain their separate old mix.
            this.rustle(2865,815,.115,.134*gain,.86,pan);
            this.rustle(510,118,.185,.095*gain,.68,pan*.78);
          }
        }
      }
      else if(echoDescent(e)){
        if(e.x!==undefined&&e.y!==undefined&&Number.isFinite(e.x)&&Number.isFinite(e.y)){
          const [pan,level]=fromListener(e,listener),gain=level*threatGain(e.time);
          // Spectral steel bites stone at the replayed mark, not at the
          // King's feet. The cut still lands here when nobody is on it.
          this.rustle(4325,780,.082,.163*gain,1.72,pan);
          this.rustle(680,158,.137,.082*gain,.97,pan*.78);
        }
      }
      else if(frostRankOpening(e)&&events.some(p=>p.time===e.time&&p.actorId===e.actorId&&frostRankLine(p))){
        // The laid-down standard rattles at the King, not along the marching
        // lane. The actual final formation and earned opening share a step.
        // A safe gap, dodge or an interrupted second pass never settles it.
        const [pan,level]=fromListener(e,listener);
        this.rustle(1085,220,.102,.145*level,1.32,pan);
      }
      else if(e.moveId==='bellsaint-rite'&&e.actorId&&e.actorId!=='player'&&(
        (e.type==='action'&&e.kind==='ritual')||
        (e.type==='zone'&&(e.kind==='ritual-ring'||e.kind==='ritual-circle')))){
        // The score is not a timer. Pull the rope on commitment; ring the actual
        // bronze only when the damage field pulses. A cast strike or map mark is silent.
        if(e.type==='action'&&e.phase==='windup')this.rustle(710,1490,.15,.135);
        else if(e.type==='zone'&&e.phase==='pulse'){
          this.ringBell(e.kind==='ritual-ring'?'low':'high');
        }else if(e.type==='action'&&e.phase==='opening'){
          // A short, dead clack after the last bell: the clapper has caught.
          // Simply surviving its pulse is not the counter window.
          this.rustle(1270,310,.079,.13);this.note(249,129,.10,.069,'triangle',.065);
        }
      }
      else if(e.type==='heal'&&e.moveId==='rootwarden-rite'&&e.actorId!=='player'){
        // The enemy succeeds in draining the root. Audible even with friend FX
        // off, and never share the player's rising healing chime.
        this.rustle(550,180,.24,.13);
        this.note(208,103,.22,.078,'triangle');
        this.note(147,68,.28,.056,'sine',.046);
      }
      else if(e.type==='heal'){[392,494,588].forEach((f,i)=>this.note(f,f*1.01,.23,.044,'sine',i*.063));}
      else if(e.type==='action'&&e.actorId==='player'&&e.moveId==='boss_execute'&&e.phase==='strike'&&e.kind==='beam'){
        this.rustle(2350,680,.17,.15,1.32);this.note(620,1180,.18,.072,'triangle');
      }
      else if(e.phase==='finisher'||e.type==='phase'){this.note(96,28,.38,.20,'sine');this.rustle(2600,260,.28,.28);}
      else if(committedSwallow(e)&&(e.phase==='release'||e.phase==='return')){
        if(e.phase==='release')this.rustle(1850,3180,.057,.052,1.25);
        // The returning steel is now armed, not confirmed to hit. An empty
        // return still swishes; contact itself retains its original sound.
        else this.rustle(2620,930,.098,.145,1.1);
      }
      else if(e.type==='projectile'&&e.phase==='release'&&e.actorId==='player'&&e.data?.manualLane===true&&e.moveId==='reed_wave'){
        // A brief dry cut, not the longer breath used by the through-line wave.
        this.rustle(2450,1320,.10,.13);this.note(973,552,.10,.052,'triangle');
      }else if(e.type==='projectile'&&e.phase==='release'&&e.kind==='bolt'&&paidRime(e)){
        // One narrow shard cutting air; not the twin J frost chime or a hit.
        this.rustle(4525,1915,.068,.089,1.92);
      }else if(e.type==='zone'&&e.kind==='ice-fence'&&paidRime(e)){
        const [pan,level]=fromListener(e,listener);
        // The new object is freezing into the floor. It is not yet armed.
        if(e.phase==='mark')this.rustle(1015,475,.137,.096*level,.89,pan);
        // Its opponent really crossed and the same step accepted that hit.
        // An empty expiry, a paint mark, or a bare needle hit never cracks.
        else if(e.phase==='shatter'&&e.targetId&&events.some(h=>h.type==='hit'&&paidRime(h)
          &&h.time===e.time&&h.targetId===e.targetId&&!h.data?.secondary)){
          this.rustle(3485,930,.092,.090*level,1.30,pan);
        }
      }else if(e.type==='projectile'&&e.phase==='release'&&starterEmber(e)){
        if(e.moveId==='mage_spark'){
          // The normal fingertip light is a dry fleck, not a furnace.
          this.rustle(3645,2020,.043,.085,1.42);
        }else{
          // A compact low pressure front under a longer, softer plume.
          // The hand gives the same push on a miss; only a hit confirms damage.
          this.rustle(585,182,.074,.094,.86);
          if(e.data?.manualLane===true)this.rustle(2535,865,.126,.106,1.15);
          else this.rustle(1840,420,.193,.123,.82);
        }
      }
      else if(playerSparkChain(e)&&e.type==='action'&&e.phase==='strike'&&e.kind==='chain'){
        // An empty but paid cast still moves the staff, without indicating
        // lightning touched anything. A real first arc needs no extra swish.
        if(!events.some(a=>a.time===e.time&&a.id>e.id&&realSparkArc(a)))this.rustle(940,355,.057,.067,1.19);
      }
      else if(castByMage(e,listener)&&e.type==='zone'&&e.phase==='mark'&&e.kind==='rail-arc'){
        // Real emitted discharges, never a metronomic replay of the first
        // cast. The mage's single prism beam keeps its own sustained envelope.
        this.rustle(4615,1290,.064,.147,1.42);
        this.note(816,271,.092,.071,'triangle',.009);
      }else if(castByMage(e,listener)&&e.type==='action'&&e.phase==='strike'&&e.kind==='gravity'){
        this.rustle(975,184,.19,.114,.90);
        this.note(337,187,.24,.087,'sine');
      }else if(castByMage(e,listener)&&e.type==='action'&&e.phase==='strike'&&e.kind==='crystal-lock'){
        this.rustle(3430,1150,.092,.112,1.56);
        this.note(1511,1287,.18,.094,'sine');
      }else if(e.type==='zone'&&e.kind==='detonation'&&e.phase==='burst'){
        const [pan,level]=fromListener(e,listener);
        this.rustle(1240,165,.19,.24*level,.92,pan);
        this.note(120,32,.22,.17*level,'sine');
      }
      else if(e.actorId&&e.actorId!=='player'&&(
        (e.type==='action'&&e.phase==='strike'&&e.kind&&Object.hasOwn(release,e.kind))||
        (e.type==='zone'&&e.kind==='ring'&&e.phase==='pulse'))){
        const origin=e.kind==='slam'?{x:e.targetX,y:e.targetY}:e;
        const [pan,level]=fromListener(origin,listener);
        const gain=level*threatGain(e.time);
        if(e.kind==='charge'&&(e.z??0)>0){
          // The two wings fold on the real diving stroke. Keep this airy
          // stereo crack above the low rumble of charges on the ground.
          this.rustle(3400,1110,.10,.104*gain,.89,pan);
          this.rustle(4300,1270,.15,.135*gain,1.21,pan*.62);
          this.note(790,411,.2,.052*gain,'sine');
        }else this.playCue(release[e.kind!],pan,gain,e.data?.beat===2?1.19:1);
      }else if(e.type==='projectile'||e.type==='zone'&&e.phase==='pulse'){
        if(e.kind==='chain'||e.element==='lightning'){this.rustle(5200,1600,.095,.22);this.note(640,149,.14,.05,'sawtooth');}
        else if(e.element==='frost'||e.element==='ice'){this.note(1340,1110,.19,.09,'sine');this.note(2370,1750,.12,.04,'sine',.025);}
        else if(e.element==='fire'){this.rustle(1700,240,.24,.28);this.note(173,45,.19,.10);}
        else if(e.kind==='vortex'){this.note(148,51,.32,.10,'sine');}
        else{this.rustle(4300,e.phase==='return'?3150:1270,.15,.16);this.note(e.phase==='return'?460:790,e.phase==='return'?890:411,.20,.045,'sine');}
      }else if(e.type==='action'&&e.actorId==='player'&&e.moveId&&Object.hasOwn(groundCuts,e.moveId)){
        const move=e.moveId;
        if(e.phase==='strike')this.rustle(...groundCuts[move]);
        else if(e.phase==='start'&&e.kind==='light'){
          if(move==='ground_3')this.rustle(1060,1530,.044,.043);
          else if(move==='ground_6')this.rustle(575,1130,.120,.058);
        }else if(move==='ground_5'&&e.phase==='withdraw'){
          // The player actually steps out of the wheel here, but its
          // offense still recovers. A short sole scuff, not a ready chime.
          this.rustle(845,296,.072,.080,1.23);
        }else if(move==='ground_6'&&e.phase==='end'){
          // Let the edge settle only after natural completion, not if staggered
          // or canceled. This quiet return is not an impact or an opening.
          this.rustle(1025,500,.060,.044);
        }
      }else if(shortSwordHeavy(e)&&e.type==='action'&&e.phase==='strike'&&e.kind==='heavy'&&e.heavy){
        // Only the actual descending blade speaks. When the edge also finds a
        // body this step, leave space for the honest contact, not a second blow.
        const caught=events.some(h=>h.time===e.time&&shortHeavyContact(h)&&h.data?.impact!=='guard');
        this.rustle(1665,548,.111,caught?.079:.129,1.48);
      }else if(e.type==='action'&&e.moveId!=='ember_hook'&&['active','release','strike'].includes(e.phase||'')){
        const finish=e.heavy;
        if(castByMage(e,listener)){
          const base=e.element==='fire'?220:e.element==='lightning'?440:329.63;
          this.note(base*.69,base,finish?.18:.098,finish?.059:.041,'sine');
          this.rustle(415,finish?2960:1980,finish?.136:.071,finish?.087:.059,1.1);
        }else this.rustle(finish?1900:3400,finish?440:1110,finish?.19:.10,finish?.15:.10);
      }else if(e.type==='sound'&&(e.kind==='rite-pulse'||e.kind==='rite-impact')){
        const beat=e.amount??1,[pan,level]=fromListener(e,listener),impact=e.kind==='rite-impact';
        if(e.moveId==='reprisal'){
          if(impact){
            this.rustle(1260,196,.16,.12*level,1.1,pan);
            this.note(113,34,.19,.13*level,'triangle');
          }else{
            // A rising double note is distinct from the three low quake beats.
            this.note(257,387,.18,.096*level,'triangle');
            this.note(389,581,.17,.084*level,'sine',.095);
          }
        }else if(e.moveId==='vault-bells')this.ringBell(beat===2?'high':'low');
        else if(impact){
          const metal=e.moveId==='vault-gate';
          this.rustle(metal?1890:820,metal?420:160,.18,.145*level,1.12,pan);
          this.note(metal?106:61,metal?33:25,.24,.12*level,'triangle');
        }else{
          const metal=e.moveId==='vault-gate',pitch=metal?104:72+beat*22;
          this.rustle(metal?680:495,metal?1830:1330,.18,.063*level,.98,pan);
          this.note(pitch,pitch*1.32,.22,.081*level,'triangle');
        }
      }else if(e.type==='sound'&&e.kind==='charge-rise'){
        const span=e.duration??.65;
        this.note(105,378,span,.083,'triangle');
        this.note(211,572,span*.65,.052,'sine',.105);
      }else if(e.type==='message'&&e.kind==='ritual-break'&&e.moveId==='vault-rite'){
        this.note(148,35,.38,.23,'sine');this.ringBell('high');
      }else if(e.type==='sound'&&e.kind==='charge-full'){
        this.note(880,1760,.16,.11,'sine');this.note(1320,1980,.14,.07,'triangle',.03);
      }else if(e.type==='sound'&&e.kind==='chain-hammer'){
        const release=e.data?.release===true,step=Number(e.data?.beat??0);
        this.rustle(release?1090:1230+step*58,release?271:646,.093,release?.15:.082,1.32);
        this.note(release?192:397,release?68:330,release?.15:.062,release?.09:.049,'triangle');
      }else if(e.type==='sound'&&e.kind==='flurry-beat'){
        const step=Number(e.data?.beat??0),mult=Math.pow(1.045,Math.min(10,step));
        this.rustle(2800*mult,950*mult,.085,.12);
        if(e.data?.final)this.note(110,36,.24,.18,'sine');
      }else if(e.type==='sound'&&e.kind==='grab-lock'){
        this.samples?.play('metal',.26,0);
        this.note(190,72,.12,.16,'triangle');this.rustle(920,260,.09,.14);
      }else if(e.type==='sound'&&e.kind==='grab-slam'){
        this.note(125,28,.28,.22,'sine');this.rustle(1100,140,.22,.20);
      }else if(e.type==='sound'&&(e.kind==='loot-epic'||e.kind==='loot-mythic'||e.kind==='flip-gold')){
        const chord=e.kind==='loot-mythic'?[523,659,784,1046,1318]:[440,554,659,880];
        this.duckMusic(.32,.62);
        chord.forEach((f,i)=>{
          this.note(f,f*1.002,.97,.135,'sine',.11+i*.068);
          this.note(2*f,2.01*f,.38,.035,'sine',.11+i*.068);
        });
      }else if(e.type==='sound'&&e.kind==='enemy-danger'){
        const [pan,level]=fromListener(e,listener);
        this.note(246,117,.13,.135*level,'sawtooth');
        this.note(669,451,.12,.093*level,'square',.043);
        this.rustle(1540,650,.15,.09*level,1.6,pan);
      }else if(e.type==='action'&&e.phase==='windup'&&e.actorId&&e.actorId!=='player'&&e.moveId){
        // Authored voiceprints above take precedence. For the remainder, derive a
        // stable pitch/noise pair from the move, not the owner or frame number.
        let voice=1;for(const ch of e.moveId)voice=(Math.imul(voice,31)+ch.charCodeAt(0))>>>0;
        const [pan,level]=fromListener(e,listener),gain=level*threatGain(e.time,true);
        if(e.kind&&Object.hasOwn(gathering,e.kind)){
          this.playCue(gathering[e.kind],pan,gain,.92+.16*(voice%101)/100);
          continue;
        }
        const note=165+voice%390;
        this.rustle(460+voice%1950,245+voice%490,.10,.068*gain,.86,pan);
        this.note(note,note*.76,.103,.044*gain,'triangle',.015);
      }else if(e.type==='action'&&e.phase==='start'&&e.heavy){
        // Short cloth/metal preparation is distinct from the actual contact.
        this.rustle(650,900,.08,.045);
      }else if(e.type==='action'&&e.phase==='formation'){[147,220,330].forEach((f,i)=>this.note(f,f*1.48,.36,.055,'sine',i*.04));}
      else if(e.type==='land'){
        if(e.kind==='wall-bounce'){
          const [pan,level]=fromListener(e,listener);
          this.note(136,44,.18,.16*level,'triangle');
          this.rustle(1620,240,.13,.19*level,1.05,pan);
        }else if(e.actorId==='player'&&this.skyAirborne){
          this.skyAirborne=false;this.rustle(825,215,.093,.118);
        }else this.rustle(670,170,.10,.12);
      }
    }
    this.ashSettle(events,listener);
  }
  update(dt:number,paused=false):void{
    if(paused!==this.paused){this.paused=paused;this.fade();this.chooseTransport();}
    if(paused||dt<=0||this.muted||this.musicLevel<=0||!this.ready())return;
    this.chooseTransport();this.score?.tick();
    if(this.score?.state!=='fallback'){this.retireFallback();return;}
    this.remaining-=dt;if(this.remaining>0)return;
    const [root,beat,scale]=themes[this.region]||themes.sanctuary;
    this.remaining=beat*(this.boss?.75:1);const i=this.step++,f=root*Math.pow(2,scale[i%scale.length]/12);
    if(this.musicLevel===0)return;
    if(i%4===0&&!this.boss){
      // Overlapping, slowly swelling partials under the plucked town theme.
      const bed:Record<string,[number,number,number]>={
        sanctuary:[73.42,110,293.66],greyharbor:[65.4,98,131.4],
        moonquay:[82.41,123.47,329.63],frostwatch:[55,82.41,220.6],
      };
      bed[this.region]?.forEach((hz,index)=>{
        const ctx=this.ctx!,osc=ctx.createOscillator(),gain=ctx.createGain(),at=ctx.currentTime;
        osc.frequency.setValueAtTime(hz,at);osc.frequency.exponentialRampToValueAtTime(hz*(i%8?1.006:.994),at+beat*7);
        gain.gain.setValueAtTime(.001,at);gain.gain.exponentialRampToValueAtTime(.025/(1+index),at+beat*2);
        gain.gain.exponentialRampToValueAtTime(.001,at+beat*7);
        osc.connect(gain);gain.connect(this.musicBus!);this.voices.add(osc);this.fallbackNotes.set(osc,gain);
        osc.onended=()=>{this.fallbackNotes.delete(osc);this.voices.delete(osc);osc.disconnect();gain.disconnect();};
        osc.start(at);osc.stop(at+beat*7);
      });
    }
    if(i%4===0){this.musicNote(root*.5,root*.5,beat*2.4,.058,'sine');this.musicNote(root*.75,root*.75,beat*2,.019,'sine');}
    this.musicNote(f*2,f*1.997,beat*.84,.037,'sine');
    if(this.boss&&i%2===0)this.musicNote(74,32,.15,.095,'sine');
    else if(!this.boss&&!['sanctuary','greyharbor','moonquay','frostwatch'].includes(this.region)){
      if(i%2===0)this.musicNote(68,36,.12,.048,'sine');
      else if(this.ctx&&this.musicBus&&this.noise){
        const at=this.ctx.currentTime,src=this.ctx.createBufferSource(),flt=this.ctx.createBiquadFilter(),amp=this.ctx.createGain();
        src.buffer=this.noise;flt.type='highpass';flt.frequency.setValueAtTime(5200,at);
        amp.gain.setValueAtTime(.018*this.musicLevel,at);amp.gain.exponentialRampToValueAtTime(.0001,at+.045);
        src.connect(flt);flt.connect(amp);amp.connect(this.musicBus);
        this.voices.add(src);this.fallbackNotes.set(src,amp);src.start(at);src.stop(at+.05);
        src.onended=()=>{this.fallbackNotes.delete(src);this.voices.delete(src);src.disconnect();flt.disconnect();amp.disconnect();};
      }
    }
  }
  private retireFallback(){
    if(!this.ctx||!this.fallbackNotes.size)return;
    const now=this.ctx.currentTime;
    for(const [src,amp] of this.fallbackNotes){
      amp.gain.cancelScheduledValues(now);amp.gain.setTargetAtTime(.0001,now,.025);
      try{src.stop(now+.10);}catch{/* already ended */}
    }
    this.fallbackNotes.clear();
  }
  /** Room releases stop transient SFX without disconnecting an audible crossfade. */
  releaseEffects():void{
    for(const voice of this.voices){try{voice.stop();}catch{/* already ended */}voice.disconnect();}
    this.voices.clear();this.fallbackNotes.clear();this.samples?.destroy();this.last.clear();
    this.lastPunchTime=-9;this.lastPunchRank=0;this.lastCoinTime=-9;this.coinStreak=0;this.punchStreak=0;
    this.ashFoot=undefined;this.skyAirborne=false;
  }
  get activeVoices():number{return this.voices.size;}
  destroy():void{
    this.releaseEffects();this.score?.dispose();this.score=undefined;this.samples=undefined;
    this.voices.clear();this.musicBus?.disconnect();this.bus?.disconnect();this.limiter?.disconnect();this.musicBus=undefined;this.limiter=undefined;
    this.bus=undefined;this.noise=undefined;this.ctx=undefined;this.duckUntil=0;this.last.clear();this.skyAirborne=false;this.ashFoot=undefined;
  }
}
