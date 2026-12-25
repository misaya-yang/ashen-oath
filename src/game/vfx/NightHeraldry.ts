// The combat and sound layers receive the same compact identity in the
// owner definition and at the start of each attack. No route data is loaded.
export type Heraldry={army:number;rank:number};
export const nightSigils:Readonly<Record<string,Heraldry>>=Object.fromEntries(
  Array.from({length:48},(_,index)=>{
    const army=Math.floor(index/8),rank=index%8;
    return ['frontier_night'+army+rank,{army,rank}];
  }));
export function heraldry(move?:string):Heraldry|undefined{
  return move?.startsWith('frontier_night')?nightSigils[move.slice(0,16)]:undefined;
}
