import type {AIObservation,EnemyDefinition} from '../../shared/types';
export interface Footwork {salt:number;side:number;gap:number;duty:number;pace:number;clock:number;stride:number;loiter:number}
/** Stable individual formation personality. Does not draw from encounter combat RNG. */
export function individualFootwork(seed:number,uid:string):Footwork{
 let a=seed|0;for(let i=0;i<uid.length;i++)a=Math.imul(a^uid.charCodeAt(i),16777619);
 const roll=()=>{a=(a+0x6d2b79f5)|0;let t=Math.imul(a^a>>>15,a|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};
 return {salt:roll(),side:roll()<.5?-1:1,gap:roll(),duty:roll(),pace:.76+.40*roll(),clock:roll()*1.2,stride:.84+.65*roll(),loiter:.13+.22*roll()};
}
const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n));
/** Distinct landing spots plus a foot plant, not one time-dependent random direction per frame.
 * Applies to free movement in a populated company only; attacks, charge-yield and cover are chosen earlier. */
export function companyDestination(o:AIObservation,d:EnemyDefinition,f:Footwork,aimX:number,aimY:number,
 state:string,waiting:boolean){
 const self=o.self,role=d.kind,dir=self.x>=o.player.x?1:-1,dist=Math.abs(self.x-o.player.x);
 const rear=role==='ranged'||role==='caster',flier=role==='flier';
 const near=dist<Math.min(185,Math.max(100,d.range*.65));
 const allowance=rear?54:role==='shield'?22:role==='charger'?29:flier?43:37;
 const around=!waiting&&near&&!rear?.18:1;
 const shift=f.side*(.32+.68*f.gap)*allowance*around;
 const offsetX=rear?18+f.gap*54:role==='shield'?3+f.gap*13:role==='melee'?f.gap*24:9+f.gap*27;
 const pinned=state==='错肩换线'||state==='跟进找空隙'||state==='绕向侧翼'||state==='截住前路'||state==='斜切蓄势'||state==='回身追咬';
 let x=clamp(aimX+(pinned?0:offsetX*(near?.15:1)*dir),51,o.width-51);
 let y=clamp(aimY+(pinned?0:shift),338,560);
 // Use a stable right of way even for exactly coincident same-side spawns;
 // lanes are personal, not where everyone happens to stand on this tick.
 const gate=waiting||near||rear&&dist<d.range;
 const clock=(o.time+f.clock)%(f.stride+f.loiter);
 const planted=!pinned&&gate&&clock>f.stride&&
   (Math.abs(y-self.y)<33&&Math.abs(x-self.x)<87||dist>100&&dist<270&&f.duty>.61);
 if(planted){x=self.x;y=self.y;}
 // A foot pushing off at contact carries further than its inter-step
 // settle. Phase is stable across frames, scaled per actor, never a random
 // perturbation of direction. Pinned tactical crossings retain their tempo.
 const cycle=(clock/(f.stride+f.loiter))*Math.PI*2;
 const cadence=pinned?1:1+.16*Math.sin(cycle)+.045*Math.sin(2*cycle-.4);
 return {x,y,planted,speed:planted?0:clamp(f.pace*cadence,.63,1.23)};
}
