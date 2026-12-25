import {quickArts} from '../data/auxiliaryArts';
import type {PlayerLoadout,SkillDefinition} from '../shared/types';

// Pin indexes are 1, 2, 3, Y. The fixed technique on 4 has no saved pin.
// Dispatch and remapping operate on physical slot numbers instead.
export const quickControls=[5,6,7,9,8] as const;
export function quickSlots(book:PlayerLoadout){
 const {numbered,signature,free}=quickArts(book);
 return [numbered[0],numbered[1],numbered[2],free,signature];
}
export function quickSlotFor(assigned:readonly (SkillDefinition|undefined)[],id:string):number{
 const index=assigned.findIndex(s=>s?.id===id);
 return index<0?-1:quickControls[index];
}
