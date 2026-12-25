import type {NightHunt} from './nightHunts';
import type {EnemyAffix,EnemyAttackSpec,EnemySpawn} from '../shared/types';

interface PatrolBrief {lead:string;wing:string;cross:string;counter:string;flag:string}
interface Pair extends PatrolBrief {
 color:string;affix:EnemyAffix;
 front:Pattern;rear:Pattern;
}
type Pattern=Pick<EnemyAttackSpec,'name'|'kind'|'range'|'depth'|'windup'|'active'>&
 Partial<Pick<EnemyAttackSpec,'targeted'|'speed'|'radius'|'projectiles'|'spread'|'hits'|'interval'>>;
const rearSheets=['ranged','caster','actor:oracle-march','caster','ranged','caster'];
const nativeMelee=new Set(['ashbone','thornhound','rootguard','toll_sawyer']);
const companies:Pair[]=[
 {lead:'焰牙猎犬',wing:'引火弩手',cross:'猎犬扑前，弩手点燃退路',counter:'上下换线，杀犬熄弩',flag:'熄灭火径，遣散双卫',
  color:'#ff9658',affix:'swift',
  front:{kind:'charge',name:'燃角奔咬',range:378,depth:36,windup:.56,speed:713,active:.48},
  rear:{kind:'bolt',name:'引焰双翎',range:716,depth:43,projectiles:2,spread:.20,speed:450,windup:.65,active:.15}},
 {lead:'垂钟使',wing:'引丧人',cross:'钟声合环，只留内圈安静',counter:'贴近钟心，破使断声',flag:'截断回声，遣散双卫',
  color:'#d9acff',affix:'rebound_shell',
  front:{kind:'ring',name:'丧钟近震',range:198,depth:70,radius:198,windup:.74,active:.57},
  rear:{kind:'slam',name:'哀声压棺',range:652,depth:46,radius:79,targeted:true,windup:.85,active:.22}},
 {lead:'倒锚手',wing:'绞缆师',cross:'锚索贴地，横扫脚下',counter:'跳过锚索，斩断绞缆',flag:'收走长索，遣散双卫',
  color:'#78e5d4',affix:'snare_chain',
  front:{kind:'slam',name:'砸锚',range:205,depth:58,targeted:true,radius:104,windup:.78,active:.26},
  rear:{kind:'bolt',name:'分潮叉',range:651,depth:40,projectiles:3,spread:.22,speed:421,windup:.64,active:.17}},
 {lead:'折旗枪卫',wing:'白羽瞭手',cross:'枪卫逼位，白羽钉死纵深',counter:'斜走出线，先斩白羽',flag:'拔去哨标，遣散双卫',
  color:'#95cfef',affix:'aegis_aura',
  front:{kind:'charge',name:'白旗疾刺',range:415,depth:27,windup:.54,speed:796,active:.48},
  rear:{kind:'beam',name:'穿云白线',range:786,depth:34,windup:.77,active:.31}},
 {lead:'夹铁狱卒',wing:'风箱监工',cross:'铁钳合炉，两侧同时烙印',counter:'向内穿过两砧间隙',flag:'停下合炉，遣散双卫',
  color:'#f77b4c',affix:'plated',
  front:{kind:'combo',name:'热钳双扣',range:161,depth:52,windup:.58,active:.58,hits:2,interval:.33},
  rear:{kind:'slam',name:'烙心钉',range:690,depth:61,targeted:true,radius:100,windup:.84,active:.2}},
 {lead:'削名刀卫',wing:'涂名书吏',cross:'刀卫落笔，墨线交叉追名',counter:'走出交点，斩吏断笔',flag:'撕毁墨契，遣散双卫',
  color:'#e8b6da',affix:'tether_twin',
  front:{kind:'combo',name:'倒书三划',range:170,depth:46,windup:.63,active:.83,hits:3,interval:.36},
  rear:{kind:'bolt',name:'投墨封喉',range:674,depth:42,projectiles:4,spread:.13,speed:476,windup:.71,active:.15}}
];

export function patrolBrief(army:number):PatrolBrief{return companies[army];}

// Preserve the room ledger and bounties. The second post teaches the pair,
// the detour tests it, and later posts lose the caller after a verified flag.
export function nightPatrol(h:NightHunt,room:string,squad:EnemySpawn[],flag=false){
 const post=Number(room.slice(4)),chief=room==='chief';
 const paired=room==='ward'||post===1||post>=3||chief;
 const broken=flag&&(chief||post>=2);
 const first=squad.filter(s=>s.pack===0).sort((a,b)=>a.x-b.x);
 const kit=companies[h.army];
 function arm(member:EnemySpawn,rear:boolean){
  const d=member.definition,pattern=rear?kit.rear:kit.front;
  const promotion=paired&&(!chief||h.deep);
  // In the old roster a powder pot could be an 85 HP officer while
  // its neighbour inherited a four-digit tank body. Weight the billet
  // more than the underlying troop without changing either bounty.
  const billet=rear?85+h.level*12:130+h.level*17;
  const health=Math.round(billet*.76+d.hp*.48);
  const rearSheet=nativeMelee.has(d.id)?'actor:oracle-march':rearSheets[h.army];
  const signature:EnemyAttackSpec={...pattern,id:(rear?'night-wing-':'night-lead-')+h.army,
    damage:Math.round(d.damage*(pattern.kind==='combo'?.68:rear?.86:1.06)),color:kit.color,
    recovery:pattern.kind==='charge'?.84:.62,cooldown:h.rank>=5?2.9:3.8};
  const short:EnemyAttackSpec={id:'night-check-'+h.army,name:rear?'退身敲击':'近身截击',
    kind:'melee',range:rear?99:124,depth:37,windup:.46,active:.14,recovery:.62,cooldown:2.12,
    color:kit.color,damage:Math.round(d.damage*.84)};
  const rush=pattern.kind==='charge';
  member.definition={...d,name:rear?kit.wing:kit.lead,drilled:true,color:kit.color,
    visualId:rear?rearSheet:'actor:night-lead-'+h.army,
    kind:rear?'ranged':rush?'charger':'melee',range:pattern.range,altitude:0,block:0,guard:undefined,
    speed:Math.max(99,Math.min(194,d.speed)),windupCue:rear?'lantern':rush?'rush':'boss',
    formationRole:rear?'skirmisher':rush?'outrider':'hunter',
    tactics:rear?{standOff:312,withdrawInside:139,laneOffset:17}:{standOff:rush?141:84},
    reinforcement:undefined,moves:[signature,short],
    ...(promotion?{elite:true,tier:'elite',poise:Math.max((rear?40:63)+h.rank*5,d.poise),hp:health,
      affixes:[rear?'echo':kit.affix,rear?'swift':'rabid']}:{} )};
  member.authoredMoves=true;
 }
 if(!first.length||chief&&broken)return;
 arm(first[0],false);
 if(paired&&!broken&&first.length>1)arm(first.at(-1)!,true);
}
