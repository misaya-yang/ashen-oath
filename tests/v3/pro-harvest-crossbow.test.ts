import {it,expect} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {vaultEnemy} from '../../src/data/vaultEnemies';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT} from '../../src/shared/types';
import {vaultFrame} from '../../src/game/animation/vaultArt';

it.each([-1,1] as const)('the crossbow release on a live Vault AI windup comes from its painted tip when facing %s',dir=>{
  const campaign=Campaign.newGame('swordsman','standard',null);
  const sim=new CombatSystem({player:campaign.getLoadout(),difficulty:'standard',seed:111,width:1574,
    spawn:{x:650+dir*305,y:445},enemies:[{id:'vault/bolt',definition:vaultEnemy('marksman',{hp:1,damage:1,speed:1}),x:650,y:445,pack:0,authoredMoves:true}]});
  try{
    for(let i=0;i<400;i++){
      sim.update(1/60,EMPTY_INPUT);
      const e=sim.drainEvents().find(x=>x.type==='projectile'&&x.actorId==='vault/bolt'&&x.phase==='release');
      if(!e)continue;
      const a=sim.enemies[0],m=vaultFrame(a)!;
      expect([e.dir,m.key,m.frame,a.action?.phase]).toEqual([dir,'vault:actors',35,'active']);
      expect(e.x).toBeCloseTo(a.x+(m.emit[0]-m.origin[0])*m.scale*m.facing*dir,6);
      expect(e.y!-e.z!).toBeCloseTo(a.y-a.z+(m.emit[1]-m.origin[1])*m.scale,6);
      expect(e.targetX).toBe(sim.player.x);return;
    }
    throw Error('No physical crossbow release');
  }finally{sim.dispose();}
});
