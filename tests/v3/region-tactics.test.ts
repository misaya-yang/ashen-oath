import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {newDelve,delveDungeon,deployDelve,readDelve} from '../../src/data/delves';
import {vaultBoss,VAULT_BOSSES} from '../../src/data/vaultEnemies';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type EnemyDefinition} from '../../src/shared/types';

const chief:EnemyDefinition[]=[
 ...['rootwarden','bellsaint','tidalwidow','frostking','sunbeast','ringless'].map(id=>content.enemies[id]),
 ...VAULT_BOSSES.map(id=>vaultBoss(id,{hp:1,damage:1,speed:1})),
];
for(const boss of chief)it(boss.name+' responds to a distant target, commits to the follow-up and leaves recovery',()=>{
 const player=Campaign.newGame('swordsman','standard',null).getLoadout();
 player.stats.maxHp=3000;
 const sim=new CombatSystem({player,difficulty:'standard',width:1574,seed:71,spawn:{x:176,y:445},
   enemies:[{id:'chief',x:1150,y:445,pack:0,chief:true,definition:boss}]});
 try{
   const e=sim.enemies[0],sequences:string[]=[],move=boss.id+'-pursuit';
   let last='',first=-1,released=false,close=1000;
   for(let i=0;i<900;i++){
     sim.update(1/60,EMPTY_INPUT);sim.drainEvents();
     const a=e.action,k=a?.id??'';
     close=Math.min(close,Math.abs(sim.player.x-e.x));
     if(k===move&&first<0)first=i;
     if(k===move&&a?.phase==='active')released=true;
     if(k&&last!==k)sequences.push(k);
     last=k;
   }
   expect(first,sequences.join(',')).toBeGreaterThan(30);
   expect(first).toBeLessThan(620);
   expect(released).toBe(true);
   const index=sequences.indexOf(move);
   expect(sequences[index+1]?.startsWith(move+':'),sequences.join(',')).toBe(true);
   expect(sequences.length).toBeGreaterThan(index+2);
   expect(close).toBeLessThan(600);
 }finally{sim.dispose();}
});

it('regional reserves rotate between actual rooms without replacing any saved reward or loot identity',()=>{
 const current=newDelve('dungeon',15),previous=readDelve({...current,roster:3})!;
 const roster=(run:typeof current)=>{
   const dungeon=delveDungeon(readDelve(JSON.parse(JSON.stringify(run)))!,'sanctuary');
   return dungeon.rooms.flatMap(room=>deployDelve(run,dungeon,room));
 };
 const units=roster(current),old=roster(previous);
 const paid=(team:typeof units)=>team.filter(u=>!u.id.includes('/reserve')).map(u=>[u.id,u.definition.id,u.definition.xp,u.definition.reward]);
 expect(paid(units)).toEqual(paid(old));
 for(const [room,id] of [[2,'vault-belltower'],[4,'vault-tidecaller'],[6,'vault-ember-ram']] as const){
   const formation=units.filter(u=>u.id.startsWith('vault-'+room+'/reserve')&&u.definition.id===id);
   expect(formation.length).toBeGreaterThan(1);
   expect(formation.some(u=>u.pack===0)).toBe(true);
   expect(formation.some(u=>u.pack===1)).toBe(true);
   expect(formation.every(u=>!u.definition.xp&&!u.definition.reward)).toBe(true);
   expect(old.some(u=>u.definition.id===id)).toBe(false);
 }
});
