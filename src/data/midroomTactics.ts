/** Marked on departure rather than inferred from the current install. A save
 * already inside a dungeon retains its original encounter for the whole trip. */
export const MIDROOM_CHART='chartedFieldTacticsI';
export type MidroomTactic='salt-sluice'|'snow-cord';
export function chartedTactic(dungeon:string,room:string,events:Record<string,boolean>):MidroomTactic|undefined{
 return events[MIDROOM_CHART]?fieldTactic(dungeon,room):undefined;
}
export function fieldTactic(dungeon:string,room:string):MidroomTactic|undefined{
 if((dungeon==='frontier_brackish'||dungeon==='frontier_solstice')&&room==='pass')return 'salt-sluice';
 if((dungeon==='frontier_truce'||dungeon==='frontier_herb')&&room==='pursuit')return 'snow-cord';
 if(dungeon==='tidalwell'&&room==='sluice')return 'salt-sluice';
 if(dungeon==='bonepass'&&room==='trench')return 'snow-cord';
}
export type MidroomSave={kind:'snow-cord';silence:number}|{kind:'salt-sluice';far:boolean;phase:'tell'|'surge'|'ebb';left:number};
export type MidroomView=
 {kind:'snow-cord';stage:'tying'|'bound'|'broken';from:string;to:string;progress:number}|
 {kind:'salt-sluice';stage:'tell'|'surge';far:boolean;left:number;right:number;top:number;bottom:number;progress:number;due?:number;outcome?:'dry'|'air'|'slipped'|'braced'|'swept'};
