import type {CampaignState,Expedition} from '../domain/types';
import {fieldPassage,fieldKey,roomName} from '../domain/homecoming';
import {content} from '../data/content';
import {draftedBoons,partnerOf,VAULT_BOONS} from '../data/vaultBoons';

// Read the actual route, not the room's position in the chapter. A detour may
// be skipped, approached from another door or revisited with the item already home.
type Evidence={title:string;line:string};
const clue=(title:string,line:string):Evidence=>({title,line});
const scenes:Record<string,Record<string,Evidence>>={
 rootcourt:{
  path:clue('一截白布','炭灰里有一串小脚印，到了窑口，忽然只剩拖痕。'),
  kiln:clue('布条还在动','上头的树根拴着渡船。下头，有人正用力扯那截白布。'),
  hollow:clue('小禾的口信','“船绳上也有根。砍断它，爹就能从对岸回来了。”'),
 },
 sevenbridge:{ford:clue('倒过来的路牌','炭字朝着河里。桥栏后有人在喊，别照牌子走。'),cages:clue('活口','“烧牌子的还在南桥，你听，锯子没停。”')},
 belltower:{
  market:clue('少了一声','蜡封里压着半张点名簿。钟声从上头来，原页却被送去了下层。'),
  script:clue('空行','每个名字都抄了两遍，唯独东岸那一栏，一笔没落。'),
  vestry:clue('第二十九人','最后一个名字旁有枚炭指印。唱席里有人在念这个名字。'),
  choir:clue('屏息','十二声过后，唱席上所有人都在等。钟室里，有人握住了钟舌。'),
 },
 waxarchive:{press:clue('反字','把拓印对着火看，背面还藏着证人的落款。'),stack:clue('两份笔迹','口供和销名令用了同一支缺尖笔。笔还在审室。')},
 tidalwell:{
  steps:clue('空船钱','水退了，收据还贴在井壁上。每天一张，都写着同一位乘客。'),
  sluice:clue('两岸','水镜里有艘空船。下层的缆绳绷得笔直，船的那头还有人。'),
  jetty:clue('有人应灯','对岸的灯也亮了。隔着水，有人在一遍遍喊弥娅。'),
  mirror:clue('镜背','镜子背面刻着那位乘客的名字。孀后一直站在看不见它的那一面。'),
 },
 lastferry:{pier:clue('拾到一支桨','船夫认得桨上的刻痕。他说只要把他送到船边，今晚还能走一趟。'),tow:clue('船夫归位','“缆绳我来解。把巡哨引开，给我一盏灯的工夫。”')},
 bonepass:{
  trench:clue('归令','上坡有拖担架的深痕。断崖那边，旗手还在朝北打进军的信号。'),
  ribs:clue('担架是空的','伤兵把绑腿撕成白旗，一直系到了行营门口。'),
  spur:clue('逆风','旗背的字冻在一起。呵开冰，露出一个“归”字。'),
  camp:clue('等一声号令','汤还是热的，碗沿都朝着山下。阅兵场的号角却一直催人往北。'),
 },
 bannertrail:{fork:clue('两面旗','山上看见蓝旗，沟里只认白旗。要知道谁传错了令，得看旗背。'),north:clue('蓝旗背面','绳扣换过。有人让撤退的蓝旗朝了反面。'),south:clue('白旗下摆','“归营”被缝进了下摆。风口上还有人举着这条旧令。')},
 sunworks:{
  lift:clue('炉膛里有回声','你敲了两下铁壁。隔了一会儿，里面回了三下。'),
  crucible:clue('门在往下沉','锁链通向兽栏。下层的黑铁料库里，横着一根撑门铁。'),
  store:clue('一线光','撑门铁卡进门缝。有人把手伸出来，指向最粗的那条链。'),
  chain:clue('链的另一端','每响一声兽吼，炉门就往下落一寸。'),
 },
 axleworks:{valve:clue('压力退了','白汽散开，露出一排没有把手的炉门。'),quench:clue('三十六对','门轴正好够用。守在出口的稽查官却把钥匙攥得更紧。')},
 hollowthrone:{
  namegate:clue('第五枚誓印','门认出了五枚誓印。门后的脚步声，和你分毫不差。'),
  gallery:clue('昨日的笔','契书上留着五个人的位置。墨却只磨了一份。'),
  court:clue('空签','那串脚印停在一张空白契书前。墨迹还没干，落款处却没有名字。'),
  axis:clue('代签的人','环轴响了一声。埃瑟把笔推到你手边，自己挡在门前。'),
 },
 unsigned:{vestibule:clue('迟来的倒影','你收回手，倒影却仍在按印。案卷上的日期是明年。'),record:clue('落款之前','契书已经封好。门外的执剑人还带着另一枚印。')},
};

const captors:Record<string,{trace:string;warning:string;ending:string}>={
 'vault-castellan':{trace:'铁闩落了三次。每一声后面，都跟着一声更轻的敲击。',warning:'“沃铎合门时，迎着门闩挡回去。我们会从里面推。”',ending:'沃铎的门闩落了地。这次，门是从里面推开的。'},
 'vault-choirmaster':{trace:'挽歌里混进了一句走调的童谣。唱错的那个人还活着。',warning:'“烬伊把声音锁在灯里。哪盏先亮，就砸哪盏。”',ending:'烬伊停了。有人小声唱完了那支走调的童谣。'},
 'vault-beast':{trace:'爪印之间有道很深的拖痕。铁棺里有人扣了三下。',warning:'“钉脊要砸三次地。看脚下，别跟着它的爪子跑！”',ending:'钉脊身上的棺盖终于松了。一只沾满灰的手握住了你的灯。'},
};
export function vaultEnding(run:Expedition|null,boss?:string){
 if(run?.delve?.mode!=='dungeon'||!boss)return;
 const source=captors[boss];if(!source)return;
 const lit=draftedBoons(run).length;
 return clue(lit===3?'三盏灯，一条归路':'墓门外的脚步',source.ending+(lit===3?'三盏灯沿途亮起，归队的脚步越来越多。':'你举起余火，领着他们走回地面。'));
}
export function roomEvidence(s:CampaignState,boss?:string):Evidence|undefined{
 const run=s.run;if(!run)return;
 const {room,dungeon,events,visited,delve}=run;
 if(delve){
  if(delve.mode!=='dungeon')return;
  const captor=boss&&captors[boss];if(!captor)return;
  const boons=draftedBoons(run),last=boons.at(-1);
  const linked=last&&boons.includes(partnerOf(last));
  const pledge=last?'「'+VAULT_BOONS[last].name+'」'+(linked?'共鸣':'入灯'):'提灯人的刻痕';
  switch(room){
   case 'vault-1':return clue(last?pledge:'失踪的提灯人','墙上刻着一行小字。“沿路留三盏灯，我们就能跟你回家。”');
   case 'vault-2':return clue('门那边',captor.trace);
   case 'vault-3':return clue(pledge,'烛匣底下压着一张地窟图。祭坛上画了一盏灯，旁边写着“等我”。');
   case 'vault-4':return clue('封烛祭坛','追兵散了。门缝底下滚出一根灯芯，还带着手心的温度。');
   case 'vault-5':return clue(pledge,boons.length===3?'三盏灯连成了线。门后有人喊起来。“这次我们认得回去的路！”':'封烛照出门上的指印。有人还在等，最后一队守军拦在他们前面。');
   case 'vault-6':return clue('提灯人的喊声',captor.warning);
  }
  return;
 }
 const errand=fieldPassage(s,dungeon);
 const here=content.dungeons[dungeon]?.rooms.find(r=>r.key===room);
 if(errand&&here?.exits.includes(errand.room)&&!events[fieldKey(errand)]){
  return clue(errand.title,errand.speaker+'在'+roomName(errand)+'等你。跟着「接应」门牌走，'+errand.action+'。');
 }
 if(dungeon==='rootcourt'){
  if(s.flags.seventhLampHome)return;
  if(s.flags.prologueRescued){
   if(room==='path')return clue('小禾留下的结','她已经回家了。失落的那盏窗灯，还挂在炭窑下面。');
   if(room==='kiln')return clue('窗灯','上头是赫尔。下头有一点火光，正随着白布轻轻晃。');
   if(room==='hollow')return clue('灯芯复燃','灯光照到了码头。缠住船桩的根，一直通到赫尔脚下。');
  }
 }
 if(dungeon==='belltower'&&room==='choir'&&events.bell_roll_note)return clue('唱席上多了一个声音','你照着原页念出最后的名字。钟室里有人低声说，“我听见了。”');
 if(dungeon==='bonepass'&&room==='camp'&&visited.includes('spur'))return clue('旗手的回信','白翼断崖的旗终于转向了。只差罗德亲口喊出归令。');
 if(dungeon==='sunworks'&&room==='chain'&&visited.includes('store'))return clue('铁撑还顶得住','炉门又往下落了半寸。这次，门后传来撬动铁撑的声音。');
 if(s.clears[dungeon]&&dungeon!=='bannertrail')return;
 return scenes[dungeon]?.[room];
}
