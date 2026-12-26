import type {EnemyDefinition,EnemyAttackSpec as Attack} from '../shared/types';
type Body={id:string;name:string;base:string;color:string;hp:number;poise:number;tell:string;moves:Attack[]};
const attack=(id:string,name:string,kind:Attack['kind'],damage:number,windup:number,range:number,depth:number,extra:Partial<Attack>={}):Attack=>({id,name,kind,damage,windup,range,depth,active:.2,recovery:.84,cooldown:3,...extra});
const riverCompanies:Body[]=[
 {id:'river_reed_hound',name:'咬缆苇兽',base:'thornhound',hp:86,poise:25,color:'#b67c49',tell:'苇尾压平时离开它盯住的那条栈板。',
  moves:[attack('reed-dash','沿索扑桥','charge',14,.8,345,31,{speed:386,laneRush:true,missRecovery:1.14}),attack('reed-nip','咬缆横挑','melee',9,.48,72,28)]},
 {id:'river_false_caller',name:'替声蜡偶',base:'censer',hp:133,poise:33,color:'#d6bf98',tell:'从蜡脸两侧飞出的假筹留出了中央空隙。',
  moves:[attack('false-token','假筹抢答','bolt',14,.92,480,35,{projectiles:2,spread:.5,speed:265}),attack('false-clap','错拍响掌','slam',18,.85,126,52,{radius:69})]},
 {id:'river_wick_thief',name:'噬灯潮客',base:'drownedglider',hp:182,poise:44,color:'#8db8bb',tell:'先离开水圈，再追它收灯芯时留下的破绽。',
  moves:[attack('silt-circle','冷潮灭芯','ring',18,1.04,212,58,{radius:112}),attack('silt-sting','拨碗湿箭','bolt',14,.71,392,32,{speed:318})]},
 {id:'river_rope_cutter',name:'偷割闸索的雪猎手',base:'frostseer',hp:221,poise:48,color:'#98a8cf',tell:'听见割绳的冰响就换线；它会沿相同的索道射第二发。',
  moves:[attack('cord-shots','双齿冰剪','bolt',18,.96,520,35,{projectiles:2,spread:.16,speed:306}),attack('cord-reap','绳下斜扫','melee',22,.74,92,44)]},
 {id:'river_bellows_jailer',name:'锁风箱的熔工',base:'suncolossus',hp:308,poise:72,color:'#e59b60',tell:'蓄力砸模时远离火圈；锤落后有一整拍不能回身。',
  moves:[attack('mould-crush','压模重锤','slam',33,1.22,181,62,{radius:97,recovery:1.32}),attack('slag-tongs','风箱吐渣','bolt',20,.92,470,36,{projectiles:3,spread:.55,speed:243})]},
 {id:'river_reverse_keeper',name:'倒卷闸绳的寄影',base:'hollowblade',hp:268,poise:57,color:'#b79aaf',tell:'它先踏前半步，再沿断绳直冲；让它从你身侧穿过。',
  moves:[attack('rewind-hook','反卷绳钩','charge',24,.86,371,33,{speed:350,laneRush:true}),attack('loose-reel','绳尾打结','combo',17,.72,96,38,{hits:2,interval:.34})]},
 {id:'river_last_warden',name:'末渡守闸者 · 逆汐',base:'oathbreaker',hp:585,poise:94,color:'#de9270',tell:'横向绳扫后离开闸心；等它解开卷盘，再靠近还击。',
  moves:[attack('last-capstan','闸盘回扫','ring',29,1.11,231,73,{radius:136,recovery:1.23}),attack('last-wake','倒收三索','bolt',22,.96,559,44,{projectiles:3,spread:.62,speed:322}),attack('last-anchor','沉锚','slam',35,1.22,154,62,{radius:94,cooldown:4.9})]}
];
// Preserve each regional animation/AI family; movement/telegraphs, openings,
// damage, names, and enemy IDs here are authored for the actual rescue fights.
export function makeRiverEnemies(bases:EnemyDefinition[]):EnemyDefinition[]{
  return riverCompanies.map(row=>{
    const base=bases.find(e=>e.id===row.base)!;
    const captain=row.id==='river_last_warden';
    return {...base,id:row.id,name:row.name,hp:row.hp,poise:row.poise,color:row.color,moves:row.moves,damage:row.moves[0].damage,
      xp:Math.ceil(base.xp*(captain?1.8:.85)),reward:Math.ceil(base.reward*(captain?1.55:.8)),elite:captain,tier:captain?'elite':base.tier,
      description:row.tell,scale:captain?1.32:base.scale,boss:false,signature:undefined,reinforcement:undefined};
  });
}
