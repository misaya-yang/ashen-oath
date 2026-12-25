import {expect,it,vi} from 'vitest';
import {content} from '../../src/data/content';
import {Campaign} from '../../src/domain/Campaign';
import {Soundscape} from '../../src/game/audio/Soundscape';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {SAVE_KEY} from '../../src/save/storage';
import type {CombatEvent} from '../../src/shared/types';

const settings={effects:false,muted:false,reducedFlash:true,reducedShake:true};
function observeSound(){
  const sound=new Soundscape({} as never);
  const internal=sound as unknown as {ready():boolean;note(...values:unknown[]):void;rustle(...values:unknown[]):void;playImpactPunch(...values:unknown[]):void};
  vi.spyOn(internal,'ready').mockReturnValue(true);
  const tone=vi.spyOn(internal,'note').mockImplementation(()=>{});
  const punch=vi.spyOn(internal,'playImpactPunch').mockImplementation(()=>{});
  vi.spyOn(internal,'rustle').mockImplementation(()=>{});
  const route=(events:CombatEvent[])=>{
    tone.mockClear();punch.mockClear();
    sound.consume(events,settings,{x:400,y:445,classId:'swordsman'});
    return {tones:tone.mock.calls.map(row=>row[0]),punches:punch.mock.calls.length};
  };
  return {route,dispose:()=>sound.destroy()};
}

function fight({waves=false,hp=550,blocked=false,breaks=false}={}){
  const original=blocked?content.enemies.rootguard:content.enemies.ashbone;
  const enemy={...original,hp,poise:breaks?1:350,speed:0,
    moves:blocked?[]:[{...original.moves[0],windup:.55,unparryable:true as const}]};
  const c=Campaign.newGame('swordsman','standard',null);
  const sim=new CombatSystem({player:c.getLoadout(),width:1280,difficulty:'standard',
    spawn:{x:400,y:445},waves,enemies:[
      {id:'close',x:460,y:445,definition:enemy,pack:0},
      ...(waves?[{id:'reserve',x:750,y:445,definition:enemy,pack:1}]:[]),
    ]});
  if(blocked)sim.enemies[0].dir=-1;
  const input=new InputController(new EventTarget() as Window);
  const tap=(key:string)=>{input.setKey(key,true);input.setKey(key,false);};
  const tick=()=>{sim.update(1/60,input.sample());return sim.drainEvents();};
  return {sim,tap,tick,close:()=>{input.dispose();sim.dispose();}};
}

it('an actual enemy hit speaks a centered wound; a timed dodge speaks a different voice without damage',()=>{
  for(const dodge of [false,true]){
    const client=fight(),sound=observeSound();
    try{
      const hp=client.sim.player.hp;
      let beforeCue=false,heard:number[]=[];
      for(let i=0;i<180;i++){
        const attack=client.sim.enemies[0].action;
        if(dodge&&attack?.phase==='startup'&&attack.startup-attack.elapsed<.043)client.tap('ShiftLeft');
        const events=client.tick();
        const rendered=sound.route(events);
        if(events.some(event=>event.kind==='enemy-danger')){
          expect(rendered.tones).toContain(669);beforeCue=true;
        }
        if(events.some(event=>event.targetId==='player'&&event.type==='hit'||event.phase==='evade')){
          expect(rendered.punches).toBe(0);
          heard=rendered.tones as number[];
          break;
        }
      }
      expect(beforeCue).toBe(true);
      if(dodge){expect(client.sim.player.hp).toBe(hp);expect(heard).toContain(641);expect(heard).not.toContain(308);}
      else{expect(client.sim.player.hp).toBeLessThan(hp);expect(heard).toContain(308);expect(heard).not.toContain(641);}
    }finally{sound.dispose();client.close();}
  }
});
it('a guard that holds and the same guard visibly breaking use different voices, not the blade wound',()=>{
  for(const breaks of [false,true]){
    const client=fight({blocked:true,breaks}),sound=observeSound();
    try{
      let received=0;
      client.tap('KeyJ');
      for(let i=0;i<35;i++){
        const events=client.tick();
        const hit=events.find(event=>event.type==='hit'&&event.actorId==='player');
        const rendered=sound.route(events);
        if(!hit)continue;
        received++;
        expect(hit.data?.blocked).toBe(true);
        expect(hit.data?.earnedBreak===true).toBe(breaks);
        expect(rendered.punches).toBe(0);
        expect(rendered.tones).toContain(breaks?1549:1390);
        expect(rendered.tones).not.toContain(breaks?1390:1549);
      }
      expect(received).toBe(1);
    }finally{sound.dispose();client.close();}
  }
});
it('clearance is heard once after the final real combatant and not on the first kill with reserves inbound',()=>{
  for(const waves of [false,true]){
    const client=fight({waves,hp:1}),sound=observeSound();
    try{
      let heard:number[]=[];
      client.tap('KeyJ');
      for(let i=0;i<80;i++){
        const events=client.tick(),rendered=sound.route(events);
        if(events.some(event=>event.type==='kill')){heard=rendered.tones as number[];break;}
      }
      expect(client.sim.enemies[0].hp).toBe(0);
      expect(client.sim.snapshot.complete).toBe(!waves);
      expect(heard.filter(f=>f===272)).toHaveLength(waves?0:1);
    }finally{sound.dispose();client.close();}
  }
});
it('preserves style through an in-progress save and the seeded merchant, purchase and grade through victory reload',()=>{
  const contents=new Map<string,string>();
  const storage={getItem:(key:string)=>contents.get(key)??null,setItem:(key:string,s:string)=>{contents.set(key,s);}};
  let campaign=Campaign.newGame('swordsman','explore',storage);
  expect(campaign.enterDelve('dungeon')).toBe(true);
  for(let room=1;room<=7;room++){
    campaign.updateMetrics(10,28,0,room===1?950:480);
    if(room===1){campaign.save();campaign=Campaign.load(storage)!;expect(campaign.state.run?.peakStyle).toBe(950);}
    const foes=campaign.spawns();
    expect(campaign.recordKills(foes.map(foe=>({uid:foe.id,definitionId:foe.definition.id})))).toBe(foes.length);
    for(const object of campaign.currentRoom()!.objects??[])expect(campaign.inspectObject(object.id,object)).toBe(true);
    if(room<7)expect(campaign.enterRoom('vault-'+(room+1))).toBe(true);
  }
  const receipt=campaign.state.result!;
  expect(receipt).toMatchObject({grade:'SSS',peakStyle:950,secretMerchant:true});
  const loaded=Campaign.load(storage)!;
  expect(loaded.state.result).toStrictEqual(receipt);
  expect(loaded.buySecretOffer('vial')).toBe(true);
  expect(Campaign.load(storage)!.buySecretOffer('vial')).toBe(false);
  expect(loaded.retryRun()).toBe(true);
  expect(loaded.finishRun('retreat')?.secretMerchant).toBeUndefined();
  const saved=contents.get(SAVE_KEY);
  expect(Campaign.load(storage)!.state.result?.secretMerchant).toBeUndefined();
  expect(contents.get(SAVE_KEY)).toBe(saved);
});
