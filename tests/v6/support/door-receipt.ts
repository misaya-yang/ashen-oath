import type {Campaign} from '../../../src/domain/Campaign';
import {CombatSystem} from '../../../src/game/combat/CombatSystem';
import {chosenBoons} from '../../../src/data/vaultBoons';
import {delveSceneSeed} from '../../../src/data/delves';

/** Domain-only edict/reward tests resolve kill receipts separately. Pass the
 * real combat checkpoint at their door just like Scenes.enterDoor does.
 * An omitted receipt must not grant fresh health in a surviving expedition. */
export function realDoorReceipt(c:Campaign){
 const r=c.state.run!,room=c.currentRoom()!;
 const sim=new CombatSystem({...c.roomBattle(),player:c.getLoadout(),width:room.width??1280,difficulty:r.difficulty,
   boons:chosenBoons(r),waves:room.waves,spawn:{x:176,y:445},seed:r.delve?delveSceneSeed(r.delve,r.room):1});
 try{const saved=c.checkpoint();if(saved)sim.restore(saved);return sim.checkpoint();}finally{sim.dispose();}
}
