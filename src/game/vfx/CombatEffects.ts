import {hostileRelease,hostileProjectile,hostileContact,drawHostileContact,hostileGround,type HostileContact} from './hostileStroke';
import {drawCompanySignal} from './companyInk';
import {drawForgeNeedle,drawForgeSoul} from './forgeSoulInk';
import {crossingMark,crossingMantle} from './CrossingRites';
import {drawResonanceField,drawResonanceStar,drawResonanceImpact,type ResonanceImpact} from './setResonanceInk';
import {strikeLight,type Radiance} from './strikeLight';
import {disciplineSweep} from './disciplineSweep';
import {WeaponSmear} from './weaponSmear';
import {wardLimit} from '../combat/wardDiscipline';
import {awakeningFlash} from './AwakeningInk';
import {StrikeTrails} from './StrikeTrails';
import {WeaponArtInk,weaponField} from './WeaponArtInk';
import {isSignatureArt} from '../../data/signatureArts';
import {AftermathArt} from './AftermathArt';
import {drawSpellLine} from './spellLineInk';
import {elementalField} from './elementalInk';
import {drawBodyArt,isBodyInkAction} from './bodyArtInk';
import {ContactBodyInk,drawBodyBeam,isBodyBeam,hasDisciplineNormal} from './contactBodyInk';
import {PaintedEffects} from './PaintedEffects';
import {SKILL_SPECTACLE,SkillSpectacle} from './SkillSpectacle';
import {VAULT_BRUSH} from '../animation/vaultArt';
import {ImpactCamera,impactScreenFlash} from '../feel/impactPresentation';
import {professionZoneArt} from './professionZoneArt';
import {ImpactVfxPool} from './ImpactVfxPool';
import {BELL_SCYTHE_ID,bellScytheBeat} from '../ai/bellChain';
import Phaser from 'phaser';
import type { ActorViewState, BladeContactSweep, CombatEvent, CombatSnapshot, ProjectileViewState, VisualSettings, ZoneViewState } from '../../shared/types';
import {herlKnot} from './herlKnot';
import {herlPulseReceipt,herlRupturedRoots,isHerlKnotMark,isHerlRitualGround,type HerlPulse} from './herlRitualGround';
import {drawIceMirrorShell,iceMirrorAbsorbTime,isIceMirrorShell} from './iceMirrorShell';
import {drawSwordWardGlints} from './swordWardGlints';
import {drawReturningWaveInk,isLiveReturningWave} from './returningWaveInk';
import {firstGuardCatchEdge,firstGuardReceipt,type FirstGuardReceipt} from './firstGuardCatch';
import {drawLiveStarterWave} from './starterSwordSignatures';
import {drawCastSource,drawHearthField,drawnCarrierEvent} from './castDrawing';
import {StarterSwordPass} from './starterSwordPass';
import {DepthDashTail,starterSwordContact,starterSwordContactStrokes,type StarterSwordContact} from './starterSwordContact';
import {StarterMageSignatures} from './starterMageSignatures';
import {drawStarterMageBolt} from './starterMageProjectiles';
import {drawStarterRimeNeedle} from './starterRimeNeedle';
import {body} from '../combat/collision';
import {bossLight,smoulder} from './BossWake';
import {bossDyes} from './BossBrush';
import {drawNightSignal} from './NightSignalInk';
import {drawNightRite} from './NightRiteInk';
import {flick,marshalDyes} from './MarshalBrush';
import {mantle} from './NightMantle';
import {enemyStroke,patrolArmy} from './EnemyStroke';
import {bank,outline,ritualSeam} from './FieldInk';
import {HOSTILE_FORECAST_DEPTH} from './warningForecast';
import {ritualLineOutline} from './forecastFootprint';
export {ritualLineOutline} from './forecastFootprint';
import {GroundEtching,paintForecasts,rakeContour} from './GroundEtching';
import {committedLane,enemyGroundCue,enemyBodyTell} from './enemyTellPresentation';
import {frostCampGrip} from './frostCampGrip';
import {cleanNormalContact,contactRays,normalBladeStrip,normalBladeStyle,steelInbetweens,type SteelContact} from './normalBladeStyle';
import {mirrorCrossEdges,mirrorCrossInk,quietFrostEdges,quietFrostReceipt,type MirrorCrossInk,type QuietFrostStep} from './quietFrostStep';
import {cinderSettleDust,footworkStrokes,frostSolePrint,SwordBrakePrint,type GroundPrint} from './skillFootwork';
import { actorGeometry,actorHand } from '../animation/ActorView';
import {cinderArrowInView,cinderBowBash,cinderBowPrep,needsCinderBowBash,needsCinderBowPrep,occludedKilnArrow} from './cinderBowPrep';
import { bladeForMove } from '../animation/blades';
import {awaitingBellTail,currentBellDanger,isBellDanger} from './bellWarning';
import {expandingNovaWarningAxes,GROUND_DEPTH_SCALE,slamWarningAxes} from '../combat/groundGeometry';
import {boltGroundClip,clipBoltPolygon} from './boltWarning';
import {trenchIceCharge} from './iceChargeWarning';
import {isRinglessEcho,ringlessEchoArc,ringlessEchoInk} from './ringlessEchoInk';
import {arrivalProgress} from '../combat/encounterFlow';
import {CAST_AND_QUAKE_PAINT,PROJECTILE_PAINT,activeFlightPaint,castAndQuakeFrames,projectileFrames,projectilePaint} from './paintedProjectiles';
import {PaintedFlightWake} from './PaintedFlightWake';
import {BIOME_MIST_DEPTH,BIOME_PARTICLE_DEPTH,biomeClimateProfile,updateBiomeParticles} from './BiomeAtmosphere';


const OMENS='vault:omens';
const SOFT_RING_TEX='vfx:soft-ring';
const SOFT_DOT_TEX='vfx:soft-dot';
const COIN_TEX='vfx:coin';
const DUST_TEX='vfx:dust';
const EMBER_COUNT=18;
const COIN_COUNT=36;
const DUST_COUNT=28;
function ensureSoftTextures(scene:Phaser.Scene):void{
  const mgr=scene.textures;
  if(!mgr?.createCanvas)return;
  if(!mgr.exists(SOFT_RING_TEX)){
    const c=mgr.createCanvas(SOFT_RING_TEX,128,64);
    if(c){
      const ctx=c.getContext();
      ctx.save();ctx.translate(64,32);ctx.scale(64,32);
      const g=ctx.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,'rgba(255,255,255,0)');
      g.addColorStop(.52,'rgba(255,255,255,.04)');
      g.addColorStop(.78,'rgba(255,255,255,.26)');
      g.addColorStop(.88,'rgba(255,255,255,.78)');
      g.addColorStop(.93,'rgba(255,255,255,.22)');
      g.addColorStop(1,'rgba(255,255,255,0)');
      ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);
      ctx.restore();c.refresh();
    }
  }
  if(!mgr.exists(SOFT_DOT_TEX)){
    const c=mgr.createCanvas(SOFT_DOT_TEX,24,24);
    if(c){
      const ctx=c.getContext();
      const g=ctx.createRadialGradient(12,12,0,12,12,12);
      g.addColorStop(0,'rgba(255,255,255,1)');
      g.addColorStop(.4,'rgba(255,255,255,.55)');
      g.addColorStop(1,'rgba(255,255,255,0)');
      ctx.fillStyle=g;ctx.fillRect(0,0,24,24);c.refresh();
    }
  }
  if(!mgr.exists(COIN_TEX)){
    const c=mgr.createCanvas(COIN_TEX,16,16);
    if(c){
      const ctx=c.getContext();
      ctx.beginPath();ctx.moveTo(8,1);ctx.lineTo(14.5,6);ctx.lineTo(12.5,14);ctx.lineTo(3.5,14);ctx.lineTo(1.5,6);ctx.closePath();
      const g=ctx.createLinearGradient(2,1,14,15);
      g.addColorStop(0,'#fffbeb');g.addColorStop(.32,'#fde047');g.addColorStop(.78,'#f59e0b');g.addColorStop(1,'#b45309');
      ctx.fillStyle=g;ctx.fill();
      ctx.lineWidth=1.5;ctx.strokeStyle='#78350f';ctx.stroke();
      ctx.fillStyle='rgba(255,255,255,.85)';ctx.fillRect(5.2,3.4,2.8,2.2);
      c.refresh();
    }
  }
  if(!mgr.exists(DUST_TEX)){
    const c=mgr.createCanvas(DUST_TEX,32,32);
    if(c){
      const ctx=c.getContext();
      const g=ctx.createRadialGradient(16,16,2,16,16,16);
      g.addColorStop(0,'rgba(232,222,206,.78)');
      g.addColorStop(.52,'rgba(202,188,168,.38)');
      g.addColorStop(1,'rgba(190,176,156,0)');
      ctx.fillStyle=g;ctx.fillRect(0,0,32,32);c.refresh();
    }
  }
}
function clearGraphics(g:Phaser.GameObjects.Graphics):void{
  const buf=(g as unknown as {commandBuffer?:number[]}).commandBuffer;
  if(!buf||buf.length)g.clear();
}
function syncGraphicsVisible(g:Phaser.GameObjects.Graphics):void{
  const buf=(g as unknown as {commandBuffer?:number[]}).commandBuffer;
  if(!buf)return;
  const show=buf.length>0;
  if(g.visible!==show)g.setVisible(show);
}
const crownCells=Array<number>(32).fill(0);
const tau=Math.PI*2,cap=(n:number,a=0,b=1)=>Math.max(a,Math.min(b,n));
type Pt={x:number;y:number};
type Stamp={image:Phaser.GameObjects.Image;life:number;age:number;x:number;y:number;w:number;h:number;dx:number;dy:number;growth:number;alpha:number;turn:number;angle:number};
type Arc={from:Pt;to:Pt;life:number;age:number;seed:number;color:number};
type TrapBurst=Pt&{radius:number;age:number};
type BladeRead=Pt&{ax:number;ay:number;time:number;dir:number;move:'sword_draw'|'sword_pivot'};
type LootBeam={x:number;y:number;age:number;life:number;rarity:string;color:number;secondary:number;width:number;height:number;collected:boolean;text?:Phaser.GameObjects.Text};
type Coin={active:boolean;im:Phaser.GameObjects.Image;sh:Phaser.GameObjects.Image;x:number;y:number;z:number;vx:number;vy:number;vz:number;age:number;seed:number;bounces:number;magnet:boolean};
type Dust={active:boolean;im:Phaser.GameObjects.Image;x:number;y:number;vx:number;vy:number;age:number;life:number;startSize:number;endSize:number;alpha:number};
const bladeReadLife=.067;
const trapBurstLife=.18;
const colors:Record<string,number>={physical:0xd1ad7e,sword:0xa2e3c7,fire:0xf3974a,ice:0x9de8fa,frost:0x9de8fa,lightning:0xc2b2fc,arcane:0xc1a1ec};
const colorOf=(value:string|undefined,fallback:string|undefined)=>value&&/^#[a-f\d]{6}$/i.test(value)?parseInt(value.slice(1),16):colors[fallback||'physical']||0xead7a9;
const light=(g:Phaser.GameObjects.Graphics,pts:Pt[],width:number,col:number,alpha:number)=>{
  if(pts.length<2)return;
  g.lineStyle(width,col,alpha).beginPath().moveTo(pts[0].x,pts[0].y);
  for(let i=1;i<pts.length;i++)g.lineTo(pts[i].x,pts[i].y);
  g.strokePath();
};
function polygon(g:Phaser.GameObjects.Graphics,points:Pt[],outline=false):void{
  if(points.length<3)return;
  g.beginPath().moveTo(points[0].x,points[0].y);
  for(let i=1;i<points.length;i++)g.lineTo(points[i].x,points[i].y);
  g.closePath().fillPath();if(outline)g.strokePath();
}
const beamFragment=`precision mediump float;
varying vec2 outTexCoord;
uniform float pulse;
uniform float warm;
uniform float ion;
uniform float intensity;
void main(){
  vec2 uv=outTexCoord;float a=abs(uv.y-.5);
  float tapered=sin(3.14159265*clamp(uv.x,0.0,1.0));
  float braid=abs(uv.y-.5-.17*sin(uv.x*36.0-pulse*14.0)*tapered);
  float strand=exp(-braid*65.0)*.52;
  float core=exp(-a*43.0),plume=exp(-a*10.0)*.36;
  vec3 halo=mix(vec3(.40,.26,.86),vec3(.98,.29,.046),warm);
  vec3 filament=mix(vec3(.42,.78,.98),vec3(1.0,.69,.18),warm);
  float fork=ion*.23*exp(-abs(uv.y-.5+.17*sin(uv.x*59.0+pulse*17.0))*61.0)*tapered;
  vec3 col=halo*plume+filament*(strand+fork)+vec3(1.0,.96,.90)*core;
  gl_FragColor=vec4(col*intensity,clamp(plume+strand+fork+core,0.0,.93)*intensity);
}`;

/** Damage is produced by the combat model. Effects consume actual hits, live projectiles
 * and world-space areas, with a dedicated top pass for enemy warnings. */
export class CombatEffects{
  readonly impactCamera=new ImpactCamera();
  private readonly vfxPool?:ImpactVfxPool;
  private readonly paintedEffects?:PaintedEffects;
  private readonly skillSpectacle?:SkillSpectacle;
  private readonly flightWake?:PaintedFlightWake;
  private screenImpact?:{age:number;life:number;opacity:number;edge:boolean;awakening?:boolean};
  private impactFrame?:{age:number;life:number;dir:number;cx:number;cy:number;tint:number};
  private impactOverlay?:Phaser.GameObjects.Graphics;
  private hostileContacts?:HostileContact[];
  private steelContacts?:SteelContact[];
  private starterContacts?:StarterSwordContact[];
  private readonly weaponSmear=new WeaponSmear();
  private strikes=new StrikeTrails();
  private weaponArts=new WeaponArtInk();
  private aftermath=new AftermathArt();
  private depthDash=new DepthDashTail();
  private quietStep?:QuietFrostStep;
  private crossInk?:MirrorCrossInk;
  private swordBrake=new SwordBrakePrint();
  private swordSole?:GroundPrint;
  private frostSole?:GroundPrint;
  private starterSword=new StarterSwordPass();
  private starterMage=new StarterMageSignatures();
  private mirrorCaughtAt?:number;
  private herlPulse?:HerlPulse;
  private firstGuard?:FirstGuardReceipt;
  private etching?:GroundEtching;
  private ground:Phaser.GameObjects.Graphics;
  private ink:Phaser.GameObjects.Graphics;
  private warning:Phaser.GameObjects.Graphics;
  private forecast?:Phaser.GameObjects.Graphics;
  private trail:Phaser.GameObjects.Graphics;
  private emit?:Phaser.GameObjects.Particles.ParticleEmitter;
  private beam:Phaser.GameObjects.Shader|undefined;
  public onCoinPickup?:()=>void;
  private readonly embers:Phaser.GameObjects.Image[]=[];
  private mistBand?:Phaser.GameObjects.Image;
  private region?:string;
  private readonly auraRings:Phaser.GameObjects.Image[]=[];
  private readonly weaponGlowDots:Phaser.GameObjects.Image[]=[];
  private readonly coins:Coin[]=[];
  private readonly dusts:Dust[]=[];
  private runDustCd=0;
  private readonly town:boolean;
  private shaderTime=0;private hot=0;private ion=0;
  private quad:Phaser.Renderer.WebGL.RenderNodes.ShaderQuad|undefined;
  private sampleTime:number|undefined;
  private readonly arrivals:Phaser.GameObjects.Image[]=[];
  private liveShots?:Set<number>;
  private liveFields?:Set<number>;
  private shots=new Map<number,{im:Phaser.GameObjects.Image;history:Pt[]}>();
  private returnBodies=new Map<number,{edge:Phaser.GameObjects.Graphics;grain:Phaser.GameObjects.Image}>();
  private bladeHistory:{move:string;elapsed:number;points:Array<Pt&{hx:number;hy:number}>}|undefined;
  private fields=new Map<number,Phaser.GameObjects.Image[]>();
  private lootBeams:LootBeam[]=[];
  private trapBursts:TrapBurst[]=[];
  private resonanceImpacts?:ResonanceImpact[];
  private iceBreaks?:Array<Pt&{time:number}>;
  private cleanEvade:{x:number;y:number;age:number;dir:number}|undefined;
  private bladeRead:BladeRead|undefined;
  private arrowClash:{x:number;y:number;age:number;dir:number}|undefined;
  private partner?:CombatEvent;
  private bodyInk?:ContactBodyInk;
  private stamps:Stamp[]=[];private arcs:Arc[]=[];private dashContacts:Array<{shape:BladeContactSweep;age:number}>=[];private free:Phaser.GameObjects.Image[]=[];
  private latest:CombatSnapshot|undefined;
  constructor(private scene:Phaser.Scene,private settings:VisualSettings,warmBeam=false,town=false,region?:string){
    this.town=town;
    this.region=region;
    if(!town)this.etching=new GroundEtching(scene,747);
    ensureSoftTextures(scene);
    this.ground=scene.add.graphics().setDepth(750).setVisible(false);
    this.trail=scene.add.graphics().setDepth(1835).setVisible(false);
    this.trail.setBlendMode?.(Phaser.BlendModes.ADD);
    this.ink=scene.add.graphics().setDepth(1830).setVisible(false);
    this.warning=scene.add.graphics().setDepth(3900).setVisible(false);
    if(scene.add?.image&&scene.textures?.exists?.(SOFT_DOT_TEX)){
      const count=town?12:EMBER_COUNT;
      for(let i=0;i<count;i++){
        this.embers.push(scene.add.image(0,0,SOFT_DOT_TEX).setDepth(BIOME_PARTICLE_DEPTH).setBlendMode(Phaser.BlendModes.ADD).setVisible(false));
      }
      this.mistBand=scene.add.image(640,315,SOFT_DOT_TEX).setDepth(BIOME_MIST_DEPTH).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
      this.mistBand.setScrollFactor?.(0);
      for(let i=0;i<3;i++){
        this.weaponGlowDots.push(scene.add.image(0,0,SOFT_DOT_TEX).setDepth(1833).setBlendMode(Phaser.BlendModes.ADD).setVisible(false));
      }
    }
    if(scene.add?.image&&scene.textures?.exists?.(DUST_TEX)){
      const count=town?10:DUST_COUNT;
      for(let i=0;i<count;i++){
        this.dusts.push({active:false,im:scene.add.image(0,0,DUST_TEX).setDepth(756).setVisible(false),x:0,y:0,vx:0,vy:0,age:0,life:.32,startSize:14,endSize:36,alpha:.6});
      }
    }
    if(!town&&scene.add?.image&&scene.textures?.exists?.(COIN_TEX)&&scene.textures?.exists?.(SOFT_DOT_TEX)){
      for(let i=0;i<COIN_COUNT;i++){
        const sh=scene.add.image(0,0,SOFT_DOT_TEX).setDepth(754).setTint(0x05050a).setDisplaySize(14,6).setVisible(false);
        const im=scene.add.image(0,0,COIN_TEX).setDepth(1836).setVisible(false);
        this.coins.push({active:false,im,sh,x:0,y:0,z:0,vx:0,vy:0,vz:0,age:0,seed:i*1.71,bounces:0,magnet:false});
      }
    }
    this.vfxPool=new ImpactVfxPool(scene,!town);
    if(!town){
      if(scene.textures?.exists?.(OMENS)){
        for(let i=0;i<12;i++)this.arrivals.push(scene.add.image(0,0,OMENS,0)
          .setName('wave:apparition').setOrigin(.5,.89).setDepth(1240).setVisible(false));
      }
    }
    if(scene.textures?.exists(VAULT_BRUSH))this.paintedEffects=new PaintedEffects(scene);
    if(scene.textures?.exists(SKILL_SPECTACLE))this.skillSpectacle=new SkillSpectacle(scene);
    if(scene.textures?.exists(PROJECTILE_PAINT))this.flightWake=new PaintedFlightWake(scene);
    if(scene.textures?.exists?.('spell:ink')){
      this.emit=scene.add.particles(0,0,'spell:ink',{frame:15,lifespan:{min:105,max:260},emitting:false,
        speed:{min:35,max:125},gravityY:120,scale:{start:.047,end:0},alpha:{start:.82,end:0},
        rotate:{min:0,max:360},angle:{min:0,max:360},blendMode:Phaser.BlendModes.ADD,maxAliveParticles:town?28:80});
      // Phaser's maxParticles also counts the free list. Limit live particles
      // so a full burst can be recycled after it expires.
      this.emit.reserve?.(town?28:80);
      scene.sys.updateList.remove(this.emit);this.emit.setDepth(1840);
    }
    // Compile the only custom friendly-field shader during scene creation,
    // while the previous screen is still covering the room transition.
    if(warmBeam)this.beamShader();
    if(!town){this.forecast=scene.add.graphics().setDepth(HOSTILE_FORECAST_DEPTH).setVisible(false);this.forecast.setName?.('combat:ground-forecast');}
    this.configure(settings);
  }
  private beamShader():Phaser.GameObjects.Shader|undefined{
    if(!this.beam&&this.scene.sys.game.renderer.type===Phaser.WEBGL){
      this.beam=this.scene.add.shader({name:'AshenLocalBeam',fragmentSource:beamFragment,
        setupUniforms:(set:(name:string,value:number)=>void)=>{
          set('pulse',this.shaderTime);set('warm',this.hot);set('ion',this.ion);set('intensity',this.settings.reducedFlash?.67:1);
        }},0,0,200,64).setDepth(1650).setVisible(false).setBlendMode(Phaser.BlendModes.ADD);
      this.quad=this.beam.renderNode;
    }
    return this.beam;
  }
  configure(settings:VisualSettings):void{
    this.settings=settings;this.scene.registry.set('ash:reducedFlash',settings.reducedFlash);
    this.scene.registry.set('ash:combatEffects',settings.effects);
    if(settings.effects){this.trapBursts.length=0;this.bladeRead=undefined;}
    if(!settings.effects){
      this.aftermath?.clear();this.weaponSmear?.clear();
      // Turning off friendly effects must also remove effects that already exist.
      // Enemy attack tells retain their own drawing pass.
      for(const {edge,grain} of this.returnBodies?.values()??[]){edge.destroy();this.release(grain);}this.returnBodies?.clear();
      for(const s of this.stamps)this.release(s.image);
      for(const images of this.fields.values())for(const im of images)this.release(im);
      this.partner=undefined;this.stamps=[];this.fields.clear();this.arcs=[];this.bodyInk?.clear();this.strikes?.clear();this.weaponArts?.clear();this.dashContacts=[];this.bladeHistory=undefined;
      this.vfxPool?.clearAll();
      this.paintedEffects?.clear();
      this.skillSpectacle?.clear();
      this.flightWake?.clear();
      this.emit?.killAll();this.beam?.setVisible(false);this.impactFrame=undefined;
      for(let i=0;i<this.embers.length;i++)this.embers[i].setVisible(false);
      for(let i=0;i<this.auraRings.length;i++)this.auraRings[i].setVisible(false);
      for(let i=0;i<this.weaponGlowDots.length;i++)this.weaponGlowDots[i].setVisible(false);
      for(let i=0;i<this.dusts.length;i++){this.dusts[i].active=false;this.dusts[i].im.setVisible(false);}
      for(let i=0;i<this.coins.length;i++){this.coins[i].active=false;this.coins[i].im.setVisible(false);this.coins[i].sh.setVisible(false);}
    }
    if(settings.damageNumbers===false)this.vfxPool?.hideTexts();
  }
  private image(frame:number):Phaser.GameObjects.Image{
    const im=this.free.pop()||this.scene.add.image(0,0,'spell:ink',frame);
    return im.setTexture('spell:ink',frame).setActive(true).setVisible(true).setOrigin(.5)
      .setRotation(0).setFlip(false,false).setTint(0xffffff).setAlpha(1).setBlendMode(Phaser.BlendModes.NORMAL);
  }
  private release(im:Phaser.GameObjects.Image):void{
    if(im.isCropped)im.setCrop();
    if(this.free.length>=90)im.destroy();else{im.setVisible(false).setActive(false);this.free.push(im);}
  }
  private stamp(frame:number,x:number,y:number,w:number,h:number,life:number,depth:number,opt:Partial<Omit<Stamp,'image'>>={},texture?:string):void{
    if(!this.settings.effects)return;
    if(this.stamps.length>=50)this.release(this.stamps.shift()!.image);
    const image=this.image(frame).setDepth(depth);
    if(texture)image.setTexture(texture,frame);
    const f={image,x,y,w,h,life,age:0,dx:0,dy:0,growth:.30,alpha:.88,turn:0,angle:0,...opt};
    if(!texture)image.setBlendMode?.(Phaser.BlendModes.ADD);
    image.setPosition(x,y).setDisplaySize(w,h).setRotation(f.angle).setAlpha(!texture?Math.min(f.alpha,.72):f.alpha);this.stamps.push(f);
  }
  private readonly radiance:Radiance=(x,y,w,h,tint,alpha,life,angle,dx,dy)=>{
    // Reserve the existing pool for loot, impacts and delayed casts first.
    if(this.stamps.length>=38||!this.scene.textures?.exists?.(SOFT_DOT_TEX))return;
    this.stamp(0,x,y,w,h,life,1329,{angle,dx,dy,growth:.32,alpha:alpha*(this.settings.reducedFlash?.32:1)});
    this.stamps.at(-1)!.image.setTexture(SOFT_DOT_TEX).setTint(tint).setDisplaySize(w,h);
  };
  showRelic(x:number,y:number,rarity='common',label?:string):void{
    this.stamp(0,x,y-27,36,29,.66,1837,{dy:-48,alpha:this.settings.reducedFlash?.80:1,growth:.08},'prop:vault-relic');
    if(!this.settings.effects)return;
    const spec=rarity==='mythic'?{color:0xfd8b9e,secondary:0xfde047,width:28,height:360,life:5.5}
      :rarity==='epic'?{color:0xf5bc71,secondary:0xfffbeb,width:20,height:290,life:4.8}
      :rarity==='rare'?{color:0xc19afa,secondary:0xede9fe,width:11,height:210,life:3.6}
      :null;
    if(!spec)return;
    let text:Phaser.GameObjects.Text|undefined;
    if(label&&(rarity==='epic'||rarity==='mythic')&&this.scene?.add?.text){
      const hex=rarity==='mythic'?'#fda4af':'#fde68a';
      text=this.scene.add.text(x,y-76,(rarity==='mythic'?'✦ ':'◆ ')+label,{
        fontFamily:'"Noto Sans SC", "Microsoft YaHei", sans-serif',fontSize:rarity==='mythic'?'15px':'13px',
        color:hex,stroke:'#140d16',strokeThickness:4,fontStyle:'bold',
      }).setOrigin(.5).setDepth(2400);
    }
    this.lootBeams.push({x,y,age:0,rarity,collected:false,text,...spec});
  }
  public burstAbyssPillar(x:number,y:number):void{
    this.vfxPool?.burstAt(x,y,0xfbbf24,0xc084fc,280,22,this.settings.effects,this.settings.reducedFlash);
    this.spawnDust(x,y,8,0,1.45);
    this.spawnCoins(x,y,26,10);
  }
  public burstCageBreak(x:number,y:number):void{
    this.vfxPool?.burstAt(x,y,0xfde047,0xfb923c,260,26,this.settings.effects,this.settings.reducedFlash);
    this.spawnDust(x,y,10,0,1.6);
    this.spawnCoins(x,y,28,12);
    if(this.settings.effects&&!this.settings.reducedFlash){
      const cam=this.scene.cameras?.main;
      const cx=cam?cap((x-cam.scrollX)*cam.zoom,120,1160):640;
      const cy=cam?cap((y-60-cam.scrollY)*cam.zoom,120,600):360;
      this.impactFrame={age:0,life:.052,dir:1,cx,cy,tint:0xfef08a};
    }
  }
  private spawnDust(x:number,y:number,count:number,dir=0,scale=1):void{
    if(!this.settings.effects||!this.dusts.length)return;
    const total=this.settings.reducedFlash?Math.max(1,Math.ceil(count*.6)):count;
    let spawned=0;
    for(let i=0;i<this.dusts.length&&spawned<total;i++){
      const d=this.dusts[i];
      if(d.active)continue;
      d.active=true;
      d.x=x+(Math.random()-.5)*18;
      d.y=y+(Math.random()-.5)*8;
      d.vx=dir*(32+Math.random()*58)+(Math.random()-.5)*46;
      d.vy=-14-Math.random()*24;
      d.age=0;
      d.life=.24+Math.random()*.18;
      d.startSize=(12+Math.random()*8)*scale;
      d.endSize=(30+Math.random()*16)*scale;
      d.alpha=(.52+Math.random()*.22)*(this.settings.reducedFlash?.7:1);
      d.im.setPosition(d.x,d.y).setDisplaySize(d.startSize,d.startSize*.72).setAlpha(d.alpha).setVisible(true);
      spawned++;
    }
  }
  private spawnCoins(x:number,y:number,z:number,count:number):void{
    if(!this.settings.effects||!this.coins.length)return;
    let spawned=0;
    for(let i=0;i<this.coins.length&&spawned<count;i++){
      const c=this.coins[i];
      if(c.active)continue;
      c.active=true;
      c.x=x+(Math.random()-.5)*14;
      c.y=y+(Math.random()-.5)*10;
      c.z=Math.max(10,z+(Math.random()-.5)*14);
      const ang=(spawned/Math.max(1,count))*tau+Math.random()*.55;
      const spd=62+Math.random()*135;
      c.vx=Math.cos(ang)*spd;
      c.vy=Math.sin(ang)*spd*.34;
      c.vz=210+Math.random()*180;
      c.age=0;c.seed=Math.random()*tau;c.bounces=0;c.magnet=false;
      c.im.setPosition(c.x,c.y-c.z).setScale(.9,.9).setAlpha(1).setVisible(true);
      c.sh.setPosition(c.x,c.y+2).setAlpha(.42).setVisible(true);
      spawned++;
    }
  }
  consume(events:readonly CombatEvent[]):void{
    if(!events.length)return;
    if(this.settings.effects&&this.dusts.length){
      for(let i=0;i<events.length;i++){
        const e=events[i],x=e.x??0,y=e.y??0,dir=e.dir??1;
        if(e.type==='action'&&e.actorId==='player'&&((e.phase==='start'&&(e.moveId==='dodge'||e.moveId==='jump'))||e.phase==='blink')){
          this.spawnDust(x,y+2,4,-dir,1.08);
        }else if(e.type==='land'){
          const wb=e.kind==='wall-bounce';
          this.spawnDust(x,y+2,wb?5:3,wb?dir:0,wb?1.22:.92);
        }else if(!this.town&&e.type==='hit'&&e.actorId==='player'&&(e.heavy||e.data?.impact==='slam'||e.data?.impact==='break')){
          this.spawnDust(x,(e.targetY??y)+2,3,dir,1.1);
        }
      }
    }
    this.starterSword?.consume(events,()=>actorHand(this.scene,'player'));
    this.starterMage?.consume(events);
    let contactLights=0;
    const authoredCast=!!this.latest?.player.profession&&this.scene?.textures?.exists?.(PROJECTILE_PAINT)===true;
    for(const e of events){
      // Formation contact is already rendered on the two real rigs. Do not add a generic strike.
      if(e.type==='action'&&e.kind==='company-cue')continue;
      if(e.actorId==='player'&&(e.type==='zone'&&e.phase==='pulse'&&e.moveId==='set-gale-echo'||e.type==='hit'&&e.moveId==='set-breaker-echo')){
        const impacts=this.resonanceImpacts??=[];if(impacts.length>=8)impacts.shift();
        impacts.push({x:e.x??0,y:(e.y??0)-(e.z??0),dir:e.dir??1,time:e.time,kind:e.type==='zone'?'wind':'echo'});
      }
      const x=e.x??0,y=e.y??0,z=e.z??0,py=y-z,dir=e.dir??1,h=e.heavy===true,tag=e.element||'physical',col=colorOf(e.color,tag);
      if(this.settings.effects){
        this.strikes?.consume(this.scene,e,this.latest);
        if(e.actorId==='player'&&(e.type!=='hit'||contactLights++<3))strikeLight(e,this.radiance);
        else if(this.latest&&e.actorId!=='player')bossLight(e,this.latest,this.radiance);
      }
      this.aftermath?.consume(e);
      // Boss and patrol strokes already follow a painted socket or the
      // committed landing. A second generic sword swing would float ahead.
      const contact=hostileContact(e,this.latest);
      if(contact){const list=this.hostileContacts??=[];if(list.length>=12)list.shift();list.push(contact);}
      const hasStrikeArt=e.type==='action'&&e.phase==='strike'&&e.actorId!=='player'&&
        (patrolArmy(e.moveId)!==undefined||this.latest?.enemies.some(foe=>foe.uid===e.actorId&&foe.boss));
      if(!hasStrikeArt)this.vfxPool?.consume(e,this.settings.effects,this.settings.reducedFlash,this.settings.damageNumbers!==false,authoredCast);
      if(e.type==='zone'&&e.kind?.startsWith('assist-'))this.partner=e;
      const inflected=e.type==='hit'&&e.actorId==='player'&&(!!e.data?.link||e.data?.normalStage!==undefined&&
        (e.actorClass==='mage'||e.actorClass==='elementalist'));
      if(inflected&&!hasDisciplineNormal(e.moveId)&&!e.shieldStroke&&!e.data?.bodyArt)
        (this.bodyInk??=new ContactBodyInk()).consume(e);
      const bodyReceipt=hasDisciplineNormal(e.moveId)||!!e.shieldStroke||e.data?.bodyArt===true||(e.type==='action'&&e.phase==='strike'&&(e.kind==='gravity'||e.kind==='crystal-lock'));
      const weapon=this.weaponArts?.consume(e);
      // A moving weapon owns its trajectory, not the aura at the origin
      // or the burst at the actual landing. Never replay a generic slash.
      if(weapon&&((e.type==='action'&&(e.phase==='strike'||e.phase==='blink')&&e.kind!=='signature')||
        (e.kind==='signature'&&e.phase==='finish'&&e.actorClass==='elementalist')||
        (e.type==='zone'&&e.moveId!=='priest_spin'&&e.moveId!=='paladin_cross'))){
        this.skillSpectacle?.consume(e,this.latest?.width??1280,this.settings);
      }
      const painted=weapon||(bodyReceipt&&(this.bodyInk??=new ContactBodyInk()).consume(e))||drawnCarrierEvent(e)||this.skillSpectacle?.consume(e,this.latest?.width??1280,this.settings)===true||
        this.paintedEffects?.consume(e,this.latest,this.settings)===true;
      if(e.type==='phase'&&this.settings.effects){
        const soft=this.settings.reducedFlash?.58:1;
        this.stamp(15,x,y-7,240,84,.48,1700,{growth:1.05,alpha:.74*soft});
        this.stamp(12,x,y-8,184,54,.42,1701,{growth:.68,alpha:.68*soft});
      }
      if(e.type==='shake')this.impactCamera?.add(e,this.settings.reducedShake);
      if(e.actorId==='player'&&e.type==='action'&&this.settings.effects){
        const softness=this.settings.reducedFlash?.63:1;
        if(!painted&&e.kind==='awakening'&&(e.phase==='volley'||e.phase==='finisher')){
          const final=e.phase==='finisher',mage=(e.actorClass==='mage'||e.actorClass==='elementalist')||e.moveId==='falling_sun',r=e.radius??414,beat=Number(e.data?.beat??0);
          if(mage){
            for(let i=0;i<(final?5:4);i++){
              const x0=x+((i+(beat%3)*.18)/4-.49)*r*1.88;
              this.stamp(8,x0,py-113+(i%2)*25,final?193:145,final?309:251,.35,1730,
                {dx:-41+13*i,dy:75,angle:-.42,alpha:softness*.92,growth:.38});
            }
            this.stamp(15,x,py+4,r*1.94,90,.35,1607,{alpha:softness*.62,growth:.16});
          }else{
            this.stamp(2,x,py-64-(beat%2)*40,r*1.93,final?186:107,.28,1771,
              {angle:final?-.14:(beat%2?.052:-.22)*dir,alpha:softness*.9,dx:dir*35,growth:.27});
            if(final)this.stamp(15,x,py-8,r*1.92,92,.38,1700,{alpha:softness*.78,growth:.32});
          }
        }
        if(e.phase==='strike'&&!painted){
          const add=(i:number,x0:number,y0:number,w:number,h:number,a=0,dx=0,dy=0)=>
            this.stamp(i,x0,y0,w,h,.23,1737,{growth:.20,angle:a,dx,dy,alpha:softness*.81});
          if(e.moveId==='boss_execute'){
            const tx=e.targetX??x+dir*104,ty=(e.targetY??y)-66;
            if(e.kind==='beam'){
              if(this.arcs.length>=14)this.arcs.shift();
              this.arcs.push({from:{x,y:py-67},to:{x:tx,y:ty},seed:e.id,color:0xa9e8e0,age:0,life:.24});
              this.stamp(6,tx,ty,96,96,.26,1840,{growth:.40,alpha:softness*.92});
            }else this.stamp(2,tx,ty,190,90,.30,1840,{angle:-.48*dir,dx:dir*24,alpha:softness*.94});
          }
          else if(e.moveId==='cinder_slash')add(8,x+dir*88,py-63,239,112,-dir*.27,dir*31,-9);
          else if(e.moveId==='sky_break')add(6,x+dir*67,py-99,111,245,dir*.13,dir*5,-37);
          else if(e.moveId==='ashen_step')add(12,x+dir*124,py-51,299,75,0,dir*50,0);
        }
      }
      if(e.type==='kill'&&this.settings.effects){
        const coins=e.data?.boss?14:e.data?.elite?7:3;
        this.spawnCoins(x,y,z+34,coins);
        if(e.kind==='grunt'){
          for(let i=0;i<3;i++)this.stamp(12,x+i*8*dir,py+i*7,15+i*5,9,.20+i*.04,1802,
            {dx:dir*(30+i*21),dy:-18+i*14,angle:.68*i,turn:dir*(3-i),alpha:this.settings.reducedFlash?.55:.72});
        }
      }
      const flash=impactScreenFlash(e,this.settings.reducedFlash);
      if(flash)this.screenImpact={...flash,awakening:e.data?.feel==='ultimate'};
      if(this.settings.effects&&!this.settings.reducedFlash&&(e.type==='hit'||e.type==='parry'||e.type==='shake')){
        const fk=String(e.data?.feel??'');
        const punchy=e.type==='parry'||fk==='break'||fk==='finisher'||fk==='ultimate'||e.data?.roomClear===true||e.data?.execution===true||(e.data?.crit===true&&(e.heavy===true||fk==='heavy'||fk==='slam'));
        if(punchy){
          const cam=this.scene.cameras?.main;
          const sx=cam?cap((x-cam.scrollX)*cam.zoom,160,1120):640;
          const sy=cam?cap((py-cam.scrollY)*cam.zoom,140,580):360;
          this.impactFrame={age:0,life:.048,dir,cx:sx,cy:sy,tint:fk==='break'||e.data?.crit?0xfef08a:0xffedd5};
        }
      }
      const rupture=herlPulseReceipt(e);if(rupture)this.herlPulse=rupture;
      const mirrorCatch=iceMirrorAbsorbTime(e,this.latest?.player);
      if(mirrorCatch!==undefined){this.mirrorCaughtAt=mirrorCatch;continue;}
      if(e.type==='parry'&&actorHand(this.scene,e.actorId)){
        const catchEdge=firstGuardReceipt(e,actorGeometry(this.scene,e.actorId));
        if(catchEdge){this.firstGuard=catchEdge;continue;}
      }
      if(e.type==='action'&&e.actorId==='player'&&e.phase==='evade'&&(e.moveId==='dodge'||e.moveId==='mage_blink'))
        this.cleanEvade={x,y,age:0,dir};
      if(e.type==='action'&&e.phase==='intercept'&&(e.kind==='bolt-cover'||e.kind==='lance-clash'))
        this.arrowClash={x,y:py,age:0,dir};
      if(e.type==='zone'&&e.phase==='shatter'&&e.kind==='ice-fence'&&e.moveId==='rime_bolt'){
        const ice=this.iceBreaks??=[];
        if(ice.length>=4)ice.shift();
        ice.push({x,y,time:e.time});
      }
      const steel=typeof e.moveId==='string'&&e.moveId.startsWith('ground_')?
        cleanNormalContact(e,actorHand(this.scene,e.actorId)):undefined;
      if(steel){
        const list=this.steelContacts??=[];
        if(list.length>=9)list.shift();
        list.push(steel);
        if(!this.settings.effects)continue; // Keep crisp sparks/flares flowing when effects are enabled!
      }
      if(this.settings.effects&&e.type==='hit'&&e.bladeSweep){
        if(this.dashContacts.length>=8)this.dashContacts.shift();
        this.dashContacts.push({shape:e.bladeSweep,age:0});
      }
      const starter=starterSwordContact(e);
      if(starter){
        const list=this.starterContacts??=[];
        // Overlapping multihit receipts on one target update the same small
        // local accent; don't build up several identical particle blooms.
        const prior=list.findIndex(m=>m.targetId===starter.targetId);
        if(prior>=0){
          if(list[prior].kind==='break'&&starter.kind!=='break'&&starter.start-list[prior].start<.12)continue;
          list.splice(prior,1);
        }
        if(list.length>=7)list.shift();
        list.push(starter);
        if(!this.settings.effects)continue;
      }
      const cross=mirrorCrossInk(e);if(cross)this.crossInk=cross;
      const sole=frostSolePrint(e);if(sole)this.frostSole=sole;
      // The matching primary hit owns the narrow interruption glyph, not a
      // second generic ice bloom on top of it.
      if(e.type==='hit'&&e.actorId==='player'&&e.moveId==='rime_step'&&
        events.some(r=>r.phase==='mirror-cross'&&r.moveId===e.moveId&&r.actorId===e.actorId&&r.time===e.time&&r.targetId===e.targetId))continue;
      if(!this.settings.effects){
        const frost=quietFrostReceipt(e);if(frost)this.quietStep=frost;
        // Two different light branches share the same drawn blade frames.
        // Mark the actual steel contact, not the active phase or a blocked tap.
        if(e.type==='hit'&&e.actorId==='player'&&e.data?.blocked===false&&!e.data.secondary&&(e.amount??0)>0
          &&e.x!==undefined&&e.y!==undefined&&e.z!==undefined&&
          (e.moveId==='sword_draw'||e.moveId==='sword_pivot')){
          const hand=actorHand(this.scene,e.actorId);
          const dx=hand?hand.tipX-hand.x:0,dy=hand?hand.tipY-hand.y:0,length=Math.hypot(dx,dy);
          if(length>1)this.bladeRead={x,y:py,ax:dx/length,ay:dy/length,time:e.time,dir:e.dir??(dx<0?-1:1),move:e.moveId};
        }
        // Preserve only the tactical result of this truly triggered trap, not
        // the optional stock burst art. An expired/failed trap emits nothing.
        if(e.type==='zone'&&e.phase==='burst'&&e.kind==='ember-trap'&&e.moveId==='ember_orb'&&e.radius&&e.radius>0){
          if(this.trapBursts.length>=4)this.trapBursts.shift();
          this.trapBursts.push({x,y,radius:e.radius,age:0});
        }
        continue;
      }
      if(e.type==='hit'||e.type==='parry'){
        if(painted){
          this.emit?.explode(this.settings.reducedFlash?3:h?12:7,x,py);
          continue;
        }
        const impact=e.data?.impact;
        const frost=tag==='ice'||tag==='frost',frame=e.type==='parry'||impact==='guard'?11:impact==='launch'&&(e.actorClass!=='mage'&&e.actorClass!=='elementalist')?2:frost?5:tag==='lightning'?6:tag==='fire'?4:15;
        if(impact==='break'||impact==='slam'||e.data?.earnedBreak===true)
          this.stamp(12,x,y-5,impact==='slam'?106:66,25,.18,1250,{growth:.85,alpha:this.settings.reducedFlash?.25:.55});
        this.stamp(frame,x,py,h?96:58,h?80:52,h?.26:.18,1831,{dx:dir*12,dy:-5,alpha:this.settings.reducedFlash?.52:.94,angle:tag==='fire'?-.68:0});
        this.emit?.explode(this.settings.reducedFlash?4:h?13:8,x,py);
      }else if(e.type==='projectile'&&e.phase==='arc'){
        if(painted)continue;
        // The starter chain already draws precisely these actual endpoints.
        // Use the old renderer as a fallback for older/incomplete events.
        if(this.starterMage&&e.actorId==='player'&&e.moveId==='spark_chain'&&e.targetId&&
          Number.isFinite(e.targetX)&&Number.isFinite(e.targetY)&&Number.isFinite(e.data?.targetZ))continue;
        const toX=e.targetX??x,toY=(e.targetY??y)-Number(e.data?.targetZ??((this.latest?.enemies.find(a=>a.uid===e.targetId)?.z??0)+62));
        if(e.actorId==='player'&&tag==='lightning'&&this.scene?.textures?.exists?.(PROJECTILE_PAINT)){
          const dx=toX-x,dy=toY-py,length=Math.hypot(dx,dy);
          if(length>6)this.stamp(projectileFrames.lightning,(x+toX)*.5,(py+toY)*.5,length*1.08,Math.min(86,27+length*.26),.17,1831,
            {angle:Math.atan2(dy,dx),alpha:this.settings.reducedFlash?.62:.90,growth:0},PROJECTILE_PAINT);
          continue;
        }
        this.arcs.push({from:{x,y:py},to:{x:toX,y:toY},seed:e.id,color:col,age:0,life:.20});
        if(this.arcs.length>14)this.arcs.shift();
      }else if(e.type==='projectile'&&e.phase==='release'){
        if(painted)continue;
        // The paid fire and frost starters already ink their real muzzle.
        // Leave the old thumb-sized puff to a light spark and other spells.
        const signedMuzzle=this.starterMage&&e.actorId==='player'&&(e.moveId==='cinder_bolt'||e.moveId==='rime_bolt')&&
          Number.isFinite(e.x)&&Number.isFinite(e.y);
        if(e.actorId==='player'&&e.kind==='orb'&&tag==='fire'&&this.scene?.textures?.exists?.(CAST_AND_QUAKE_PAINT))continue;
        if(tag!=='sword'&&!signedMuzzle&&e.actorId==='player'&&this.scene?.textures?.exists?.(PROJECTILE_PAINT)){
          this.stamp(projectileFrames.sparks,x,py,35,29,.105,1720,{angle:dir===1?0:Math.PI,
            alpha:this.settings.reducedFlash?.39:.64,growth:-.23},PROJECTILE_PAINT);
        }else if(tag!=='sword'&&!signedMuzzle){
          const f=tag==='fire'?4:tag==='frost'||tag==='ice'?9:tag==='lightning'?6:10;
          this.stamp(f,x,py,29,23,.105,1720,{angle:dir===1?0:Math.PI,alpha:.70,growth:-.23});
        }
      }else if(e.type==='projectile'&&e.phase==='return'){
        if(e.actorId==='player'&&e.moveId==='returning_wave'&&e.kind==='wave')continue;
        this.stamp(3,x,py,39,36,.20,1801,{angle:-.32,turn:.28,alpha:.62});
      }else if(e.type==='zone'&&e.phase==='burst'){
        if(painted)continue;
        if(e.kind==='rupture'&&e.actorId==='player'&&this.scene?.textures?.exists?.(CAST_AND_QUAKE_PAINT)){
          const radius=e.radius??84,soft=this.settings.reducedFlash?.54:.86;
          this.stamp(castAndQuakeFrames.fissure,x,y+1,radius*1.80,94,.35,920,
            {growth:.17,alpha:soft*.47,angle:.035*dir},CAST_AND_QUAKE_PAINT);
          this.stamp(castAndQuakeFrames.dust,x,y-19,radius*1.26,107,.26,1280,
            {growth:.29,dy:-34,dx:14*dir,alpha:soft},CAST_AND_QUAKE_PAINT);
        }else if(e.kind==='detonation'&&e.radius){
          const r=e.radius,opacity=this.settings.reducedFlash?.45:.82;
          this.stamp(15,x,y,r*2,r*1.22,.30,1050,{growth:.14,alpha:opacity});
          this.stamp(8,x,py-r*.31,r*1.32,r*.98,.33,1700,{growth:.36,dy:-16,alpha:opacity});
        }else this.stamp(tag==='ice'||tag==='frost'?5:tag==='fire'?8:10,x,py-8,72,68,.27,1700,{growth:.62,dy:-9});
      }else if(e.type==='action'){
        if(painted)continue;
        const cx=e.targetX??x,cy=e.targetY??y;
        if(e.actorId==='player'&&e.phase==='ward-absorb'&&e.kind==='ward'&&e.moveId==='ward')
          this.stamp(5,x,py-48,51,49,.14,1831,{growth:.18,alpha:this.settings.reducedFlash?.29:.52});
        else if(e.phase==='formation')this.stamp(1,cx,cy-122,195,156,.50,1030,{growth:.25,dy:-13,alpha:.77});
        else if(e.phase==='volley'&&e.kind!=='dash'&&(e.actorClass!=='mage'&&e.actorClass!=='elementalist'))this.stamp(2,x,py-67,136,59,.20,1700,{angle:e.id%2?1.0:2.05,dx:dir*18,dy:38,growth:.07});
        else if(e.phase==='finisher'&&(e.actorClass!=='mage'&&e.actorClass!=='elementalist')){
          this.stamp(2,x-51*dir,y-102,245,90,.36,1710,{angle:dir===1?1.07:2.07,dx:dir*39,dy:71,growth:.22});
          this.stamp(15,x,y-10,112,54,.31,1050,{growth:1.03});
        }else if(e.phase==='shockwave')this.stamp(12,x,y-8,197,63,.35,1030,{growth:1.1,alpha:.73});
        else if(e.phase==='afterglow')this.stamp(11,x,y-6,124,33,.30,1000,{growth:.22,alpha:.48});
        else if(e.phase==='imprint-pursuit'){
          this.stamp(14,x,y-49,32,58,.17,1150,{growth:-.36,alpha:.46});
          this.stamp(15,cx,cy-3,58,14,.16,1050,{growth:.48,alpha:.48});
        }
        else if(e.phase==='blink'&&e.kind==='frost-step'){
          const alpha=this.settings.reducedFlash?.42:.68,landZ=Number(e.data?.targetZ??0),life=e.duration??.26;
          // Blink is discontinuous. The landing has its own physical heel;
          // only airborne casts keep a suspended endpoint glyph. Never paint
          // three fictional intermediate steps or a duplicated wall heel.
          if(Math.hypot(cx-x,cy-y)>6)
            this.stamp(13,x,py-2,32,10,life*.65,1090,{growth:.36,alpha:alpha*.55});
          if(!sole)this.stamp(13,cx,cy-landZ-2,38,13,life*.72,1090,{growth:.24,alpha});
        }
        else if(e.phase==='blink'){
          this.stamp(14,x,y-61,58,104,.27,1150,{growth:-.26});
          this.stamp(14,cx,cy-61,58,104,.27,1150,{growth:.16});
        }
      }else if(e.type==='zone'&&e.phase==='pulse'){
        // Its active field already opens the jets. A second detached stock
        // flare used to mask both the target's launch and the spent coals.
        if(drawnCarrierEvent(e))continue;
        const r=e.radius??72,kind=e.kind||'';
        if(kind==='shatter'){
          this.stamp(5,x,y-29,94,86,.25,1670,{growth:.42,dy:-8});
          this.stamp(13,x,y-9,95,37,.25,1260,{growth:.35,alpha:.60});
        }else if(kind==='pillar'&&e.actorId==='player'&&(tag==='ice'||tag==='frost')&&this.scene?.textures?.exists?.(PROJECTILE_PAINT)){
          this.stamp(projectileFrames.ice,x,y-47,106,62,.19,1598,{
            angle:-Math.PI/2,growth:.08,dy:-9,alpha:this.settings.reducedFlash?.38:.66,
          },PROJECTILE_PAINT);
        }else if(['pillar','meteor','plunge','rupture'].includes(kind)){
          const frame=tag==='fire'?8:tag==='ice'||tag==='frost'?5:tag==='lightning'?6:15;
          this.stamp(frame,x,y-46,cap(r*1.1,67,170),kind==='pillar'?153:117,.35,1600,{dy:-16,growth:.22});
        }else if(kind==='nova')this.stamp(tag==='fire'?8:tag==='ice'||tag==='frost'?5:10,x,y-39,r*.85,87,.29,1600,{growth:.72});
      }else if(e.type==='land')this.stamp(15,x,y-1,49,11,.18,1011,{growth:.60,alpha:.34});
    }
  }
  private drawHook(owner:string,end:Pt,headDir?:{x:number;y:number},alpha=1,detached=false):void{
    const hand=actorHand(this.scene,owner);
    if(!hand)return;
    const dx=end.x-hand.x,dy=end.y-hand.y,len=Math.hypot(dx,dy);
    if(len<1)return;
    const g=this.ink,ux=dx/len,uy=dy/len,contrast=alpha*(this.settings.reducedFlash?.68:.86);
    if(this.latest?.player.profession==='priest'&&owner===this.latest.player.uid){
      // A broad, weight-bearing chain with one forged bell on the leading
      // end. The same socket carries the shorter return and vault lines.
      const hot=this.settings.effects;
      const at=(u:number,v:number)=>({x:end.x+ux*u-uy*v,y:end.y+uy*u+ux*v});
      if(!detached){
        light(g,[hand,end],4.5,0x301714,contrast);
        light(g,[hand,end],1.6,0xc37846,contrast);
        if(hot)for(let n=12;n<len-8;n+=Math.max(17,len/23)){
          const pts=[at(-n-7,0),at(-n-4,2.8),at(-n+3,2.8),at(-n+7,0),at(-n+3,-2.8),at(-n-4,-2.8),at(-n-7,0)];
          light(g,pts,4.4,0x391c15,contrast);
          light(g,pts,2,0xaa6235,contrast);
          light(g,pts.slice(3,6),1.4,0xffffbf,contrast);
        }
      }
      if(headDir){
        if(hot){
          g.fillStyle(0xfc6b18,contrast*.4);
          polygon(g,[at(-90,1),at(-3,-14),at(11,0),at(-3,14)]);
          light(g,[at(-54,6),at(-8,9)],2.5,0xffb336,contrast*.85);
          light(g,[at(-74,-6),at(-6,-10)],1.8,0xffdf88,contrast);
        }
        const bell=[at(-18,-6),at(-10,-11),at(6,-13),at(10,-17),at(14,-17),at(14,17),at(10,17),at(6,13),at(-10,11),at(-18,6)];
        g.fillStyle(0x351816,contrast).lineStyle(2,0xb97143,contrast);
        polygon(g,bell,true);
        g.fillStyle(0xb65028,contrast);
        polygon(g,[at(-15,-5),at(-9,-10),at(6,-12),at(8,2),at(-12,4)]);
        g.fillStyle(0xffb649,contrast);
        polygon(g,[at(-13,-5),at(-7,-9),at(6,-11),at(7,-6),at(-7,-3)]);
        light(g,[at(-9,-9),at(6,-11)],2,0xfff6c7,contrast);
        light(g,[at(-7,-10),at(-7,10)],2,0xe78739,contrast);
        light(g,[at(11,-16),at(11,16)],3,0xffb048,contrast);
        light(g,[at(13,-14),at(13,6)],1.6,0xfff5b2,contrast);
      }
      return;
    }
    // The forged chain is an object, not a bloom: leave the actual line and
    // hook visible on low effects, remove only the extra link highlights.
    g.lineStyle(3,0x372d22,contrast).lineBetween(hand.x,hand.y,end.x,end.y);
    g.lineStyle(1.15,0xe9c298,contrast).lineBetween(hand.x,hand.y,end.x,end.y);
    if(this.settings.effects&&len>28){
      const stride=Math.max(13,len/18);
      g.lineStyle(1.15,0x9f7755,contrast);
      for(let d=8;d<len-7;d+=stride){
        const x=hand.x+ux*d,y=hand.y+uy*d;
        g.lineBetween(x-ux*2+uy*1.8,y-uy*2-ux*1.8,x+ux*2-uy*1.8,y+uy*2+ux*1.8);
      }
    }
    if(headDir){
      const l=Math.hypot(headDir.x,headDir.y)||1,fx=headDir.x/l,fy=headDir.y/l;
      const hook=[{x:end.x-fx*9,y:end.y-fy*9},{x:end.x,y:end.y},
        {x:end.x-fy*5-fx*3,y:end.y+fx*5-fy*3},{x:end.x-fy*6-fx*8,y:end.y+fx*6-fy*8}];
      light(g,hook,3.6,0x413228,contrast);light(g,hook,1.7,0xf0cda2,contrast);
    }
  }
  private drawManualFlight(b:ProjectileViewState,wave:boolean):void{
    const x=b.x,y=b.y-b.z,angle=b.rotation??Math.atan2(b.vy,b.vx),r=b.radius;
    const u=Math.cos(angle),v=Math.sin(angle),g=this.ink;
    const local=([ahead,side]:readonly [number,number])=>({x:x+r*(u*ahead-v*side),y:y+r*(v*ahead+u*side)});
    // A single short blade and a pointed flame are silhouettes, not palette
    // swaps of the straight crescent or the assisted round bolt.
    const edge:readonly (readonly [number,number])[]=wave
      ?[[-.67,-.69],[.13,-.45],[.68,-.08],[.35,.49],[-.55,.69],[-.12,.09]]
      :[[.90,0],[.12,-.32],[-.75,-.19],[-.43,0],[-.75,.19],[.12,.32]];
    const core:readonly (readonly [number,number])[]=wave
      ?[[-.35,-.38],[.08,-.24],[.49,-.08],[.26,.25]]
      :[[-.47,0],[-.03,0],[.62,0]];
    const alpha=this.settings.reducedFlash?.78:.94;
    g.lineStyle(2,wave?0x1a2a32:0x302018,.95);
    g.fillStyle(wave?0x94c9d6:0xe6a359,alpha);
    polygon(g,edge.map(local),true);
    light(g,core.map(local),1.35,wave?0xe2f0e9:0xffe5af,alpha);
  }
  private drawShot(b:ProjectileViewState,live:Set<number>,dt:number):void{
    if(b.kind==='forge-needle')return drawForgeNeedle(this.ink,b,this.settings);
    if(drawResonanceStar(this.ink,b,this.settings))return;
    const flight=this.settings.effects?activeFlightPaint(b):undefined;
    if(b.committedReturn&&b.team==='player'){
      const a=b.rotation??Math.atan2(b.vy,b.vx),c=Math.cos(a),s=Math.sin(a),g=this.ink;
      const at=(x:number,y:number)=>({x:b.x+x*c-y*s,y:b.y-b.z+x*s+y*c});
      // A dim open blade is only leaving. The filled edge is the actual
      // harmful body now coming back, never a predicted trace.
      const edge=[at(-8,0),at(-2,-3),at(9,0),at(-2,3)];
      if(b.returning){
        g.fillStyle(0xc4eced,this.settings.reducedFlash?.82:.96).lineStyle(1.6,0x2a4750,.94);
        polygon(g,edge,true);light(g,[at(-2,0),at(8,0)],1.25,0xeafff4,.88);
      }else light(g,[...edge,edge[0]],1.2,0x83a8ab,.72);
      return;
    }
    if(b.manualLane&&b.team==='player'&&!b.returning){
      // Keep just the current physical shot, pointed along its projected
      // flight. No forecast, no turn-back trail, no mark left after a hit.
      if(b.kind==='wave'&&b.element==='sword'){this.drawManualFlight(b,true);return;}
      if(b.kind==='bolt'&&b.element==='fire'){this.drawManualFlight(b,false);return;}
    }
    if(b.team==='player'&&b.sourceMove==='elementalist_normal_1'){
      // A rotating seed has readable dark glass and live glowing embers;
      // don't draw the starter Mage's straight fire-bolt decal.
      const x=b.x,y=b.y-b.z,age=b.duration-b.life,r=b.radius*.70,angle=age*9+b.dir*.2,g=this.ink;
      const p=(i:number,f=1)=>({x:x+Math.cos(angle+i*tau/6)*r*f,y:y+Math.sin(angle+i*tau/6)*r*f});
      const alpha=this.settings.reducedFlash?.74:.94;
      g.fillStyle(0x5f2922,alpha).lineStyle(1.7,0xffb25d,alpha);
      polygon(g,[p(0),p(1),p(2),p(3),p(4),p(5)],true);
      g.fillStyle(0xfff3cc,alpha).fillCircle(x,y,2.8);
      if(this.settings.effects)for(let i=0;i<3;i++){
        const a=p(2*i,.39),z=p(2*i+1,.85);
        light(g,[a,z],1.35,0xffcf81,alpha*.82);
      }
      return;
    }
    if(b.kind==='shield'&&this.scene.textures.exists('vault:flying-shield')){
      live.add(b.id);
      let item=this.shots.get(b.id);
      if(!item){
        item={im:this.image(0).setTexture('vault:flying-shield'),history:[]};
        this.shots.set(b.id,item);
      }
      const x=b.x,y=b.y-b.z,spin=(this.latest?.time??0)*12+b.id;
      item.im.setPosition(x,y).setDisplaySize(flight?.bodyWidth??b.radius*1.65,flight?.bodyHeight??b.radius*3.15)
        .setRotation(spin).setDepth(1000+b.y+.3).setVisible(true);
      if(this.settings.effects&&!flight){
        const point={x,y};
        if(dt>0&&(!item.history.length||Math.hypot(x-item.history.at(-1)!.x,y-item.history.at(-1)!.y)>6)){
          item.history.push(point);
          if(item.history.length>5)item.history.shift();
        }
        const color=b.returning?0xf3ddad:0xcf9d5a,soft=this.settings.reducedFlash?.52:1;
        for(let i=1;i<item.history.length;i++){
          const progress=i/item.history.length;
          light(this.trail,[item.history[i-1],item.history[i]],progress*3.5,color,progress*soft*.68);
        }
      }
      return;
    }
    if(b.kind==='hook'&&b.team==='player'){
      const angle=b.rotation??Math.atan2(b.vy,b.vx);
      this.drawHook(b.owner,{x:b.x,y:b.y-b.z},{x:Math.cos(angle),y:Math.sin(angle)},1,b.detachedWeight);
      return;
    }
    if(b.kind==='lance'&&b.team==='player'&&!this.scene?.textures?.exists?.(PROJECTILE_PAINT)){
      // Show the live spear itself even with friendly FX disabled. This
      // is the active collision center and direction, not an aiming guide.
      const a=b.rotation??Math.atan2(b.vy,b.vx),c=Math.cos(a),s=Math.sin(a),g=this.ink;
      const pt=(x:number,y:number)=>({x:b.x+x*c-y*s,y:b.y-b.z+x*s+y*c});
      const shell=this.settings.reducedFlash?.83:1;
      const shaft=[pt(-27,0),pt(-5,0)];
      light(g,shaft,3.6,0x29212a,.94);light(g,shaft,1.6,0xc0a57c,shell);
      g.lineStyle(1.6,0x382b30,.95).fillStyle(0xffde96,shell);
      polygon(g,[pt(-10,-4),pt(8,0),pt(-10,4),pt(-5,0)],true);
      light(g,[pt(-6,0),pt(6,0)],1.05,0xfff0c1,shell);
      return;
    }
    if(this.settings.effects&&isLiveReturningWave(b)){
      live.add(b.id);
      const bodies=this.returnBodies??=new Map();
      let body=bodies.get(b.id);
      if(!body){body={edge:this.scene.add.graphics(),grain:this.image(0)};bodies.set(b.id,body);}
      const d=1000+b.y+.3,r=cap(b.radius,12,18),a=b.rotation??Math.atan2(b.vy,b.vx);
      body.edge.clear().setDepth(d);
      drawReturningWaveInk(body.edge,b,this.settings.reducedFlash);
      // Preserve a little of the existing hand-painted steel grain, but only
      // on the body of this shot, not the old broad rim or any forecast path.
      body.grain.setPosition(b.x,b.y-b.z).setDisplaySize(r*2.12,r*2.78).setRotation(a-.10)
        .setDepth(d+.01).setTint(b.returning?0xc5b8eb:0xd1e8d2).setAlpha(this.settings.reducedFlash?.29:.38);
      return;
    }
    // The returning sword is still steerable with decorative effects off.
    // Mark only the live projectile: no predicted path, tail, or extra flash.
    if(!this.settings.effects&&b.team==='player'&&b.steerableReturn){
      const x=b.x,y=b.y-b.z,p=this.latest?.player;
      const angle=b.returning&&p?Math.atan2(p.y-p.z-68-y,p.x-x):(b.rotation??Math.atan2(b.vy,b.vx));
      const u=Math.cos(angle),v=Math.sin(angle),g=this.ink;
      const chevron=(offset:number,span:number)=>[
        {x:x+u*(offset-4)+v*span,y:y+v*(offset-4)-u*span},
        {x:x+u*(offset+3),y:y+v*(offset+3)},
        {x:x+u*(offset-4)-v*span,y:y+v*(offset-4)+u*span}];
      const alpha=this.settings.reducedFlash?.71:.83,c=b.returning?0xcebcf3:0x8bc8c2;
      const heads=b.returning?[chevron(-5,6),chevron(3,6)]:[chevron(0,8)];
      for(const head of heads){light(g,head,3.5,0x332635,alpha);light(g,head,1.5,c,alpha);}
      return;
    }
    // The live cuts still carry lane/spacing information with decorative
    // effects off. Use a short edge on the projectile itself, not the return
    // cue's steering chevron, a warning line, or the trail of a missed shot.
    if(!this.settings.effects&&b.team==='player'&&b.kind==='wave'&&b.element==='sword'){
      const x=b.x,y=b.y-b.z,angle=b.rotation??Math.atan2(b.vy,b.vx);
      const u=Math.cos(angle),v=Math.sin(angle),r=cap(b.radius,12,20);
      const edge=[[-.38,-1],[.07,-.72],[.31,-.30],[.35,.12],[.17,.56],[-.37,1]].map(([ax,ay])=>({
        x:x+r*(u*ax-v*ay),y:y+r*(v*ax+u*ay),
      }));
      const alpha=this.settings.reducedFlash?.77:.92;
      light(this.ink,edge,4.6,0x1a272c,.90);
      light(this.ink,edge,2.3,0xa4ded5,alpha);
      return;
    }
    if(drawStarterRimeNeedle(this.ink,b,this.settings))return;
    const paintedFire=b.kind==='bolt'&&b.element==='fire'&&b.team==='player'&&
      this.scene?.textures?.exists?.(PROJECTILE_PAINT)&&b.starterFire!=='cinder';
    if(!paintedFire&&drawStarterMageBolt(this.ink,b,this.settings))return;
    if(!paintedFire&&!this.settings.effects&&b.team==='player'&&b.kind==='bolt'&&b.element==='fire'){
      // The small physical fire core stays visible without decorative ink or a loaded atlas.
      const x=b.x,y=b.y-b.z,r=b.radius*.60;
      this.ink.fillStyle(0x231b1b,.93).fillCircle(x,y,r);
      this.ink.fillStyle(0xe8b981,this.settings.reducedFlash?.81:.92).fillCircle(x,y,r*.65);
      return;
    }
    live.add(b.id);
    const enemy=b.team==='enemy',wave=['wave','return'].includes(b.kind),blade=b.kind==='blades',orb=b.kind==='orb';
    const mat=wave?0:blade?2:orb?(b.element==='fire'?4:10):b.element==='ice'||b.element==='frost'?9:b.element==='fire'?4:b.element==='lightning'?6:2;
    let item=this.shots.get(b.id);if(!item){item={im:this.image(mat),history:[]};this.shots.set(b.id,item);}
    const angle=b.rotation??Math.atan2(b.vy,b.vx),size=enemy?45:wave?83:blade?71:orb?57:49,x=b.x,y=b.y-b.z;
    if(!enemy&&this.scene?.textures?.exists?.(PROJECTILE_PAINT)){
      const paint=projectilePaint(b),quiet=!this.settings.effects||this.settings.reducedFlash;
      const scale=this.settings.effects?1:.81;
      const fireball=orb&&b.element==='fire'&&this.scene?.textures?.exists?.(CAST_AND_QUAKE_PAINT);
      const texture=fireball?CAST_AND_QUAKE_PAINT:PROJECTILE_PAINT;
      const frame=fireball?castAndQuakeFrames.fireball:wave&&flight&&b.element==='fire'?projectileFrames.fire:paint.frame;
      if(item.im.texture.key!==texture||String(item.im.frame.name)!==String(frame))item.im.setTexture(texture,frame);
      const glowElem=['fire','lightning','arcane','frost','ice'].includes(b.element);
      item.im.setOrigin(flight?.anchor??(fireball?.61:paint.anchor),.5).setPosition(x,y)
        .setDisplaySize((flight?.bodyWidth??paint.width)*scale,(flight?.bodyHeight??paint.height)*scale)
        .setRotation(angle).setDepth(1000+b.y+.3).setVisible(true)
        .setBlendMode?.(glowElem?Phaser.BlendModes.ADD:Phaser.BlendModes.NORMAL)
        .setAlpha(quiet?.78:glowElem?.86:.95);
    }else item.im.setPosition(x,y).setDisplaySize(size,wave?size*1.30:blade?size*.53:orb?size:size*.71)
      .setRotation(angle+(mat===4?-.76:wave?-.10:0)).setDepth(1000+b.y+.3).setVisible(enemy||this.settings.effects).setAlpha(1);
    if(enemy){
      const foe=this.latest?.enemies?.find(a=>a.uid===b.owner);
      // Keep the physical projectile behind actors at its own depth. The buried kiln
      // arrow already has a separate, tiny rim over its occluder; a top-layer shaft
      // would show a whole arrow through the player in that encounter.
      if(this.scene?.textures?.exists?.(PROJECTILE_PAINT)&&typeof this.ink?.lineBetween==='function'){
        const paint=projectilePaint(b),frame=paint.frame;
        if(item.im.texture?.key!==PROJECTILE_PAINT||String(item.im.frame?.name)!==String(frame))item.im.setTexture(PROJECTILE_PAINT,frame);
        item.im.setOrigin(.72,.5).setRotation(angle).setDisplaySize(Math.max(19,Math.min(36,size*.72)),Math.max(9,Math.min(20,size*.32))).setVisible(true);
        item.im.setTint(foe?.color&&/^#[a-f0-9]{6}$/i.test(foe.color)?parseInt(foe.color.slice(1),16):0xffcf9e);
        if(!(b.owner==='kiln/mob1'&&b.sourceMove==='cinderbow-0'))hostileProjectile(this.trail,b,foe,this.latest?.time??0,this.settings);
      }else item.im.setTint(0xffb69f);
    }
    const frame=this.latest;
    if(enemy&&b.owner==='kiln/mob1'&&frame&&!frame.training&&
       !frame.zones.some(z=>z.owner===b.owner&&z.kind==='tell-bolt'&&z.active)){
      // After the short bow tell ends the projectile can still be in flight
      // behind a closer silhouette. Keep its tiny moving steel edge, even in
      // low FX, not a line on the floor or a duplicate uncovered arrow.
      const edge=occludedKilnArrow(b,[frame.player,...frame.enemies],id=>actorGeometry(this.scene,id),
        this.scene?.cameras?.main?.worldView);
      if(edge)for(const path of edge){
        light(this.ink,path,2.7,0x422f24,.91);
        light(this.ink,path,1.40,0xf3d29c,this.settings.reducedFlash?.79:.91);
      }
    }
    if(!this.settings.effects||flight)return;
    const point={x,y};if(dt>0&&(!item.history.length||Math.hypot(x-item.history.at(-1)!.x,y-item.history.at(-1)!.y)>5)){
      item.history.push(point);if(item.history.length>7)item.history.shift();
    }
    const col=b.returning?0xbca7fa:colorOf(b.color,b.element);
    for(let i=1;i<item.history.length;i++){
      const p=i/item.history.length;light(this.trail,[item.history[i-1],item.history[i]],(wave?6:3)*p,col,p*.64);
    }
  }
  private motifs(z:ZoneViewState,frames:number[]):Phaser.GameObjects.Image[]{
    let list=this.fields.get(z.id);if(!list){list=frames.map(f=>this.image(f));this.fields.set(z.id,list);}
    return list;
  }
  private cinderBowCue(a:ActorViewState){
    // Only known live archer frames get the physical string/limb cue.
    // No art/scene lookup in fixtures without a drawn actor.
    if(!actorHand(this.scene,a.uid)||!this.latest)return;
    const get=(id:string)=>actorGeometry(this.scene,id);
    const cue=needsCinderBowBash(a)?cinderBowBash:cinderBowPrep;
    return cue(a,get(a.uid),[this.latest.player,...this.latest.enemies],get,
      this.scene?.cameras?.main?.worldView,this.settings.reducedFlash);
  }
  private warningZone(z:ZoneViewState):void{
    const kind=z.kind,owner=this.latest?.enemies?.find(e=>e.uid===z.owner);
    const frame=this.latest,view=this.scene?.cameras?.main?.worldView;
    const wash=this.settings?.effects?this.etching:undefined;
    if(kind.startsWith('file-')){drawNightSignal(this.ground,this.ink,z,owner,this.settings,wash);return;}
    if(frame&&owner&&(kind.startsWith('ritual-')||owner.definitionId?.startsWith('aftermath_'))){
      if(owner.definitionId?.startsWith('frontier_cross_')&&this.settings?.effects&&
          (z.sourceMove?.endsWith('-rite')||z.sourceMove?.includes('-blaze-')))
        crossingMark(this.ground,owner.definitionId,z,frame.time,this.settings.reducedFlash);
      const dye=bossDyes[owner.definitionId];
      const rake=(color:number,light:number,alpha:number)=>{
        const end={x:z.targetX??z.x+z.dir*z.radius,y:z.targetY??z.y},box=boltGroundClip(frame.width);
        const contour=clipBoltPolygon(ritualLineOutline(z,end,z.depth,dye?.night?.rank===7),box);
        rakeContour(this.ground,contour,color,light,alpha,z.depth,wash,box);
      };
      if(dye?.night){
        if(z.safe&&z.active&&frame.zones.some(v=>v.owner===z.owner&&v.kind===kind&&!v.active))return;
        // The brass flash belongs to the short guardable check, never
        // to the larger, simultaneous rite. Follow the painted weapon tip.
        if(!z.active&&z.warningContact==='guard'&&z.delay<=.15&&z.delay>.15-2/60){
          const rig=actorGeometry(this.scene,owner.uid);
          const tip=(rig?.inkSockets??rig)?.tip??{x:owner.x+owner.dir*43,y:owner.y-owner.z-76};
          const flash=this.settings.reducedFlash?.69:1;
          for(const d of [-1,1]){
            flick(this.ink,tip.x,tip.y,d*37,d*9,3,0xffcf6c,flash);
            flick(this.ink,tip.x,tip.y,-d*6,d*27,2,0xfff8c9,flash);
          }
        }
        drawNightRite(this.ground,this.ink,this.warning,dye,z,owner,this.settings,frame.time,rake,wash);
        return;
      }
      if(owner.definitionId?.startsWith('aftermath_')&&this.aftermath?.mark(
        this.warning,this.ground,this.ink,z,owner,frame,this.settings,rake,wash))return;
    }
    if(kind==='graph-crack'){
      // Tracked ruptures, like slams, are resolved through Effects.radial.
      // Include the player's contact allowance all the way out to the edge.
      const {x,y}=z,r=slamWarningAxes(z.radius),q=z.active?1:cap(1-z.delay/.8);
      const a=(this.settings?.reducedFlash?.72:1)*(z.active?1-.48*z.progress:.56+.37*q);
      wash?.rim(x,y,r.x,r.y,0xff8854,.81*a);
      if(this.settings?.dangerAssist)this.warning.lineStyle(1.4,0xe3ae80,.79).strokeEllipse(x,y,2*r.x,2*r.y);
      else this.hazardFractures(x,y,r.x,r.y,0xffb471,a,10);
      if(this.settings?.effects)smoulder(this.ground,x,y,r.x,r.y,
        owner&&bossDyes[owner.definitionId]||bossDyes.rootwarden,q,a);
      return;
    }
    if(kind==='graph-crown'&&z.crownGapHeading!==undefined){
      const r=z.radius*z.progress,gap=z.crownGapHeading;
      const teeth=this.scene?.textures?.exists?.(PROJECTILE_PAINT)?this.motifs(z,crownCells):undefined;
      for(let i=0;i<crownCells.length;i++){
        const angle=i*tau/crownCells.length;
        const gapHere=Math.abs(Math.sin(angle-gap))<Math.sin(.29);
        const im=teeth?.[i];
        if(gapHere){im?.setVisible(false);continue;}
        const dx=Math.cos(angle),dy=Math.sin(angle);
        const x=z.x+dx*r,y=z.y+dy*r*.61;
        if(im){
          if(im.texture.key!==PROJECTILE_PAINT)im.setTexture(PROJECTILE_PAINT,projectileFrames.ice);
          im.setVisible(true).setPosition(x,y).setOrigin(.15,.5).setTint(0xffc596)
            .setRotation(-Math.PI/2+dx*.32).setDisplaySize(32+i%3*6,23).setDepth(1001+y);
        }else{
          this.warning.lineStyle(2.5,0xf7b277,.91).lineBetween(x-4*dx,y+2,x+6*dx,y-21-i%3*5);
        }
      }
      return;
    }
    if(kind.startsWith('tell-')){
      const cue=enemyGroundCue(z,owner,this.settings?.dangerAssist===true);
      if(cue==='none')return;
      const g=this.warning,x=z.x,y=z.y;
      if(cue==='outline'){
        if(kind==='tell-combo'&&owner?.action?.id===BELL_SCYTHE_ID&&owner.action.phase==='active'&&
           !bellScytheBeat(owner.action.elapsed-owner.action.startup).live)return;
        if(frame&&kind==='tell-bolt'&&owner?.action?.id==='cinderbow-0'&&owner.action.phase==='active'&&
          frame.projectiles.some(b=>b.owner===owner.uid&&cinderArrowInView(b,[frame.player,...frame.enemies],
            id=>actorHand(this.scene,id)?actorGeometry(this.scene,id):undefined,view)))return;
        const color=owner?.action?.unparryable?0xff6047:0xeebc89;
        const width=frame?.width??1280;
        const ice=trenchIceCharge(z,owner,width);
        const lane=ice?.path??committedLane(z,width,frame?.player?body(frame.player).x:19);
        if(lane){
          outline(g,lane,ice?0xc6dce6:color,ice?.contact.length?.55:z.active?.93:.78,width,wash);
          if(ice?.contact.length)outline(g,ice.contact,0xf1c995,.93,width,wash);
        }else{
          const axes=kind==='tell-slam'?slamWarningAxes(z.radius):
            kind==='tell-ring'?expandingNovaWarningAxes(z.radius).outer:{x:z.radius,y:z.depth};
          g.lineStyle(1.5,color,.76).strokeEllipse(x,y,axes.x*2,axes.y*2);
        }
        return;
      }
      if(z.detonation){
        // Sparks belong to the bomb carrier and rise with the fuse.
        const age=owner?.action?.elapsed??0,due=cap(1-z.delay/Math.max(.1,z.duration));
        const hand=owner&&actorHand(this.scene,owner.uid);
        const ox=hand?.x??x,oy=hand?.y??(y-(owner?.z??0)-57),soft=this.settings.reducedFlash?.73:1;
        for(let i=0;i<8;i++){
          const t=(age*(1.10+due*.65)+i*.173)%1,side=(i%2?1:-1);
          const px=ox+side*(6+t*(15+i*3)),py=oy-t*(25+i*5)+3*Math.sin(age*11+i);
          const fade=(.51+.42*due)*(1-t*.78)*soft;
          g.lineStyle(4,0x5b3529,fade).lineBetween(px,py,px+side*2,py-4);
          g.lineStyle(1.6,0xffce85,fade).lineBetween(px,py,px+side*2,py-4);
        }
        return;
      }
      // Remote impact is read as the material about to break, not a HUD circle.
      const axes=kind==='tell-slam'?slamWarningAxes(z.radius):{x:z.radius,y:z.depth||z.radius*.62};
      const army=patrolArmy(z.sourceMove);
      const dye=army!==undefined?marshalDyes[army]:owner&&bossDyes[owner.definitionId]||bossDyes.rootwarden;
      const wind=z.duration-z.life+z.delay,q=z.active?1:cap(1-z.delay/Math.max(.1,wind));
      smoulder(g,x,y,axes.x,axes.y,dye,q,this.settings?.reducedFlash?.73:.97);
      return;
    }
    if(isRinglessEcho(z,owner))return;
    if(isHerlKnotMark(z,owner))return;
    if(isHerlRitualGround(z,owner)){
      if(z.life<=0||z.delay>1.65)return;
      const g=this.warning,due=cap(1-z.delay/1.65),soil=frame&&herlRupturedRoots(z,this.herlPulse,frame.time);
      // One simultaneous ground break, not a second advancing danger band.
      // Give it the exact outer ellipse at every warning distance.
      const opacity=soil?(.48+.38*soil.alpha):.62+.28*due;
      if(this.settings?.dangerAssist)g.lineStyle(1.4,0xe3ae80,.63).strokeEllipse(z.x,z.y,z.radius*2,z.depth*2);
      else this.hazardFractures(z.x,z.y,z.radius,z.depth,0xe9a175,opacity,15);
      if(soil){
        const soft=(this.settings.reducedFlash||!this.settings.effects)?.77:1;
        for(const root of soil.roots){
          this.ground.fillStyle(0x3c2720,.88*soil.alpha*soft);
          polygon(this.ground,root.shape);
          light(this.ground,root.vein,1.4,0xc98259,.92*soil.alpha*soft);
        }
      }
      return;
    }
    if(kind==='anchor-life'||(kind.startsWith('ritual-')&&z.delay>1.65))return;
    // The return eye belongs to the next hit, not the still live red splash.
    if(z.ranksCue===1&&this.latest?.zones.some(v=>v.owner===z.owner&&v.ranksCue===0&&v.life>0))return;
    if(z.tideCue&&z.tideCue!=='lead'&&this.latest?.zones.some(v=>v.owner===z.owner&&v.tideCue==='lead'&&v.life>0))return;
    const g=this.warning,x=z.x,y=z.y,calm=z.safe||kind==='ritual-anchor',c=calm?0x7ce2c6:0xf4997c;
    const progress=cap(1-z.delay/Math.max(.20,Math.min(1.65,z.duration)));
    const alpha=z.active?.90:.51+.42*progress;
    g.fillStyle(c,calm?.095:.07).lineStyle(z.active?2.8:2.1,c,alpha);
    if(kind==='ritual-line'){
      // The last few steps at the arena wall may still be in the troop's
      // actual endpoint contact. Draw that reach and clip only to walkable ground.
      const end={x:z.targetX??x+z.dir*z.radius,y:z.targetY??y};
      const footprint=ritualLineOutline({x,y},end,z.depth);
      const box=boltGroundClip(this.latest?.width??1280);
      rakeContour(g,clipBoltPolygon(footprint,box),c,0xffefb2,alpha,z.depth,wash,box);
      if(this.settings?.effects)ritualSeam(this.ground,z,end,z.ranksCue!==undefined,progress,z.active,
        alpha*(this.settings.reducedFlash?.69:1));
    }else if(kind==='ritual-safe'){
      const r=Math.max(3,z.radius),h=Math.max(3,z.depth);
      // The safe edge must match the damage test, including the eye's missing corners.
      if(z.ranksCue!==undefined){
        for(const d of [-1,1])bank(g,Math.max(0,x-r),Math.min(frame?.width??1280,x+r),y+d*h,-d*h,false,c,0xc8fff2,alpha,wash);
      }else if(z.tideCue==='eye'||z.groundContactAxes){
        wash?.rim(x,y,r,h,c,.8*alpha);g.strokeEllipse(x,y,r*2,h*2);
      }
      else{
        // Untyped legacy safe strips are rectangular. The underpainting
        // keeps all four real corners while light pools on the walkable banks.
        g.lineStyle(1,0x3d8077,alpha*.55).strokeRect(x-r,y-h,2*r,2*h);
        for(const d of [-1,1])bank(g,x-r,x+r,y+d*h,-d*h,false,c,0xc8fff2,alpha,wash);
      }
      if(z.ranksCue===undefined&&this.scene?.textures?.exists?.(OMENS)){
        const [foam]=this.motifs(z,[0]);
        if(foam.texture.key!==OMENS)foam.setTexture(OMENS,5);
        foam.setOrigin(.5,.6).setPosition(x,y).setDisplaySize(r*1.94,Math.max(34,h*2.2)).setDepth(920).setAlpha(.84*alpha);
      }
      g.lineStyle(2.1,0xcbf8da,alpha).lineBetween(x-7,y,x-2,y+3).lineBetween(x-2,y+3,x+8,y-5);
      if(z.ranksCue!==undefined)for(const d of [-1,1]){
        const pole=x+d*42;
        g.lineStyle(2,0xe3fff6,alpha).beginPath().moveTo(pole,y+7).lineTo(pole,y-32).strokePath();
        g.fillStyle(0xbcffed,alpha).fillTriangle(pole,y-32,pole,y-18,pole+d*23,y-26);
      }
    }else if(z.tideCue==='lead'||z.tideCue==='surge'){
      // The tide rite uses an authored body of water. Keep its exact shoreline
      // and distinguish it from ordinary impact warnings with pale foam.
      const r=Math.max(9,z.radius),h=Math.max(7,z.depth||r*.60);
      wash?.rim(x,y,r,h,0x87f4fa,alpha*.76);
      g.fillStyle(0x407581,z.active?.23:.11).lineStyle(z.active?2.7:1.65,0xa7c8bd,alpha*.84)
        .fillEllipse(x,y,r*2,h*2).strokeEllipse(x,y,r*2,h*2);
    }else if(kind==='ritual-ring'){
      // The danger uses |hypot(dx/radius,dy/depth)-1|<=.12.
      // Both displayed edges use those exact axis scales; no inflated y radius.
      const r=z.radius,h=z.depth;
      if(this.settings?.dangerAssist){
        g.lineStyle(1.4,c,alpha).strokeEllipse(x,y,2*r*1.12,2*h*1.12);
        g.strokeEllipse(x,y,2*r*.88,2*h*.88);
      }else this.hazardFractures(x,y,r,h,0xecaf85,alpha,20);
    }else if(kind==='ring'){
      // A traveling shock front is a live collision band. Keep both physical
      // edges legible through its terminal tick, even with particles disabled.
      const {outer,inner}=expandingNovaWarningAxes(z.radius,z.progress);
      const foam=0xe1c99e;
      g.lineStyle(1.35,foam,alpha*.82).strokeEllipse(x,y,2*outer.x,2*outer.y);
      if(inner)g.lineStyle(1.1,0x8bb9bf,alpha*.72).strokeEllipse(x,y,2*inner.x,2*inner.y);
      if(this.settings?.effects){
        this.hazardFractures(x,y,(outer.x+(inner?.x??outer.x))*.5,(outer.y+(inner?.y??outer.y))*.5,0xefaa77,alpha,16);
      }
    }else{
      const ground=z.groundContactAxes;
      const r=ground?.x??Math.max(9,z.radius),h=ground?.y??Math.max(7,z.depth||r*.60);
      if(this.settings?.dangerAssist){
        g.lineStyle(1.4,c,alpha).strokeEllipse(x,y,r*2,h*2);
      }else if(z.active||kind.startsWith('ritual-')||z.detonation){
        wash?.rim(x,y,r,h,c,.67*alpha);
        this.hazardFractures(x,y,r,h,z.detonation?0xea8063:0xd89573,alpha,11);
      }
    }
  }
  private hazardFractures(x:number,y:number,r:number,h:number,color:number,alpha:number,count:number):void{
    // Vary the length, taper and inclination of each small arc. Both
    // extremities sit on the true radius. Branches grow back into danger.
    const g=this.warning,step=Math.PI*2/count,seed=x*.037+y*.073;
    for(let i=0;i<count;i++){
      const n=Math.sin(i*6.91+seed),v=Math.cos(i*15.2+seed);
      const a=(i+.088*n)*step,span=step*(.59+.18*v);
      let X=x+Math.cos(a)*r,Y=y+Math.sin(a)*h;
      for(let j=1;j<=3;j++){
        const t=a+j*span/3,dip=1-(j===2?.018+.014*n:0);
        const u=x+Math.cos(t)*r*dip,w=y+Math.sin(t)*h*dip;
        const k=j===2?1:j===1?.53+.24*n:.57-.18*v;
        g.lineStyle(2+2*k,0x301d20,alpha*.52*k).lineBetween(X,Y,u,w);
        g.lineStyle(.7+1.24*k,color,alpha*k).lineBetween(X,Y,u,w);
        if(j===2&&v>.09)g.lineStyle(1.3,color,alpha*.72).lineBetween(u,w,u-(X-x)*.093,w-(Y-y)*.11);
        X=u;Y=w;
      }
    }
  }
  /** A dashed invitation to stand closer, not another warning circle. It
   * belongs only to the presently shown outer note and only while earnable. */
  private drawBellRead(z:ZoneViewState):void{
    const target=z.bellRead;
    if(!target?.eligible||z.kind!=='ritual-ring'||z.delay<=0||z.delay>1.25||z.life<=0)return;
    const {x,y,radius,depth}=target,g=this.warning,color=0x8ccfc5,alpha=this.settings.reducedFlash?.58:.74;
    // For both actual outer notes the advertised portion of the core must
    // be wholly inside the harmless inside edge of the red outer ring.
    if(radius>=.88*z.radius||depth>=.88*z.depth)return;
    for(let i=0;i<10;i++){
      const a=i*tau/10,pts:Pt[]=[];
      for(let j=0;j<=5;j++){const t=a+j*.07;pts.push({x:x+radius*Math.cos(t),y:y+depth*Math.sin(t)});}
      light(g,pts,1.85,color,alpha);
    }
  }
  private drawField(z:ZoneViewState,frame:CombatSnapshot,live:Set<number>):void{
    live.add(z.id);if(z.team==='enemy'){this.warningZone(z);return;}
    if(drawResonanceField(this.ground,z,this.settings))return;
    if(drawSpellLine(this.ink,this.ground,z,this.settings)||elementalField(this.ink,this.ground,z,this.settings))return;
    if(z.sourceMove==='hearth_pillar'&&z.kind==='pillar'){drawHearthField(this.ground,z,this.settings);return;}
    const g=this.ground,x=z.x,y=z.y,r=Math.max(9,z.radius),t=frame.time,c=colorOf(z.color,z.element),kind=z.kind;
    if(isBodyBeam(z)){
      const actor=actorGeometry(this.scene,z.owner);
      drawBodyBeam(this.ink,z,this.settings,(actor?.inkSockets??actor)?.tip);return;
    }
    if(isIceMirrorShell(z,frame.player)){
      drawIceMirrorShell(g,z,frame.player,t,this.mirrorCaughtAt,this.settings);return;
    }
    if(kind==='shield-pressure'){
      const front=cap(x+z.dir*r*z.progress,38,frame.width-38),d=z.dir;
      const alpha=(z.active?.90:.42)*(this.settings.reducedFlash?.64:1);
      light(g,[{x:front-d*18,y:y-z.depth},{x:front,y:y-z.depth*.67},{x:front,y:y+z.depth*.67},
        {x:front-d*18,y:y+z.depth}],3.5,0x211f2a,alpha*.9);
      light(g,[{x:front-d*18,y:y-z.depth},{x:front,y:y-z.depth*.67},{x:front,y:y+z.depth*.67},
        {x:front-d*18,y:y+z.depth}],1.8,0xffd68d,alpha);
      if(z.active&&this.settings.effects)
        for(let i=0;i<3;i++)light(g,[{x:front-d*(16+i*6),y:y+(i-1)*16},{x:front-d*4,y:y+(i-1)*16}],
          1.1,0xffe6c7,alpha*.45);
      return;
    }
    if(kind==='shadow-pinline'){
      const alpha=(z.active?1-z.progress:.60)*(this.settings.reducedFlash?.73:1);
      const g2=this.ink,d=z.dir;
      light(g,[{x:x+d*15,y:y-13},{x:x,y:y},{x:x-d*15,y:y+13}],1.65,0xb58cd9,alpha*.84);
      if(z.active)light(g2,[{x:x+d*25,y:y-77},{x:x+d*3,y:y-51},{x:x-d*13,y:y-47}],2.7,0xdcbafd,alpha);
      return;
    }
    // A committed ground trap is tactical information, not optional particles.
    if(kind==='ember-trap'){
      const armed=z.active,oc=this.settings.reducedFlash?.72:.95;
      const [lamp]=this.motifs(z,[0]);
      if(lamp.texture.key!==OMENS){
        // The neighbouring brush leaks into the last ten columns of the
        // lantern cell. Keep its clear margin on either side of the flame.
        lamp.setTexture(OMENS,3).setOrigin(.5,.82);
        lamp.setCrop?.(16,0,352,384);
      }
      lamp.setPosition(x,y).setDepth(995+y).setDisplaySize(armed?60:50,armed?53:42)
        .setAlpha(oc).setTint(armed?0xffffff:0xb59882);
      if(armed)this.hazardFractures(x,y,z.radius,z.depth,0xffc282,oc*.65,10);
      return;
    }
    if(kind==='tether'){
      const end=z.tetherEnd;
      if(end)this.drawHook(z.owner,{x:end.x,y:end.y-end.z},undefined,.62+.35*cap(z.life/.10));
      return;
    }
    if(!this.settings.effects){
      if(kind==='ward')drawSwordWardGlints(g,z,frame.player,this.settings.reducedFlash);
      return;
    }
    if(weaponField(this.ink,g,z,t,this.settings))return;
    const grown=cap((z.duration-z.life)/.16,.10,1),fade=cap(z.life/.20,.18,1),alpha=grown*fade;
    if(z.painting&&this.scene.textures.exists('vault:'+z.painting)){
      const art=professionZoneArt[z.painting],texture='vault:'+z.painting;
      const [sprite]=this.motifs(z,[0]);
      if(sprite.texture.key!==texture)sprite.setTexture(texture).setOrigin(art.anchor,.984);
      const dome=z.painting==='guardian-shell',echo=z.painting==='assassin-echo';
      const positionY=dome?y-frame.player.z:y;
      const wave=echo?.95+.05*Math.cos(t*13):1;
      sprite.setDisplaySize(art.width*wave,art.height*wave).setPosition(x,positionY).setDepth(1000+y+(dome?.8:-.1))
        .setFlipX(echo&&z.dir<0).setAlpha(alpha*art.opacity*(this.settings.reducedFlash?.66:1));
      if(!dome&&!echo)this.groundBrush(x,y,r,z.depth,c,alpha*.67);
      return;
    }
    if(kind==='beam'){
      // The combat event freezes the actual release socket. The beam is not
      // re-aimed by a caster who has moved or cancelled into another action.
      const height=z.originZ??72,ex=z.targetX??x+z.dir*z.width,ey=(z.targetY??y)-height,sx=x,sy=y-height;
      const beam=this.beamShader();this.hot=z.element==='fire'?1:0;this.ion=z.element==='lightning'?1:0;
      if(beam){this.shaderTime=t;beam.setVisible(true).setPosition((sx+ex)/2,(sy+ey)/2).setDisplaySize(Math.max(1,Math.hypot(ex-sx,ey-sy)),39).setRotation(Math.atan2(ey-sy,ex-sx));}
      else{light(this.ink,[{x:sx,y:sy},{x:ex,y:ey}],11,c,.39);light(this.ink,[{x:sx,y:sy},{x:ex,y:ey}],3,0xfff0d4,.93);}
      return;
    }
    if(kind==='plunge'){
      const front=r*(.39+.61*z.progress),a=(1-z.progress)*(this.settings.reducedFlash?.52:.85);
      if(this.scene?.textures?.exists?.(CAST_AND_QUAKE_PAINT)){
        const [crack]=this.motifs(z,[0]);
        if(crack.texture.key!==CAST_AND_QUAKE_PAINT)crack.setTexture(CAST_AND_QUAKE_PAINT,castAndQuakeFrames.fissure);
        crack.setPosition(x,y-8).setDepth(942).setDisplaySize(front*2.15,front*.91).setAlpha(a*.38);
      }
      // Six short ground fissures, fixed in world coordinates: no screen flash.
      for(let i=0;i<6;i++){
        const angle=(i+.31)*tau/6,dx=Math.cos(angle),dy=Math.sin(angle)/1.65;
        light(g,[{x:x+dx*front*.30,y:y+dy*front*.30},{x:x+dx*front*.54-dy*5,y:y+dy*front*.54+dx*3},
          {x:x+dx*front*.89,y:y+dy*front*.89}],1.1,0xffce9b,a*.44);
      }
      return;
    }
    if(kind.startsWith('awakening-')||kind==='afterglow'||kind==='chain')return;
    if(kind==='meteor'){
      const prep=cap(1-z.delay/Math.max(z.duration-.14,.10));
      const [im]=this.motifs(z,[z.element==='fire'?4:z.element==='lightning'?6:9]);
      im.setPosition(x-105*z.dir*(1-prep),y-12-237*(1-prep)).setDisplaySize(88,100).setRotation(z.dir>0?.04:1.53).setAlpha(z.active?0:alpha*.96).setDepth(1650);
    }else if(z.element==='sword'&&['field','ward','vortex','blades','storm'].includes(kind)){
      const list=this.motifs(z,Array(kind==='ward'?4:6).fill(2));
      list.forEach((im,i)=>{
        const a=i*tau/list.length+t*(kind==='ward'?2.1:.32),rad=kind==='blades'?r*.70:r*.80;
        const dx=Math.cos(a)*rad*grown,dy=Math.sin(a)*rad*.31,scale=kind==='blades'?57:kind==='field'?78:63;
        im.setPosition(x+dx,y+dy-(kind==='blades'?103:50)).setDisplaySize(scale*grown,scale*.50*grown)
          .setRotation(kind==='ward'?a*.66:kind==='blades'?-.28*z.dir:1.48+Math.cos(a)*.22)
          .setDepth(1000+y+dy).setAlpha(alpha*.92);
      });
    }else if(['field','storm','vortex','ward','pillar','nova'].includes(kind)){
      const mat=kind==='vortex'?7:kind==='ward'?11:z.element==='frost'||z.element==='ice'?13:z.element==='fire'?8:10;
      const [im]=this.motifs(z,[mat]);im.setPosition(x,y-(kind==='ward'?64:kind==='pillar'?38:13))
        .setDisplaySize((kind==='ward'?112:Math.min(245,r*1.7))*grown,(kind==='pillar'?111:kind==='ward'?119:Math.min(134,r*.91))*grown)
        .setAlpha(alpha*(z.active?.78:.40)).setDepth(kind==='pillar'?1300:930).setRotation(kind==='ward'?t*.09:0);
    }
    if(kind!=='blades'&&kind!=='pillar'&&kind!=='ward')this.groundBrush(x,y,r*grown,Math.max(4,z.depth)*grown,c,alpha*.55);
  }
  private groundBrush(x:number,y:number,rx:number,ry:number,color:number,alpha:number){
    // Broken, tapered grain on the footprint of a lingering player effect.
    for(let n=0;n<8;n++){
      const angle=n*tau/8;
      let px=x+Math.cos(angle)*rx,py=y+Math.sin(angle)*ry;
      for(let j=1;j<=3;j++){
        const a=angle+j*.14,reach=1-(j%2)*.022;
        const nx=x+Math.cos(a)*rx*reach,ny=y+Math.sin(a)*ry*reach;
        this.ground.lineStyle(2.3-j*.54,color,alpha*(1.22-j*.18)).lineBetween(px,py,nx,ny);
        px=nx;py=ny;
      }
    }
  }
  private drawArrivals(frame:CombatSnapshot):void{
    const encounter=frame.encounter,nextIn=encounter?.nextIn;
    const marks=encounter?.arrivals;
    const count=marks&&nextIn!=null?Math.min(marks.length,this.arrivals?.length??0):0;
    const t=nextIn==null?0:arrivalProgress(nextIn);
    const alpha=(.54+.41*t)*(this.settings.reducedFlash?.7:1);
    for(let i=0;i<(this.arrivals?.length??0);i++){
      const im=this.arrivals[i];
      if(i>=count){if(im.visible)im.setVisible(false);continue;}
      const arrival=marks![i],cell=arrival.elite?2:arrival.tier==='ranged'?1:0;
      const size=arrival.elite?114:85;
      if(!im.visible)im.setFrame(cell).setFlipX(i%2===0).setVisible(true);
      im.setPosition(arrival.x,arrival.y).setDisplaySize(size,size*(.42+.6*t)).setAlpha(alpha);
    }
  }
  private drawTrapBursts(dt:number):void{
    const g=this.ground;
    for(let i=this.trapBursts.length-1;i>=0;i--){
      const b=this.trapBursts[i],u=b.age/trapBurstLife;
      if(u>=1){this.trapBursts.splice(i,1);continue;}
      // The golden broken pulse grows to the actual event radius, never the
      // filled enemy warning geometry. Actor-size contact padding is not a
      // second painted boundary. No area remains after this short afterbeat.
      const reach=b.radius*(.55+.45*cap(u/.55)),fade=(1-u)*(this.settings.reducedFlash?.70:.86);
      const point=(r:number,t:number)=>({x:b.x+Math.cos(t)*r,y:b.y+Math.sin(t)*r/GROUND_DEPTH_SCALE});
      for(let k=0;k<6;k++){
        const a=(k+.42)*tau/6;
        light(g,[point(reach,a-.14),point(reach,a),point(reach,a+.14)],1.7,0xffda9d,fade);
      }
      for(let k=0;k<4;k++){
        const a=(k+.48)*tau/4;
        light(g,[point(5+u*7,a),point(15+u*10,a)],1.6,0xfff0d4,fade*.85);
      }
      b.age+=dt;
    }
  }
  private drawShield(a:ActorViewState):void{
    const act=a.action,stroke=act?.shieldStroke;
    if(a.profession==='guardian'&&!a.dead&&a.statuses.ward>0&&!(a.statuses.shieldAway>0)){
      const rig=actorGeometry(this.scene,a.uid);
      if(rig){
        // The two halves drain towards the boss of the shield as it wears
        // down. This is a resource cue, never an additional collision plane.
        const d=a.dir,x=rig.footX+d*63,y=rig.footY-76;
        const charge=cap(a.statuses.ward/wardLimit(a));
        const lightness=cap(a.statuses.wardTime*4)*(this.settings.reducedFlash?.76:.94);
        for(const side of [-1,1]){
          let X=x,Y=y;
          for(let i=1;i<=9;i++){
            const u=i/9,t=u*(.27+.73*charge);
            const nx=x-d*t*t*24,ny=y+side*t*81;
            const glow=lightness*(1-u*u*.71);
            this.ink.lineStyle(9,0xffae20,glow*.34).lineBetween(X,Y,nx,ny);
            this.ink.lineStyle(2.7,0xfff6be,glow).lineBetween(X,Y,nx,ny);
            X=nx;Y=ny;
          }
          this.ink.fillStyle(0xffdc76,lightness).fillCircle(X,Y,2.3);
        }
      }
    }
    if(!act||!stroke||stroke==='fist'||a.statuses.shieldAway>0)return;
    const age=act.elapsed-act.startup,tail=age-act.active;
    if(age<-.065||tail>.076)return;
    const rig=actorGeometry(this.scene,a.uid),tip=rig?.inkSockets?.tip??rig?.tip;
    if(!rig||!tip)return;
    const t=cap(age/act.active),prime=cap(1+age/.065),fade=cap(1-tail/.076);
    const alpha=prime*fade*(this.settings.reducedFlash?.58:1);
    const lift=stroke==='lift',drop=stroke==='drop',brace=stroke==='brace';
    const d=act.dir,h=(brace?62:drop?48:55)*(.58+.42*prime),slope=lift?.69:drop?-.67:brace?.16:.02;
    // Follow the moving shield socket, including the return to guard. Taper
    // both ends of the raised rim instead of drawing a free-floating plate.
    const baseY=drop?Math.min(tip.y,rig.footY-h):tip.y;
    const rim:Pt[]=[],inner:Pt[]=[];
    for(let i=-8;i<=8;i++){
      const u=i/8,bow=1-u*u;
      const x=tip.x+d*(5-22*u*u-slope*h*u+4*t),y=baseY+h*u;
      rim.push({x,y});
      inner.unshift({x:x-d*bow*(brace?34:26),y:y+bow*(lift?17:drop?-17:0)});
    }
    this.vfxPool?.weaponInk.record(rim,9); // only the drawn plate edge, never the entire attack rectangle
    this.trail.fillStyle(0xffa10b,alpha*.29);
    polygon(this.trail,[...rim,...inner]);
    light(this.trail,rim,17,0xff8500,.19*alpha);
    light(this.trail,rim.slice(1,-1),9,0xffb400,.63*alpha);
    light(this.trail,rim.slice(2,-2),4.2,0xfff5a0,alpha);
    light(this.trail,rim.slice(4,-4),1.9,0xfffff5,alpha);
    light(this.trail,inner,brace?2.8:1.5,0xffd158,.82*alpha);
    if(age<0)return;
    for(let k=0;k<5;k++){
      const point=rim[2+k*3],length=(k%2?37:22)*(1-t*.54);
      light(this.trail,[point,{x:point.x-d*length,y:point.y+length*slope}],k%2?2.1:1.2,0xffda67,alpha*.78);
    }
  }
  private drawDisciplineNormal(a:ActorViewState):void{
    const act=a.action;
    if(!act||act.phase!=='active'||act.id==='priest_normal_2'||!hasDisciplineNormal(act.id))return;
    const rig=actorGeometry(this.scene,a.uid),hand=rig?.inkSockets?.hand??rig?.hand,tip=rig?.inkSockets?.tip??rig?.tip;
    if(!hand||!tip)return;
    const g=this.trail,ink=this.ink;
    const u=cap((act.elapsed-act.startup)/act.active);
    const alpha=(1-u*.72)*(this.settings.reducedFlash?.58:.94);
    const dx=tip.x-hand.x,dy=tip.y-hand.y,d=Math.hypot(dx,dy)||1,nx=-dy/d,ny=dx/d;
    const heavy=act.id.endsWith('_4')||act.id.endsWith('_5')||act.id.endsWith('_6')||act.id.includes('short_charge');
    if(a.profession==='priest'){
      // Heavy glowing chain links + weighted bell-hammer shock head.
      for(let i=1;i<=4;i++){
        const f=i/5,x=hand.x+dx*f,y=hand.y+dy*f;
        ink.lineStyle(2.2,0xf97316,alpha*.78).strokeCircle(x,y,i%2===0?4.2:2.8);
      }
      const span=heavy?26:18;
      light(g,[{x:tip.x-span*nx,y:tip.y-span*ny},{x:tip.x+span*nx,y:tip.y+span*ny}],heavy?11:7.5,0xf97316,alpha*.68);
      light(ink,[{x:tip.x-span*.82*nx,y:tip.y-span*.82*ny},{x:tip.x+span*.82*nx,y:tip.y+span*.82*ny}],heavy?4.5:3.2,0xfff3c4,alpha);
      const back={x:tip.x-dx*.42-act.dir*14,y:tip.y-dy*.42};
      light(g,[back,{x:tip.x,y:tip.y}],heavy?8:5.2,0xfbbf24,alpha*.52);
      return;
    }
    const paladin=a.profession==='paladin';
    const reach=paladin?.68:.52;
    const start={x:tip.x-dx*reach,y:tip.y-dy*reach};
    const over={x:tip.x+dx*.22+act.dir*(heavy?22:12),y:tip.y+dy*.22};
    const spine=[start,over];
    this.vfxPool?.weaponInk.record(spine,paladin?(heavy?15:10):(heavy?10:6.5));
    light(g,spine,paladin?(heavy?15:10):(heavy?10:6.5),paladin?0xf59e0b:0xa855f7,alpha*.62);
    light(ink,spine,paladin?(heavy?5.2:3.6):(heavy?3.4:2.4),paladin?0xfffbeb:0xfdf4ff,alpha);
    if(!paladin){
      light(g,[{x:start.x+7*nx,y:start.y+7*ny},{x:over.x+7*nx,y:over.y+7*ny}],4.2,0x38bdf8,alpha*.55);
      light(ink,[{x:start.x-6*nx,y:start.y-6*ny},{x:over.x-6*nx,y:over.y-6*ny}],2.0,0xe879f9,alpha*.72);
    }
  }
  private drawBlade(a:ActorViewState):void{
    const act=a.action,motion=a.classId!=='mage'&&act?bladeForMove(act.id):undefined;
    const normal=act&&normalBladeStyle(act.id);
    if(!act||act.shieldStroke||act.id==='heel_break'||!motion?.blade||(act.phase!=='active'&&!(normal&&act.phase==='startup'))){this.bladeHistory=undefined;return;}
    const drawn=normal&&actorGeometry(this.scene,a.uid)?.inkSockets;
    const hand=drawn?{x:drawn.hand.x,y:drawn.hand.y,tipX:drawn.tip.x,tipY:drawn.tip.y}:actorHand(this.scene,a.uid);
    if(!hand){this.bladeHistory=undefined;return;}
    const p={x:hand.tipX,y:hand.tipY,hx:hand.x,hy:hand.y};
    if(act.phase==='startup'){
      // Last preparation only: no blade trail for a cancelled windup.
      this.bladeHistory={move:act.id,elapsed:act.elapsed,points:[p]};return;
    }
    if(!this.bladeHistory||this.bladeHistory.move!==act.id||act.elapsed<this.bladeHistory.elapsed){
      this.bladeHistory={move:act.id,elapsed:-1,points:[]};
    }
    const history=this.bladeHistory;
    if(act.elapsed>history.elapsed+1e-6){
      const old=history.points.at(-1);
      if(old&&normal)history.points.push(...steelInbetweens(act.id,old,p));
      history.points.push(p);
      if(history.points.length>5)history.points.splice(0,history.points.length-5);
      history.elapsed=act.elapsed;
    }
    const regular=normalBladeStrip(act.id,history.points);
    if(regular){
      const {style:q,edge,strip,mark}=regular,g=this.ink,soft=this.settings.reducedFlash?.80:1;
      if(strip.length)g.fillStyle(q.shell,.32*soft);
      if(strip.length)polygon(g,strip);
      this.vfxPool?.weaponInk.record(edge,q.width);
      light(g,edge,q.width,q.shell,.5*soft);
      light(g,mark,q.width*2.6,q.shell,.44*soft);
      light(g,mark,Math.max(1,q.width-.35),q.edge,.9*soft);
      return;
    }
    const shield=a.profession==='guardian',hammer=a.profession==='priest';
    if(shield&&a.statuses.shieldAway)return;
    const outer=history.points;
    const ink=shield?0x6daed7:hammer?0xc05436:motion.heavy?0xe2aa6c:0xa9d8d9;
    const edge=shield?0xbce3f8:hammer?0xffc67f:0xffecc6;
    if(shield||hammer)light(this.ink,outer,shield?14:8,ink,this.settings.reducedFlash?.18:.31);
    else{
      const inner=outer.map((p,i)=>{
        const k=.12*Math.sin(Math.PI*(i+.5)/(outer.length+.5));
        return {x:p.x+(p.hx-p.x)*k,y:p.y+(p.hy-p.y)*k};
      });
      this.ink.fillStyle(ink,.24);polygon(this.ink,[...outer,...inner.reverse()]);
    }
    this.vfxPool?.weaponInk.record(outer,shield?3.3:hammer?2.4:1.3);
    light(this.ink,outer,shield?3.3:hammer?2.4:1.3,edge,this.settings.reducedFlash?.51:.80);
  }
  sync(frame:CombatSnapshot,dt:number):void{
    const visualDt=Math.min(.10,dt);
    dt=this.sampleTime===undefined?dt:cap(frame.time-this.sampleTime,0,Math.min(.1,dt));
    this.sampleTime=frame.time;this.latest=frame;
    this.etching?.clear();
    this.vfxPool?.weaponInk.reset();
    clearGraphics(this.ground);clearGraphics(this.ink);clearGraphics(this.trail);clearGraphics(this.warning);
    if(this.forecast){clearGraphics(this.forecast);paintForecasts(this.forecast,frame,this.settings);syncGraphicsVisible(this.forecast);}
    if(this.beam?.visible)this.beam.setVisible(false);
    this.paintedEffects?.update(frame,visualDt,this.settings);
    this.skillSpectacle?.update(visualDt,this.settings,frame.player);
    if(frame.player.action&&isBodyInkAction(frame.player.action)){
      const actor=actorGeometry(this.scene,'player'),sockets=actor?.inkSockets??actor;
      const victim=frame.player.action.kind==='body-grab'?frame.enemies.find(e=>e.statuses.ensnared>0&&!e.dead):undefined;
      drawBodyArt(this.ink,frame,this.settings,sockets,victim&&actorGeometry(this.scene,victim.uid)?.inkSockets?.hand);
    }
    if(this.partner){
      const e=this.partner,t=cap((frame.time-e.time)/.39);
      const p=frame.player,ready=p.statuses.partnerBeat;
      if(t>=1&&!(ready>0))this.partner=undefined;
      if(ready>0){
        const ink=this.ground,c=colorOf(e.color,e.element),alpha=this.settings.reducedFlash?.62:.9;
        if(e.kind==='assist-guardian'){
          const x=p.x+52*p.dir,y=p.y-p.z;
          for(let i=-1;i<=1;i++){
            const X=x+7*p.dir*(1-i*i),Y=y-54+i*23;
            this.ink.lineStyle(2,c,alpha).lineBetween(X,Y,X-p.dir*11,Y+10).lineBetween(X,Y,X-p.dir*11,Y-10);
          }
        }else for(const foe of frame.enemies){
          if(foe.dead||!foe.statuses.partnerMark)continue;
          const r=foe.boss?61:34,angle=frame.time*2.6;
          for(let i=0;i<3;i++){
            const a=angle+i*2.094,X=foe.x+Math.cos(a)*r,Y=foe.y+Math.sin(a)*r*.42;
            ink.lineStyle(3.2,c,alpha).lineBetween(X,Y,foe.x+Math.cos(a+.46)*r,foe.y+Math.sin(a+.46)*r*.42);
            ink.fillStyle(0xffebbf,alpha).fillCircle(X,Y,2);
          }
        }
      }
      if(t<1&&this.settings.effects){
        const x=e.x!,y=e.y!,r=(e.radius??180)*(1-(1-t)**3),a=(1-t)*(this.settings.reducedFlash?.55:1);
        const color=colorOf(e.color,e.element);
        const d=e.dir??1,air=this.ink;
        for(const sign of [-1,1]){
          for(let k=0;k<4;k++){
            const start=k*Math.PI*.5+t*.6,angle=start+.82;
            this.ground.lineStyle(k%2?2.7:1.4,color,a*.84).lineBetween(
              x+Math.cos(start)*r,y+sign*Math.sin(start)*r*.43,x+Math.cos(angle)*r,y+sign*Math.sin(angle)*r*.43);
          }
          const at=x+sign*r*.45;
          air.lineStyle(3,color,a).lineBetween(at-d*34,y-17,at+d*20,y-86-58*t);
          air.lineStyle(1.5,0xfff0bf,a).lineBetween(at-d*29,y-12,at+d*24,y-78-54*t);
        }
      }
    }
    this.bodyInk?.draw(this.ink,this.ground,dt,this.settings);
    if(this.weaponArts){
      const rig=this.weaponArts.needsSocket(frame.player.action?.id)?actorGeometry(this.scene,frame.player.uid):undefined;
      this.weaponArts.draw(this.ink,this.ground,frame,dt,this.settings,rig?.inkSockets??rig);
    }
    for(const enemy of frame.enemies){
      if(this.settings.effects&&enemy.boss&&enemy.definitionId?.startsWith('frontier_cross_'))
        crossingMantle(this.ground,enemy,actorGeometry(this.scene,enemy.uid),frame.time,this.settings.reducedFlash,this.ink,frame.projectiles);
      const dye=enemy.boss&&bossDyes[enemy.definitionId];
      if(dye&&dye.night)mantle(this.ground,dye,enemy,actorGeometry(this.scene,enemy.uid),frame.time,
        this.settings.effects,this.settings.reducedFlash);
    }
    if(this.settings.effects)this.strikes?.draw(this.scene,this.ink,this.ground,frame,visualDt,this.settings.reducedFlash);
    this.aftermath?.draw(this.scene,this.ground,this.ink,frame,this.settings);
    for(const foe of frame.enemies)if(foe.companyCue)drawCompanySignal(this.ink,this.ground,foe,frame,
      uid=>actorGeometry(this.scene,uid),this.settings);
    if(frame.forgeSoul?.pulse&&this.settings.effects)drawForgeSoul(this.ink,this.ground,frame.forgeSoul,this.settings.reducedFlash);
    this.drawArrivals(frame);
    const shotIds=this.liveShots??=new Set<number>(),fieldIds=this.liveFields??=new Set<number>();
    shotIds.clear();fieldIds.clear();
    this.flightWake?.begin();
    for(const b of frame.projectiles){
      if(b.starterReedWave&&b.life>0){
        drawLiveStarterWave(this.ink,b,this.settings.reducedFlash||!this.settings.effects);
        continue;
      }
      this.flightWake?.draw(b,dt,this.settings);
      this.drawShot(b,shotIds,dt);
    }
    this.flightWake?.end();
    for(const [id,item] of this.shots)if(!shotIds.has(id)){this.release(item.im);this.shots.delete(id);}
    if(this.returnBodies)for(const [id,{edge,grain}] of this.returnBodies)if(!shotIds.has(id)){edge.destroy();this.release(grain);this.returnBodies.delete(id);}
    const bell=frame.enemies.find(v=>v.definitionId==='bellsaint'&&!v.dead),note=bell&&currentBellDanger(frame.zones,bell.uid);
    const marks=this.resonanceImpacts;
    if(marks)for(let i=marks.length-1;i>=0;i--){const m=marks[i];if(m.time>frame.time||!drawResonanceImpact(this.ground,m,frame.time,this.settings))marks.splice(i,1);}
    const contacts=this.hostileContacts;
    if(contacts)for(let i=contacts.length-1;i>=0;i--)if(!drawHostileContact(this.ink,contacts[i],frame.time,this.settings))contacts.splice(i,1);
    for(const z of frame.zones){
      if(z.safe||awaitingBellTail(z)||bell&&isBellDanger(z,bell.uid)&&z.id!==note)continue;
      this.drawField(z,frame,fieldIds);
      if(z.team==='enemy'&&z.active&&!z.safe)hostileGround(this.ink,this.ground,z,frame.enemies.find(a=>a.uid===z.owner),this.settings);
      if(note===z.id)this.drawBellRead(z);
    }
    const knot=herlKnot(frame);
    if(knot){
      const {stem,bud,terminal}=knot,g=this.ink;
      const soft=this.settings.reducedFlash;
      light(g,stem,4.1,0x302418,.85);
      light(g,stem,1.7,0xd4a762,soft?.69:.90);
      if(terminal){
        const {x,y}=terminal.point,r=soft?3.5:4.3;
        g.fillStyle(0x452814,.94).fillCircle(x,y,r+1.65);
        g.fillStyle(0xf9c477,.96).fillCircle(x,y,r);
        g.fillStyle(0xfff0bd,.92).fillCircle(x,y,r*.43);
      }
      const peel=[{x:bud.x-7,y:bud.y},{x:bud.x,y:bud.y-7},
        {x:bud.x+7,y:bud.y},{x:bud.x,y:bud.y+7}];
      g.lineStyle(2,0xecc381,soft?.77:.96).fillStyle(0x684326,.83);
      polygon(g,peel,true);
      g.fillStyle(0xffdf9c,.84).fillCircle(bud.x,bud.y,2.2);
    }
    // The last sampled front can still have hit on this exact simulation
    // tick. It is not a new live danger and never suppresses another tell.
    if(frame.terminalEnemyRings)for(const z of frame.terminalEnemyRings)this.warningZone(z);
    for(const {zone:z,role,coincident} of ringlessEchoInk(frame)){
      const g=this.warning;
      if(role==='forecast'){
        // Broken silver-rose edge is the same footprint one beat later. No
        // opaque fill or fake shrinking/expanding gameplay area.
        for(let i=0;i<8;i++){
          const edge=ringlessEchoArc(z,i/8,(i+.55)/8,5);
          light(g,edge,2.8,0x302331,.70);
          light(g,edge,1.4,0xbe929e,.62);
        }
      }else if(role==='next'){
        const due=cap(1-z.delay/.91);
        this.hazardFractures(z.x,z.y,z.radius,z.depth,0xe8c699,.67+.24*due,17);
        for(let i=0;i<coincident;i++){
          const i0=.262+i*.035,notch=ringlessEchoArc(z,i0,i0+.023,3,7);
          light(g,notch,3.6,0x302331,.86);
          light(g,notch,1.7,0xd2a5b0,.80);
        }
      }else{
        // The ground contact actually fired; this very short spent edge
        // retires before the next one flashes. No stacked animated filling.
        const a=(1-z.progress/.26)*(this.settings.reducedFlash?.68:.90);
        this.hazardFractures(z.x,z.y,z.radius,z.depth,0xe9d6ae,a,14);
      }
    }
    for(const z of frame.zones)if(z.safe)this.drawField(z,frame,fieldIds);
    this.drawTrapBursts(dt);
    const ice=this.iceBreaks;
    if(ice)for(let i=ice.length-1;i>=0;i--){
      const f=ice[i],u=cap((frame.time-f.time)/.16);
      if(u>=1){ice.splice(i,1);continue;}
      const alpha=(1-u)*(this.settings.reducedFlash?.60:.90);
      for(let j=0;j<6;j++){
        const a=(j+.25)*tau/6,x=f.x+Math.cos(a)*(5+31*u),y=f.y-12-10*Math.sin(u*Math.PI)+Math.sin(a)*(4+21*u);
        light(this.ink,[{x,y},{x:x+Math.cos(a)*6,y:y+Math.sin(a)*6}],1.55,0xcdedf6,alpha);
      }
    }
    const read=this.bladeRead;
    if(read){
      const age=frame.time-read.time;
      if(age>=bladeReadLife||frame.player.dead||frame.player.action?.id!==read.move)this.bladeRead=undefined;
      else if(!this.settings.effects&&age>=-1e-7){
        const local=(a:number,b:number)=>({x:read.x+read.ax*a-read.ay*b*read.dir,y:read.y+read.ay*a+read.ax*b*read.dir});
        // Keep the turn braced at the contact. The sliding draw instead
        // runs through the point along the already painted sword edge.
        const edge=read.move==='sword_pivot'?[local(-7,-4),local(0,0),local(-3,6)]
          :[local(-6,0),local(0,0),local(9,0)];
        const alpha=(1-cap(age/bladeReadLife))*(this.settings.reducedFlash?.76:.88);
        light(this.ink,edge,3.4,0x242825,alpha);
        light(this.ink,edge,1.6,0xf6e3b6,alpha);
      }
    }
    // The opening is earned by the precise overlap of evade and enemy contact.
    // A pair of short foot-level cuts reads as confirmation, never as safe ground.
    const clash=this.arrowClash;
    if(clash){
      const u=clash.age/.13;
      if(u>=1)this.arrowClash=undefined;
      else{
        const {x,y,dir}=clash,r=5+8*u,alpha=(1-u)*(this.settings.reducedFlash?.58:.83);
        this.ink.lineStyle(1.9,0xe9b872,alpha).lineBetween(x,y,x-dir*r,y-r*.56);
        this.ink.lineStyle(1.2,0xf7e1a3,alpha).lineBetween(x+dir*2,y+1,x-dir*r*.65,y+r*.52);
        clash.age+=dt;
      }
    }
    const evade=this.cleanEvade;
    if(evade){
      const u=evade.age/.19;
      if(u>=1||frame.player.dead)this.cleanEvade=undefined;
      else{
        const alpha=(1-u)*(this.settings.reducedFlash?.74:.91);
        for(const n of [-1,1]){
          const x=evade.x+evade.dir*(n*(15+u*8)),y=evade.y;
          const points=[{x:x-5*evade.dir,y:y-6},{x:x+5*evade.dir,y},{x:x-5*evade.dir,y:y+6}];
          light(this.ground,points,3.3,0x233c36,alpha*.60);light(this.ground,points,1.85,0x99e3ca,alpha);
        }
        evade.age+=dt;
      }
    }
    for(const [id,items] of this.fields)if(!fieldIds.has(id)){for(const im of items)this.release(im);this.fields.delete(id);}
    const runner=frame.player,run=runner.action;
    const tail=this.depthDash?.sample(run?.id==='ashen_step'&&run.variant==='ash-step-depth'&&run.phase==='active'&&runner.z<=1
      ? {x:runner.x,y:runner.y,time:frame.time,elapsed:run.elapsed}:undefined);
    if(tail)for(const [i,path] of tail.entries()){
      light(this.ground,path,i===0?4.4:3.6,0x392d51,.62);
      light(this.ground,path,i===0?1.65:1.15,0xcfbdf8,(this.settings.reducedFlash||!this.settings.effects)?.65:.88);
    }
    for(const mark of cinderSettleDust(runner,this.settings.reducedFlash||!this.settings.effects))
      light(this.ground,mark.points,mark.width,mark.color,mark.alpha);
    const shoe=this.swordBrake?.sample(runner,frame.time);if(shoe)this.swordSole=shoe;
    if(this.firstGuard){
      const brace=runner.statuses.guardCatch>0&&firstGuardCatchEdge(this.firstGuard,actorGeometry(this.scene,runner.uid),
        frame.time,this.settings.reducedFlash||!this.settings.effects);
      if(!brace)this.firstGuard=undefined;
      else{
        light(this.ink,brace.plate,4.2,0x252822,brace.alpha*.86);
        light(this.ink,brace.plate,2.2,brace.edge,brace.alpha);
        for(const v of brace.fine)light(this.ink,v,1.35,brace.edge,brace.alpha*.75);
      }
    }
    for(const key of ['swordSole','frostSole'] as const){
      const sole=this[key];if(!sole)continue;
      const traces=footworkStrokes(sole,frame.time,this.settings.reducedFlash||!this.settings.effects);
      if(!traces.length&&frame.time>=sole.time)this[key]=undefined;
      else for(const mark of traces)light(this.ground,mark.points,mark.width,mark.color,mark.alpha);
    }
    this.starterSword?.draw(this.ink,this.ground,frame.time,this.settings,runner);
    if(runner.action?.phase==='startup'&&(runner.action.id==='reed_wave'||runner.action.id==='hearth_pillar')){
      const geometry=actorGeometry(this.scene,runner.uid);
      drawCastSource(this.ink,runner,geometry?.inkSockets??geometry,this.settings);
    }
    this.starterMage?.draw(this.ink,frame,this.settings);
    const starter=this.starterContacts;
    if(starter)for(let i=starter.length-1;i>=0;i--){
      const m=starter[i],strokes=starterSwordContactStrokes(m,frame.time,this.settings.reducedFlash||!this.settings.effects);
      if(!strokes.length&&frame.time>=m.start)starter.splice(i,1);
      else for(const v of strokes)light(this.ink,v.points,v.width,v.color,v.opacity);
    }
    if(this.crossInk){
      const cue=mirrorCrossEdges(this.crossInk,frame.time);
      if(!cue&&frame.time>=this.crossInk.time)this.crossInk=undefined;
      else if(cue){
        const a=cue.alpha*((this.settings.reducedFlash||!this.settings.effects)?.77:1);
        for(const edge of cue.edges){
          light(this.ink,edge,3.6,0x245363,a*.80);
          light(this.ink,edge,1.65,0xc2f5f3,a);
        }
      }
    }
    // Keep attached weapon preparations visible over the friendly ink.
    // This does not revive the removed ordinary red floor warning.
    for(const a of frame.enemies){
      if(a.action&&(a.action.phase==='active'||a.action.phase==='recovery'))hostileRelease(this.ink,this.ground,a,actorGeometry(this.scene,a.uid),frame,this.settings);
      if(needsCinderBowPrep(a)||needsCinderBowBash(a)){
        const bow=this.cinderBowCue(a);
        if(bow)for(const path of bow.paths){
          light(this.ink,path,bow.width+1,0x2d2724,bow.alpha*.67);
          light(this.ink,path,bow.width,bow.ink,bow.alpha);
        }
        continue;
      }
      const frost=a.action?.id==='frostdead-1'?frostCampGrip(a,[frame.player,...frame.enemies],id=>actorGeometry(this.scene,id),
        this.scene?.cameras?.main?.worldView,this.settings.reducedFlash):undefined;
      if(frost){
        light(this.ink,frost.points,2.85,0x26353f,frost.alpha*.85);
        light(this.ink,frost.points,1.55,frost.edge,frost.alpha);
      }
      const hand=actorHand(this.scene,a.uid);
      enemyStroke(this.ink,this.ground,a,hand,frame,this.settings);
      const cue=enemyBodyTell(a,hand,this.settings.reducedFlash,this.scene?.cameras?.main?.worldView);
      if(!cue)continue;
      light(this.ink,cue.points,cue.width+1.8,0x2d2724,cue.alpha*.80);
      light(this.ink,cue.points,cue.width,cue.color,cue.alpha);
      if(cue.burst){
        const {x,y}=cue.burst,d=this.settings.reducedFlash?8:14;
        const spark=this.warning;
        if(this.settings.effects){
          spark.fillStyle(cue.color,.24*cue.alpha).fillCircle(x,y,d*.88);
          for(const k of [-1,1]){
            spark.fillStyle(cue.color,cue.alpha).fillTriangle(x-1,y-2,x+1,y+2,x+k*d*1.62,y-k*5)
              .fillTriangle(x-2,y,x+2,y,x+k*3,y+k*d);
          }
        }
        spark.lineStyle(this.settings.reducedFlash?1.35:2.2,cue.color,cue.alpha)
          .lineBetween(x-d,y+3,x+d,y-3).lineBetween(x-2,y-d*.6,x+2,y+d*.6);
      }
    }
    if(this.quietStep){
      const cue=quietFrostEdges(this.quietStep,frame.time);
      if(!cue&&frame.time>=this.quietStep.time)this.quietStep=undefined;
      else if(cue&&!this.settings.effects)
        for(const edge of cue.edges)light(this.ink,edge,1.75,0xa9dbea,cue.alpha*(this.settings.reducedFlash?.84:1));
    }
    const steel=this.steelContacts;
    if(steel)for(let i=steel.length-1;i>=0;i--){
      const m=steel[i],cue=contactRays(m,frame.time);
      if(!cue){if(frame.time>=m.start)steel.splice(i,1);continue;}
      const alpha=cue.alpha*(this.settings.reducedFlash?.84:1)*(this.settings.effects?1:.76);
      for(const ray of cue.rays){
        if(this.settings.effects)light(this.ink,ray,m.style.width+.60,m.style.shell,alpha*.37);
        light(this.ink,ray,Math.max(1,m.style.width-.35),m.style.edge,alpha);
      }
    }
    if(this.settings.effects){
      this.drawShield(frame.player);
      const pose=frame.player.action&&actorGeometry(this.scene,frame.player.uid);
      // Replace the generic trailing arc only on frames with an actual swept strip.
      // Held steel, shield-face and impact cues retain their own drawing passes.
      const swept=this.weaponSmear?.draw(this.ink,frame.player,pose||undefined,this.settings.reducedFlash,this.vfxPool?.weaponInk);
      if(pose&&!swept)disciplineSweep(this.trail,this.ink,frame.player,pose,this.settings.reducedFlash);
      this.drawDisciplineNormal(frame.player);
      if(swept)this.bladeHistory=undefined;else this.drawBlade(frame.player);
      const project=(p:{x:number;y:number;z:number})=>({x:p.x,y:p.y-p.z});
      for(let i=this.dashContacts.length-1;i>=0;i--){
        const trail=this.dashContacts[i];trail.age+=dt;
        if(trail.age>=.087){this.dashContacts.splice(i,1);continue;}
        const {from,contact,to}=trail.shape,alpha=(1-trail.age/.087)*(this.settings.reducedFlash?.42:.75);
        light(this.ink,[project(from.tip),project(contact.tip),project(to.tip)],1.6,0xe6b98a,alpha*.62);
        const blade=[project(contact.hand),project(contact.tip)];
        if(!this.settings.reducedFlash)light(this.ink,blade,5.0,0xd39159,alpha*.36);
        light(this.ink,blade,2.8,0xffdab6,alpha);
      }
    }
    // A live skill-frost mark is a targeting resource, not a friendly particle.
    // Keep the same enemy-local ink below attack warnings, with no added flash.
    const frostOpacity=!this.settings.effects&&this.settings.reducedFlash?.84:1;
    for(const marked of frame.enemies){
      if(marked.dead||!((marked.statuses.skillFrost||0)>0&&(marked.statuses.slow||0)>0))continue;
      // The quiet diamond fades on its own relay clock, not a newer basic
      // chill that will still be slowing the same enemy after the mark ends.
      const left=this.settings.effects?marked.statuses.slow:(marked.statuses.skillFrostTime??0);
      const x=marked.x,y=marked.y-marked.z-19,a=(.40+.45*cap(left/.4))*frostOpacity;
      this.ink.fillStyle(0x75cce7,a*.42).lineStyle(1.25,0xd4f4ff,a);
      polygon(this.ink,[{x:x-8,y},{x,y:y-8},{x:x+8,y},{x,y:y+5}],true);
      if(marked.statuses.fanWingFrost>0){
        // Fixed frost shoulders, not attack-warning ink: only an actual
        // two-pellet catch keeps these visible, even in quiet effects mode.
        this.ink.lineStyle(1.6,0xddf6ff,a*.94);
        for(const side of [-1,1])
          polygon(this.ink,[{x:x+side*11,y:y-1},{x:x+side*17,y:y-7},{x:x+side*21,y:y-6}],false);
      }
    }
    if(frame.crossTarget){
      // Only the opponent the player entered on can pay out the cross-lane
      // follow-up. Trace a pair of shrinking feathers below that foe's boots,
      // leaving the centre and the red / gold danger strokes open.
      const target=frame.enemies.find(e=>e.uid===frame.crossTarget);
      if(target){
        const left=cap(frame.player.statuses.crossReady/.72);
        const r=29+(this.settings.reducedFlash?4:16*left);
        for(const side of [-1,1]){
          const x=target.x+r*side,y=target.y+6;
          this.ink.lineStyle(5,0x073936,.88).lineBetween(x+side*11,y-8,x,y);
          this.ink.lineStyle(2.6,0x70ffe1,.97).lineBetween(x+side*11,y-8,x,y);
          this.ink.lineStyle(1.8,0xd3fff6,.96).lineBetween(x,y,x+side*14,y+3);
        }
      }
    }
    if(this.settings.effects){
      const p=frame.player,hand=actorHand(this.scene,p.uid);
      if(hand&&p.statuses.linkWindow>0&&p.statuses.linkCount>0&&!p.dead){
        const tip=actorGeometry(this.scene,p.uid)?.inkSockets?.emit??{x:hand.tipX,y:hand.tipY};
        const ready=p.statuses.linkCount===2,r=ready?10:6;
        const color=p.profession==='assassin'?0xd19aff:p.classId==='mage'?0x86e1ff:0xffbc56;
        const strength=(this.settings.reducedFlash?.55:.88)*cap(p.statuses.linkWindow*4);
        for(let i=0;i<p.statuses.linkCount;i++){
          const a=frame.time*4+i*Math.PI,dx=Math.cos(a)*r,dy=Math.sin(a)*r;
          this.ink.lineStyle(1.5,color,strength).beginPath().arc(tip.x,tip.y,r,a-.98,a).strokePath();
          this.ink.fillStyle(0xffedcc,strength).fillCircle(tip.x+dx,tip.y+dy,2.3);
        }
      }
      if(hand&&p.profession&&p.pose==='charge'&&p.action?.id.endsWith('_gather')){
        const q=cap(p.charge||0),tip=actorGeometry(this.scene,p.uid)?.inkSockets?.emit??{x:hand.tipX,y:hand.tipY};
        this.ink.lineStyle(1.1,p.profession==='priest'?0xfdc780:p.profession==='guardian'?0xe4d8ac:p.profession==='paladin'?0xfcc975:p.profession==='assassin'?0xd1b3ff:0xc4e9ff,.26+.57*q);
        if(p.profession==='priest'){
          const d=4+q*6;
          this.ink.beginPath().arc(tip.x,tip.y,d,-1.2,.75).strokePath();
          if(q>.5)this.ink.beginPath().arc(tip.x,tip.y,d+3,-1.05,.65).strokePath();
        }else if(p.profession==='guardian'||p.profession==='paladin'){
          this.ink.lineBetween(hand.x,hand.y,tip.x,tip.y);
        }else{
          const d=3+6*q;
          this.ink.lineBetween(tip.x-d,tip.y,tip.x+d,tip.y);
          this.ink.lineBetween(tip.x,tip.y-d*.65,tip.x,tip.y+d*.65);
        }
      }else if(hand&&p.pose==='charge'&&p.action?.kind!=='charge'){
        const q=cap(p.charge||0),r=(p.classId==='mage'?19:12)-q*5,c=p.classId==='mage'?0xbfa7f6:0xd6bc7b;
        for(let i=0;i<3;i++){
          const a=frame.time*(p.classId==='mage'?5:-4)+i*tau/3;
          this.ink.lineStyle(1.4,c,.42+.43*q).beginPath().arc(hand.x,hand.y,r+i*.8,a,a+.82+q*.68).strokePath();
        }
      }
    }
    for(let i=this.arcs.length-1;i>=0;i--){
      const a=this.arcs[i];a.age+=dt;if(a.age>=a.life){this.arcs.splice(i,1);continue;}
      const dx=a.to.x-a.from.x,dy=a.to.y-a.from.y,len=Math.hypot(dx,dy)||1,pts:Pt[]=[];
      for(let j=0;j<=8;j++){const t=j/8,noise=Math.sin((a.seed+j)*13.37+Math.floor(a.age*23))*Math.sin(t*Math.PI)*13;
        pts.push({x:a.from.x+t*dx-noise*dy/len,y:a.from.y+t*dy+noise*dx/len});}
      const f=1-a.age/a.life;light(this.ink,pts,7,a.color,f*.42);light(this.ink,pts,2.3,0xf5f4ff,f);
    }
    for(let i=this.stamps.length-1;i>=0;i--){
      const s=this.stamps[i];s.age+=dt;const t=cap(s.age/s.life);
      if(t>=1){this.release(s.image);this.stamps.splice(i,1);continue;}
      const k=1+s.growth*t;s.image.setVisible(this.settings.effects).setPosition(s.x+s.dx*t,s.y+s.dy*t)
        .setDisplaySize(s.w*k,s.h*k).setRotation(s.angle+s.turn*t).setAlpha(s.alpha*(1-t*t));
    }
    this.vfxPool?.updateAndRender(visualDt,this.ground,this.trail,this.settings.effects,this.settings.reducedFlash,this.settings.damageNumbers!==false,frame.player);
    this.syncPresenceAndEmbers(frame);
    this.updateDust(frame,visualDt);
    this.updateCoins(frame,visualDt);
    if(this.settings.effects&&!frame.player.dead){
      const px=frame.player.x,py=frame.player.y;
      if(frame.chainWindow&&frame.chainWindow.remaining>0&&!isSignatureArt(frame.chainWindow.skillId)){
        const frac=cap(frame.chainWindow.remaining/.48);
        this.ground.lineStyle(3.2,0xfbbf24,.88).beginPath().arc(px,py+2,44,-Math.PI*.5,-Math.PI*.5+tau*frac).strokePath();
      }
      // On-ground loot drop pillars (DNF-style golden/pink beams with gentle magnet pull toward player).
      for(let i=this.lootBeams.length-1;i>=0;i--){
        const b=this.lootBeams[i];b.age+=dt;
        const dist=Math.hypot(px-b.x,py-b.y);
        if(!b.collected&&b.age>(b.rarity==='rare'?.55:1.06)&&dist<115)b.collected=true;
        if(b.collected){
          const step=Math.min(1,dt*10);
          b.x+=(px-b.x)*step;b.y+=(py-28-b.y)*step;
          if(Math.hypot(px-b.x,py-28-b.y)<18)b.age=b.life;
        }
        if(b.age>=b.life){b.text?.destroy();this.lootBeams.splice(i,1);continue;}
        const fade=b.collected?1:b.age<.16?b.age/.16:b.age>b.life-.6?(b.life-b.age)/.6:1;
        const shimmer=.8+.2*Math.sin(frame.time*9+i);
        const a=fade*shimmer*(this.settings.reducedFlash?.55:.92);
        const bw=b.collected?b.width*.45:b.width;
        const bh=b.collected?48:b.height;
        // Feather both sides and taper the crest. The brightest point stays on the drop.
        for(let k=0;k<7;k++){
          const r=bw*(1.45-k*.21),h=bh*(.70+k*.05);
          this.trail.fillStyle(k<5?b.color:b.secondary,a*(.055+.028*k))
            .fillTriangle(b.x-r,b.y,b.x+r,b.y,b.x,b.y-h);
        }
        for(let k=0;k<10&&!b.collected;k++){
          const u=(k*.618+b.age*.69)%1,x=b.x+Math.sin(k*19+u)*bw*1.23,y=b.y-bh*u*.88;
          this.trail.fillStyle(b.secondary,a*(1-u)).fillEllipse(x,y,2,5);
        }
        this.ground.lineStyle(2,b.secondary,a*.8).strokeEllipse(b.x,b.y+2,bw*2.6,bw*.85);
        this.ground.fillStyle(b.color,a*.24).fillEllipse(b.x,b.y+2,bw*2.1,bw*.68);
        if(b.text){
          const nearHero=Math.abs(b.x-px)<120&&Math.abs(b.y-py)<135;
          b.text.setPosition(b.x,b.y-(nearHero?163:114)-Math.sin(frame.time*4+i)*4).setAlpha(Math.min(1,fade*1.1));
        }
      }
    }
    const overlay=this.impactOverlay;
    const flash=this.screenImpact;
    const frameFx=this.impactFrame;
    if(overlay&&(overlay.visible||flash||frameFx))overlay.clear();
    if(flash||frameFx){
      if(flash&&flash.age>=flash.life)this.screenImpact=undefined;
      if(frameFx&&frameFx.age>=frameFx.life)this.impactFrame=undefined;
      const drawFlash=!!this.screenImpact&&(this.screenImpact.edge||!this.settings.reducedFlash);
      const drawFrame=!!this.impactFrame&&this.settings.effects&&!this.settings.reducedFlash;
      if(drawFlash||drawFrame){
        const layer=overlay??(this.impactOverlay=this.scene.add.graphics().setName('impact:screen').setScrollFactor(0).setDepth(4190));
        if(drawFrame){
          const f=this.impactFrame!;
          if(f.age<.024){
            // Keep the impact frame outside the actors. Feather the rim in
            // nested strokes and taper both ends of each peripheral glint.
            for(let i=0;i<8;i++){
              const inset=i*14-12;
              layer.lineStyle(15,0x0b0714,.48*(1-i/8)**1.5)
                .strokeRect(inset,inset,1280-2*inset,720-2*inset);
              const ang=i*tau/8+f.dir*.21,cs=Math.cos(ang),sn=Math.sin(ang);
              const r0=318+(i%3)*48,r1=r0+198,mid=r0+127;
              const x=f.cx+cs*mid,y=f.cy+sn*mid,nx=-sn*4,ny=cs*4;
              layer.fillStyle(i%2===0?0xffffff:f.tint,.48)
                .fillTriangle(f.cx+cs*r0,f.cy+sn*r0,x+nx,y+ny,x-nx,y-ny)
                .fillTriangle(f.cx+cs*r1,f.cy+sn*r1,x+nx,y+ny,x-nx,y-ny);
            }
          }else if(!this.screenImpact?.awakening){
            layer.fillStyle(f.tint,.19).fillRect(-18,-18,1316,756);
          }
        }
        if(drawFlash){
          const f=this.screenImpact!;
          const a=(1-f.age/f.life)*f.opacity;
          if(f.edge){
            for(let i=0;i<6;i++)layer.lineStyle(8,0xab302e,a*(1-i/6)*.72).strokeRect(i*8,i*7,1280-i*16,720-i*14);
          }else if(f.awakening)awakeningFlash(layer,a);
          else layer.fillStyle(0xfff4e5,a).fillRect(-18,-18,1316,756);
        }
      }
      if(this.screenImpact)this.screenImpact.age+=visualDt;
      if(this.impactFrame)this.impactFrame.age+=visualDt;
    }
    if(visualDt>0)this.emit?.preUpdate(frame.time*1000,visualDt*1000);
    syncGraphicsVisible(this.ground);syncGraphicsVisible(this.ink);syncGraphicsVisible(this.trail);syncGraphicsVisible(this.warning);
    if(overlay){const show=!!this.screenImpact||!!this.impactFrame;if(overlay.visible!==show)overlay.setVisible(show);}
  }
  private placeAuraRing(index:number,x:number,y:number,w:number,h:number,tint:number,alpha:number):number{
    if(!this.scene.add?.image||!this.scene.textures?.exists?.(SOFT_RING_TEX))return index;
    let im=this.auraRings[index];
    if(!im){
      im=this.scene.add.image(0,0,SOFT_RING_TEX).setDepth(752).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
      this.auraRings[index]=im;
    }
    im.setPosition(x,y).setDisplaySize(w,h).setTint(tint).setAlpha(alpha);
    if(!im.visible)im.setVisible(true);
    return index+1;
  }
  private syncPresenceAndEmbers(frame:CombatSnapshot):void{
    let used=0;
    const on=this.settings.effects;
    if(on&&!frame.player.dead){
      const px=frame.player.x,py=frame.player.y,pulse=.5+.5*Math.sin(frame.time*5.2);
      const glow=frame.player.statuses.weaponGlow||0;
      const pCol=glow>=10?0xfb7185:glow>=7?0xfbbf24:0x7dd3fc;
      // Soft glowing foot halo anchors the player clearly against crowded enemies without debug-wireframe ellipses.
      used=this.placeAuraRing(used,px,py+2,88,28,pCol,.40+.18*pulse);
      if(glow>=7&&!this.settings.reducedFlash){
        used=this.placeAuraRing(used,px,py+2,114,36,glow>=10?0xf43f5e:0xf59e0b,.46+.24*pulse);
      }
      if(!this.town){
        for(let i=0;i<frame.enemies.length;i++){
          const foe=frame.enemies[i];
          if(foe.dead||(foe.statuses.entering||0)>0)continue;
          if(foe.boss){
            const p2=foe.phase>1,col=foe.statuses.bossCollapse>0?0xfde047:p2?0xf43f5e:0xf59e0b;
            used=this.placeAuraRing(used,foe.x,foe.y+4,196,60,col,.42+.22*pulse);
            if(foe.statuses.bossCollapse>0)used=this.placeAuraRing(used,foe.x,foe.y+4,232,74,0xffffff,.50+.28*pulse);
          }else if(foe.elite||foe.tier==='elite'){
            used=this.placeAuraRing(used,foe.x,foe.y+3,108,34,0xfbbf24,.36+.18*pulse);
          }
        }
      }
    }
    for(let i=used;i<this.auraRings.length;i++){
      if(this.auraRings[i].visible)this.auraRings[i].setVisible(false);
    }
    const glowDots=this.weaponGlowDots;
    if(glowDots.length){
      const glow=on&&!frame.player.dead?(frame.player.statuses.weaponGlow||0):0;
      if(glow>=4){
        const hand=actorHand(this.scene,'player');
        const depth=1000+frame.player.y+4;
        const soft=this.settings.reducedFlash?.62:1;
        for(let i=0;i<glowDots.length;i++){
          const t=.28+i*.34;
          const gx=hand?hand.x+(hand.tipX-hand.x)*t:frame.player.x+frame.player.dir*(16+i*8);
          const gy=hand?hand.y+(hand.tipY-hand.y)*t:frame.player.y-frame.player.z-56-i*6;
          const col=glow>=12?(i%2===0?0xe879f9:0xfde047):glow>=10?0xf43f5e:glow>=7?0xfbbf24:0x93c5fd;
          const baseSz=glow>=12?26:glow>=10?22:glow>=7?19:16;
          const sz=baseSz+i*5+Math.sin(frame.time*7.5+i*1.9)*3;
          const a=(.56+.28*Math.sin(frame.time*9+i*1.6))*soft;
          const im=glowDots[i];
          im.setPosition(gx,gy).setDepth(depth).setDisplaySize(sz,sz).setTint(col).setAlpha(a);
          if(!im.visible)im.setVisible(true);
        }
      }else{
        for(let i=0;i<glowDots.length;i++)if(glowDots[i].visible)glowDots[i].setVisible(false);
      }
    }
    const count=this.embers.length;
    if(!count)return;
    const region=this.resolveBiomeRegion();
    const profile=biomeClimateProfile(region);
    updateBiomeParticles(this.embers,profile,frame.time,frame.width||1280,on,!!this.settings.reducedFlash,this.mistBand);
  }
  setRegion(region:string):void{
    this.region=region;
  }
  private resolveBiomeRegion():string{
    if(this.region)return this.region;
    const reg=typeof this.scene.registry?.get==='function'?this.scene.registry.get('ash:biomeRegion'):undefined;
    return typeof reg==='string'&&reg?reg:'sanctuary';
  }
  private updateDust(frame:CombatSnapshot,dt:number):void{
    if(!this.dusts.length)return;
    const on=this.settings.effects;
    if(on&&!frame.player.dead&&frame.player.pose==='run'&&frame.player.z<=1){
      this.runDustCd-=dt;
      if(this.runDustCd<=0){
        this.runDustCd=.18;
        this.spawnDust(frame.player.x-frame.player.dir*10,frame.player.y+2,1,-frame.player.dir,.72);
      }
    }else if(this.runDustCd>0)this.runDustCd=Math.max(0,this.runDustCd-dt);
    for(let i=0;i<this.dusts.length;i++){
      const d=this.dusts[i];
      if(!d.active)continue;
      d.age+=dt;
      if(d.age>=d.life||!on){d.active=false;d.im.setVisible(false);continue;}
      const t=d.age/d.life,sz=d.startSize+(d.endSize-d.startSize)*(1-(1-t)*(1-t));
      d.x+=d.vx*dt;d.y+=d.vy*dt;d.vx*=Math.max(0,1-dt*5.5);d.vy*=Math.max(0,1-dt*3.5);
      d.im.setPosition(d.x,d.y).setDisplaySize(sz,sz*.72).setAlpha(d.alpha*(1-t)*(1-t));
    }
  }
  private updateCoins(frame:CombatSnapshot,dt:number):void{
    if(!this.coins.length)return;
    const on=this.settings.effects,px=frame.player.x,py=frame.player.y,alive=!frame.player.dead;
    const maxW=frame.width||1280;
    for(let i=0;i<this.coins.length;i++){
      const c=this.coins[i];
      if(!c.active)continue;
      c.age+=dt;
      if(!on||c.age>3.2){c.active=false;c.im.setVisible(false);c.sh.setVisible(false);continue;}
      const dx=px-c.x,dy=py-42-(c.y-c.z),dist=Math.hypot(dx,dy);
      if(alive&&!c.magnet&&((c.age>.52&&dist<480)||c.age>1.6))c.magnet=true;
      if(c.magnet&&alive){
        const pull=Math.min(1,dt*11.5);
        c.x+=(px-c.x)*pull;
        c.y+=(py-c.y)*pull;
        c.z+=(42-c.z)*pull;
        if(Math.hypot(px-c.x,py-42-(c.y-c.z))<28){
          c.active=false;c.im.setVisible(false);c.sh.setVisible(false);
          this.onCoinPickup?.();
          continue;
        }
      }else{
        c.vz-=980*dt;
        c.x=cap(c.x+c.vx*dt,28,maxW-28);
        c.y=cap(c.y+c.vy*dt,310,610);
        c.z+=c.vz*dt;
        if(c.z<=0){
          c.z=0;
          if(c.bounces<2&&Math.abs(c.vz)>65){c.vz=Math.abs(c.vz)*.52;c.vx*=.68;c.vy*=.68;c.bounces++;}
          else{c.vz=0;c.vx*=Math.max(0,1-dt*9);c.vy*=Math.max(0,1-dt*9);}
        }
      }
      const spin=Math.max(.18,Math.abs(Math.cos(c.age*11+c.seed)));
      c.im.setPosition(c.x,c.y-c.z).setScale(spin*.9,.9);
      const shScale=cap(1-c.z/260,.32,1);
      c.sh.setPosition(c.x,c.y+2).setDisplaySize(14*shScale,6*shScale).setAlpha(.42*shScale);
    }
  }
  destroy():void{
    this.aftermath?.destroy();this.etching?.destroy();
    for(const {edge,grain} of this.returnBodies?.values()??[]){edge.destroy();grain.destroy();}this.returnBodies?.clear();
    this.starterSword?.clear();this.starterMage?.clear();this.depthDash?.clear();this.swordBrake?.clear();this.swordSole=undefined;this.frostSole=undefined;this.hostileContacts=undefined;this.steelContacts=undefined;this.starterContacts=undefined;this.mirrorCaughtAt=undefined;this.firstGuard=undefined;this.herlPulse=undefined;this.quietStep=undefined;this.crossInk=undefined;
    for(const im of this.arrivals)im.destroy();
    for(const item of this.shots.values())item.im.destroy();for(const items of this.fields.values())for(const im of items)im.destroy();
    for(const s of this.stamps)s.image.destroy();for(const im of this.free)im.destroy();
    for(const b of this.lootBeams)b.text?.destroy();this.lootBeams.length=0;
    this.shots.clear();this.fields.clear();this.bodyInk?.clear();this.strikes?.clear();this.trapBursts.length=0;this.iceBreaks=undefined;this.resonanceImpacts=undefined;this.cleanEvade=undefined;this.arrowClash=undefined;this.bladeHistory=undefined;this.free=[];this.stamps=[];this.arcs=[];this.latest=undefined;
    if(this.quad){
      // Phaser 4.2 releases the Shader object and keeps this per-quad vertex
      // buffer and VAOs in renderer registries. The compiled program is shared.
      const renderer=this.scene.sys.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
      for(const program of Object.values(this.quad.programManager.programs)){
        const vao=program.vao as Phaser.Renderer.WebGL.Wrappers.WebGLVAOWrapper;
        if(renderer.glVAOWrappers.includes(vao)){Phaser.Utils.Array.Remove(renderer.glVAOWrappers,vao);vao.destroy();}
      }
      const vertex=this.quad.vertexBufferLayout.buffer;
      if(renderer.glBufferWrappers.includes(vertex))renderer.deleteBuffer(vertex);
      this.quad=undefined;
    }
    this.vfxPool?.destroy();this.paintedEffects?.destroy();this.skillSpectacle?.destroy();this.flightWake?.destroy();this.impactOverlay?.destroy();
    this.forecast?.destroy();this.ground.destroy();this.ink.destroy();this.warning.destroy();this.trail.destroy();this.emit?.destroy();this.beam?.destroy();
    for(let i=0;i<this.embers.length;i++)this.embers[i].destroy();this.embers.length=0;
    this.mistBand?.destroy();this.mistBand=undefined;
    for(let i=0;i<this.auraRings.length;i++)this.auraRings[i].destroy();this.auraRings.length=0;
    for(let i=0;i<this.weaponGlowDots.length;i++)this.weaponGlowDots[i].destroy();this.weaponGlowDots.length=0;
    for(let i=0;i<this.dusts.length;i++)this.dusts[i].im.destroy();this.dusts.length=0;
    for(let i=0;i<this.coins.length;i++){this.coins[i].im.destroy();this.coins[i].sh.destroy();}this.coins.length=0;
  }
}
