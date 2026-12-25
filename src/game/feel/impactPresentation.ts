import type {CombatEvent} from '../../shared/types';
import {hitFeel,hitFeelRules,type HitFeelLevel} from './hitFeel';

export function feelOf(event:CombatEvent){
  const value=event.data?.feel;
  return typeof value==='string'&&Object.hasOwn(hitFeel,value)?hitFeel[value as HitFeelLevel]:undefined;
}

export function cameraPush(direction:string,side:number,toward:number,amount:number,reduced:boolean){
  const px=amount*(reduced?hitFeelRules.reducedCameraScale:1);
  if(direction==='up')return {x:0,y:-px};
  if(direction==='down')return {x:0,y:px};
  if(direction==='none')return {x:0,y:0};
  return {x:(direction==='toward-player'?toward:side)*px,y:0};
}

const cap=(v:number)=>Math.min(1,Math.max(0,v));
export class ImpactCamera{
  private kickX=0;
  private kickY=0;
  private shakeTimer=0;
  private shakeDuration=0.14;
  private shakeIntensity=0;
  private shakePhase=0;
  private lens?:{amount:number;rise:number;release:number;thaw:boolean};
  private currentZoom=1;

  add(e:CombatEvent,reduced:boolean){
    const feel=feelOf(e),amount=e.amount??0;
    const axis=cameraPush(feel?.cameraDirection??'hit',e.dir??1,Number(e.data?.cameraToward??-(e.dir??1)),amount,false);
    const size=Math.hypot(axis.x,axis.y);
    if(size>0){
      const currentSize=Math.hypot(this.kickX,this.kickY);
      if(size>=currentSize*0.65){
        this.kickX=axis.x;
        this.kickY=axis.y;
      }
      if(size>this.shakeIntensity*0.7){
        this.shakeIntensity=Math.min(17,size);
        this.shakeDuration=Math.max(0.11,Math.min(0.24,e.duration??0.15));
        this.shakeTimer=this.shakeDuration;
      }
    }
    const fk=String(e.data?.feel??'');
    const punchZoom=fk==='slam'?1.038:fk==='heavy'?1.032:fk==='launch'?1.028:fk==='light_mid'?1.012:1;
    const critZoom=e.data?.crit===true?0.014:0;
    const zoom=Math.min(hitFeel.ultimate.zoom,Math.max(feel?.zoom??1,punchZoom+critZoom,e.data?.roomClear===true?hitFeel.room_clear.zoom:1,
      e.data?.execution===true?hitFeel.ultimate.zoom:1));
    if(!reduced&&zoom>1&&(!this.lens||zoom>=this.lens.amount)){
      this.lens={amount:zoom,rise:0,release:0,thaw:false};
    }
  }

  step(dt:number,hitstop:number,reduced:boolean){
    const safeDt=Math.max(0,Math.min(0.05,dt));
    const scale=reduced?hitFeelRules.reducedCameraScale:1;
    let x=this.kickX*scale;
    let y=this.kickY*scale;

    // Snappy directional kick decay (exponential, frame-rate independent)
    const kickDecay=Math.exp(-17*safeDt);
    this.kickX*=kickDecay;
    this.kickY*=kickDecay;
    if(Math.abs(this.kickX)<0.05)this.kickX=0;
    if(Math.abs(this.kickY)<0.05)this.kickY=0;

    // Tactile micro-rumble during impact recovery (deterministic high-freq wave for clean crispness)
    if(this.shakeTimer>0){
      this.shakePhase+=safeDt*145;
      const decay=this.shakeTimer/Math.max(0.01,this.shakeDuration);
      const amp=this.shakeIntensity*decay*decay*0.56*scale;
      if(this.shakeIntensity>=3&&!reduced){
        x+=Math.sin(this.shakePhase)*amp;
        y+=Math.cos(this.shakePhase*1.31)*amp*0.68;
      }
      this.shakeTimer=Math.max(0,this.shakeTimer-safeDt);
      if(this.shakeTimer<=0)this.shakeIntensity=0;
    }

    let zoom=1;
    if(reduced){
      this.lens=undefined;
      this.currentZoom=1;
    }else if(this.lens){
      const lens=this.lens;
      lens.rise=Math.min(hitFeelRules.zoomInMs,lens.rise+safeDt*1000);
      if(hitstop<=0&&lens.rise>=hitFeelRules.zoomInMs)lens.thaw=true;
      const u=cap(lens.rise/Math.max(1,hitFeelRules.zoomInMs));
      const v=cap(lens.release/Math.max(1,hitFeelRules.zoomOutMs));
      const targetZoom=1+(lens.amount-1)*(1-(1-u)**2)*(1-v*v*(3-2*v));
      const rate=targetZoom>this.currentZoom?30:18;
      this.currentZoom+=(targetZoom-this.currentZoom)*(1-Math.exp(-rate*safeDt));
      zoom=Math.abs(this.currentZoom-1)<0.0012&&v>=1?1:this.currentZoom;
      if(lens.thaw)lens.release+=safeDt*1000;
      if(v>=1&&zoom===1){this.lens=undefined;this.currentZoom=1;}
    }else{
      this.currentZoom=1;
    }
    return {x,y,zoom};
  }
}

/** Spawn, a deliberate stealth art, and a defeated body each have a distinct visual
 * lifecycle. Enemy proximity/overlap is deliberately not an input to material opacity. */
export function actorBodyOpacity(actor:{dead:boolean;tier?:string;poseTime:number},entry:number,stealth:boolean){
  if(actor.dead)return Math.max(actor.tier==='grunt'?0:.12,1-actor.poseTime*(actor.tier==='grunt'?1.38:.76));
  return (.35+.65*cap(entry))*(stealth?.52:1);
}

/** Accessibility is evaluated before creating any fullscreen flash. */
export function impactScreenFlash(e:CombatEvent,reduced:boolean){
  const feel=feelOf(e);
  if(!feel||!(e.type==='hit'||e.type==='parry'||e.type==='shake'&&e.data?.feel==='ultimate'))return;
  const edge=feel.flashMode==='edge-red';
  if(!edge&&(feel.flashMode!=='fullscreen'||reduced))return;
  return {age:0,life:edge?.17:feel.flashFrames/60,
    opacity:edge?.46:Math.min(e.data?.feel==='ultimate'?.69:.35,feel.flashOpacity),edge};
}
