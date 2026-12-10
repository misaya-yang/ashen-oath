import type {CombatEvent} from '../../shared/types';

export const INVOCATIONS='vault:invocations';
export const BLOOD_ECLIPSE=5;
interface Stroke {
  frame:number;x:number;y:number;w:number;h:number;angle:number;life:number;alpha:number;
}

/** Compose around the actual damage center of each volley. The translucent
 * architecture sits behind the actors, preserving silhouettes and tells. */
export function professionAwakeningStrokes(event:CombatEvent):Stroke[]|undefined {
  const mode=event.data?.choreography;
  if(typeof mode!=='string')return;
  const x=event.x??0,y=(event.y??0)-(event.z??0),r=event.radius??400,dir=event.dir??1;
  const final=event.phase==='finisher',beat=Number(event.data?.beat??0);
  const life=final?.43:.255;
  const make=(frame:number,dx:number,dy:number,w:number,h:number,angle:number,alpha:number):Stroke=>
    ({frame,x:x+dx*dir,y:y+dy,w,h,angle:angle*dir,life,alpha});
  switch(mode){
    case 'verdict': {
      const h=final?345:235;
      return (final?[-.58,0,.58]:[(beat%2?1:-1)*.31]).map(t=>make(0,t*r,7-h/2,r*.64,h,-.05,.92));
    }
    case 'ambush':
      return [make(1,-.13*r,-71,r*1.48,174,-.14,.93),
        make(1,.15*r,-79,r*1.36,163,.28,.76)];
    case 'bulwark': {
      const h=final?268:163;
      return (final?[-.51,.51]:[0]).map(t=>make(2,t*r,12-h/2,r*.99,h,0,final?.85:.7));
    }
    case 'quake':
      return [make(3,0,-37,r*(final?1.86:1.34),final?227:158,0,.96)];
    case 'convergence': {
      const width=r*(final?1.18:.82);
      return [make(4,0,-83,width,width*.64,beat*.49,final?.97:.82)];
    }
  }
}
