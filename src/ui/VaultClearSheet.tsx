import {content} from '../data/content';
import {PROFESSIONS} from '../data/professions';
import type {CampaignState,RunResult} from '../domain/types';
import {nextVaultGoal,vaultClearMetrics,type VaultClearMetrics,type VaultClearRecord} from '../domain/vaultClearRecords';
import {num} from './components';
import './vault-clear-sheet.css';

export function vaultClearTime(tenths:number):string{
  return Math.floor(tenths/600)+':'+String(Math.floor(tenths/10)%60).padStart(2,'0')+'.'+tenths%10;
}

const metrics=[
  {key:'tenths',label:'最快通关',format:vaultClearTime,better:'快',worse:'慢',difference:(n:number)=>(n/10).toFixed(1)+' 秒'},
  {key:'combo',label:'最高连击',format:num,better:'多',worse:'少',difference:(n:number)=>num(n)+' 连击'},
  {key:'damage',label:'最少受伤',format:num,better:'少受',worse:'多受',difference:(n:number)=>num(n)+' 伤害'},
] as const;

const goals:Record<keyof VaultClearMetrics,{label:(n:number)=>string;tip:string}>={
  tenths:{label:n=>'在 '+vaultClearTime(n)+' 内通关',tip:'把范围技留给第二波，同时打击更多敌人。'},
  combo:{label:n=>'打出 '+num(n)+' 连击',tip:'聚拢一波敌人，再用普攻接多段技能。'},
  damage:{label:n=>n===0?'零伤通关':'承受伤害不超过 '+num(n),tip:'闪过整套首领连招，等收势再反击。'},
};

export function VaultClearSheet({state,result,record}:{state:CampaignState;result:RunResult;record:VaultClearRecord}){
  const current=vaultClearMetrics(result),{best,previousBest}=record;
  const goal=nextVaultGoal(current,best,result.grade),goalCopy=goals[goal.metric];
  const career=state.profession?PROFESSIONS[state.profession].name:content.classes[state.classId].name;
  const difficulty=content.difficulties[state.run?.difficulty??state.difficulty].name;
  return <section className="vault-clear-sheet" aria-labelledby="vault-clear-title">
    <div className="vault-clear-heading">
      <h2 id="vault-clear-title">个人纪录</h2>
      <span>{career} · {difficulty}{result.delve?.mode==='dungeon'&&result.delve.hunt?' · 深度 '+result.delve.hunt.tier:''}</span>
    </div>
    <dl className="vault-clear-metrics" aria-label={previousBest?'本局与此前最佳战绩':'首份战绩'}>
      {metrics.map(({key,label,format,better,worse,difference})=>{
        const change=previousBest?current[key]-previousBest[key]:0;
        const improved=key==='combo'?change>0:change<0;
        return <div key={key} data-record-metric={key}>
          <dt>{label}</dt><dd>{format(best[key])}</dd>
          {previousBest&&<dd className="vault-clear-change" data-improved={improved||undefined}>
            {change===0?'本局追平':`${improved?'破纪录 · '+better:'本局'+worse} ${difference(Math.abs(change))}`}
          </dd>}
        </div>;
      })}
    </dl>
    <div className="vault-clear-goal">
      <div><span>下趟目标</span><strong>{goalCopy.label(goal.target)}</strong></div>
      <p>{goalCopy.tip}</p>
    </div>
  </section>;
}
