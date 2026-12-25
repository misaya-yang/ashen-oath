import type {Difficulty,EnemyAttackSpec,EnemyDefinition,EnemySpawn} from '../shared/types';
import {isDelveReserveId} from './delves';

type Patrol=Pick<EnemyDefinition,'name'|'formationRole'|'range'|'windupCue'|'tactics'|'color'> & {
  moves:readonly (Omit<EnemyAttackSpec,'damage'>&{power:number})[];
};

// Weapon and blocking arc come from the actual troop. Each kit has a way
// to make space or claim a lane, and a different answer once it gets there.
const ranks:Partial<Record<EnemyDefinition['kind'],Patrol>>={
  melee:{name:'折锋猎手',formationRole:'hunter',range:132,windupCue:'rush',color:'#f1a466',
    moves:[
      {id:'patrol-sickle',name:'错刃复斩',kind:'combo',windup:.49,active:.76,hits:2,interval:.59,
        recovery:.77,missRecovery:1.05,cooldown:2.48,range:132,depth:37,power:.87},
      {id:'patrol-hook',name:'切背抢锋',kind:'charge',windup:.61,active:.35,recovery:.51,missRecovery:1.16,
        cooldown:3.55,range:281,depth:27,speed:648,laneRush:true,power:1.1},
    ]},
  shield:{name:'镇门铁尉',formationRole:'vanguard',range:134,windupCue:'shield',color:'#f5bf65',
    moves:[
      {id:'patrol-shut',name:'封门盾压',kind:'melee',windup:.46,active:.15,recovery:.68,missRecovery:1.02,
        cooldown:1.93,range:134,depth:41,power:1.12},
      {id:'patrol-quake',name:'顿盾震尘',kind:'ring',windup:.76,active:.55,recovery:.81,
        cooldown:4.1,range:187,radius:187,depth:114,power:1.18,unparryable:true},
    ]},
  charger:{name:'巡界獒王',formationRole:'outrider',range:378,windupCue:'rush',color:'#ff835c',
    moves:[
      {id:'patrol-bound',name:'掠阵长扑',kind:'charge',windup:.57,active:.5,recovery:.44,missRecovery:1.2,
        cooldown:2.56,range:378,depth:31,speed:728,laneRush:true,power:1.24},
      {id:'patrol-bite',name:'返身锁喉',kind:'melee',windup:.42,active:.17,recovery:.64,missRecovery:.94,
        cooldown:1.83,range:106,depth:32,power:1.15},
    ]},
  ranged:{name:'照骨弩卫',formationRole:'skirmisher',range:534,windupCue:'lantern',color:'#8ce0ee',
    tactics:{standOff:344,withdrawInside:142,laneOffset:44},
    moves:[
      {id:'patrol-flight',name:'剪羽围猎',kind:'bolt',windup:.65,active:.12,recovery:.68,
        cooldown:2.46,range:534,depth:33,speed:463,projectiles:3,spread:.27,power:.97},
      {id:'patrol-flare',name:'碎镞脱围',kind:'ring',windup:.64,active:.55,recovery:.58,
        cooldown:3.68,range:168,radius:168,depth:102,power:1.03,unparryable:true},
    ]},
  caster:{name:'沉烬司仪',formationRole:'skirmisher',range:483,windupCue:'lantern',color:'#b49af2',
    tactics:{standOff:302,withdrawInside:130,laneOffset:9},
    moves:[
      {id:'patrol-fall',name:'踏影落烬',kind:'slam',windup:.81,active:.2,recovery:.64,
        cooldown:3.8,range:443,radius:107,depth:65,targeted:true,power:1.19},
      {id:'patrol-ray',name:'灰盏横照',kind:'beam',windup:.72,active:.17,recovery:.73,
        cooldown:2.52,range:483,depth:80,power:1.13,unparryable:true},
    ]},
};

/** Choose before subtracting the saved slain IDs. A surviving reserve never
 * inherits a fallen veteran's kit, and a reload cannot roll another patrol. */
export function deployElitePatrols(spawns:EnemySpawn[],seed:number,difficulty:Difficulty,count:number){
  if(difficulty==='explore'||count<=0)return;
  const pool=spawns.filter(({definition:d,chief,id})=>isDelveReserveId(id)&&!chief&&!d.boss&&!d.command&&!d.elite&&!d.watchOrder&&
    !d.reinforcement&&!d.xp&&!d.reward&&ranks[d.kind]&&!d.moves.some(m=>m.detonation));
  const packs=new Set<number>(),roles=new Set<EnemyDefinition['kind']>();
  for(let n=0;n<count&&pool.length;n++){
    // Spread patrols across different waves, then prefer distinct weapons.
    const open=pool.filter(s=>!packs.has(s.pack));
    const wave=open.length?open:pool;
    const varied=wave.filter(s=>!roles.has(s.definition.kind));
    const options=varied.length?varied:wave;
    const member=options[((seed+n*17)>>>0)%options.length],body=member.definition;
    const {moves,...rank}=ranks[body.kind]!;
    packs.add(member.pack);roles.add(body.kind);pool.splice(pool.indexOf(member),1);
    member.authoredMoves=true;
    member.definition={...body,...rank,elite:true,tier:'elite',drilled:true,
      scale:body.scale*1.11,poise:Math.max(45,Math.round(body.poise*2.3)),hp:Math.round(body.hp*1.85),
      moves:moves.map(({power,...m})=>({...m,damage:Math.round(body.damage*power)}))};
  }
}
