/** Only earned, room-local work is saved. Door changes do not spawn rewards in the next room. */
export const resonanceDuration={hearth:3,vigil:.40,gale:1.2,reliquary:.55,astral:.72,breaker:.24} as const;
export type ResonanceKind=keyof typeof resonanceDuration;
export interface ResonanceDebt {
  kind:ResonanceKind; x:number;y:number;z:number;dir:1|-1;age:number;
  /** An echo from a mixed outfit must never turn into a four-piece on reload. */
  lead?:ResonanceKind;
  paid:number; power:number; target?:string; source?:string;element?:'fire'|'frost'|'lightning';
}
export interface SetResonanceSave {critical:number;pending:ResonanceDebt[]}
export function readSetResonance(value:unknown):SetResonanceSave|undefined{
  if(!value||typeof value!=='object')return;
  const v=value as Partial<SetResonanceSave>,critical=Number.isInteger(v.critical)?Math.max(0,Math.min(15,v.critical!)):0;
  const pending:ResonanceDebt[]=[];
  for(const d of Array.isArray(v.pending)?v.pending.slice(0,64):[]){
    if(!d||typeof d.kind!=='string'||!Object.hasOwn(resonanceDuration,d.kind)||
       ![d.x,d.y,d.z,d.power,d.age].every(Number.isFinite)||d.age<0||d.age>=resonanceDuration[d.kind]||
       d.power<0||(d.dir!==-1&&d.dir!==1))continue;
    if((d.kind==='astral'||d.kind==='breaker')&&typeof d.target!=='string')continue;
    if(d.lead!==undefined&&(typeof d.lead!=='string'||d.lead===d.kind||!Object.hasOwn(resonanceDuration,d.lead)))continue;
    if(d.kind==='astral'&&!['fire','frost','lightning'].includes(d.element??''))continue;
    const paid=Number.isInteger(d.paid)?Math.max(0,Math.min(d.kind==='hearth'?6:1,d.paid)):0;
    pending.push({kind:d.kind,x:d.x,y:d.y,z:d.z,age:d.age,dir:d.dir,paid,power:d.power,...(d.lead?{lead:d.lead}:{}),
      ...(typeof d.target==='string'?{target:d.target}:{}),...(typeof d.source==='string'?{source:d.source}:{}),...(d.element?{element:d.element}:{})});
  }
  return pending.length||critical?{critical,pending}:undefined;
}
