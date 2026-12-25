import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type Difficulty} from '../../src/shared/types';
import {content,type DungeonDefinition} from '../../src/data/content';
import {SAVE_KEY} from '../../src/save/storage';

const sites=Object.values(content.dungeons).filter(d=>!d.side&&d.boss).sort((a,b)=>a.chapter-b.chapter);
const mem=(initial?:string)=>{const bytes=new Map<string,string>(initial?[[SAVE_KEY,initial]]:[]);return{bytes,storage:{getItem:(k:string)=>bytes.get(k)??null,setItem:(k:string,v:string)=>{bytes.set(k,v);}}};};
function depart(site:DungeonDefinition,diff:Difficulty){
 const m=mem(),c=Campaign.newGame('swordsman',diff,m.storage);
 for(const earlier of sites.filter(d=>d.chapter<site.chapter)){c.state.quests[earlier.mission]='complete';c.state.defeated.push(earlier.boss!);}
 c.state.quests[site.mission]='active';c.state.level=site.level;
 expect(c.enterDungeon(site.id,diff)).toBe(true);
 // Start at the doorway of the naturally generated chief chamber.
 c.state.run!.room=c.currentDungeon()!.rooms.find(r=>r.chief)!.key;c.save();
 return {c,m};
}
function battle(c:Campaign){
 const room=c.currentRoom()!,r=c.state.run!,b=c.roomBattle()!;
 return new CombatSystem({player:c.getLoadout(),difficulty:r.difficulty,width:room.width??1280,spawn:{x:176,y:445},
  roomTactic:c.currentRoomTactic(),waves:room.waves,seed:7,enemies:b.enemies,wavePacks:b.wavePacks,announceOpeningPack:b.announceOpeningPack});
}
describe('new story duel contracts, independent of the player’s current equipment',()=>{
 it.each(sites)('fresh standard/challenge and reloaded expedition: $id keeps its contract; exploration and codex stats remain distinct',site=>{
  const figures=[];
  for(const diff of ['explore','standard','challenge'] as const){
   const {c,m}=depart(site,diff),fromSave=Campaign.load(m.storage)!;
   const chief=(g:Campaign)=>g.roomBattle()!.enemies.find(e=>e.chief)!.definition;
   const f=chief(c),f2=chief(fromSave),authored=content.bosses[site.boss!];
   expect(f2.id).toBe(authored.id);expect(f2.hp).toBe(f.hp);expect(f2.poise).toBe(f.poise);
   expect(f.xp).toBe(authored.xp);expect(f.reward).toBe(authored.reward);
   expect(f.moves.map(m=>m.id)).toEqual(authored.moves.map(m=>m.id));
   if(diff==='explore')expect(f.hp).toBe(Math.round(authored.hp*1.08));
   else{
    expect(f.phaseTwoPoise!).toBeLessThan(f.poise);
    expect(f.phaseTwoPoise!).toBeGreaterThan(authored.poise);
    // A late upgrade must not secretly add any boss health/poise. Never touch combat HP.
    fromSave.state.forge.weapon=8;fromSave.state.level+=2;
    expect(chief(fromSave).hp).toBe(f.hp);expect(chief(fromSave).poise).toBe(f.poise);
   }
   figures.push(f.hp);
  }
  expect(figures[1]).toBeGreaterThan(figures[0]);expect(figures[2]).toBeGreaterThan(figures[1]);
 });
 it('old, partly fought v2 marching chief: retains the original bar, remainder, and exact source bytes after cold load',()=>{
  const raw=readFileSync(new URL('../../design/playtest/v6/M3/sunbeast-earned.json',import.meta.url),'utf8'),m=mem(raw);
  const c=Campaign.load(m.storage)!;expect(c.state.run!.events.marchingReserves).toBe(true);
  const s=battle(c);try{s.restore(c.checkpoint()!);
   const boss=s.enemies.find(e=>e.boss)!;
   // These values originate from the existing M3 earned fixture, not M5 parameters.
   expect([boss.definitionId,boss.hp,boss.maxHp,boss.phase]).toEqual(['sunbeast',4556,6953,1]);
   expect(c.state.run!.events.musterBalanceV6).toBeUndefined();expect(m.bytes.get(SAVE_KEY)).toBe(raw);
  }finally{s.dispose();}
 });
 it('the first charge warning and the actual moving shoulder share a real clock; a standing player can still be hit',()=>{
  const {c}=depart(sites[0],'standard'),s=battle(c),boss=s.enemies.find(e=>e.boss)!;
  let onset=-1,entered=-1,impact=-1,startup=0,firstX=0,marked=0,drift=0;
  try{for(let n=0;n<1100;n++){
   // Move towards the boss until he plants the shoulder; then stop and watch.
   s.update(1/60,onset<0?{...EMPTY_INPUT,x:1}:EMPTY_INPUT);
   const a=boss.action,ev=s.drainEvents(),z=s.snapshot.zones.find(v=>v.owner===boss.uid&&v.sourceMove==='armor_charge'&&!v.active);
   if(a?.id==='armor_charge'&&a.phase==='startup'&&onset<0){onset=n;startup=a.startup;firstX=boss.x;}
   if(onset>=0&&entered<0&&a?.id==='armor_charge'&&a.phase==='startup'){
    if(z){marked++;drift=Math.max(drift,Math.abs((a.startup-a.elapsed)-z.delay));}
    expect(boss.x).toBeCloseTo(firstX,3);
   }
   if(onset>=0&&entered<0&&a?.id==='armor_charge'&&a.phase==='active')entered=n;
   if(ev.some(e=>e.type==='hit'&&e.targetId===s.player.uid&&e.moveId==='armor_charge')){impact=n;break;}
  }
  expect(onset).toBeGreaterThan(0);expect(startup).toBeGreaterThan(.70);
  expect(entered-onset).toBeGreaterThanOrEqual(42);expect(marked).toBeGreaterThan(37);expect(drift).toBeLessThan(.04);
  expect(impact).toBeGreaterThanOrEqual(entered);expect(s.player.hp).toBeLessThan(s.player.maxHp);
  }finally{s.dispose();}
 });
});
