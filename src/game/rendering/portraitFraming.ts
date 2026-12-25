/** Position the portrait crop within the same 16:9 projection. Keep nearby
 * opponents/telegraphs opposite the hero, but never push the player into the bezel. */
export function portraitPan(hero:number,target:number|undefined,facing:number,visible:number){
 const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
 if(visible>=1||visible<=0)return .5;
 const preferred=target===undefined?hero+facing*visible*.10:(hero+target)*.5;
 const centre=clamp(preferred,hero-visible*.24,hero+visible*.24);
 return clamp((centre-visible/2)/(1-visible),0,1);
}
