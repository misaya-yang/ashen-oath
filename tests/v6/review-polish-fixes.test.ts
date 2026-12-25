import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe,expect,it} from 'vitest';
import banks from '../../src/game/audio/impact-samples.json';
import {impactDecodePlan} from '../../src/game/audio/ImpactSamples';
import {Campaign} from '../../src/domain/Campaign';
import {nightHunts,standardMarshalPressure} from '../../src/data/nightHunts';
import {MAX_LEVEL,PARAGON_XP_STEP} from '../../src/domain/progression';
import {nightChief} from '../../src/game/ai/nightChief';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {runtime} from '../../src/game/Runtime';
import {HUD} from '../../src/ui/HUD';

describe('V6 Review & Polish Regressions',()=>{
  it('interleaves take 0 of critical combat SFX before secondary takes while preserving every authored sample',()=>{
    const plan=impactDecodePlan();
    const total=Object.values(banks).reduce((sum,list)=>sum+list.length,0);
    expect(plan).toHaveLength(total);
    expect(new Set(plan.map(j=>`${j.group}:${j.name}`)).size).toBe(total);

    const groupCount=Object.keys(banks).length;
    const firstWave=plan.slice(0,groupCount);
    expect(firstWave.every(j=>j.index===0)).toBe(true);
    expect(new Set(firstWave.map(j=>j.group)).size).toBe(groupCount);

    const parryIdx=plan.findIndex(j=>j.group==='parry-ring'&&j.index===0);
    const bladeIdx=plan.findIndex(j=>j.group==='blade-light'&&j.index===0);
    const hurtIdx=plan.findIndex(j=>j.group==='hero-hurt'&&j.index===0);
    const secondTakeIdx=plan.findIndex(j=>j.index===1);
    expect(parryIdx).toBeGreaterThanOrEqual(0);
    expect(parryIdx).toBeLessThan(6);
    expect(bladeIdx).toBeLessThan(6);
    expect(hurtIdx).toBeLessThan(12);
    expect(secondTakeIdx).toBe(groupCount);
  });

  it('displays Paragon XP progress in the town HUD once the hero reaches max level',()=>{
    const c=Campaign.create('swordsman','standard',null);
    c.state.level=MAX_LEVEL;
    c.state.xp=0;
    c.state.paragonLevel=3;
    c.state.paragonXp=1850;
    const sim=new CombatSystem({player:c.getLoadout(),width:1600,enemies:[],difficulty:'standard'});
    const prior=runtime.campaign;
    runtime.campaign=c;
    try{
      const html=renderToStaticMarkup(createElement(HUD,{
        view:{...runtime.getSnapshot(),screen:'play',scene:'Town',focused:true,training:false,campaign:c.state,combat:sim.snapshot},
      }));
      expect(html).toContain(`铭阶+3 · 1,850 / ${PARAGON_XP_STEP}`);
      expect(html).toContain('aria-label="铭阶经验"');
      expect(html).toContain('aria-valuenow="1850"');
      expect(html).toContain(`aria-valuemax="${PARAGON_XP_STEP}"`);
    }finally{
      runtime.campaign=prior;
      sim.dispose();
    }
  });

  it('keeps Standard Red Crown damage tempered below the old 1.30x outlier spike',()=>{
    const redCrown=nightHunts.find(h=>h.rank===7&&h.army===4)!;
    const frostBanner=nightHunts.find(h=>h.rank===7&&h.army===3)!;
    expect(standardMarshalPressure(4)).toBeLessThan(1);
    const redStd=nightChief(redCrown,{difficulty:'standard',entryLevel:redCrown.level,events:{musterBalanceV6:true}});
    const frostStd=nightChief(frostBanner,{difficulty:'standard',entryLevel:frostBanner.level,events:{musterBalanceV6:true}});
    expect(redStd.damage).toBeLessThan(frostStd.damage);
  });
  it('keeps six Standard marshals within the PRD under real attack and timed-defense inputs',()=>{
    // Changing only a damage constant previously let all 42 defended runs win.
    // Reuse the public 144ms controller; do not invent synthetic damage or a second bot.
    const cwd=fileURLToPath(new URL('../../',import.meta.url));
    const dir=mkdtempSync(join(tmpdir(),'ashen-marshal-test-'));
    try{
      const receipt=join(dir,'result.json');
      execFileSync(process.execPath,['tools/sim-marshals.mjs','--seed','7','--decision-ms','144',
        '--difficulty','standard','--json',receipt],{cwd,timeout:90_000,stdio:'pipe'});
      type Fight={army:number;job:string;policy:'attack'|'defend';win:boolean;injury:number;activeSeconds:number};
      const {runs}=JSON.parse(readFileSync(receipt,'utf8')) as {runs:Fight[]};
      for(const policy of ['attack','defend'] as const){
        const rows=runs.filter(r=>r.policy===policy);
        expect(new Set(rows.map(r=>r.army+':'+r.job)).size).toBe(42);
        expect(rows).toHaveLength(42);
        const mean=(score:(r:Fight)=>number)=>rows.reduce((sum,r)=>sum+score(r),0)/rows.length;
        const winRate=mean(r=>Number(r.win));
        const [minWins,maxWins]=policy==='attack'?[.20,.38]:[.75,.92];
        expect(winRate,policy+' win rate').toBeGreaterThanOrEqual(minWins);
        expect(winRate,policy+' win rate').toBeLessThanOrEqual(maxWins);
        const duration=mean(r=>r.activeSeconds);
        expect(duration,policy+' active seconds').toBeGreaterThanOrEqual(40);
        expect(duration,policy+' active seconds').toBeLessThanOrEqual(75);
        if(policy==='defend'){
          const injury=mean(r=>r.injury);
          expect(injury,'cumulative injury').toBeGreaterThanOrEqual(.20);
          expect(injury,'cumulative injury').toBeLessThanOrEqual(.45);
        }
      }
    }finally{rmSync(dir,{recursive:true,force:true});}
  },100_000);

});
