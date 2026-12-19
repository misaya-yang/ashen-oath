import type {Difficulty,EnemySpawn} from '../shared/types';

export type WatchOrder='salvo'|'pincer'|'judgment';

/** Elect one visible caller per pack. The order and its source are stable
 * across a checkpoint even when the caller has already been defeated. */
export function deployOrders(enemies:EnemySpawn[],seed:number,difficulty:Difficulty){
  if(difficulty==='explore')return;
  const hard=difficulty==='challenge';
  const candidates=new Map<number,EnemySpawn>();
  for(const member of enemies){
    const d=member.definition;
    if(d.boss){
      member.definition={...d,watchOrder:'judgment'};
      continue;
    }
    if(d.command||d.elite||d.tier==='elite'||d.moves.some(m=>m.detonation)||d.reinforcement)continue;
    const old=candidates.get(member.pack);
    if(!old||old.x<member.x)candidates.set(member.pack,member);
  }
  for(const [pack,member] of candidates){
    if(!hard&&pack===0||enemies.some(e=>e.pack===pack&&(e.definition.boss||e.definition.command)))continue;
    const order=(seed+pack)%2?'salvo':'pincer';
    member.definition={...member.definition,watchOrder:order,name:(order==='salvo'?'弩令':'钳令')+' · '+member.definition.name};
    const front=enemies.filter(e=>e.pack===pack&&e!==member&&!e.definition.formationRole&&!e.definition.elite&&
      (e.definition.kind==='melee'||e.definition.kind==='charger'));
    for(const [index,foe] of front.slice(0,2).entries()){
      foe.definition={...foe.definition,drilled:true,formationRole:index===0?'hunter':'interceptor'};
    }
  }
}
