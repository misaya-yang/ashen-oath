import {content} from '../data/content';
import {VAULT_ID} from '../data/delves';
import type {CampaignState,Expedition} from './types';

export const CREW='return-crew';
export const SIGNAL='field-signal';
export const crewPosition={x:823,y:498};
export const signalPosition={x:362,y:507};
type Station='ferry'|'bell'|'wagon'|'gate';
export type Relief='haul'|'peal'|'triage'|'vent'|'rally'|'light';
export interface Passage {
 id:string; town:string; host:string; speaker:string; body:string; station:Station;
 title:string; arrival:string; request:string; action:string; effect:string; outcome:string;
 target:string; room:string; aid:Relief;
}
export const passages:readonly Passage[]=[
 {id:'q1',town:'sanctuary',host:'keeper',speaker:'铸钟匠·佟叔',body:'harbor-coiler',station:'ferry',
  title:'第一班空船',arrival:'灰港来船了，怎么连一个乘客都没有？',
  request:'树根一松，我就把船划了过来。东岸说要上船的二十九个人，一个都没来。船缆另一头还拴在墓市，替我把它绞回来。只要绳子上有人拉，我就等。',
  target:'belltower',room:'market',action:'收紧渡缆',effect:'把守军拖到绞盘旁，腾出上船的路。',aid:'haul',
  outcome:'绳子绷住了。船头多了一双湿脚印，佟叔把第一位乘客扶上岸。'},
 {id:'q2',town:'greyharbor',host:'scribe',speaker:'量潮人·竹湾',body:'tide-sounder',station:'bell',
  title:'水底的回钟',arrival:'封港钟响过了，水下还在敲。',
  request:'你让伊瑟尔松了手。这口小钟是从东岸打捞的，里面没有钟舌，每到落潮却会响。我妹妹的渡票夹在钟耳里。从盐闸下门去码头敲一声，听听谁在回你。',
  target:'tidalwell',room:'jetty',action:'撞响引渡钟',effect:'钟波震住近处守军，让井底的人听清渡口方位。',aid:'peal',
  outcome:'回声只响了半下，就有人叫了一声“阿姐”。竹湾认出了声音。'},
 {id:'q3',town:'moonquay',host:'pilot',speaker:'雪线军医·绒枝',body:'frost-medic',station:'ferry',
  title:'空出六个渡位',arrival:'北来的军医拆掉货架，给担架腾地方。',
  request:'粮船终于肯载人了。可哨兵拿着旧军令，不肯让伤员下山。我的车困在雪沟，第一副担架上躺的是给罗德送信的旗手。替我把他接出来。',
  target:'bonepass',room:'trench',action:'解下担架',effect:'军医送出伤员，并为你回复两成生命。',aid:'triage',
  outcome:'六张铺位都有了人。旗手醒来后说，第一队撤下来的人又往炉门去了。'},
 {id:'q4',town:'frostwatch',host:'standard',speaker:'失臂铁匠·索恩',body:'smith',station:'wagon',
  title:'从里面敲三下',arrival:'伤兵回来了，车里还有一截烧红的门轴。',
  request:'那小子躺在车上还在敲铁。两短一长，是我徒弟在炉里求救的暗号。流渣槽下门的铁料库有根放汽索，你拉开它，他们才能把手伸到门外。',
  target:'sunworks',room:'store',action:'拉开放汽索',effect:'放出横扫前排的蒸汽，打断守军并掀起轻装敌人。',aid:'vent',
  outcome:'铁门开了一条缝。索恩隔着门，握住了徒弟伸出来的手。'},
 {id:'q5',town:'frostwatch',host:'standard',speaker:'行商·九枚',body:'merchant',station:'gate',
  title:'没有落款的人',arrival:'炉门被运回营地，门背上有五排手印。',
  request:'先下山的人又回来撑了门。埃瑟以为没人愿意替别人撑住那一刻。走照名门上路，把这些人的手印带到空签内庭，让他看清楚，谁在门外等着他。',
  target:'hollowthrone',room:'court',action:'按下掌印',effect:'举起众人留下的护幕，吸收六秒内的伤害。',aid:'rally',
  outcome:'第五排手印旁多了一只小手。门轴转了，另一边也有人在推。'},
];
export const camp:Passage={id:'vault',town:'sanctuary',host:'keeper',speaker:'提灯人·岑石',body:'knight',station:'bell',
 title:'回去接最后一班',arrival:'昨夜获救的提灯人把失物挂到了钟架上。',
 request:'最后一班人落在第四间了。我们约好，听见钟声就摸着绳往回走。下趟你去时，把钟带过去。就算最先跑出来的是我，我也想回去接他们。',
 target:VAULT_ID,room:'vault-4',action:'敲响归营钟',effect:'召回走散的提灯人，震散身边的包围。',aid:'light',
 outcome:'整班人都回来了。岑石把点名用的铜牌一枚枚翻了面。'};
const last:Passage={id:'q6',town:'sanctuary',host:'keeper',speaker:'归旗官·赤穗',body:'standard',station:'gate',
 title:'今夜轮到谁守门',arrival:'北坡的人把那两扇门送来了。',request:'从前这里总有一个人得留到最后。今天听听他们的回答，再去找璃灯吧。',target:'',room:'',action:'',effect:'',aid:'rally',outcome:''};

export const sentKey=(p:Passage)=>'passage.sent.'+p.id;
export const homeKey=(p:Passage)=>'passage.home.'+p.id;
export const fieldKey=(p:Passage)=>'passage.signal.'+p.id;
const cleared=(s:CampaignState,p:Passage)=>s.quests[p.id]==='complete'||s.quests[p.id]==='ready';
export const roomName=(p:Passage)=>content.dungeons[p.target]?.rooms.find(r=>r.key===p.room)?.name??'地窟第四间';
export const destinationName=(p:Passage)=>content.dungeons[p.target]?.name??'暮灯地窟';
export const pendingErrands=(s:CampaignState)=>[...passages,camp].filter(p=>s.flags[sentKey(p)]&&!s.flags[homeKey(p)]);
export const witnessed=(s:CampaignState)=>passages.filter(p=>s.flags[homeKey(p)]===true);
export function townPassage(s:CampaignState,vault=false):Passage|undefined{
 if(vault&&s.vaultPatrolClears)return camp;
 if(s.town===last.town&&cleared(s,last))return last;
 let chapter:Passage|undefined;
 for(const p of passages)if(p.town===s.town&&cleared(s,p))chapter=p;
 if(chapter)return chapter;
 if(s.vaultPatrolClears&&s.town===camp.town)return camp;
}
// After the last crossing the two displaced posts (the empty boat and
// the axle cart) can still be reached through the keeper's roll.
export function errandAtPost(s:CampaignState,id:string,vault:boolean){
 const current=townPassage(s,vault);
 if(current?.id===id)return current;
 if(id===camp.id&&s.town===camp.town&&s.vaultPatrolClears)return camp;
 if(current===last&&s.quests[id]==='complete')return passages.find(p=>p.id===id);
}
const replies:Record<string,{id:string;job:string;side:string;town:string;desk:string;answer:string;call:string;body:string}>={
 q1:{id:'q1',job:'给跳板包上铁边',side:'bell_wax',town:'greyharbor',desk:'smith',body:'wanderer',call:'第一个上岸的，回来搭跳板了。',answer:'我还想替他找双干鞋，他却扛了块木板回来。说是跳板再宽两寸，下一班就能抬担架上来了。'},
 q2:{id:'q2',job:'补一枚小钟舌',side:'lantern_book',town:'moonquay',desk:'merchant',body:'wanderer',call:'我妹妹说，换她来敲早钟。',answer:'她把渡票撕成两半。我们一人拿着一半，谁晚归，另一个人就在这儿敲钟。'},
 q3:{id:'q3',job:'给担架装上滑靴',side:'banner_hem',town:'frostwatch',desk:'mentor',body:'knight',call:'担架空了！他自己走下来的。',answer:'六副担架全空了。旗手说他还想替我跑一趟，给下一座哨所送信。我把你的名字也写上了。'},
 q4:{id:'q4',job:'锻一副活扣',side:'gate_axle',town:'frostwatch',desk:'smith',body:'wanderer',call:'那位小师傅教我打门轴了。',answer:'索恩的徒弟一进营就抢了我的锤。你看，这根门轴里藏了个活扣，从里面一推就开。'},
 q5:{id:'q5',job:'架起长街的汤锅',side:'last_signer',town:'sanctuary',desk:'merchant',body:'knight',call:'撑门的人回来领汤了！',answer:'我多摆了五只碗，还是不够。最后一排等汤的人都在给后来的人让位。'},
};
export function homeGuests(s:CampaignState){
 return witnessed(s).map(p=>replies[p.id]).filter(row=>row.town===s.town);
}
export function workOrders(s:CampaignState,desk:string){
 const guest=homeGuests(s).find(g=>g.desk===desk);
 if(!guest)return [];
 return [
   {id:'passage.work.'+guest.id,job:guest.job,stock:'iron' as const,label:'炉铁',amount:6,cost:120,requires:''},
   {id:'passage.copy.'+guest.id,job:'拓印交付簿',stock:'dust' as const,label:'铭尘',amount:2,cost:180,requires:guest.side},
 ].map(q=>({...q,claimed:!!s.claims[q.id],locked:!!q.requires&&s.quests[q.requires]!=='complete'}));
}
export function nextWorker(s:CampaignState){
 for(const g of homeGuests(s))if(workOrders(s,g.desk).some(q=>!q.locked&&!q.claimed))return g;
}
const memorials:Record<string,string>={
 bridge_keys:'vault-votive',bell_wax:'lead-seal-desk-open',lantern_book:'grace',
 banner_hem:'banner',gate_axle:'wheel',last_signer:'desk',
};
export function boardGifts(s:CampaignState){
 return Object.entries(memorials).filter(([id])=>content.quests[id].town===s.town&&
  (s.quests[id]==='complete'||s.quests[id]==='ready'));
}
export function fieldPassage(s:CampaignState,dungeon:string,mode?:string):Passage|undefined{
 const p=dungeon===VAULT_ID&&mode==='dungeon'?camp:passages.find(p=>p.target===dungeon);
 if(p&&s.flags[sentKey(p)]===true&&s.flags[homeKey(p)]!==true&&
   (p===camp?s.vaultPatrolClears:cleared(s,p)))return p;
}
export function fieldTask(s:CampaignState,run:Expedition|null){
 if(!run)return;
 const p=fieldPassage(s,run.dungeon,run.delve?.mode);
 if(p&&p.room===run.room)return p;
}
export function rescuedThisRun(run:Expedition){
 const p=run.delve?.mode==='dungeon'&&run.dungeon===VAULT_ID?camp:passages.find(p=>p.target===run.dungeon);
 if(p&&run.events[fieldKey(p)]&&run.visited.includes(p.room))return p;
}
export function incomingWord(s:CampaignState,quest:string){
 const p=passages.find(p=>p.target===content.quests[quest]?.dungeon);
 return p&&s.flags[homeKey(p)]===true?p:undefined;
}
export function stationLine(s:CampaignState,p:Passage){
 if(!p.target){
   if(s.ending==='rekindle')return '火还在。每家轮流值一夜，再也没有人独守到老。';
   if(s.ending==='break')return '誓环断了。两岸的门都卸下了锁，天亮以前就有人来串门。';
   return p.request;
 }
 if(s.flags[homeKey(p)])return p.outcome;
 if(s.flags[sentKey(p)])return '人手已经出发。到'+roomName(p)+'，替我'+p.action+'。';
 return p.request;
}
