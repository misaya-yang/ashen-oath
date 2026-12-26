import {content,type TownDefinition} from '../data/content';
import {lampTravelTown} from './townVisit';
import {CARE} from '../data/districtRoster';
import {townResidentName} from '../data/districtDesks';
import type {Campaign} from './Campaign';
import type {MissionStatus} from './types';

export type LampStop='keeper'|'gate';
export const IVRA_ART='assets/world/ivra-lamplighter.webp';
interface Waybill {line:string;destination:LampStop;label:string;directions:string}
/** A trip can be reported, but never accepted or cashed in at the guide. */
export function waybill(status:MissionStatus,defeated:boolean,home:boolean,greyHarborStarted:boolean):Waybill{
 if(defeated){
  if(status==='ready')return {line:home?'你走后，我没敢熄灯。现在窗里有人朝我眨眼了。谢谢你把小禾带回家。':'瞧，灯芯不发抖了。你让赫尔松了手。来，进屋暖暖手再把信物交给璃灯。',
   destination:'keeper',label:'照路去交根誓印',directions:'根誓印要亲手交给璃灯。跟灯走到她身边，再与她交谈。'};
  if(status==='complete'&&!greyHarborStarted)return {line:'赫尔的树根松了，昨夜那艘小船总算挪了个身。去灰港时，替我听听码头的铃。',
   destination:'keeper',label:'照路去问灰港的船',directions:'璃灯能替你安排灰港的行程。'};
  if(status==='complete')return {line:'我听过许多双靴子经过，只有你的脚步声，我在添灯油的时候也认得。今晚还出门吗？',
   destination:'gate',label:'照路去林路驿门',directions:'沿路签走到驿门，可以看看已经开放的各地。'};
 }
 if(status==='active')return {line:'林路上有两种脚步。柴刀拖着地，猎犬却没声。别一直后退，让它从你身边扑过去。',
  destination:'gate',label:'照路去林路驿门',directions:'到驿门查看「缠根庭院」。炭窑处分岔：上路找赫尔，下路是系过白布的树洞。'};
 return {line:'先别急着跑。来，把靴扣系好。你要进林子？我叫伊芙拉，夜里替过路的人看灯。',
  destination:'keeper',label:'照路去见璃灯',directions:'先去找窗灯下的璃灯。她知道谁还没回来。'};
}

type GuideAction=
 | {kind:'trail';stop:string;label:string}
 | {kind:'travel';town:string;label:string}
 | {kind:'expedition';dungeon:string;label:string};
interface GuideCard {
 line:string;
 directions:string;
 task:string;
 action:GuideAction;
 expedition?:Extract<GuideAction,{kind:'expedition'}>;
}

const chapterVoices:Record<string,{arrive:string;active:string;return:string}>={
 q2:{
  arrive:'我走水路先到了。弦生每听漏一响，就重新翻一次册子。等你去问，他该能睡一觉了。',
  active:'钟声被人按住，名字却没消失。想带回原页，就从墓市下门走，我在岸上等你。',
  return:'你那一趟，码头上谁都没走。弦生还守着港簿，先把钟室里带回的东西交给他。'
 },
 q3:{
  arrive:'我把灯挂低了些，织沫说水面上的人也该看得见。她手里有一支一直没放下的桨。',
  active:'织沫教我在岸上认灯。从盐闸走下门，清完无名小码头再点灯，灯舟才肯过来。',
  return:'水上有两点灯，一点是我的，一点是你的。织沫守在灯船市集，她在等你的消息。'
 },
 q4:{
  arrive:'我一路替粮船提灯。赤穗把旗翻过来给我看了。她原来一直在等一个能把人带回家的人。',
  active:'风把脚印填了。你若要走埋旗雪沟，可以先请绒枝留一份药，回来时我还在这儿。',
  return:'我看见归营的队伍朝南走了。把骨誓印交给赤穗，她得当着大家的面翻旗。'
 },
 q5:{
  arrive:'夜里忽然有了敲门声。是有人背着炉里撬出来的门轴回营。去问赤穗，还有谁没出来。',
  active:'白昼兽栏里关着的不止一轮太阳。去到锁链跟前，记得听铁门那边还有没有脚步。',
  return:'炉门一开，岗上的人都忘了添柴。去见赤穗，把日誓印交给她，天一亮我们就能走。'
 },
 q6:{
  arrive:'从前是我领你认这几扇窗，如今我跟着你的路回来了。璃灯还给你空着第一把椅子。',
  active:'你要见的是埃瑟。这一回，我把灯留在窗沿。你回来时，顺着亮处走。',
  return:'你每次回来，走路的声儿都不一样。今晚慢些，璃灯等你把断环放到桌上。'
 }
};
const departureVoices:Record<string,string>={
 q2:'赫尔的树根松了，昨夜那艘小船总算挪了个身。去灰港时，替我听听码头的铃。',
 q3:'封港链落下了。我随下一班船去沉月，替你在织沫的栈桥上留盏灯。',
 q4:'北坡粮船要走了。我会跟船上山，把灯挂在赤穗的旗外。你带得动的话，就也捎句织沫的话。',
 q6:'太阳出来了，我们回守火庭吧。璃灯每天还在那里擦桌子，给你留了摆誓印的地方。'
};

export function lampDestination(town:TownDefinition,stop:string){
 if(stop==='gate')return town.gateSpot;
 if(stop==='inn')return town.innSpot;
 if(stop==='board')return town.board;
 return town.people.includes(stop)?town.peoplePositions[stop]:undefined;
}

export function campaignWaybill(c:Campaign,mainOnly=false):GuideCard{
 const s=c.state,town=c.currentTown(),q=mainOnly?c.nextMainQuest():c.trackedMission();
 const home=c.seventhLampHome(),where=content.towns.sanctuary.name;
 if(!q){
  const line=s.ending?'后来我见过许多人循着我们留的灯回来。下回你走旧路，也来窗下坐一坐。'
   :'空王冠就在桌上。来，最后这一小段路，我还替你照着。';
  if(lampTravelTown(c,q))return {line,task:s.ending?'旧路回访':'最后的誓言',
   directions:'回'+where+'找璃灯'+(s.ending?'回看结局。':'走向环心。'),action:{kind:'travel',town:'sanctuary',label:'回'+where}};
  return {line,task:s.ending?'旧路回访':'最后的誓言',
   directions:s.ending?'找璃灯回看结局，也可以从舆图选择已经开放的旧路。':'去璃灯面前，亲口决定你想留下哪一道誓言。',
   action:{kind:'trail',stop:s.ending?'gate':'keeper',label:s.ending?'照路去林路驿门':'照路去见璃灯'}};
 }
 const status=c.missionStatus(q.id),host=townResidentName(q.town,q.host);
 const destination=content.towns[q.town],dungeon=content.dungeons[q.dungeon];
 const expedition={kind:'expedition',dungeon:dungeon.id,label:'查看「'+dungeon.name+'」'} as const;
 const step=status==='ready'?'交付委托':status==='active'?'前往远征':'接取委托';
 const task=(q.side?'支线':'主线')+' · '+q.title+' · '+step;
 const voice=chapterVoices[q.id];
 if(lampTravelTown(c,q)){
  const line=q.requires&&content.quests[q.requires].town===s.town&&status==='available'&&departureVoices[q.id]
   ||'我的灯在这儿也照得亮。不过你如今要找的人在'+destination.name+'。我跟你一起认路。';
  return {line,task,directions:status==='active'?'去'+destination.name+'整备，再从驿门前往「'+dungeon.name+'」。'
    :'到'+destination.name+'后，找'+host+step+'。',
   action:{kind:'travel',town:q.town,label:'前往'+destination.name},expedition:status==='active'?expedition:undefined};
 }
 if(q.id==='q1'&&s.town===q.town){
  const first=waybill(status,s.defeated.includes('rootwarden'),home,false);
  return {line:first.line,directions:first.directions,task,action:{kind:'trail',stop:first.destination,label:first.label},
   expedition:status==='active'?expedition:undefined};
 }
 if(status==='active')return {
  line:q.id==='q2'&&c.bellRollRecovered()?'原页收好了。再去钟楼，能从衣室的白布梯直上钟室，不必绕回唱席。':
   q.id==='q4'&&s.claims['district:medicine']?'白布夹里那份药你已经拿走了。越过埋旗雪沟，沿担架印上肋桥，或者走白翼断崖绕过去。':
   q.id==='q4'&&s.flags[CARE]?'绒枝把药备好了。清完埋旗雪沟，记得去背风处的白布夹取。':
   voice?.active??'委托我替你抄在这张路签上了。出驿门前再看一眼要去哪儿。',
  task,directions:'进入「'+dungeon.name+'」。'+c.questText(q.id),action:expedition
 };
 if(status==='ready')return {
  line:voice?.return??'回来了。坐下喘口气，再把带回来的东西交给等你的人。',
  task,directions:c.questText(q.id),action:{kind:'trail',stop:q.host,label:'照路去找'+host+'交付'}
 };
 return {
  line:voice?.arrive??'这趟的委托已经可以接了。先去见等你的人，再决定什么时候走。',
  task,directions:'去找'+host+'接取委托「'+q.title+'」。',action:{kind:'trail',stop:q.host,label:'照路去见'+host}
 };
}
