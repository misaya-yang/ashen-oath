import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect,it} from 'vitest';
import {content,type BossDefinition} from '../../src/data/content';
import {VAULT_BOSSES,vaultBoss} from '../../src/data/vaultEnemies';
import {Campaign} from '../../src/domain/Campaign';
import {runtime,type UiState} from '../../src/game/Runtime';
import type {BeatShape,GraphMove} from '../../src/game/ai/BossMoveGraph';
import {foeClip,foePresentationModel,monsterId} from '../../src/game/animation/foeRig';
import {graphGesture} from '../../src/game/animation/graphGesture';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import type {CombatEvent,EnemyAffix,EnemyDefinition} from '../../src/shared/types';
import {HUD} from '../../src/ui/HUD';
import {BossHealth,TargetReadout} from '../../src/ui/EncounterReadout';
import {bossLayers} from '../../src/ui/bossReadout';

const common=(hp=480):EnemyDefinition=>({...content.enemies.ashbone,speed:0,moves:[],hp,poise:210,damage:22});
const elite=(a:EnemyAffix,b:EnemyAffix='echo',hp=480):EnemyDefinition=>({...common(hp),elite:true,tier:'elite',affixes:[a,b]});
const solo=(d:EnemyDefinition,x=327)=>({d,x});
function room(rows:ReturnType<typeof solo>[],phase=1){
 const c=Campaign.create('swordsman','standard',null);
 const sim=new CombatSystem({player:c.getLoadout(),width:1420,difficulty:'standard',seed:19,spawn:{x:260,y:445},
   enemies:rows.map(({x,d:definition},i)=>({id:'wave/'+i,x,y:445,pack:0,definition,chief:definition.boss}))});
 const input=new InputController(new EventTarget() as Window),events:CombatEvent[]=[];
 const [foe,add]=sim.enemies,p=sim.player;
 if(phase===2){
   const entry=sim.checkpoint();
   for(const e of entry.enemies){e.phase=2;e.hp=Math.floor(e.hp*.45);}
   sim.restore(entry);
 }
 function step(n=1){for(let i=0;i<n;i++){sim.update(1/60,input.sample());events.push(...sim.drainEvents());}}
 function until(met:()=>boolean,bound=300){for(let i=0;i<bound&&!met();i++)step();expect(met(),JSON.stringify({at:sim.snapshot.time,foe:foe.hp,events:events.slice(-3)})).toBe(true);}
 function tap(k='KeyJ'){input.setKey(k,true);input.setKey(k,false);}
 const field=()=>sim.snapshot.field;
 const target=()=>renderToStaticMarkup(createElement(TargetReadout,{combat:sim.snapshot}));
 return {p,c,sim,input,foe,add,events,step,until,tap,field,target,close(){input.dispose();sim.dispose();}};
}
function graphFight(base:BossDefinition,pose:BeatShape){
 const move:GraphMove={id:'test-step',name:'一式',starts:'lead',phases:[1,2],window:[0,600],weight:1,cooldown:3,
   beats:[{id:'lead',pose,attack:'melee',range:145,depth:42,damage:1,windup:.6,active:.25,recovery:.4}]};
 const definition:BossDefinition={...base,speed:0,graph:{transition:1,executeTime:4.5,moves:[move]}};
 return room([solo(definition,373)]);
}
const chapters=['bellsaint','tidalwidow','frostking','sunbeast','ringless'];
const shapes:BeatShape[]=['sweep','return','lift','overhead','lunge','brace','root-cast','snare','crown'];
it.each(chapters)('FR1.5 %s | 同一招式时轴，实际起手帧、蓄力姿势与闪光位置分开',id=>{
 const frames=new Set(),offsets=new Set(),sparks=new Set();
 for(const shape of shapes){
   const r=graphFight(content.bosses[id],shape);
   try{
     r.until(()=>r.foe.action?.phase==='startup'&&r.foe.action.elapsed>.565);
     const clip=foeClip(r.foe,monsterId(r.foe)),g=graphGesture(r.foe.action)!;
     expect(clip).toContain('graph:');
     frames.add(foePresentationModel(r.foe,clip,0).frame);
     offsets.add([g.x,g.tilt,g.height].join(','));sparks.add(g.spark);
   }finally{r.close();}
 }
 expect(frames.size).toBeGreaterThanOrEqual(6);expect(offsets.size).toBe(9);expect(sparks.size).toBe(9);
});
it.each(VAULT_BOSSES)('FR1.5 地窟 %s | 蓄力、释放与回收真实切帧，不停在同一格',id=>{
 const base=vaultBoss(id,{hp:1,speed:1,damage:1}),cadence=new Set();
 for(const shape of shapes){
   const r=graphFight(base,shape);
   try{
     const frame=()=>foePresentationModel(r.foe,foeClip(r.foe,monsterId(r.foe)),0).frame;
     r.until(()=>r.foe.action?.phase==='startup');
     const frames=[];
     while(r.foe.action){frames.push(frame());r.step();}
     expect(new Set(frames).size).toBeGreaterThanOrEqual(3);
     cadence.add(frames.join(','));
   }finally{r.close();}
 }
 expect(cadence.size).toBe(9);
});
const second=(id:string,x=920)=>room([solo({...content.bosses[id],speed:0,damage:1,moves:[],graph:undefined} as BossDefinition,x)],2);
it.each([['rootwarden','thorns'],['bellsaint','resonance'],['tidalwidow','tide'],['frostking','frost'],['sunbeast','star'],['ringless','rift']])
('FR1.5 %s | 实际二阶段地形进场，预警先于危险判定', (id,kind)=>{
 const r=second(id);
 try{
   r.step();
   const marks=r.field()!.marks;expect(marks[0]).toMatchObject({kind,live:false});
   if(['resonance','thorns','tide'].includes(kind))expect(marks).toHaveLength(2);
   r.until(()=>r.field()?.marks.some(m=>m.kind===kind&&m.live)===true);
   if(kind==='thorns'||kind==='tide'){
     r.step(200);
     const next=r.field()!.marks[0];expect(next.rx*next.ry).toBeGreaterThan(marks[0].rx*marks[0].ry);
   }else if(kind==='frost'){
     r.input.setKey('KeyD',true);r.step(8);r.input.setKey('KeyD',false);
     const x=r.p.x;r.step(2);expect(r.p.statuses.iceSlide).toBeGreaterThan(0);expect(r.p.x).toBeGreaterThan(x);
   }else if(kind==='rift'){
     const guests=new Set<string>();
     for(let i=0;i<1200;i++){
       for(const m of r.field()!.marks)if(m.guest&&m.live)guests.add(m.guest);
       r.step();
     }
     expect(guests.size).toBe(5);
   }
 }finally{r.close();}
});
it('FR1.5 星核被击中反烧敌方，不再击中自身',()=>{
 const r=second('sunbeast',453);
 try{
   r.step(46);r.tap();r.until(()=>!!r.field()?.marks.some(m=>m.turned));
   expect(r.events.some(e=>e.moveId==='star-turn'&&e.type==='hit')).toBe(true);
   r.step(95);expect(r.p.hp).toBe(r.p.maxHp);
 }finally{r.close();}
});
it('FR1.5 护主壁垒只为圈内随从挡下伤害，脱离范围不获盾',()=>{
 for(const x of [500,580]){
   const r=room([solo(elite('aegis_aura'),x),solo(common())]);
   try{
     r.step();const ward=r.add.statuses.aegis??0;
     expect(ward>0).toBe(x===500);
     r.tap();r.until(()=>r.add.hp<r.add.maxHp);
     if(x===500){expect(r.add.hp).toBe(r.add.maxHp-1);expect(r.add.statuses.aegis).toBeLessThan(ward);}
     else expect(r.add.maxHp-r.add.hp).toBeGreaterThan(1);
   }finally{r.close();}
 }
});
it('FR1.5 共生减伤 40%；先杀牵引随从，精英立即失去抵抗两秒',()=>{
 const damage=(bond:boolean)=>{
   const r=room([solo(elite(bond?'tether_twin':'swift')),solo(common(),660)]);
   try{r.step();r.tap();r.until(()=>r.foe.hp<r.foe.maxHp);return r.foe.maxHp-r.foe.hp;}finally{r.close();}
 };
 expect(Math.abs(damage(true)-damage(false)*.6)).toBeLessThanOrEqual(1);
 const r=room([solo(elite('tether_twin'),628),solo(common(1))]);
 try{
   r.step();expect(r.foe.statuses.tethered).toBe(1);
   r.tap();r.until(()=>r.add.dead);
   expect(r.foe.statuses.tethered).toBe(0);expect(r.foe.stagger).toBeGreaterThanOrEqual(2-1/60);
   r.until(()=>r.foe.stagger===0);expect(r.field()?.bonds??[]).toHaveLength(0);
 }finally{r.close();}
});
it('FR1.5 缚影落地命中；链上方跳跃及无敌闪避均可通过',()=>{
 for(const evade of ['','Space','ShiftLeft']){
   const r=room([solo(elite('snare_chain'),650)]);
   try{
     r.until(()=>!!r.field()?.marks.find(m=>m.kind==='chain'&&m.progress>.72));
     if(evade)r.tap(evade);
     r.until(()=>!!r.field()?.marks.find(m=>m.kind==='chain'&&m.live));
     expect(r.p.hp<r.p.maxHp,evade).toBe(!evade);
     if(evade==='Space')expect(r.p.z).toBeGreaterThan(37);
   }finally{r.close();}
 }
});
it('FR1.5 半血反震出圈后，破招直接清空剩余架势',()=>{
 const r=room([solo(elite('rebound_shell','echo',200))]);
 const saved=r.sim.checkpoint();saved.enemies[0].hp=110;r.sim.restore(saved);
 try{
   r.tap();r.until(()=>r.foe.hp<110);
   r.until(()=>!!r.field()?.marks.find(m=>m.kind==='shock'));
   r.until(()=>r.foe.statuses.shellCharge>0);
   expect(r.foe.poise).toBeGreaterThan(100);
   r.input.setKey('KeyD',true);r.until(()=>Math.abs(r.foe.x-r.p.x)<73);r.input.setKey('KeyD',false);
   r.tap();r.until(()=>r.foe.poise===0);
   expect(r.foe.statuses.bossCollapse).toBeGreaterThan(2.9);
 }finally{r.close();}
});
it('FR1.5 击杀立刻落露、所有技能减 1.5 秒；焚骸余爆满一秒才结算并放行通关',()=>{
 const r=room([solo(elite('cinder_martyr','echo',1),309)]);
 try{
   const entry=r.sim.checkpoint();entry.player.hp-=80;entry.player.stamina=0;
   entry.player.cooldowns={cinder_slash:4,sky_break:4,heal:4};r.sim.restore(entry);
   r.tap();r.until(()=>r.foe.dead);
   const cds=r.p.cooldowns;
   for(const skill of ['cinder_slash','sky_break'])expect(cds.heal-cds[skill]).toBeCloseTo(1.5,4);
   expect(r.field()!.dew).toHaveLength(1);expect(r.sim.snapshot.complete).toBe(false);
   const start=r.sim.snapshot.time,oldHp=r.p.hp;
   r.until(()=>r.sim.snapshot.time>=start+.95);
   expect(r.field()!.dew).toHaveLength(0);expect(r.p.hp).toBeGreaterThan(oldHp);expect(r.p.stamina).toBeGreaterThanOrEqual(r.p.maxStamina*.25);
   const healed=r.p.hp;
   // The kill slowdown ends between two fixed updates. The ring must hit on
   // the very first crossing of its deadline, not an earlier or later frame.
   while(r.sim.snapshot.time-start+1e-6<1){expect(r.p.hp).toBe(healed);expect(r.sim.snapshot.complete).toBe(false);r.step();}
   expect(r.p.hp).toBeLessThan(healed);expect(r.sim.snapshot.complete).toBe(true);
 }finally{r.close();}
});
it('FR1.6 命中精英显示双章、两条读数，4s 后淡出；普通敌人无双章',()=>{
 for(const d of [elite('rebound_shell','cinder_martyr'),common()]){
   const r=room([solo(d)]);
   try{
     expect(r.target()).toBe('');r.tap();r.until(()=>r.foe.hp<r.foe.maxHp);
     const html=r.target();
     expect(html).toContain('目标生命');expect(html).toContain('目标架势');
     expect(html.match(/data-affix=/g)?.length??0).toBe(d.elite?2:0);
     const start=r.sim.snapshot.time;r.until(()=>r.sim.snapshot.time>=start+4.04);
     expect(r.target()).toContain('data-fading="true"');r.step(20);expect(r.target()).toBe('');
   }finally{r.close();}
 }
});
it('FR1.6 首领跨管分色；真实受击白条停 450ms 然后追上当前血线',()=>{
 const r=room([solo({...content.bosses.rootwarden,hp:2600,moves:[],speed:0,graph:undefined} as BossDefinition)]);
 try{
   const draw=()=>renderToStaticMarkup(createElement(BossHealth,{combat:r.sim.snapshot,boss:r.foe}));
   expect(draw()).toContain('data-boss-layers="5"');
   const saved=r.sim.checkpoint();saved.enemies[0].hp=2081;r.sim.restore(saved);
   r.tap();r.until(()=>r.foe.hp<2081);const t=r.sim.snapshot.time;
   const at=()=>bossLayers(r.foe,r.sim.snapshot.time,r.field()?.ghost);
   expect(at().remaining).toBe(4);expect(draw()).toContain('data-boss-remaining="4"');
   r.until(()=>r.sim.snapshot.time>=t+.41);
   expect(draw()).toContain('data-ghost="hold"');expect(at().trail).toBeCloseTo(2081/2600,5);
   r.until(()=>r.sim.snapshot.time>=t+.54);
   expect(draw()).toContain('data-ghost="drain"');expect(at().trail).toBeLessThan(2081/2600);
   r.until(()=>r.sim.snapshot.time>=t+.72);expect(draw()).not.toContain('data-ghost');
   expect(at().trail).toBe(at().health);
 }finally{r.close();}
});
it('FR1.6 25% 不报警，低于四分之一才有红色警示，并保留减闪设置',()=>{
 const r=room([solo(common())]);
 try{
   r.c.setSettings({reducedFlash:true});
   for(const delta of [0,1]){
     const save=r.sim.checkpoint();save.player.hp=r.p.maxHp/4-delta;
     r.sim.restore(save);r.step();
     const view={...runtime.getSnapshot(),campaign:r.c.state,combat:r.sim.snapshot,screen:'play',scene:'Dungeon',training:false} satisfies UiState;
     const html=renderToStaticMarkup(createElement(HUD,{view}));
     expect(html).toContain('data-soft-flash="true"');
     expect(html.includes('data-low-health="true"')).toBe(delta===1);
     expect(html.includes('danger-vignette')).toBe(delta===1);
     expect(html).toContain('goal-capsule');
   }
 }finally{r.close();}
});
it.each([false,true])('FR1.5 七桥末房：击杀入账但余爆前不进结算，致命=%s',lethal=>{
 const c=Campaign.create('swordsman','standard',null);
 for(const id of ['rootcourt','sevenbridge']){
   const d=content.dungeons[id],q=content.quests[d.mission],p=content.towns[d.town].peoplePositions[q.host];
   c.setTownPosition(p.x-25,p.y);
   expect(c.acceptQuest(q.id,q.host)).toBe(true);expect(c.enterDungeon(id)).toBe(true);
   for(const next of id==='rootcourt'?['kiln','chief',null]:['cages','chief']){
     for(const e of c.spawns())expect(c.recordKill(e.id,e.definition.id)).toBe(true);
     for(const o of c.currentRoom()?.objects??[])if(!o.optional)expect(c.inspectObject(o.id,o)).toBe(true);
     if(next)expect(c.enterRoom(next)).toBe(true);
   }
   if(id==='rootcourt'){expect(c.returnTown()).toBe(true);expect(c.reportQuest(q.id,q.host)).toBe(true);}
 }
 for(const e of c.spawns())if(!e.chief)expect(c.recordKill(e.id,e.definition.id)).toBe(true);
 const prior={campaign:runtime.campaign,combat:runtime.combat,training:runtime.training},kills=c.state.kills;
 const log=runtime.combatLog.slice();
 const sim=new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),difficulty:'standard',seed:19,width:1350});
 const input=new InputController(new EventTarget() as Window);
 try{
   runtime.campaign=c;runtime.combat=sim;runtime.training=false;
   const saved=sim.checkpoint(),foe=saved.enemies[0];
   foe.hp=1;saved.player.x=foe.x-97;saved.player.y=foe.y;
   if(lethal)saved.player.hp=1;
   sim.restore(saved);input.setKey('KeyJ',true);input.setKey('KeyJ',false);
   const advance=()=>{sim.update(1/60,input.sample());runtime.handleCombat(sim.drainEvents(),1/60,0,sim.snapshot);};
   for(let i=0;i<45&&!sim.enemies[0].dead;i++)advance();
   expect(sim.snapshot.field?.pendingBlast).toBe(true);
   expect(c.state.kills).toBe(kills+1);expect(c.state.route).toBe('dungeon');expect(c.roomClear()).toBe(false);
   expect(c.enterRoom('cages',sim.checkpoint(),true)).toBe(false);
   expect(c.finishRun('victory')).toBeNull();
   for(let i=0;i<120&&c.state.route==='dungeon';i++)advance();
   expect(c.state.kills).toBe(kills+1);expect(c.state.result?.reason).toBe(lethal?'death':'victory');
 }finally{input.dispose();sim.dispose();Object.assign(runtime,prior);runtime.combatLog.splice(0,runtime.combatLog.length,...log);runtime.publish();}
});
