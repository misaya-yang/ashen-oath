// Run both play styles through production CombatSystem. A faster kill alone
// cannot distinguish better handling from a boss that never fought back.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const dir=mkdtempSync(join(tmpdir(),'ashen-duels-'));
function run(tool,...args){
 const path=join(dir,'results.json');
 execFileSync(process.execPath,['tools/'+tool+'.mjs','--seed','7','--decision-ms','144',...args,'--json',path],
   {stdio:['ignore','inherit','inherit']});
 return JSON.parse(readFileSync(path,'utf8'));
}
function cohort(rows,mode){
 const fights=rows.filter(f=>f.difficulty===mode);
 assert.equal(fights.length,42);
 assert.equal(new Set(fights.map(f=>f.boss+'/'+f.job)).size,42);
 assert(!fights.some(f=>f.timeout||f.draw),'Incomplete replay or simultaneous KO');
 const wins=fights.filter(f=>f.win).length;
 const avg=key=>fights.reduce((n,f)=>n+f[key],0)/42;
 return {wins,seconds:avg('activeSeconds'),injury:avg('injury')};
}
try{
 const assault=run('sim-story-bosses','--policy','attack');
 const defense=run('sim-story-bosses','--policy','defend');
 const {runs}=run('sim-marshals','--difficulty','both');
 for(const branch of ['road','risk']){
  const attack=run('sim-story-bosses','--crossing',branch,'--policy','attack');
  const defend=run('sim-story-bosses','--crossing',branch,'--policy','defend');
  for(const mode of ['standard','challenge']){
   const a=cohort(attack.rows,mode),d=cohort(defend.rows,mode);
   console.log('crossing',branch,mode,{attack:a,defend:d});
   assert(d.wins>a.wins&&a.injury>d.injury,'Crossing should reward guarding or moving');
   assert(d.seconds>=18&&d.seconds<=48,'Crossing combat duration drift');
   if(mode==='challenge')assert(a.wins<30&&d.wins>=28,'Check the challenge counters and their escape windows');
   for(const group of defend.summary.filter(s=>s.difficulty===mode)){
    const victories=defend.rows.filter(f=>f.boss===group.boss&&f.difficulty===mode&&f.win);
    assert(victories.length&&victories.every(f=>f.phaseEvents>0&&f.attacks.length>=2),
     group.boss+' must be beatable and engage before dying');
   }
  }
 }
 for(const mode of ['standard','challenge']){
  const a=cohort(assault.rows,mode),d=cohort(defense.rows,mode);
  console.log(mode,'story',{attack:a,defend:d});
  assert(d.wins>a.wins&&a.injury>d.injury,'Guard and dodge must beat blind offense');
  assert(defense.summary.filter(b=>b.difficulty===mode).every(b=>b.wins>0),'A story boss blocked all seven routes');
  for(const boss of defense.summary.filter(s=>s.difficulty===mode)){
   assert(boss.active>=40&&boss.active<=75,boss.boss+' outside 40–75s');
  }
  for(const policy of ['attack','defend']){
   const row=cohort(runs.filter(r=>r.policy===policy),mode);
   console.log(mode,'marshals',policy,row);
   const rate=row.wins/42;
   assert(row.seconds>=40&&row.seconds<=75,'Marshal duration outside 40–75s');
   if(policy==='attack')assert(rate>=.20&&rate<=.38,'Marshal offense outside 20–38%');
   else{
    assert(rate>=.75&&rate<=.92,'Marshal defense outside 75–92%');
    assert(row.injury>=.20&&row.injury<=.45,'Marshal injury outside 20–45%');
   }
  }
 }
}finally{rmSync(dir,{recursive:true,force:true});}
