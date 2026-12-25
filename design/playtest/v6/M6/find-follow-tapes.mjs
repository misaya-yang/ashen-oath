// Rehearse only public physical controls against the unedited first M5 vault room.
// Search is over button placement/timing, never enemy properties, player gear or ranks.
import fs from'node:fs';import path from'node:path';import{fileURLToPath}from'node:url';import{game,service,roles,menus,sha}from'./vault-sequence.mjs';
const D=path.dirname(fileURLToPath(import.meta.url)),clean=!!process.env.PIN_TAPES,dirs={left:'KeyA',right:'KeyD',up:'KeyW',down:'KeyS'},instructions={
 swordsman:[['Digit1'],'aux_heel_quake'],mage:[['KeyJ'],'aux_frost_sink'],paladin:[['Digit3','Digit1'],'paladin_cross'],assassin:[['Digit1'],'assassin_fan'],guardian:[['Digit1'],'guardian_boomerang'],priest:[['KeyI'],'priest_quake'],elementalist:[['Digit2'],'elementalist_blink']};
const sl=v=>({time:v.time,x:v.player.x,y:v.player.y,dir:v.player.dir,pose:v.player.pose,hp:v.player.hp,energy:[v.player.stamina,v.player.mana],follow:v.followUp??null,act:v.player.action?.id??null,ability:v.followConfirmation??null,hudIds:v.activeFollowSkillIds??null});
function replay(role,config,off=0){
 const {pre,forward,delay,lag,y}=config,g=game(role,true,'town-vault'),s=g.sim;let seq=0,frameMark=null,ready=null,fire=-100,next=pre,link,preview=[],attempts=0;const [commands,target]=instructions[role];
 try{for(let f=0;f<335;f++){
  const a=s.snapshot,p=a.player,reach=a.followUp?.skill===target,cmd=[],rx=Math.sign(forward),xf=rx>0?'KeyD':'KeyA';
  if(f<off){g.step();continue;}const n=f-off;
  if(n<pre&&n<Math.abs(forward))cmd.push(xf);if(y&&n<Math.abs(y))cmd.push(y>0?'KeyS':'KeyW');
  if(n===next&&seq<commands.length){cmd.push(commands[seq++]);next+=delay;}
  if(reach){if(!ready){ready=sl(a);frameMark=n;}if(preview.length<8)preview.push([n,a.followUp.name,a.followUp.remaining]);}
  if(frameMark!=null&&n-frameMark>=lag&&reach&&n-fire>=10){if(a.followUp.direction)cmd.push(dirs[a.followUp.direction]);const key=g.keyFor(target);if(!key)break;cmd.push(key);fire=n;attempts++;}
  g.step(cmd);link=g.events.find(e=>e.type==='action'&&e.phase==='class-link'&&e.kind===menus[role]);if(link){for(let q=0;q<16;q++)g.step();break;}
  if(n>next+125&&frameMark===null||p.dead||frameMark!=null&&n-frameMark>116)break;
 }const st=g.summary;return {role,scene:st.site,room:st.entry,seed:st.seed,origin:st.origin,originSHA:st.sha,expected:menus[role],target,config,offset:off,firstReady:frameMark,ready,preview,attempts,fireFrame:fire>=0?fire:null,link:link&&[link.f,link.t,link.kind,link.moveId,link.targetId,link.text],edges:g.ops,terminal:sl(s.snapshot),eventTail:g.events.filter(e=>['class-link','class-link-ready'].includes(e.phase)||e.type==='hit'&&e.actorId==='player'||e.kind==='parry'||e.type==='action'&&e.actorId==='player'&&e.phase==='start'||e.type==='hit'&&e.targetId==='player').slice(-13).map(e=>[e.f,e.type,e.kind,e.phase,e.moveId,e.targetId,e.amount])};
 }finally{g.dispose();}
}
const offsets=[0,1,2,3,4];const outfile=process.env.OUTFILE??path.join(D,'combat-tapes.json');
try{const summary={basis:'M5 bd32e1d frozen CPU; unedited M5 origin via newGame/switchProfession/enterDelve. Real 10 enemy AI; no calls to hit, no manually assigned position, loads, HP, resource, cooldown or foe status.',cases:[]};for(const role of process.argv.length>2?process.argv.slice(2):roles){
 const base=process.env.CONFIGS?JSON.parse(fs.readFileSync(process.env.CONFIGS)).cases.find(x=>x.role===role)?.config:null;
 const cands=base?[base]:[];if(!base){let times=[24,32,45,52,64,75,90,112,152,180,205,0,8,16];if(role==='guardian')times=[60,78,96,108,122,134,140,150,160,175,190,210,240,260,285,302,325];
 for(const t of times)for(const reach of [0,Math.min(34,t),Math.min(65,t),-Math.min(22,t)])for(const dg of role==='paladin'?[36,45,58]:[40])for(const y of [0,20,-20]){
  cands.push({pre:t,forward:reach,delay:dg,lag:9,y});}}
 let best,good=0,n=0;for(const c of cands){const row=replay(role,c);n++;if(!best||(row.firstReady!=null&&best.firstReady==null))best=row;if(row.link){best=row;good=1;break;}}
 const runs=best?.link?offsets.map(om=>{const preferred=replay(role,best.config,om);if(preferred.link)return preferred;for(const c of cands){const other=replay(role,c,om);if(other.link)return other;}return preferred;}):[]; summary.cases.push({...best,candidatesTried:n,offsets:runs.map(z=>({offset:z.offset,config:z.config,firstReady:z.firstReady,fire:z.fireFrame,link:z.link??null,physicalEdges:z.edges}))});
 console.log(role,good,n,best?.config,'ready',best?.firstReady,'link',best?.link,'offsets',runs.map(x=>!!x.link)); }
 console.log('writing',outfile);fs.writeFileSync(outfile,JSON.stringify(summary,null,1)+'\n');if(summary.cases.some(q=>!q.link))process.exitCode=1;
}finally{await service.close();}
