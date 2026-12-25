import type {CampaignState} from '../domain/types';
import type {Returnee} from './returnees';

// Keep the middle crossing open for the chapter crew. Completing a
// neighbour's commission first must never move an existing doorstep.
export const returneeSpots:Record<string,{x:number;y:number}>={
 returnee_wick:{x:621,y:357},
 returnee_rope:{x:603,y:358},
 returnee_raft:{x:596,y:354},
 returnee_beacon:{x:605,y:355},
 returnee_ladle:{x:1351,y:534},
 returnee_veil:{x:1322,y:535},
};

export function atReturnee(s:Pick<CampaignState,'town'|'townPosition'>,p:Returnee){
 const spot=returneeSpots[p.id],here=s.townPosition;
 return s.town===p.town&&!!spot&&Math.hypot(spot.x-here.x,(spot.y-here.y)*1.32)<116;
}
