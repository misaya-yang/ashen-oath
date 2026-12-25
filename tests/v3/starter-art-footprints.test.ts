import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import type {ClassId,CombatEvent} from '../../src/shared/types';

type Foe=[uid:string,x:number,y:number];
const practice=(classId:ClassId,key:string,roster:Foe[],frames=122)=>{
  const campaign=Campaign.create(classId,'standard',null);
  const sim=new CombatSystem({player:campaign.getLoadout(),width:1480,difficulty:'standard',spawn:{x:360,y:445},
    enemies:roster.map(([id,x,y])=>({id,x,y,pack:0,definition:{...content.enemies.ashbone,hp:3600,poise:3600,speed:0,moves:[]}}))});
  const input=new InputController(new EventTarget() as Window),events:CombatEvent[]=[];
  try{
    input.setKey(key,true);input.setKey(key,false);
    for(let i=0;i<frames;i++){
      sim.update(1/60,input.sample());
      events.push(...sim.drainEvents());
    }
    return {events,enemies:sim.enemies.slice(),player:sim.player};
  }finally{input.dispose();sim.dispose();}
};
const contacts=(events:CombatEvent[],move:string)=>events.filter(e=>e.type==='hit'&&e.moveId===move&&
  e.actorId==='player'&&!e.data?.secondary).map(e=>e.targetId);

it('Cinder Slash reaches a fan outside the sword, with one hit per foe and no reach behind the caster',()=>{
  const {events}=practice('swordsman','KeyU',[
    ['steel',442,445],['near-side',557,391],['far-side',564,501],['rear',241,445],['past-edge',666,445],
  ]);
  expect(contacts(events,'cinder_slash').sort()).toEqual(['far-side','near-side','steel']);
  expect(events.some(e=>e.kind==='slash-wake'&&e.phase==='burst')).toBe(true);
  const amount=(target:string)=>events.find(e=>e.type==='hit'&&e.targetId===target)?.amount??0;
  expect(amount('steel')).toBeGreaterThan(amount('far-side'));
});

it('Sky Break lifts an adjacent lane and gives the swordsman a real aerial chase',()=>{
  const {events,player,enemies}=practice('swordsman','KeyI',[['edge',444,496]],15);
  expect(contacts(events,'sky_break')).toEqual(['edge']);
  expect(events.some(e=>e.moveId==='sky_break'&&e.phase==='chase'&&e.targetId==='edge')).toBe(true);
  expect(player.z).toBeGreaterThan(0);
  expect(enemies[0].z).toBeGreaterThan(0);
});

it('the rising wave reaches the second rank after the front without catching enemies behind or beyond it',()=>{
  const {events}=practice('swordsman','KeyI',[
    ['front',471,445],['back-row',563,484],['behind',311,445],['far',655,445],['other-lane',515,524],
  ],47);
  expect(contacts(events,'sky_break')).toEqual(['front','back-row']);
  const impacts=events.filter(e=>e.type==='hit'&&e.moveId==='sky_break');
  expect(impacts[1].time).toBeGreaterThan(impacts[0].time);
  expect(events.filter(e=>e.phase==='chase'&&e.moveId==='sky_break')).toHaveLength(1);
});

it('Ashen Step advances through the formation and cuts a second lane',()=>{
  const {events,player}=practice('swordsman','KeyO',[
    ['first',475,445],['second-lane',590,493],['back-line',750,445],['behind',260,445],
  ],54);
  const hit=new Set(contacts(events,'ashen_step'));
  expect(hit).toEqual(new Set(['first','second-lane','back-line']));
  expect(player.x).toBeGreaterThan(696);
});

it('Reed Wave cuts multiple aligned opponents, gathering a nearby side lane before it passes',()=>{
  const {events}=practice('swordsman','KeyP',[
    ['in-line',531,445],['side',634,514],['far',1070,445],['behind',285,445],
  ]);
  expect(contacts(events,'reed_wave')).toContain('far');
  expect(contacts(events,'reed_wave')).toContain('side');
  expect(contacts(events,'reed_wave')).not.toContain('behind');
});

it('Cinder Bolt bursts on contact, scorching the enemy beside its first target',()=>{
  const {events}=practice('mage','KeyU',[['target',518,445],['splash',534,490],['distant',640,514]]);
  expect(contacts(events,'cinder_bolt').sort()).toEqual(['splash','target']);
  expect(events.some(e=>e.moveId==='cinder_bolt'&&e.kind==='burst'&&e.phase==='burst')).toBe(true);
});

it('Rime Bolt marks all three bodies it pierces, including a target along the wide edge',()=>{
  const {events,enemies}=practice('mage','KeyI',[
    ['front',503,445],['wide',592,470],['end',703,445],['outside',688,545],
  ],59);
  expect(contacts(events,'rime_bolt')).toEqual(['front','wide','end']);
  expect(enemies.slice(0,3).every(e=>e.statuses.skillFrost>0)).toBe(true);
  expect(enemies[3].statuses.skillFrost??0).toBe(0);
});

it('Spark Chain reaches five fresh bodies in a pack and still hits a duel just once',()=>{
  const pack=practice('mage','KeyO',[['a',506,445],['b',586,491],['c',673,437],['d',760,491],['e',856,445]]);
  expect(new Set(contacts(pack.events,'spark_chain'))).toEqual(new Set(['a','b','c','d','e']));
  const duel=practice('mage','KeyO',[['a',506,445]]);
  expect(contacts(duel.events,'spark_chain')).toEqual(['a']);
});

it('Frost Step freezes both the escape point and the landing without hitting the same overlapping body twice',()=>{
  const {events,player}=practice('mage','KeyP',[
    ['departure',296,460],['overlap',480,445],['arrival',677,466],['outside',490,548],
  ]);
  expect(contacts(events,'rime_step').sort()).toEqual(['arrival','departure','overlap']);
  expect(player.x).toBeGreaterThan(596);
  expect(events.some(e=>e.kind==='frost-step-wake'&&e.phase==='burst')).toBe(true);
});

it('The auxiliary hook pulls the distant lead enemy into reach without moving the swordsman',()=>{
  const {events,enemies,player}=practice('swordsman','Digit1',[['lead',810,445],['guard',896,445]]);
  expect(contacts(events,'aux_coal_hook')).toEqual(['lead']);
  expect(enemies[0].x).toBeLessThan(480);
  expect(enemies[1].x).toBeGreaterThan(860);
  expect(player.x).toBe(360);
});

it('The auxiliary quake clears both sides and reaches the deep lane',()=>{
  const {events}=practice('swordsman','Digit2',[
    ['rear',165,445],['deep',360,560],['front',561,445],['distant',652,445],
  ]);
  expect(contacts(events,'aux_heel_quake').sort()).toEqual(['deep','front','rear']);
});

it('the former homing slot only deals damage at the blade, without creating projectiles',()=>{
  const far=practice('swordsman','Digit3',[['high',716,364],['mid',754,451],['low',786,527]]);
  const near=practice('swordsman','Digit3',[['steel',435,445],['far',755,445],['other-lane',440,528]]);
  expect(contacts(far.events,'aux_wandering_edges')).toEqual([]);
  expect(contacts(near.events,'aux_wandering_edges')).toEqual(['steel']);
  expect([...far.events,...near.events].filter(e=>e.moveId==='aux_wandering_edges'&&['projectile','zone'].includes(e.type))).toHaveLength(0);
});

it('The auxiliary fire fan releases five bolts and lands on three spread lanes',()=>{
  const {events}=practice('mage','Digit1',[['high',711,379],['mid',711,445],['low',711,505]]);
  expect(new Set(contacts(events,'aux_brazier_fan'))).toEqual(new Set(['high','mid','low']));
  expect(events.filter(e=>e.moveId==='aux_brazier_fan'&&e.type==='projectile'&&e.phase==='release')).toHaveLength(5);
});

it('The auxiliary shell produces a live personal ward and leaves nearby opponents untouched',()=>{
  const {events,player}=practice('mage','Digit2',[['close',430,445]],18);
  expect(contacts(events,'aux_frost_shell')).toEqual([]);
  expect(player.statuses.ward).toBeCloseTo(player.maxHp*.18,5);
  expect(player.statuses.wardTime).toBeGreaterThan(2.7);
});

it('The auxiliary ice vortex pulls both flanks into range of the follow-up attack',()=>{
  const {events,enemies}=practice('mage','Digit3',[['lead',558,444],['right',704,496],['left',670,373]]);
  expect(new Set(contacts(events,'aux_frost_sink'))).toEqual(new Set(['lead','right','left']));
  for(const e of enemies){
    expect(Math.hypot(e.x-558,(e.y-444)*1.65)).toBeLessThan(100);
  }
});
