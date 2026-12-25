import {content} from '../data/content';
import type {ClassId,Difficulty,ProfessionId} from '../shared/types';
import {isProfession} from './professionBars';
import type {CampaignState,RunResult} from './types';

type Career=ClassId|ProfessionId;
export interface VaultClearMetrics {
  tenths:number;
  combo:number;
  damage:number;
}
export interface VaultClearRecord {
  runId:string;
  best:VaultClearMetrics;
  previousBest?:VaultClearMetrics;
}
export type VaultClearRecords=Partial<Record<Career,Partial<Record<Difficulty,VaultClearRecord>>>>;

const career=(s:CampaignState)=>s.profession??s.classId;
const fields=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
const validCareer=(id:string):id is Career=>Object.hasOwn(content.classes,id)||isProfession(id);
const validDifficulty=(id:string):id is Difficulty=>Object.hasOwn(content.difficulties,id);
const metric=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;

function readMetrics(raw:unknown):VaultClearMetrics|undefined{
  const {tenths,combo,damage}=fields(raw);
  if(metric(tenths)&&tenths>0&&metric(combo)&&metric(damage))return {tenths,combo,damage};
}

export function readVaultClearRecords(raw:unknown):VaultClearRecords|undefined{
  const records:VaultClearRecords={};
  for(const [id,byDifficulty] of Object.entries(fields(raw))){
    if(!validCareer(id))continue;
    for(const [difficulty,entry] of Object.entries(fields(byDifficulty))){
      if(!validDifficulty(difficulty))continue;
      const {runId,best,previousBest}=fields(entry),metrics=readMetrics(best),previous=readMetrics(previousBest);
      if(typeof runId==='string'&&runId&&metrics){
        (records[id]??={})[difficulty]={runId,best:metrics,...(previous?{previousBest:previous}:{})};
      }
    }
  }
  return Object.keys(records).length?records:undefined;
}

export function vaultClearMetrics(r:RunResult):VaultClearMetrics{
  return {tenths:Math.max(1,Math.round(r.seconds*10)),combo:Math.round(r.maxCombo),damage:Math.round(r.damageTaken)};
}

export function recordVaultClear(state:CampaignState,result:RunResult):void{
  const run=state.run;
  if(!run||run.id!==result.runId||run.delve?.mode!=='dungeon'||result.reason!=='victory'||
    result.visited!==result.totalRooms||!Number.isFinite(result.seconds)||result.seconds<=0)return;
  const bestOfRun=readMetrics(vaultClearMetrics(result));
  if(!bestOfRun)return;
  const tier=run.delve.hunt?.tier;
  const records=tier?state.huntRecords?.[tier]:state.vaultClearRecords;
  const id=career(state),history=records?.[id],previousBest=history?.[run.difficulty]?.best;
  const best=previousBest?{
    tenths:Math.min(bestOfRun.tenths,previousBest.tenths),
    combo:Math.max(bestOfRun.combo,previousBest.combo),
    damage:Math.min(bestOfRun.damage,previousBest.damage),
  }:bestOfRun;
  const updated={...records,[id]:{...history,[run.difficulty]:{
    runId:run.id,best,...(previousBest?{previousBest}:{}),
  }}};
  if(tier)(state.huntRecords??={})[tier]=updated;
  else state.vaultClearRecords=updated;
}

export function vaultClearForResult(state:CampaignState,result:RunResult){
  const run=state.run;
  if(!run||run.id!==result.runId||result.delve?.mode!=='dungeon'||result.reason!=='victory')return;
  const tier=result.delve.hunt?.tier;
  const record=(tier?state.huntRecords?.[tier]:state.vaultClearRecords)?.[career(state)]?.[run.difficulty];
  if(record?.runId===result.runId)return record;
}

export function nextVaultGoal(current:VaultClearMetrics,best:VaultClearMetrics,grade:string){
  const targets:{metric:keyof VaultClearMetrics;target:number;gap:number}[]=[];
  const damage=best.damage-Math.max(1,Math.ceil(best.damage*.10));
  if(damage>=0){
    const attempt={metric:'damage' as const,target:damage,gap:(current.damage-damage)/Math.max(1,current.damage)};
    if(grade!=='S')return attempt;
    targets.push(attempt);
  }
  const tenths=best.tenths-Math.max(10,Math.ceil(best.tenths*.03));
  if(tenths>0)targets.push({metric:'tenths',target:tenths,gap:(current.tenths-tenths)/current.tenths});
  const combo=best.combo+Math.max(2,Math.ceil(best.combo*.05));
  targets.push({metric:'combo',target:combo,gap:(combo-current.combo)/combo});
  return targets.reduce((nearest,attempt)=>attempt.gap<nearest.gap?attempt:nearest);
}
