import {describe,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {vaultBoss} from '../../src/data/vaultEnemies';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {skillVaultFrame} from '../../src/game/animation/skillVaultArt';
import {vaultFrame} from '../../src/game/animation/vaultArt';
import {EMPTY_INPUT,type CombatEvent,type ProfessionId} from '../../src/shared/types';

function duel(profession:ProfessionId,present:boolean){
  const campaign=Campaign.newGame('swordsman','standard',null);
  campaign.switchProfession(profession);
  const boss=vaultBoss('vault-castellan',{hp:1,damage:1,speed:1});
  return new CombatSystem({player:campaign.getLoadout(),difficulty:'standard',width:1510,
    spawn:{x:260,y:445},seed:32,enemies:present?[{id:'keep',x:452,y:445,pack:0,chief:true,
      authoredMoves:true,definition:boss}]:[]});
}

describe('awakening contacts seen by the renderer',()=>{
  it.each(['paladin','assassin','guardian','priest','elementalist'] as const)(
    '%s keeps the five cinematic beats on a miss without a false impact',job=>{
      const combat=duel(job,false),log:CombatEvent[]=[],poses:number[]=[];
      try{
        for(let i=0;i<=100;i++){
          combat.update(1/60,i===0?{...EMPTY_INPUT,skill:4}:EMPTY_INPUT);
          const events=combat.drainEvents();
          log.push(...events);
          if(events.some(e=>e.kind==='awakening'&&(e.phase==='volley'||e.phase==='finisher'))){
            const cel=skillVaultFrame(combat.player);
            expect(cel?.key).toBe('actor:discipline:'+job);
            poses.push(cel!.frame);
          }
          expect(combat.snapshot.hitstop).toBe(0);
        }
        expect(poses).toHaveLength(5);
        expect(new Set(poses).size).toBeGreaterThanOrEqual(3);
        expect(log.filter(e=>e.type==='hit'||e.type==='shake')).toHaveLength(0);
        expect(log.some(e=>e.kind==='awakening'&&e.phase==='dissolve')).toBe(true);
      }finally{combat.dispose();}
    });

  it('a real final impact holds the landing pose through the stop and the boss then resumes play',()=>{
    const combat=duel('priest',true);
    const frames=new Set<number>(),bossFrames=new Set<number>();
    let contacts=0,held=0,resumed=false;
    try{
      for(let tick=0;tick<430;tick++){
        combat.update(1/60,tick===0?{...EMPTY_INPUT,skill:4}:EMPTY_INPUT);
        const events=combat.drainEvents(),enemy=combat.enemies[0];
        if(events.some(e=>e.type==='hit'&&e.moveId==='ultimate_final'))contacts++;
        if(contacts&&combat.snapshot.hitstop>0&&combat.snapshot.awakening){
          held++;
          const frame=skillVaultFrame(combat.player);
          expect(frame?.key).toBe('actor:discipline:priest');
          frames.add(frame!.frame);
        }
        if(tick>100&&enemy.action?.phase==='active'){
          const model=vaultFrame(enemy);
          if(model?.key==='vault:boss-poses')bossFrames.add(model.frame);
          resumed=true;
        }
      }
      expect(contacts).toBe(1);
      expect(held).toBe(15);
      expect(frames.size).toBe(1);
      expect(resumed).toBe(true);
      expect([...bossFrames]).toEqual([0]);
    }finally{combat.dispose();}
  });
});
