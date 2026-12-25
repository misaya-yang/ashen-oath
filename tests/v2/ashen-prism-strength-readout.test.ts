import {describe,expect,it} from 'vitest';
import {freshState,currentLoadout} from '../../src/domain/progression';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {CHARGE_SECONDS} from '../../src/game/combat/motions';
import {chargeReadout} from '../../src/ui/chargeReadout';

describe('贯日与剑潮按真实蓄力时钟、星辉上限报告',()=>{
  it.each(['mage','swordsman'] as const)('%s 满蓄仅在真实的 0.82s 边界就绪；提前释放非满技、释放撤提示',cls=>{
    for(const release of [46,53]){
      const sim=new CombatSystem({player:currentLoadout(freshState(cls)),width:1280,enemies:[],difficulty:'standard'});
      const io=new InputController(new EventTarget() as Window);
      try{
       io.setKey('MouseHeavy',true);let last=0,full=false,partial=false;const starts:string[]=[];
       for(let t=0;t<=release+3;t++){
        if(t===release)io.setKey('MouseHeavy',false);sim.update(1/60,io.sample());
        starts.push(...sim.drainEvents().filter(e=>e.actorId==='player'&&e.phase==='start').map(e=>e.moveId!));
        const r=chargeReadout(sim.player);if(!r)continue;
        expect(r.fill).toBeGreaterThanOrEqual(last);last=r.fill;
        expect(r.prismGate).toBe(cls==='mage'?100:undefined);
        if(r.stage==='full'){expect(sim.player.action!.elapsed).toBeGreaterThanOrEqual(CHARGE_SECONDS-1e-6);expect(r.fill).toBe(100);full=true;}
        else{expect(r.stage).toBe('gather');expect(r.fill).toBeLessThan(100);partial=true;}
       }
       expect(partial).toBe(true);expect(full).toBe(release===53);
       expect(starts).toEqual(cls==='mage'?['mage_charge','mage_prism']:['sword_charge',release===53?'sword_crescent':'sword_heavy']);
       expect(sim.player.action?.name).toBe(cls==='mage'?(release===53?'星棱贯日':'棱光'):(release===53?'叠潮出鞘':'压锋断石'));
       expect(chargeReadout(sim.player)).toBeNull();
      }finally{sim.dispose();io.dispose();}
    }
  });
  it('实际满蓄前法力封顶：13.99 不会四舍五入伪报 14，真实补足才显示全强度',()=>{
    const sim=new CombatSystem({player:currentLoadout(freshState('mage')),width:1280,enemies:[],difficulty:'standard'});
    const keys=new InputController(new EventTarget() as Window);
    try{
      keys.setKey('MouseHeavy',true);for(let i=0;i<55;i++)sim.update(1/60,keys.sample());
      const p=sim.player;expect(p.action?.id).toBe('mage_charge');
      for(const mana of [7,9.90,10,11,13.99]){const read=chargeReadout({...p,mana})!;
        expect(read.stage).toBe('limited');expect(read.fill).toBeCloseTo((mana-6)/8*100,8);
        expect(read.hint).toContain('星辉不足以满蓄');}
      expect(chargeReadout({...p,mana:14})).toMatchObject({stage:'full',fill:100});
    }finally{sim.dispose();keys.dispose();}
  });
});
