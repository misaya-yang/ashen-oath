/** The second stroke swings out at shin height and catches on the inward
 * sweep. Both the links and their swept head follow this same short arc.
 * Keep the last knot in front of the hip as the left hand gathers slack. */
export const reelTurn=.24;
export function bellReel(u:number){
  if(u<reelTurn){
    const t=u/reelTurn;
    return {x:80+21*t,z:27+10*t};
  }
  const t=Math.min(1,(u-reelTurn)/(1-reelTurn));
  return {x:101-81*t,z:37+19*t};
}
