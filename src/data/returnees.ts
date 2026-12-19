import type {CampaignState} from '../domain/types';

export interface Returnee {
 id:string;deep:string;dungeon:string;town:string;name:string;body:string;job:string;
 title:string;offer:string;dispatch:string;thanks:string;after:string;
 road:string;risk:string;
}
export const returnees:Returnee[]=[
 {id:'returnee_wick',deep:'frontier_kilns',dungeon:'frontier_after_wick',town:'sanctuary',name:'石砚',job:'炭工',body:'moon-smith',
  title:'没有马蹄的车辙',offer:'我认得那串炭脚印。驮队从驿站出去时少了两匹马，回来时却多了三道车辙。连窑的炉灰里，我捡到了领头人的缰绳。',
  dispatch:'驿站倒数第二盏灯下有个车棚。别追最亮的那盏，獒犬专在那里等人。',
  road:'你守下来的箱子里塞的全是炭工的名牌。我们挨家挨户送回去了。',risk:'那辆空车底下还有人敲木板。你追上去的时候，他们才敢出声。',
  thanks:'这次我来守夜。你坐一会儿，手里的炭别急着抖干净。',after:'马厩里多了个小板凳，专给赶最后一班车的人留着。'},
 {id:'returnee_rope',deep:'frontier_choir',dungeon:'frontier_after_rope',town:'greyharbor',name:'弦伯',job:'修钟人',body:'mentor',
  title:'船底的第五声',offer:'管风琴停了，我才听见钟腹里还有声音。三短两长，是船坞里的人求救。城里已经五年没人打这个信号了。',
  dispatch:'听见五声，就拿刀背敲回去。我在岸上接应。',
  road:'拆下的舷板拼成了浮桥。第一个走过来的孩子，怀里还抱着我的小钟。',risk:'你带出来的工人想把钟敲个通宵。我给了他们五分钟，够吵醒全城。',
  thanks:'以后换岗改敲五声。大家一听，就知道船上还有人。',after:'今晚有人接我的夜班了。五年来头一回。'},
 {id:'returnee_raft',deep:'frontier_locks',dungeon:'frontier_after_raft',town:'moonquay',name:'晚萤',job:'筏工',body:'harbor-trader',
  title:'空网的斤两',offer:'三闸退水，集市里还是没鱼。税船拖的明明是空网，船帮却没进水里半尺。你说，他们把我们的冬粮藏在哪儿了？',
  dispatch:'鱼市的秤只认铜钱。见着青锈那面盾，别被他推到水边。',
  road:'截下来的船舱有夹层，连种谷都在。我们一斗也没少。',risk:'网底的铅坠里全是粮票。三个码头的人排着队去领米了。',
  thanks:'先给你盛碗粥。等开了春，请你吃头一网的鱼。',after:'小筏按户送粮。从前那艘税船，现在给人捎信。'},
 {id:'returnee_beacon',deep:'frontier_tusk',dungeon:'frontier_after_beacon',town:'frostwatch',name:'朔羽',job:'斥候',body:'knight',
  title:'雪线另一头',offer:'山上亮起第二堆烽火。可是我把最后一包引火粉带回来了。沿着那片光走，只会走进冰裂谷。',
  dispatch:'人往亮处跑。你先看雪地里的脚印，再决定去哪边。',
  road:'假火灭了，迷路的援兵才看见山下的真旗。',risk:'找回来的斥候还在打哆嗦。他用剩下那只手，把每个人的去处都标在图上了。',
  thanks:'火光会骗人。下回我亲自给你们领路。',after:'每堆烽火旁都配了一个吹哨人。今夜，得同时听见哨声才出发。'},
 {id:'returnee_ladle',deep:'frontier_piston',dungeon:'frontier_after_ladle',town:'frostwatch',name:'柘火',job:'炉工',body:'harbor-coiler',
  title:'领不到的工钱',offer:'铸币局发的工钱上刻着人名。我在其中一枚背面摸到了自己的指印。他们熔掉了夜班工牌，铸成欠薪的钱。',
  dispatch:'铜模上还有工号。你可以带回来，也可以让铸币机永远停下。',
  road:'工牌的凹痕还在模上。拿炭笔轻轻一拓，欠了谁就全清楚了。',risk:'熔炉停工，碎模里露出压了三年的旧账。轮到工头睡不着了。',
  thanks:'这是我打的第一枚新钱。正面有火，反面没刻人名。',after:'散工们改用两半铜牌结薪，拿到钱才把另一半交出去。'},
 {id:'returnee_veil',deep:'frontier_eclipse',dungeon:'frontier_after_veil',town:'sanctuary',name:'迟墨',job:'刻字匠',body:'scribe',
  title:'明日的房客',offer:'我在客栈簿上看见自己的名字。旁边写着明日入住，三十年后出生。笔迹是我的，我却从没去过那儿。',
  dispatch:'若见到另一个我，问问他，第一把刻刀是谁送的。',
  road:'你抄回来的名字，每个都对应一扇没有门牌的房门。我会把它们挨个刻完。',risk:'那个影子丢下的刻刀，是我父亲下葬时握着的那把。它还沾着新泥。',
  thanks:'先别问哪个我是真的。今天坐在你面前的这个，记得你救过整条街。',
  after:'客栈还空着一行。我留给明天那个想换名字的人。'},
];
export const returnee=(dungeonId:string)=>returnees.find(p=>p.dungeon===dungeonId);
export const sentFlag=(p:Returnee)=>'returnee.sent.'+p.id;
export const paidFlag=(p:Returnee)=>'returnee.paid.'+p.id;
export function requestState(s:Pick<CampaignState,'flags'|'clears'>,p:Returnee){
 if(!s.clears[p.deep])return 'away';
 if(s.flags[paidFlag(p)]===true)return 'done';
 if(s.clears[p.dungeon])return 'ready';
 return s.flags[sentFlag(p)]===true?'sent':'waiting';
}
export const returneeArt=(p:Returnee)=>p.body==='mentor'||p.body==='knight'?'assets/npcbody-'+p.body+'.png':
 'assets/world/'+(p.body==='scribe'?'gray-scribe':p.body)+'.webp';
