import {describe,it,expect} from 'vitest';
import {InputController} from '../../src/game/combat/bindings';
import {chargeReadout} from '../../src/ui/chargeReadout';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {currentLoadout,freshState} from '../../src/domain/progression';

describe('抱锋/合棱状态从动作固定步的真实阈值读出',()=>{
  it('已退役的抱锋快拔不再出现；剑潮按实际准备进度显示，放招即撤掉',()=>{
    const sim=new CombatSystem({player:currentLoadout(freshState('swordsman')),width:1280,enemies:[],difficulty:'standard'});
    const keys=new InputController(new EventTarget() as Window);
    try{
      keys.setKey('MouseHeavy',true);const step=()=>sim.update(1/60,keys.sample());step();
      expect(chargeReadout(sim.player)?.stage).toBe('gather');
      for(let i=0;i<45;i++)step();
      const near=chargeReadout(sim.player)!;expect(near.stage).toBe('gather');expect(near.fill).toBeGreaterThan(85);expect(near.fill).toBeLessThan(100);
      for(let i=0;i<6;i++)step();expect(chargeReadout(sim.player)).toMatchObject({stage:'full',fill:100});
      keys.setKey('MouseHeavy',false);step();step();expect(sim.player.action?.id).toBe('sword_crescent');
      expect(chargeReadout(sim.player)).toBeNull();
    }finally{keys.dispose();sim.dispose();}
  });
  it('低星辉显示普通棱光而非虚假的蓄满',()=>{
    const sim=new CombatSystem({player:currentLoadout(freshState('mage')),width:1280,enemies:[],difficulty:'standard'});
    sim.player.mana=7;sim.player.statuses.manaDelay=.8;const keys=new InputController(new EventTarget() as Window);
    try{
      keys.setKey('MouseHeavy',true);const step=()=>sim.update(1/60,keys.sample());for(let i=0;i<26;i++)step();
      expect(chargeReadout(sim.player)).toMatchObject({stage:'limited',fill:12.5});
      keys.setKey('MouseHeavy',false);step();step();expect(sim.player.action?.name).toBe('棱光');
      expect(chargeReadout(sim.player)).toBeNull();
    }finally{sim.dispose();keys.dispose();}
  });
  it('气力不足不会偷扣或假蓄力；回满后实际松手才付费',()=>{
    // Build an exhausted character by paying for real skills/dodges. No
    // stamina/cooldowns/buff clocks edited; the checkpoint is its own receipt.
    const book=currentLoadout(freshState('swordsman'));
    const game=()=>new CombatSystem({player:book,width:1280,enemies:[],difficulty:'standard'});
    const first=game(),input=new InputController(new EventTarget() as Window);
    const tap=(io:InputController,k:string)=>{io.setKey(k,true);io.setKey(k,false);};
    const art=['KeyU','KeyI','KeyO','KeyP'];
    let checkpoint:ReturnType<CombatSystem['checkpoint']>|undefined;
    try{
      for(let t=0;t<1000;t++){
        const p=first.player;
        if(!p.action&&p.stamina>=6&&p.stamina<8.05){checkpoint=first.checkpoint();break;}
        if(!p.action){
          const idx=book.equipped.slice(0,4).findIndex(id=>id&&!(p.cooldowns[id]>0));
          if(idx>=0)tap(input,art[idx]);else if(!(p.cooldowns.dodge>0))tap(input,'ShiftLeft');else if(!(p.cooldowns.parry>0))tap(input,'KeyK');else tap(input,'MouseHeavy');
        }
        first.update(1/60,input.sample());first.drainEvents();
      }
    }finally{input.dispose();first.dispose();}
    expect(checkpoint).toBeDefined();
    function run(arm:'idle'|'tap'|'hold'|'recover'){
      const sim=game(),keys=new InputController(new EventTarget() as Window);sim.restore(checkpoint!);
      const receipts:string[]=[],starts:string[]=[],ledger:number[]=[];
      try{
        for(let t=0;t<108;t++){
          if(t===0&&arm==='tap')tap(keys,'MouseHeavy');
          if(t===0&&arm==='hold')keys.setKey('MouseHeavy',true);
          if(t===4&&arm==='hold')keys.setKey('MouseHeavy',false);
          if(t===55&&arm==='recover')keys.setKey('MouseHeavy',true);
          if(t===65&&arm==='recover')keys.setKey('MouseHeavy',false);
          sim.update(1/60,keys.sample());ledger.push(sim.player.stamina);
          for(const e of sim.drainEvents()){
            if(e.type==='message')receipts.push(e.text!);
            if(e.actorId==='player'&&e.type==='action'&&e.phase==='start')starts.push(e.moveId!);
          }
        }
        return {receipts,starts,ledger};
      }finally{keys.dispose();sim.dispose();}
    }
    const idle=run('idle');
    for(const arm of ['tap','hold'] as const){const r=run(arm);expect(r.receipts).toEqual(['气力不足']);expect(r.starts).toEqual([]);expect(r.ledger).toEqual(idle.ledger);}
    const recovered=run('recover');expect(recovered.receipts).toEqual([]);expect(recovered.starts).toEqual(['sword_charge','sword_heavy']);
    expect(recovered.ledger.slice(55,65)).toEqual(idle.ledger.slice(55,65));expect(idle.ledger[65]-recovered.ledger[65]).toBeCloseTo(9,8);
  });
});
