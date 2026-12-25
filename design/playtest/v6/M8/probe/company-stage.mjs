// Recorded commands only; no actor/AI/timer mutation. Used equally on the old and current checkout.
import fs from 'node:fs';import {createServer} from 'vite';
const vite=await createServer({configFile:false,logLevel:'error',server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}});
try{
const load=id=>vite.ssrLoadModule('/src/'+id+'.ts');
const {CombatSystem}=await load('game/combat/CombatSystem'),{Campaign}=await load('domain/Campaign'),{content}=await load('data/content'),
 {districtCombat}=await load('data/regionalEncounters'),{EMPTY_INPUT}=await load('shared/types'),{InputController}=await load('game/combat/bindings');
const make=(defs,spawn={x:350,y:445})=>new CombatSystem({player:Campaign.newGame('swordsman','standard',null).getLoadout(),difficulty:'standard',width:1280,seed:23,spawn,
 enemies:defs.map(([id,kind,x,y])=>({id,definition:{...content.enemies[kind],...districtCombat[kind]},x,y,pack:0}))});
const path='tests/v2/fixtures/tidalwell-steps-first-earned-harpoon.raw.json',c=new Campaign(JSON.parse(fs.readFileSync(path)),null),a=new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),width:c.currentRoom().width||1280,difficulty:'standard',seed:c.state.runCounter+17,spawn:{x:176,y:445}});
a.restore(c.checkpoint());
const edges=[[0,'KeyD',true],[117,'KeyD',false],[287,'KeyD',true],[287,'KeyS',true],[287,'ShiftLeft',true],[288,'ShiftLeft',false],[291,'KeyS',false],[313,'KeyD',false],[314,'KeyA',true],[314,'KeyJ',true],[316,'KeyA',false],[316,'KeyJ',false]];
const realKeys=new InputController(new EventTarget());
const simulate=(s,ticks,control)=>{
 let prior={};const transitions=[],receipts=[],physical=[],frames=[];
 for(let f=0;f<ticks;f++){
  s.update(1/60,control(f,s));const batch=s.drainEvents();
  for(const e of batch){if(e.kind==='company-cue')receipts.push({f,...e});else if(e.type==='hit'||e.type==='projectile')physical.push([f,e.type,e.actorId,e.targetId??'',e.moveId,e.amount??0]);}
  for(const foe of s.enemies){const old=prior[foe.uid]??'',cue=foe.companyCue, state=foe.aiState;
   if(old!==state&&['挡在叉手前','让出冲锋线','松弦侧步','换翼再射'].includes(state))transitions.push([f,foe.uid,state]);
   prior[foe.uid]=state;
   if(cue)frames.push([f,foe.uid,cue.beat,+cue.age.toFixed(6),+foe.x.toFixed(4),+foe.y.toFixed(4),foe.pose]);
  }
 }s.dispose();return {transitions,receipts,physical,frames};
};
const output={};output.steps=simulate(a,356,(i)=>{for(const [f,k,b] of edges)if(i===f)realKeys.setKey(k,b);return realKeys.sample()});realKeys.dispose();
for(const approach of [false,true]){
 let seen=false,stepped=false;output['cinderbow-'+approach]=simulate(make([['kiln/mob1','cinderbow',615,445]]),520,(_,s)=>{
 const e=s.enemies[0],p=s.player;seen||=e.action?.id==='cinderbow-0';stepped||=e.aiState==='松弦侧步';const dx=e.x-p.x,dy=e.y-p.y;
 return {...EMPTY_INPUT,x:approach&&seen&&!stepped&&dx>-44?1:0,y:approach&&seen?(stepped?-1:Math.abs(dy)>7?Math.sign(dy):0):0};});
}
for(const [tag,units] of Object.entries({harpoon:[['rear','harpooner',686,445]],rush:[['rush','thornhound',690,445],['walker','ashbone',574,445]],empty:[['walker','ashbone',574,445]],offset:[['rush','thornhound',690,445],['walker','ashbone',574,548]],caster:[['caster','starseer',686,445]]}))output[tag]=simulate(make(units),500,()=>EMPTY_INPUT);
fs.writeFileSync(process.argv[2],JSON.stringify(output));
}finally{await vite.close();}
