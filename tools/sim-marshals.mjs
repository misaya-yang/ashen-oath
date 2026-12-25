// An input replay for the six night marshals. No saved heroes or browser required.
// node tools/sim-marshals.mjs --seed 7 --decision-ms 144 [--detail]
import assert from 'node:assert/strict';
import {parseArgs} from 'node:util';
import {writeFileSync} from 'node:fs';
import {createServer} from 'vite';

const {values}=parseArgs({options:{
  seed:{type:'string',default:'7'},
  'decision-ms':{type:'string',default:'144'},
  detail:{type:'boolean'},
  difficulty:{type:'string',default:'both'},
  json:{type:'string'},
  help:{type:'boolean',short:'h'},
}});
if(values.help){
  console.log('node tools/sim-marshals.mjs [--seed 7] [--decision-ms 144] [--difficulty both|explore|standard|challenge] [--json PATH] [--detail]');
  process.exit(0);
}
const seed=Number(values.seed),cadence=Number(values['decision-ms']);
assert(Number.isSafeInteger(seed)&&seed>=1&&seed<=0xffffffff,'--seed must be a positive uint32');
assert(Number.isInteger(cadence)&&cadence>=17&&cadence<=1000,'--decision-ms must be 17..1000');
assert(['both','explore','standard','challenge'].includes(values.difficulty),'--difficulty expects both|explore|standard|challenge');
const difficulties=values.difficulty==='both'?['standard','challenge']:[values.difficulty];
const timeoutSeconds=150,limit=timeoutSeconds*60;
const ticks=i=>Math.round(i*cadence*60/1000);
const heroes=['assassin','priest','paladin','elementalist','guardian','swordsman','mage'];
const server=await createServer({configFile:false,logLevel:'error',appType:'custom',
  server:{middlewareMode:true,watch:null,ws:false,hmr:false},optimizeDeps:{noDiscovery:true}});
try{
  const load=s=>server.ssrLoadModule('/src/'+s+'.ts');
  const {Campaign}=await load('domain/Campaign');
  const {CombatSystem}=await load('game/combat/CombatSystem');
  const {nightHunts}=await load('data/nightHunts');
  const {nightChief}=await load('game/ai/nightChief');
  const {EMPTY_INPUT}=await load('shared/types');
  const sites=nightHunts.filter(h=>h.rank===7);
  assert.equal(sites.length,6);

  // Both policies follow the enemy and rotate learned main-bar skills and J.
  // The second can spend a decision on a guard, dodge or jump. It only sees
  // the public action clock, position and warnings, never the next AI choice.
  function decide(sim,site,job,book,defend,n){
    const p=sim.player,boss=sim.enemies[0],a=boss.action;
    const dx=boss.x-p.x,d=Math.abs(dx),dy=boss.y-p.y;
    const reach=job==='mage'||job==='elementalist'?116:69;
    const until=a?a.startup-a.elapsed:2;
    const input={...EMPTY_INPUT,x:d>reach||dx*p.dir<0&&d>8?Math.sign(dx):0,y:Math.abs(dy)>16?Math.sign(dy):0};
    const alarm=sim.snapshot.zones.filter(z=>z.team==='enemy'&&z.delay>0&&!z.active&&!z.safe&&z.kind.startsWith('ritual-'))
      .sort((a,b)=>a.delay-b.delay)[0];
    if(defend&&a?.kind==='ritual'&&alarm&&alarm.delay<=.15){
      if(alarm.color==='#ffdf8a')input.parry=true;
      else if(site.army===4&&boss.phase===2&&until<0)input.jump=true;
      else{input.dodge=true;input.x=Math.sign(dx);input.y=p.y>445?-1:1;}
    }else if(defend&&until<.15&&until>0&&d<280&&a?.kind!=='ritual'){
      if(a?.parryable)input.parry=true;
      else{input.dodge=true;input.y=p.y>445?-1:1;}
    }else if(d<reach+105&&Math.abs(dy)<55&&!boss.statuses.bossTransition){
      const bars=book.equipped;
      const slot=[4,0,1,2,3].find(i=>bars[i]&&!p.cooldowns[bars[i]]);
      if(slot===undefined||n%3===0)input.light=input.lightPressed=true;
      else input.skill=slot;
    }
    return input;
  }

  function fight(site,job,defend,difficulty){
    const campaign=Campaign.newGame(job==='mage'?'mage':'swordsman',difficulty,null);
    campaign.state.level=site.level;
    if(job!=='swordsman'&&job!=='mage')assert(campaign.switchProfession(job));
    const player=campaign.getLoadout();
    const definition=nightChief(site,{difficulty,entryLevel:site.level,events:{musterBalanceV6:true}});
    const sim=new CombatSystem({player,width:1650,difficulty,seed,spawn:{x:176,y:445},
      enemies:[{id:'chief',x:925,y:445,pack:0,chief:true,definition}]});
    try{
      const boss=sim.enemies[0],p=sim.player;
      let damage=0,parries=0,dodges=0,frames=0,firstContact=0,inputs=0,phase=0,last=0,frameLoss=0,maxBlow=0,protectedFrames=0,protectedAtLast=0;
      for(let n=0;frames<limit&&!p.dead&&!boss.dead;n++){
        const input=decide(sim,site,job,player,defend,n);inputs++;
        const hold={...EMPTY_INPUT,x:input.x,y:input.y};
        for(let i=ticks(n);i<ticks(n+1)&&frames<limit;i++){
          const old=p.hp,locked=!!sim.snapshot.bossTransition;
          sim.update(1/60,i===ticks(n)?input:hold);
          frameLoss+=Math.max(0,old-p.hp);
          if(locked&&firstContact)protectedFrames++;
          frames++;
          for(const e of sim.drainEvents()){
            if(e.type==='hit'&&e.amount>0&&(e.targetId===boss.uid||e.targetId===p.uid)){if(!firstContact)firstContact=frames;last=frames;protectedAtLast=protectedFrames;}
            if(e.type==='phase'&&e.actorId===boss.uid)phase=frames;
            if(e.type==='hit'&&e.targetId===p.uid){damage+=e.amount;maxBlow=Math.max(maxBlow,e.amount);}
            if(e.type==='parry')parries++;
            if(e.phase==='evade')dodges++;
          }
          if(p.dead||boss.dead)break;
        }
      }
      return {army:site.army,boss:site.id,level:site.level,job,difficulty,policy:defend?'defend':'attack',contactSeconds:firstContact?(last-firstContact)/60:0,activeSeconds:firstContact?(last-firstContact-protectedAtLast)/60:0,lockedSeconds:protectedAtLast/60,firstContact:firstContact/60,phase:phase/60,inputs,playerMaxHp:p.maxHp,bossMaxHp:boss.maxHp,remainingHp:p.hp,bossRemaining:boss.hp,damage,frameLoss,peakHitFraction:maxBlow/p.maxHp,frameInjury:frameLoss/p.maxHp,win:boss.dead&&!p.dead,loss:p.dead&&!boss.dead,draw:p.dead&&boss.dead,injury:damage/p.maxHp,parries,dodges,seconds:frames/60};
    }finally{sim.dispose();}
  }

  function row(label,...cells){
    console.log(label.padEnd(16)+cells.map(cell=>String(cell).padStart(9)).join(''));
  }
  function summarize(tag,runs){
    const sum=k=>runs.reduce((v,r)=>v+Number(r[k]),0);
    const n=runs.length,wins=sum('win'),losses=sum('loss'),draws=sum('draw');
    row(tag,wins+'/'+n,losses,draws,n-wins-losses-draws,runs.filter(r=>!r.injury).length,
      (100*sum('injury')/n).toFixed(1)+'%',sum('parries'),sum('dodges'),(sum('seconds')/n).toFixed(2));
  }
  const all=[];
  console.log('seed='+seed+' | decision='+cadence+'ms | recommended rank, starter gear, no assist or flasks');
  console.log('Injury = cumulative HP damage / max HP before healing. Mean(s) = all wall times. Raw JSON also records net per-tick HP decreases, active contact seconds excluding the phase lock and simultaneous KOs. Timeout = '+timeoutSeconds+'s (censored, not victories).');
  for(const difficulty of difficulties)for(const defend of [false,true]){
    const runs=[];
    console.log('\n'+difficulty+' | '+(defend?'Attack + timed defense':'Attack only'));
    row('Army:Lv','Wins','Loss','Both KO','Timeout','Clean','Injury','Parry','Evade','Mean(s)');
    for(const site of sites){
      const group=heroes.map(job=>fight(site,job,defend,difficulty));
      runs.push(...group);
      summarize(site.army+':'+site.level,group);
      if(values.detail)for(const r of group)summarize('  '+r.job,[r]);
    }
    summarize('Total',runs);all.push(...runs);
  }
  if(values.json)writeFileSync(values.json,JSON.stringify({seed,cadence,timeoutSeconds,policy:'v5 M12 (same decisions and default loadout); first observed contact to last = contactSeconds',runs:all},null,2)+'\n');
}finally{await server.close();}
