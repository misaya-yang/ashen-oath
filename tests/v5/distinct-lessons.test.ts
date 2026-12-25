import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type CombatEvent} from '../../src/shared/types';

function release(job:'swordsman'|'priest'|'assassin'|'guardian'|'paladin'|'mage'|'elementalist',id:string,distance=248,boss=false){
  const c=Campaign.newGame(job==='mage'?'mage':'swordsman','standard',null);
  c.state.level=30;
  if(job==='swordsman'||job==='mage'){
    expect(c.learn(id)).toBe(true);
    expect(c.equipSkill(id,0)).toBe(true);
  }else{
    expect(c.switchProfession(job)).toBe(true);
    if(id!=='priest_hook')expect(c.learnProfessionSkill(id)).toBe(true);
    expect(c.bindProfessionSkill(id,0)).toBe(true);
  }
  const start=400;
  const sim=new CombatSystem({player:c.getLoadout(),width:1450,difficulty:'standard',spawn:{x:start,y:445},
    enemies:[{id:'front',x:start+distance,y:445,pack:0,definition:{...content.enemies.ashbone,
      hp:30000,poise:5000,block:0,speed:0,moves:[],boss}}]});
  const events:CombatEvent[]=[];
  let returned=false,turnAt:number|undefined,nearest=Infinity;
  try{
    for(let tick=0;tick<205;tick++){
      sim.update(1/60,{...EMPTY_INPUT,skill:tick===0?0:null});
      events.push(...sim.drainEvents());
      nearest=Math.min(nearest,sim.enemies[0].x);
      returned ||=sim.snapshot.projectiles.some(p=>!!p.returning);
      if(returned)turnAt??=sim.enemies[0].x;
    }
    const hits=events.filter(e=>e.type==='hit'&&e.targetId==='front'&&e.moveId===id);
    return {hits,x:sim.player.x,target:sim.enemies[0].x,dir:sim.player.dir,returned,turnAt,nearest};
  }finally{sim.dispose();}
}

it('only the chain hammer hauls a troop into the pocket. A planted boss or a vault pulls the bearer instead',()=>{
  const troop=release('priest','priest_hook'),boss=release('priest','priest_hook',248,true);
  expect(troop.hits.length).toBeGreaterThan(0);
  expect(troop.target).toBeLessThan(540);
  expect(boss.target).toBeGreaterThanOrEqual(648);
  expect(boss.x).toBeGreaterThan(510);
  const leap=release('priest','priest_lesson_1');
  expect(leap.x).toBeGreaterThan(525);
  expect(leap.target).toBeGreaterThanOrEqual(648);
  expect(leap.hits).toHaveLength(2);
  const miss=release('priest','priest_lesson_1',630);
  expect(miss.hits).toHaveLength(0);
  expect(miss.x).toBeLessThan(435);
});
it('pin lands behind, paired blades turn back, the burning knot hits again after a delay',()=>{
  const pin=release('assassin','assassin_lesson_13');
  expect(pin.x).toBeGreaterThan(pin.target);
  expect(pin.dir).toBe(-1);
  const blades=release('swordsman','swordsman_lesson_9');
  expect(blades.returned).toBe(true);
  expect(blades.hits.length).toBeGreaterThanOrEqual(2);
  // Return strikes recoil in the opposite direction. Check the outbound
  // displacement, then the nearest point along the entire two-way path.
  expect(blades.turnAt).toBeGreaterThanOrEqual(648);
  expect(blades.nearest).toBeGreaterThan(630);
  const knot=release('priest','priest_lesson_10');
  expect(knot.hits.length).toBeGreaterThanOrEqual(2);
  expect(knot.hits[1].time-knot.hits[0].time).toBeGreaterThan(.48);
  expect(knot.target).toBeGreaterThanOrEqual(648);
});

it.each([
  ['guardian',13],['guardian',16],['guardian',18],
  ['swordsman',9],['mage',8],['paladin',15],['assassin',15],['priest',6],['elementalist',6],['elementalist',28],
] as const)('%s lesson %i cuts through the lane on both legs',(job,index)=>{
  const cast=release(job,job+'_lesson_'+index,job==='swordsman'?338:215);
  expect(cast.returned).toBe(true);
  expect(cast.hits.length).toBeGreaterThanOrEqual(2);
  expect(cast.hits[0].dir).toBe(1);
  const inbound=cast.hits.find(e=>e.dir===-1);
  expect(inbound?.time).toBeGreaterThan(cast.hits[0].time);
});
