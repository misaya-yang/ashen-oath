import {memo,useEffect,type CSSProperties} from 'react';
import {isSecondAwakening} from '../data/advancedArts';
import type {ClassId,CombatSnapshot} from '../shared/types';
import {preview} from './components';
import {portrait,type PathId} from './ProfessionSelect';

export const AWAKENING_CUTIN_SECONDS=0.44;
const preloadedCutins=new Set<string>();

export function cutinUrl(path:PathId):string{
 return `./assets/overhaul/cutin-${path}.webp`;
}

export function usePreloadAwakeningCutin(path:PathId){
 useEffect(()=>{
  if(typeof Image==='undefined')return;
  const src=cutinUrl(path);
  if(preloadedCutins.has(src))return;
  preloadedCutins.add(src);
  const img=new Image();
  img.decoding='async';
  img.src=src;
  img.decode?.().catch(()=>{});
 },[path]);
}

export function awakeningCutinVars(age:number,reduced=false):CSSProperties{
 const clamped=Math.max(0,Math.min(AWAKENING_CUTIN_SECONDS,age));
 const t=clamped/AWAKENING_CUTIN_SECONDS;
 const enter=Math.min(1,clamped/0.055);
 const exit=Math.min(1,(AWAKENING_CUTIN_SECONDS-clamped)/0.085);
 const alpha=Math.max(0,Math.min(0.45+0.55*enter,exit));
 const imgX=reduced?0:(1-enter)*-28+(1-exit)*8;
 const imgScale=reduced?1:1+(1-enter)*0.06;
 const titleX=reduced?0:(1-enter)*24-(1-exit)*8;
 const speedX=reduced?0:-12*t;
 return {
  '--oath-alpha':alpha.toFixed(3),
  '--oath-img-x':`${imgX.toFixed(2)}%`,
  '--oath-img-scale':imgScale.toFixed(3),
  '--oath-title-x':`${titleX.toFixed(2)}%`,
  '--oath-speed-x':`${speedX.toFixed(2)}%`,
 } as CSSProperties;
}

export const AwakeningCutin=memo(function AwakeningCutin({
 oath,
 classId,
 path,
 reduced,
}:{
 oath:NonNullable<CombatSnapshot['awakening']>|undefined;
 classId:ClassId;
 path:PathId;
 reduced?:boolean;
}){
 usePreloadAwakeningCutin(path);
 if(!oath||oath.age>=AWAKENING_CUTIN_SECONDS)return null;
 const ult2=isSecondAwakening(oath.id);
 const motionReduced=reduced||
  (typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
 const style=awakeningCutinVars(oath.age,motionReduced);
 const previewBg=preview('cutin-'+path);
 return (
  <div
   className={'awakening-intro '+classId+(ult2?' is-ult2':'')}
   data-awakening={oath.id}
   style={style}
   aria-hidden="true"
  >
   <img
    className="awakening-cut-in"
    src={cutinUrl(path)}
    loading="eager"
    decoding="sync"
    style={{background:`url(${previewBg}) center / contain no-repeat`}}
    alt=""
    onError={e=>{
     const fallback=portrait(path);
     if(e.currentTarget.dataset.fallback)return;
     e.currentTarget.dataset.fallback='1';
     e.currentTarget.style.background='';
     e.currentTarget.src=fallback;
    }}
   />
   <span className="awakening-sub">{ult2?'真誓 · 二觉觉醒':'誓约 · 觉醒解放'}</span>
   <b>{oath.name}</b>
  </div>
 );
});
