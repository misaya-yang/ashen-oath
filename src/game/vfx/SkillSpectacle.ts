import type Phaser from 'phaser';
import {secondAwakeningFamily} from '../../data/advancedArts';
import {lessonSource} from '../../data/lessons';
import {apparitions,apparitionsKey,finalFigures,skillProfile,type Apparition,type Signature} from './skillChoreography';
import type {ActorViewState, CombatEvent, Direction, VisualSettings} from '../../shared/types';

import {castInk,fieldInk,volleyInk,type RoleInk} from './roleInk';

export const SKILL_SPECTACLE='vault:crescendo';
const PAINT={arc:0,phoenix:1,shadowCut:2,ice:3,lightning:4,stars:5,shield:6,
  rupture:7,verdict:8,tide:9,wraith:10,meteor:11} as const;
type Cel=keyof typeof PAINT | Apparition;
type Brush=Cel|RoleInk;
const isApparition=(cel:Cel):cel is Apparition=>Object.hasOwn(apparitions,cel);
const backup:Record<Apparition,keyof typeof PAINT>={
  wings:'verdict',raven:'wraith',glacier:'ice',citadel:'shield',volcano:'rupture',dragon:'tide',
};
type Choreography='rise'|'cut'|'rush'|'muzzle';
type Cue=readonly [Cel, Choreography, number];

// Cast accents establish the weapon or element at its source. Ground spells
// get their main image from the later zone receipt, at the actual effect center.
const strikes:Readonly<Record<string,Cue>>={
  air_3:['rupture','cut',149],sword_heavy:['arc','cut',185],
  ashen_step:['tide','rush',166],grave_dive:['rupture','cut',191],root_shatter:['rupture','cut',184],
  silent_wheel:['tide','cut',186],sun_fall:['verdict','rise',214],sword_comet:['arc','cut',170],
  aux_heel_quake:['rupture','cut',192],paladin_charge:['phoenix','rush',176],
  assassin_flurry:['shadowCut','rush',147],
  guardian_ram:['shield','rush',159],
  priest_shoulder:['phoenix','rush',150],
  elementalist_normal_4:['stars','muzzle',132],
};
const fields:Readonly<Record<string,Cel>>={
  paladin_blessing:'verdict',priest_banner:'verdict',priest_rage:'rupture',sword_altar:'verdict',
  ash_carpet:'phoenix',furnace_bloom:'meteor',stillwinter:'ice',meridian:'lightning',sun_needle:'verdict',
};
const heavyQuakes=new Set(['sword_crescent','sword_heavy']);
const blinkProfiles:Readonly<Record<string,readonly [Cel,Cel]>>={
  rime_step:['ice','glacier'],assassin_backstab:['raven','shadowCut'],elementalist_blink:['lightning','lightning'],
  storm_step:['lightning','lightning'],
};
const elementalAwakening:Readonly<Record<string,Cel>>={fire:'meteor',frost:'ice',lightning:'lightning',arcane:'stars'};
const boons:Readonly<Record<string,Cel>>={
  'boon-tide':'tide','boon-storm':'lightning','boon-cinder':'phoenix',
  'boon-rime':'ice','boon-star':'meteor','boon-ward':'shield',
};
const chainArts=new Set(['elementalist_thunder','spark_chain','ninefold_sky']);
// A lesson can change the element while keeping the same staff motion.
// Paint the actual field and projectile, without changing their owning move.
function brushFor(event:CombatEvent){
  const id=event.moveId??'',source=lessonSource(id);
  if(id==='mage_free')return id;
  if(id===source||event.actorClass!=='elementalist')return source;
  if(source==='elementalist_blink'&&(event.element==='frost'||event.element==='ice'))return 'rime_step';
  if(source==='elementalist_well'&&(event.element==='frost'||event.element==='ice'))return 'winter_well';
  if(source==='elementalist_well'&&event.element==='lightning')return 'sky_pin';
  if(source==='elementalist_well'&&event.element==='fire')return 'furnace_bloom';
  if(source==='elementalist_lance'||source==='elementalist_orb'){
    if(event.element==='fire')return 'elementalist_orb';
    if(event.element==='lightning')return 'storm_lance';
  }
  if(source==='elementalist_spike'||source==='elementalist_meteor'){
    if(event.element==='lightning')return 'sky_pin';
    if(event.element==='frost'||event.element==='ice')return 'elementalist_spike';
    if(event.element==='fire')return event.kind==='meteor'?'elementalist_meteor':'furnace_bloom';
  }
  return source;
}
const awakenings:Readonly<Record<string,readonly [Cel,Cel,Cel,Readonly<Record<string,Cel>>?]>>={
  oath_wake:['tide','arc','verdict'],falling_sun:['meteor','phoenix','rupture'],
  paladin_awakening:['verdict','arc','phoenix'],assassin_awakening:['wraith','shadowCut','wraith'],
  guardian_awakening:['shield','verdict','rupture'],priest_awakening:['rupture','meteor','phoenix'],
  elementalist_awakening:['stars','lightning','meteor',elementalAwakening],
};
const confluence=([0,1,2,3,4,5] as const).map(frame=>({texture:'vault:confluence',frame}));
const vertical:ReadonlySet<Cel>=new Set(['ice','lightning','shield','verdict','meteor']);
export const freezeBrush=PAINT.ice;
const behindActors=1330,aboveActors=1760;
const WORLD_MIN=38;
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));

interface Layer {
  readonly image:Phaser.GameObjects.Image;
  age:number;life:number;x:number;y:number;width:number;height:number;opacity:number;
  dx:number;dy:number;angle:number;turn:number;growth:number;wake:boolean;taper:boolean;
}

/** Paint from committed combat receipts. A fixed pool shares the world brushes and the current role's sheet.
 * Passing frames, pulse timing and projectile trajectories belong to combat. */
export class SkillSpectacle {
  private readonly pool:Layer[]=[];
  private cursor=0;
  private readonly illustrated:boolean;
  private readonly textures:Phaser.Textures.TextureManager;
  private openingArc:string|undefined;
  private skate?:{x:number;y:number;time:number;beat:number};

  constructor(scene:Phaser.Scene){
    this.textures=scene.textures;
    this.illustrated=scene.textures.exists(apparitionsKey);
    for(let i=0;i<40;i++){
      const image=scene.add.image(0,0,SKILL_SPECTACLE,0).setName('skill:painted-beat').setVisible(false);
      this.pool.push({image,age:0,life:0,x:0,y:0,width:0,height:0,opacity:0,dx:0,dy:0,angle:0,turn:0,growth:0,wake:false,taper:false});
    }
  }

  private loaded(mark:RoleInk|undefined):RoleInk|undefined{
    return mark&&this.textures.exists(mark.texture)?mark:undefined;
  }

  private add(cel:Brush,x:number,y:number,width:number,height:number,life:number,opacity:number,
    dir:Direction,depth=behindActors,angle=0,dx=0,dy=0,growth=.20,delay=0,turn=0,wake=false):void{
    const layer=this.pool[this.cursor];this.cursor=(this.cursor+1)%this.pool.length;
    layer.age=-delay;layer.life=life;layer.x=x;layer.y=y;layer.width=width;layer.height=height;
    layer.opacity=opacity;layer.dx=dx;layer.dy=dy;layer.angle=angle;
    layer.turn=turn;layer.growth=growth;layer.wake=wake;
    if(typeof cel!=='string'){
      layer.image.setTexture(cel.texture,cel.frame);
      // These drawings are square compositions, not stretchable particle
      // masks. Preserve the emblem and transparent edges even in a long wake.
      const ratio=clamp(width/height,.80,1.25),extent=Math.min(Math.max(width,height),Math.min(width,height)*1.55);
      layer.width=extent*Math.sqrt(ratio);layer.height=extent/Math.sqrt(ratio);
    }else if(isApparition(cel)){
      if(this.illustrated)layer.image.setTexture(apparitionsKey,apparitions[cel]);
      else layer.image.setTexture(SKILL_SPECTACLE,PAINT[backup[cel]]);
    }else layer.image.setTexture(SKILL_SPECTACLE,PAINT[cel]);
    layer.image.setDepth(depth).setFlipX(dir<0).setVisible(false);
    // Keep foreground painted layers additive & translucent so enemies stay crisp under big elemental VFX.
    if(depth>=aboveActors){
      layer.image.setBlendMode?.('ADD');
      layer.opacity=Math.min(layer.opacity,.62);
    }else if(!wake&&(cel==='phoenix'||cel==='lightning'||cel==='stars'||cel==='meteor'||cel==='verdict'||cel==='arc'||cel==='shadowCut')){
      layer.image.setBlendMode?.('ADD');
      layer.opacity=Math.min(layer.opacity,.78);
    }else{
      layer.image.setBlendMode?.('NORMAL');
    }
    layer.taper=cel==='lightning'&&height>width;
  }

  /** World-scale silhouettes sit just behind combatants. Thin moving edges
   * and contact flecks can cross in front without hiding the next windup. */
  private opening(id:string,profile:Signature,x:number,y:number,dir:Direction):void{
    const c=profile.figure,s=profile.scale??1,lead=this.loaded(castInk[id])??c;
    switch(profile.opening){
      case 'ascent':
        this.add(lead,x+dir*112,y-124,279*s,350*s,.37,.97,dir,behindActors,-dir*.48,45*dir,-60,.23,0,dir*.55);
        this.add(c,x+dir*150,y-128,183,342,.28,.58,dir,aboveActors,dir*.21,32*dir,-119,.10,.05,-dir*.25);
        break;
      case 'sweep':
        this.add(lead,x+dir*112,y-77,355*s,183*s,.33,.96,dir,behindActors,-dir*.35,dir*54,-26,.30,0,dir*.57);
        this.add(c,x+dir*113,y-59,314*s,75*s,.25,.82,dir,aboveActors,-dir*.08,dir*89,7,.34,.038);
        break;
      case 'gate':
        if(c==='citadel'){
          // Plant the shell at the caster's feet. Its forward wash belongs
          // to the carried rim, keeping the visor free of additive light.
          this.add(lead,x,y-81,252,219.6,.49,.96,dir,behindActors,0,0,6,.15);
          this.add('verdict',x+dir*51,y-15,267,67,.32,.73,dir,behindActors,0,dir*18,-4,.30,.045);
          break;
        }
        this.add(lead,x,y-153*s,420*s,366*s,.76,.94,dir,behindActors,0,0,-35,.15);
        this.add('verdict',x,y-79,320*s,180*s,.44,.61,dir,aboveActors,0,0,-18,.27,.062);
        break;
      case 'flight':
        this.add(lead,x+dir*78,y-105,306*s,185*s,.39,.90,dir,behindActors,-dir*.22,dir*154,-16,.30,0,dir*.17);
        break;
      case 'crest':
        this.add(lead,x+dir*105,y-120,358,293,.48,.94,dir,behindActors,.15*dir,dir*146,-30,.21,0,-dir*.28);
        this.add('tide',x+dir*146,y-35,413,113,.41,.76,dir,aboveActors,-dir*.07,dir*88,-6,.20,.034);
        break;
      case 'spiral':
        for(let i=0;i<2;i++){
          this.add(i===0?lead:c,x+dir*57,y-84,261,258,.34,.83,dir,behindActors,i*Math.PI,dir*62,0,.24,i*.047,dir*1.33);
        }
        break;
      case 'pounce':
        this.add(lead,x+dir*54,y-65,313,143,.29,.88,dir,behindActors,-dir*.23,dir*159,1,.38,0,dir*.25);
        break;
      case 'twin':
        this.scissor(c,x+dir*105,y,dir,178,lead);
        break;
      case 'conjure':
        this.add(lead,x+dir*52,y-113,211,240,.33,.78,dir,behindActors,-dir*.34,dir*53,-44,.23,0,dir*.25);
        break;
      case 'mantle':
        this.add(lead,x+dir*32,y-93,251,259,.55,.83,dir,behindActors,.13*dir,dir*20,-13,.27);
        this.add(c,x+dir*48,y-78,124,213,.38,.45,dir,aboveActors,.06*dir,dir*17,0,.16,.08);
        break;
      case 'shards':
        for(let i=-1;i<=1;i++){
          this.add(i===0?lead:c,x+dir*66,y-79+i*28,206,80,.26,.77,dir,behindActors,dir*(i*.32-.08),dir*84,i*41,.25,(i+1)*.029);
        }
        break;
      case 'inferno':
        this.add('volcano',x,y-105,390,257,.60,.95,dir,behindActors,0,0,-21,.15);
        this.add(c,x,y-159,397,316,.67,.82,dir,behindActors,-dir*.33,0,-100,.32,.09,dir*.31);
        break;
    }
  }

  private scissor(c:Cel,x:number,y:number,dir:Direction,r:number,lead:Brush=c):void{
    this.add(lead,x-dir*20,y-95,r*2.16,r*.68,.33,.99,dir,aboveActors,-.63*dir,dir*37,-21,.16);
    this.add(c,x+dir*13,y-111,r*2.28,r*.77,.37,.92,dir,behindActors,.61*dir,-dir*27,26,.18,.048);
  }

  private terrain(event:CombatEvent,profile:Signature,x:number,y:number,dir:Direction):boolean{
    const c=profile.figure,k=event.kind,r=clamp(event.radius??160,109,k==='beam'?540:255),beat=Number(event.data?.beat??1);
    const flood=event.phase==='burst',side:Direction=beat%2===0?(dir>0?-1:1):dir;
    const ink=this.loaded(fieldInk[brushFor(event)]);
    switch(profile.arrival){
      case 'glacier':{
        // Grow from the floor. Fronts are scheduled by combat, not by a
        // second timer in the renderer. A cancelled front leaves no image.
        const curl=Math.sin(x*.062+y*.047),width=r*(1.64+curl*.22),height=r*(1.04+curl*.19);
        // Different births along the same front. A low crest rolls back
        // while the ice breaks and lifts; no row of repeated opaque towers.
        this.add('tide',x-dir*r*.16,y-height*.28,width*1.21,height,.36,.67,dir,behindActors,
          .12*curl,dir*35,-18,.13,0,-dir*.19);
        this.add(ink??'ice',x+dir*r*.12,y-height*.43,width*.91,height*1.27,.43,.72,dir,behindActors,
          .16*curl,dir*14,-height*.19,.24,.032);
        this.add('ice',x-dir*17,y-23,1.7*r,89,.31,.49,dir,aboveActors,.035*dir,dir*23,-15,.16,.021);
        return true;
      }
      case 'fault':
        this.add(ink??'rupture',x,y-48,2.18*r,r*.94,.43,.96,dir,behindActors,.05*dir,dir*27,-27,.18);
        this.add('shield',x,y-82,r*1.36,r*1.45,.34,.72,dir,behindActors,dir*.23,dir*28,-73,.16,.032);
        return true;
      case 'volcano':
        this.add(ink??'volcano',x,y-75,r*2.09,r*1.59,.48,.97,dir,behindActors,dir*.08,dir*9,-46,.21);
        this.add('rupture',x,y-17,r*2.25,r*.59,.35,.78,dir,aboveActors,0,dir*19,-4,.19,.035);
        return true;
      case 'sunwheel':
      case 'talons':
      case 'maelstrom':
      case 'tide':
      case 'wildfire':{
        const final=k==='burst',dark=profile.arrival==='maelstrom',claw=profile.arrival==='talons';
        if(final&&claw&&event.moveId==='assassin_backstab'){
          // The raven has already marked the take-off. The return cut
          // belongs to the struck target, leaving the landing side clear.
          this.scissor(c,x,y,dir,r*1.16);
        }else if(final&&claw){
          this.scissor(c,x,y,dir,r*1.14);
          this.add('raven',x-dir*22,y-118,r*1.8,r*1.5,.43,.91,dir,behindActors,-.26*dir,dir*72,-82,.14);
        }else if(final&&dark){
          this.add(ink??'stars',x,y-114,r*2.33,r*1.77,.52,.98,dir,behindActors,0,0,-52,.18,0,1.1);
          this.add('lightning',x,y-163,r*1.12,403,.37,.89,dir,aboveActors,0,0,-9,.23,.028);
        }else if(final){
          this.add('wings',x,y-147,r*2.02,r*1.64,.54,.94,dir,behindActors,0,0,-51,.2);
        }else{
          const wide=r*(dark?2.27:2.02),height=r*(dark?1.26:.75);
          this.add(ink??c,x,y-height*.39,wide,height,dark?.41:.31,.85,side,behindActors,
            dark?beat*.86:side*.22,0,-15,dark?-.37:.09,0,dark?.98:side*.56);
          this.add(dark?'stars':c,x+side*r*.47,y-65,r*1.18,r*.53,.29,.66,side,aboveActors,
            side*-.28,-side*r*.42,18,-.19,.025,side*.68);
        }
        return true;
      }
      case 'fall':
        this.add(ink??c,x,y-142,r*1.82,r*1.76,.40,.92,side,behindActors,-side*.17,side*21,66,.17);
        this.add('rupture',x,y-23,r*2.28,r*.87,.34,.78,side,aboveActors,0,0,-6,.22,.05);
        return true;
      case 'thunderhead':
        if(k==='chain')return false;
        for(let i=-1;i<=1;i++){
          this.add('lightning',x+i*r*.55,y-193,i===0?252:164,i===0?464:378,.39,i===0?.99:.71,dir,behindActors,
            i*.16,0,-12,.1,Math.abs(i)*.04);
        }
        return true;
      case 'column':
        this.add(ink??'wings',x,y-128,r*2.11,r*1.97,.49,.95,dir,behindActors,0,0,-46,.16);
        this.add('verdict',x,y-140,r*1.7,366,.33,.79,dir,aboveActors,dir*.08,0,-42,.14,.037);
        return true;
      case 'aegis':
        if(k==='ward')return false;
        this.add(ink??'citadel',x,y-103,r*1.99,r*1.61,.51,.93,dir,behindActors,0,0,-50,.18);
        this.add('shield',x,y-67,r*1.7,r*.83,.29,.67,dir,aboveActors,0,dir*23,5,.31);
        return true;
      case 'ember':
        if(k==='slash-wake'){
          if(flood)this.add('phoenix',x+dir*r*.52,y-93,r*1.41,r*.98,.47,.92,dir,behindActors,-dir*.19,dir*55,-56,.28);
          return true;
        }
        if(flood)this.fireballBurst(x,y,r*(profile.scale??1),dir);
        else this.add('volcano',x,y-r*.47,r*2.17,r*1.49,.49,.96,dir,behindActors,0,0,-47,.16);
        return true;
      case 'raven':
        this.add('raven',x,y-101,335,305,.44,.99,dir,behindActors,-dir*.57,dir*69,-92,.27,0,dir*.36);
        this.add('shadowCut',x,y-88,221,276,.29,.78,dir,aboveActors,-dir*.47,dir*37,-46,.2);
        return true;
      case 'twin':
        this.add(ink??'arc',x+dir*r*.48,y-80,r*1.09,131,.35,.93,dir,aboveActors,dir*.09,dir*25,0,.11);
        this.add('verdict',x+dir*r*.63,y-113,248,312,.32,.84,dir,behindActors,dir*.14,0,-27,.15);
        return true;
      case 'banner':
        if(k!=='ring')return false;
        this.add(ink??'phoenix',x,y-96,r*2.19,r*1.51,.61,.87,dir,behindActors,-dir*.19,0,-76,.21);
        return true;
      case 'frost':
        if(k!=='frost-step-wake')return false;
        this.add('ice',x,y-84,r*1.98,r*1.69,.44,.89,dir,behindActors,0,0,-16,.17);
        return true;
      default:return false;
    }
  }

  private melee(cue:Cue,x:number,y:number,dir:Direction):void{
    const [cel,mode,r]=cue;
    if(mode==='rise'){
      this.add(cel,x+dir*r*.54,y-82,r*1.28,r*1.52,.22,.94,dir,aboveActors,-.12*dir,dir*14,-25,.09);
      this.add(cel,x+dir*r*.58,y-105,r*.75,r*1.30,.27,.29,dir,behindActors,-.18*dir,dir*16,-43,.27,.040);
    }else if(mode==='rush'){
      this.add(cel,x+dir*r*.51,y-53,r*1.53,r*.57,.22,.76,dir,aboveActors,-.06*dir,dir*r*.46,0,.16);
      this.add(cel,x-dir*r*.29,y-42,r*1.08,r*.43,.28,.39,dir,behindActors,0,-dir*19,7,.23,.025);
    }else if(mode==='muzzle'){
      this.add(cel,x+dir*44,y-57,r*.77,r*.57,.23,.72,dir,aboveActors,-.31*dir,dir*27,-10,.17);
    }else{
      this.add(cel,x+dir*r*.51,y-58,r*1.30,r*.74,.24,.87,dir,aboveActors,-.27*dir,dir*28,-9,.12);
      this.add(cel,x+dir*r*.63,y-34,r*1.46,r*.51,.31,.44,dir,behindActors,.16*dir,dir*35,0,.19,.056);
    }
  }

  private field(event:CombatEvent,cel:Cel,x:number,y:number,dir:Direction):void{
    // Limit radius for extremely long beams. Their existing directional
    // renderer owns the line, with this smaller element flare at its source.
    const r=clamp(event.radius??97,46,event.kind==='beam'?96:188);
    const beat=Number(event.data?.beat??1),side:Direction=beat%2?dir:dir===1?-1:1;
    const tall=vertical.has(cel),isWell=cel==='stars',h=tall?r*1.27:r*(isWell?1.09:.59);
    const skipAfterimage=beat>1&&beat%2===0;
    this.add(cel,x,y-h*(tall?.45:isWell?.16:.36),r*(tall?1.36:1.94),h,tall?.35:.30,.86,side,
      behindActors,tall?side*.07:side*.14,0,tall?-16:0,isWell?-.15:.27,0,isWell?.39:0);
    if(!skipAfterimage)this.add(cel,x+side*r*.27,y-r*.52,r*.88,r*(tall?.78:.44),.26,.47,dir,
      aboveActors,tall?side*.1:side*.28,side*r*.22,-24,.24,.075);
  }

  private fireballBurst(x:number,y:number,r:number,dir:Direction):void{
    // The flash anchors the impact. One uncut silhouette unfurls higher
    // and leaves the actors and their attack cues in front of the flame.
    const w=r*3.46,h=r*2.32;
    this.add('meteor',x,y-14,r*1.28,r,.25,.71,dir,behindActors,-.17*dir,0,5,.34);
    this.add('phoenix',x+dir*r*.10,y-h*.29,w,h,.44,.91,dir,behindActors,-.25*dir,dir*37,-55,.26,.022,-dir*.12);
  }

  private quakeBurst(x:number,y:number,r:number,dir:Direction):void{
    this.add('rupture',x,y-r*.54,r*1.93,r*1.42,.39,.91,dir,behindActors,0,0,-11,.12);
    for(const face of [-1,1] as const){
      this.add('rupture',x+face*r*.70,y-r*.24,r*1.42,r*.81,.38,.73,face,behindActors,face*.095,
        face*r*.17,-8,.27,.028);
    }
    this.add('rupture',x,y-r*.09,r*2.14,r*.27,.31,.38,dir,aboveActors,0,0,3,.31,.056);
  }

  private awakening(event:CombatEvent,x:number,y:number,dir:Direction,width:number):boolean{
    const second=secondAwakeningFamily[event.moveId??''];
    const family=second??event.moveId??'';
    const colors=awakenings[family];
    if(!colors)return false;
    const [primary,secondary,last,elements]=colors;
    const f=event.phase;
    if(f==='formation'){
      // Concentrate the rising light behind the wielder. The weapon sockets
      // carry the foreground charge as the pose advances.
      this.add(secondary,x,y-58,243,139,.47,.60,dir,behindActors,-.14*dir,dir*14,-54,.31,0,.22*dir,true);
      return true;
    }
    if(f!=='volley'&&f!=='finisher')return false;
    const final=f==='finisher',beat=Number(event.data?.beat??0);
    const at=(nx:number)=>clamp(nx,WORLD_MIN,width-WORLD_MIN);
    const cast=family==='falling_sun'||family==='elementalist_awakening';
    const secondScale=second?1.15:1;
    if(!final){
      const stroke=volleyInk(family,beat,event.element);
      if(stroke&&this.loaded(stroke.cell)){
        // Sweep the trailing energy through the contact point. The
        // foreground weapon arc comes from the live pose, never this raster.
        const g=stroke.gesture,size=g.size*(cast?1.08:1.02)*secondScale;
        this.add(stroke.cell,at(x),y-g.height*.93,size,size,.31,cast?.88:.81,dir,
          behindActors,g.angle*dir,g.advance*dir*.91,g.lift,.19,0,g.turn*dir,true);
      }else{
        const cel=elements?.[event.element??'']??(beat%2===0?primary:secondary);
        const size=(cast?313:268)*secondScale;
        this.add(cel,at(x),y-82,size,vertical.has(cel)?305:155,.305,cast?.82:.72,dir,
          behindActors,-.19*dir,dir*29,-19,.20,0,.10,true);
      }
      return true;
    }
    // One delayed silhouette, above and behind the point of impact.
    // A second awakening adds a rising wash across the receding floor.
    const image=finalFigures[family],size=clamp((event.radius??340)*1.46,339,594)*secondScale;
    if(image)this.add(image,at(x),y-173,size,size*.69,.56,.65,dir,behindActors,
      0,dir*19,-64,.22,.07,0,true);
    this.add(last,at(x),y-39,size*.94,second?186:147,.38,second?.71:.61,dir,behindActors,
      -.09*dir,dir*13,-45,.22,.02,0,true);
    return true;
  }

  // The core line is drawn every tick by spellLineInk. These larger,
  // short-lived strokes sit behind the actors and break up the silhouette.
  private lineBrush(e:CombatEvent,x:number,y:number,d:Direction){
    const dx=(e.targetX??x)-x,dy=(e.targetY??y)-y;
    const span=Math.hypot(dx,dy),angle=Math.atan2(dy*d,Math.abs(dx));
    if(e.kind==='fire-seam'){
      // A single crest moves with the player-selected lane. It dissolves
      // before the frost rolls back from the far end of the groove.
      this.add('phoenix',x+dx*.03,y-52,245,135,.35,.91,d,behindActors,angle+.11*d,
        dx*.88,dy*.88-13,.26,0,-.19*d);
      for(let i=0;i<3;i++){
        const q=.19+.34*i;
        this.add('rupture',x+dx*q,y+dy*q-15,Math.min(239,span*.55),i===1?72:53,.29,.66,
          d,behindActors,angle,15*d,-10,.14,q*.27);
      }
      return true;
    }
    if(e.kind==='ice-ridge'||e.kind==='frost-gate'){
      const gate=e.kind==='frost-gate';
      const n=gate?2:span>260?3:1;
      for(let i=0;i<n;i++){
        const u=(i+.51)/n,q=gate?u:1-u;
        const h=gate?104+i*22:i===1?144:104;
        this.add('ice',x+dx*q,y+dy*q-h*.34,gate?98:176,h,gate?.44:.27,.75,i%2?-1:1,behindActors,
          (.1-i*.12)*d,gate?0:-d*16,-11,.23,u*(gate?.16:.12));
      }
      return true;
    }
    if(e.kind==='sky-split'){
      for(let i=0;i<3;i++){
        const q=(i+.61)/3.1,h=i===1?351:239+i*28;
        this.add('lightning',x+dx*q,y+dy*q-h*.49,189+i*14,h,.32,.92,i===1?-1:1,
          behindActors,0,0,0,.04,.08+i*.009);
      }
      return true;
    }
    return false;
  }

  private partnerBrush(id:string,x:number,y:number,d:Direction,finish:boolean){
    const scale=finish?.61:1,life=finish?.24:.42;
    switch(id){
      case 'assist-swordsman':
        this.add('tide',x+d*77*scale,y-42,306*scale,115*scale,life,.94,d,behindActors,-d*.31,-d*113*scale,-24,.19);
        break;
      case 'assist-assassin':
        this.scissor('shadowCut',x,y,d,188*scale);
        break;
      case 'assist-guardian':
        this.add('shield',x,y-85*scale,194*scale,192*scale,life,.84,d,behindActors,0,0,12,.14);
        break;
      case 'assist-paladin':
        this.add('verdict',x,y-145*scale,221*scale,325*scale,life,.85,d,behindActors,.13*d,0,22,.12);
        break;
      case 'assist-priest':
        for(const side of [-1,1])this.add('arc',x+side*113*scale,y-43,187*scale,132*scale,life,.84,side<0?1:-1,
          behindActors,side*.4,-side*96*scale,-11,.04,0,-side*.45);
        break;
      case 'assist-mage':
        this.add('stars',x,y-71*scale,233*scale,194*scale,life,.84,d,behindActors,0,0,-13,-.26,0,1.2);
        break;
      case 'assist-elementalist':
        this.add('ice',x,y-59*scale,211*scale,168*scale,life,.76,d,behindActors,-.13*d,0,-15,.22);
        break;
    }
  }

  consume(event:CombatEvent,arenaWidth:number,settings:VisualSettings):boolean{
    if(!settings.effects||event.actorId!=='player'||event.x===undefined||event.y===undefined)return false;
    const x=event.x, ground=event.y, y=ground-(event.z??0),dir=event.dir??1,id=brushFor(event);
    if(event.type==='zone'){
      if(event.phase==='burst'&&id.startsWith('assist-')){
        this.partnerBrush(id,x,y,dir,event.kind==='partner-coda');return true;
      }
      if(id==='mage_free'&&event.kind==='beam'){
        if(event.phase==='pulse'){
          this.add('tide',x+dir*29,y,111,62,.23,.68,dir,behindActors,-dir*.18,dir*84,0,.17);
        }
        return true;
      }
      if(event.kind==='star-mirror'){
        if(event.phase==='mark')this.add('stars',x,y,110,106,.45,.63,dir,behindActors,0,0,-2,-.47,0,.86);
        return true;
      }
      if(event.kind?.startsWith('mirror-')&&event.kind!=='mirror-thread'){
        if(event.phase==='pulse'){
          if(event.kind==='mirror-ray'){
            this.add('lightning',x,y-18,109,153,.27,.71,dir,behindActors,.21*dir,dir*18,-32,.15);
          }else if(event.kind==='mirror-snow'){
            this.add('tide',x,y-25,301,109,.45,.55,dir,behindActors,.04*dir,-dir*24,-18,.2);
          }else if(event.kind==='mirror-kiln'){
            this.add('phoenix',x-dir*34,y-43,213,135,.36,.83,dir,behindActors,-dir*.36,dir*41,-51,.27);
            this.add('rupture',x,y-22,251,127,.29,.62,dir,aboveActors,0,0,-15,.21);
          }else if(event.kind==='mirror-well'){
            this.add('stars',x,y-41,247,163,.37,.86,dir,behindActors,0,0,4,-.66,0,1.43);
          }
        }
        return true;
      }
      if(event.kind==='paired-lightning'){
        if(event.phase==='pulse')this.add('lightning',x,y-163,227,354,.33,.92,dir,behindActors,0,0,-4,.05);
        return true;
      }
      if(event.phase==='mark'&&this.lineBrush(event,x,ground,dir))return true;
      // No second, full-height pillar at the end of a spanning frost gate.
      if(event.kind==='frost-gate'||event.kind==='ice-ridge'||event.kind==='cinder-trace'||event.kind==='mirror-thread')return true;
    }
    const profile=skillProfile(id);
    if(event.type==='action'){
      if(event.kind==='signature'&&event.actorClass==='elementalist'&&event.phase==='finish'){
        if(event.element==='frost'){
          for(const k of [-1,1]){
            this.add('tide',x-dir*82,ground-37+k*46,218,139,.30,.66,dir,behindActors,
              k*.26*dir,dir*68,k*26,.12);
            this.add('ice',x-dir*31,ground-28+k*53,167,117,.36,.69,dir,behindActors,
              k*.16*dir,dir*15,-17,.12,.018);
          }
        }else if(event.element==='fire'){
          for(const side of [-1,1] as const)this.add('phoenix',x+side*51,ground-41,189,130,.29,.78,
            side,behindActors,-side*.38,side*54,-27,.19);
        }else this.add('lightning',x,y-72,153,216,.27,.86,dir,behindActors,.24*dir,0,12,.11);
        return true;
      }
      if(event.phase==='class-link'){
        this.add(this.loaded(confluence[4])??'verdict',x+dir*31,y-84,125,125,.27,.80,dir,aboveActors,0,dir*18,-23,.32);
        return true;
      }
      if(event.phase==='reprise'){
        this.add(this.loaded(confluence[3])??'arc',x-dir*66,y-99,241,241,.46,.94,dir===1?-1:1,behindActors,-.12*dir,dir*136,-23,.17);
        this.add('tide',x-dir*65,y-65,268,124,.31,.86,dir,behindActors,-.26*dir,dir*96,-22,.23);
        this.add('stars',x,y-70,163,164,.35,.73,dir,behindActors,.31*dir,0,-29,-.23,.035);
        return true;
      }
      if(event.kind==='awakening')return this.awakening(event,x,y,dir,arenaWidth);
      if(event.phase==='strike'){
        // The live chain carries the bell. A second pre-painted chain
        // would point at a different target on diagonal casts.
        if(id==='priest_hook'||id==='ember_hook'||id==='rime_bolt')return true;
        if(chainArts.has(id))this.openingArc=event.moveId;
        if(profile?.opening){this.opening(id,profile,x,y,dir);return true;}
        const cue=strikes[id];
        if(cue){this.melee(cue,x,y,dir);return true;}
      }
      if(event.phase==='volley'&&event.kind==='dash'){
        const cue=strikes[id];
        if(cue){this.melee(cue,x,y,dir);return true;}
      }
      if(event.phase==='volley'&&event.kind==='shadow-echo'){
        this.scissor('shadowCut',x+dir*62,y,dir,122);return true;
      }
      const blink=event.phase==='blink'?blinkProfiles[id]:undefined;
      if(blink){
        const [start,end]=blink,shadow=start==='raven',to=event.targetX??x,dy=event.targetY??ground;
        const face=event.dir??(Math.abs(to-x)<1?dir:to>x?1:-1);
        if(id==='elementalist_blink'&&event.element==='fire'){
          this.add('phoenix',x,y-48,152,91,.28,.78,face,behindActors,-face*.16,face*25,-13,.16);
          this.add('rupture',to,dy-25,137,91,.31,.65,face,behindActors,-face*.1,0,-14,.16);
          return true;
        }
        if(id==='rime_step'){
          // Follow the heel between both real ends. Leave the frozen actor
          // visible above the frost instead of planting a full-height wall.
          const span=Math.hypot(to-x,dy-ground);
          this.add(start,x,y-24,117,66,.24,.56,face,behindActors,0,0,-8,.17);
          if(span>32)this.add(start,(x+to)*.5,(ground+dy)*.5-25,span*1.14,48,.24,.55,face,
            behindActors,Math.atan2((dy-ground)*face,Math.abs(to-x)),0,-7,.12);
          this.add(end,to,dy-34,143,90,.29,.65,face,behindActors,-.07*face,face*8,-8,.11);
          return true;
        }
        this.add(start,x,y-90,shadow?143:224,shadow?163:247,shadow?.22:.37,shadow?.68:.83,face,behindActors,0,0,-27,.21);
        const span=Math.hypot(to-x,dy-ground);
        if(span>32)this.add(shadow?'shadowCut':start,(x+to)*.5,(ground+dy)*.5-53,span*1.25,98,.30,.72,face,
          behindActors,Math.atan2((dy-ground)*face,Math.abs(to-x)),0,-16,.13);
        this.add(end,to,dy-(shadow?66:110),shadow?172:266,shadow?81:305,shadow?.19:.42,shadow?.68:.95,face,
          behindActors,-.13*face,face*12,-21,.18,.018);
        return true;
      }
    }
    if(event.type==='zone'&&event.phase==='pulse'&&event.kind?.startsWith('boon-link-')){
      const soft=settings.reducedFlash?.64:1;
      if(event.element==='lightning'){
        this.add(this.loaded(confluence[0])??'lightning',x,y-149,298,298,.43,.93*soft,dir,behindActors,0,0,52,.11);
        this.add('lightning',x,y-138,106,354,.23,.78*soft,dir,aboveActors,-.09*dir,0,28,.14,.04);
      }else if(event.element==='frost'){
        this.add(this.loaded(confluence[1])??'glacier',x-dir*79,y-102,270,247,.44,.96*soft,dir,behindActors,-.18*dir,dir*149,32,.16);
        this.add('ice',x,y-30,276,115,.35,.79*soft,dir,aboveActors,0,0,-42,.16,.07);
      }else{
        this.add(this.loaded(confluence[2])??'phoenix',x-dir*72,y-102,220,213,.36,.94*soft,dir,behindActors,0,dir*150,-36,.13);
        this.add(this.loaded(confluence[5])??'rupture',x,y-36,187,154,.35,.79*soft,dir,behindActors,0,dir*24,-26,.14,.05);
      }
      return true;
    }
    if(event.type==='zone'&&(event.phase==='pulse'||event.phase==='burst')){
      if(event.kind==='sanctuary-cleansing'){
        this.add('verdict',x,y-33,52,83,.26,.68,dir,aboveActors,0,0,-18,.13);
        return true;
      }
      if(event.kind==='shadow-pinline'||event.kind==='shield-pressure')return true;
      const reaction=event.kind==='shatter'||event.kind==='steam';
      if(profile?.arrival&&!reaction&&this.terrain(event,profile,x,event.kind==='burst'?y:ground,dir))return true;
      if(event.kind==='rupture'&&heavyQuakes.has(id)){
        this.quakeBurst(x,ground,clamp(event.radius??139,94,186),dir);return true;
      }
      const cel=event.kind==='shatter'?'ice':event.kind==='steam'?'stars':boons[event.kind??'']??fields[id];
      if(cel){this.field(event,cel,x,event.kind==='burst'?y:ground,dir);return true;}
    }
    if(event.type==='projectile'&&event.phase==='release'){
      const kind=event.kind;
      if(profile?.opening)return true;
      const cel:Cel|undefined=kind==='shield'?'shield':kind==='hook'?'phoenix':
        kind==='wave'?(event.element==='fire'?'phoenix':'tide'):
          kind==='lance'?'ice':kind==='orb'?(event.element==='fire'?'phoenix':'stars'):undefined;
      if(cel){
        // Each shot still uses its actual position and contact body. A large
        // release adds a swept accent behind the muzzle for only a few frames.
        this.add(cel,x-dir*17,y,kind==='wave'?154:98,kind==='wave'?131:84,
          .19,.82,dir,behindActors,-.16*dir,-dir*23,4,.24);
        return true;
      }
    }
    if(event.type==='projectile'&&event.phase==='arc'&&chainArts.has(id)&&event.targetX!==undefined){
      const toY=(event.targetY??ground)-Number(event.data?.targetZ??64),dx=event.targetX-x,dy=toY-y;
      const length=Math.hypot(dx,dy);
      if(this.openingArc===event.moveId){
        this.openingArc=undefined;
        const feet=event.targetY??ground,h=clamp(feet-30,320,490);
        this.add('lightning',event.targetX,feet-h*.47,267,h,.43,.98,dir,behindActors,0,0,0,.07);
      }
      if(length<8)return false;
      this.add('lightning',(x+event.targetX)*.5,(y+toY)*.5,clamp(length*.46,67,147),length*1.15,.28,.99,1,
        aboveActors,Math.atan2(dy,dx)+Math.PI/2,0,0,.035);
      this.add('lightning',event.targetX,toY-52,153,231,.31,.75,dir,behindActors,.16*dir,0,-15,.13,.045);
      return true;
    }
    return false;
  }

  // Spawn on the measured route, not by render frame count. A stop or a
  // blocked skate emits no new surf. Turning creates a fresh bank of spray.
  private skating(p:ActorViewState){
    const move=p.action!,time=move.elapsed,beat=p.statuses.swingIndex||0;
    if(time>.18)return;
    const mark=this.skate;
    const start=!mark||mark.beat!==beat||time<mark.time;
    const dx=p.x-(start?p.previous.x:mark.x),dy=p.y-(start?p.previous.y:mark.y);
    const length=Math.hypot(dx,dy*1.45);
    if(length<(start?1:56))return;
    this.skate={x:p.x,y:p.y,time,beat};
    const hot=!move.style,dir=dx<0?-1:dx>0?1:p.dir;
    const x=p.x-dx*.42,y=p.y-p.z-dy*.42;
    const crest=beat>0?1.19:1;
    const lift=(51+9*Math.sin(x*.05+y*.026))*crest;
    this.add(hot?'phoenix':'tide',x,y-lift*.48,158*crest,lift*1.62,.31,.71,dir,behindActors,
      -.17*dir,-dx*.43,-21,.26,0,-.29*dir);
    this.add(hot?'rupture':'ice',x-dir*8,y-14,111*crest,lift*.88,.23,.56,dir,aboveActors,.06*dir,
      -dir*15,-8,.18,.016);
  }

  update(dt:number,settings:VisualSettings,p?:ActorViewState):void{
    if(settings.effects&&p?.profession==='elementalist'&&p.action?.kind==='steerable-chain')this.skating(p);
    else this.skate=undefined;
    const soft=settings.reducedFlash?.42:1;
    for(const layer of this.pool){
      if(layer.life===0)continue;
      layer.age+=dt;
      if(layer.age<0)continue;
      if(layer.age>=layer.life){layer.life=0;layer.image.setVisible(false);continue;}
      const t=layer.age/layer.life,advance=1-(1-t)*(1-t),fade=(1-t*t);
      // A gentle ramp sustains the drawn lead-in, avoiding an extra bright
      // wide shot when reduced flash is selected. No per-frame allocations.
      const veil=settings.reducedFlash?Math.min(1,t*6+.38):Math.min(1,t*12+.80);
      const spread=(!settings.reducedFlash||!layer.wake?1:.92)+advance*layer.growth;
      const alpha=layer.opacity*soft*fade*veil;
      layer.image.setVisible(settings.effects).setPosition(layer.x+layer.dx*advance,layer.y+layer.dy*advance)
        .setDisplaySize(layer.width*spread,layer.height*spread).setRotation(layer.angle+layer.turn*advance);
      if(layer.taper)layer.image.setAlpha(alpha*.10,alpha*.10,alpha,alpha);
      else layer.image.setAlpha(alpha);
    }
  }

  clear():void{
    this.openingArc=undefined;this.skate=undefined;
    for(const layer of this.pool){layer.life=0;layer.image.setVisible(false);}
  }
  destroy():void{for(const layer of this.pool)layer.image.destroy();}
}
