import {armies,nightHunts,type NightHunt} from './nightHunts';
import type {CampaignState} from '../domain/types';

type RecordOfWar={
 host:string;relic:string;title:string;past:string;
 clues:readonly [string,string,string];summons:string;
 crossing:string;flag:string;arrival:string;unbroken:string;disarmed:string;
 final:string;home:string;call:string;
};

// The witnesses remember the outcome, not the order of the six victories.
// No hidden quest flags: an old clear, a replay and a fresh clear all work.
export const legends:readonly RecordOfWar[]=[
 {host:'keeper',title:'第一声乳名',relic:'寻家灯',
  past:'槐音原是给炭工看孩子的角狼。林火吞掉托儿所那晚，她学会了喊人。如今她每唤一次乳名，火里就钻出一条狗。',
  clues:['犬群追着有字的灯跑。把孩子们的灯翻过来，看看背面。','七盏灯背后都有同一个爪印。小禾说，小时候她骑过这头狼。','爪缝里嵌着半枚童锁，另一半还挂在万枝巢的门上。'],
  summons:'别喊孩子的名字。给我把那枚童锁带回来。',
  crossing:'下路那面旗缝着孩子的乳名。拔旗，猎群就找不着路。',
  flag:'名字落进水里。远处的狗一只接一只闭了嘴。',
  arrival:'墙上七道焦痕，正好是孩子们量身高的地方。',
  unbroken:'你也来接孩子？先叫一声试试。',disarmed:'没了名字，我拿什么哄他们睡？',
  final:'角尖最后一点火落进童锁。林外有人敲门，这次用的是手。',
  home:'我把童锁挂在告示板旁。小禾领着回来的孩子挨户敲门，怕黑的就借这盏灯。',
  call:'孩子们敲门了，听见吗？'},
 {host:'scribe',title:'空棺最后一程',relic:'解缄钟',
  past:'女官弦柩曾替无名死者念悼词。贵族嫌她念得太久，把铜钟扣在她头上。她穿着丧服，把全城的嗓音都收进了空棺。',
  clues:['有人在门槛上留了张讣告。死者姓名那一行还温着。','讣告里藏着弦柩的笔迹。她偷偷在死者后面写了个“活”字。','抬棺人的脚印停在空棺礼堂。里面那位，一直在等人念她自己的名字。'],
  summons:'弦柩。就这两个字。等钟停了，替我叫她一声。',
  crossing:'下路是领哭人的丧幡。没了幡，送葬队就不敢再走。',
  flag:'丧幡落了。棺材里传出一个姑娘清嗓子的声音。',
  arrival:'礼堂铺满没念完的讣告。最后一张写着弦柩。',
  unbroken:'送我的人呢？再走一步就到了。',disarmed:'怎么只剩我一个人的脚步了？',
  final:'罩在她头上的巨钟裂开了。整条街先是一静，接着有人打了个喷嚏。',
  home:'把裂钟挂到告示板旁那天，卖鱼的和收税的吵了一下午。我替他们搬了两把椅子。',
  call:'听，码头又吵起来了。'},
 {host:'pilot',title:'第十三张船票',relic:'归航锚',
  past:'泊夜替沉船上的十二个人凿开了舱门，自己却被锚链拖下水。海底的东西借给他八条腕足，代价是每夜补上一个空船位。',
  clues:['逆帆船每晚多亮一盏舷灯。住在灯影底下的人家，第二天就空了。','船底发现十二张旧票。全是同一天开的，船长自己没买。','我补开了第十三张，写了泊夜的名字。倒桅湾还能赶上末班船。'],
  summons:'带他自己的票去。船长也该有资格下船。',
  crossing:'下路挂的是催船旗。拔了它，拖网的水手就会靠岸。',
  flag:'水手松开绳结。锚链下露出一排咬着气管的小嘴。',
  arrival:'泊夜八条腕足死死缠住巨锚，空出来的手还在撕票。',
  unbroken:'下一户，带上孩子。船不等人。',disarmed:'全都下船了？那谁来替我掌舵？',
  final:'第十三张票落进锚孔。泊夜松了手，倒悬的甲板终于翻回水面。',
  home:'他们把旧锚留在告示板边。涨潮时我数过了，十二户人家的窗子里全有人招手。',
  call:'今晚十二家都亮着灯。'},
 {host:'standard',title:'雪里的一份军饷',relic:'归队旗',
  past:'寒骨曾是雪关的传令鸮。雪崩埋了整营人，它照旧举起旗枪点名。后来它学会替亡者答到，再拿活人去填缺额。',
  clues:['饷册里有个士兵，三年前就埋在我亲手堆的雪坟下。','那笔饷有人领。封口是一片白羽，上面沾了旗枪的蓝漆。','翻到无归雪关那页。寒骨把每个还乡的兵都记成了逃兵。'],
  summons:'把饷册交给我。我要一个一个替他们销掉逃兵的罪名。',
  crossing:'下路白旗一倒，替寒骨报数的哨兵就得退回山口。',
  flag:'旗杆折断，雪地里只剩一个声音在答到。',
  arrival:'它用枪尖在雪上划了两行。一行是活人，一行是欠下的饷。',
  unbroken:'缺一人。你，入列。',disarmed:'旗呢？没旗，谁准你们散队！',
  final:'白鸮终于念完最后一个名字。雪线下，等了三年的队伍转身往家走。',
  home:'我把旗枪截短，立在告示板边。找不着家的人先来这里报到，军饷按手印领。',
  call:'最后一队也回营了！'},
 {host:'smith',title:'拒绝落锤的手',relic:'停炉钳',
  past:'赤冕把右臂押给了炉主，换回矿井下的女儿。铁臂每落下一锤，他就能听到她叫一声爹。最后他把整个人都喂给了炉子。',
  clues:['这批铁锭里夹着指甲。别拿它们磨刀，先把炉号找给我。','炉号刻在一截铁臂里。每个铆钉下都压着一张工牌。','烈日行刑场的风箱连着一根传声管。管子另一头，是一只学舌鸟。'],
  summons:'把传声管砍断。他女儿还活着，早就没人敢让她进工棚了。',
  crossing:'下路的红旗替工班报时。让旗停下，换班的人就进不来。',
  flag:'红旗扯下，打铁声全停了。炉里那声“爹”还响个不停。',
  arrival:'鸟笼已经空了。铁人仍把巨臂抡得比钟摆还准。',
  unbroken:'最后一锤。再叫我一声。',disarmed:'都走吧。这一炉我自己守。上料！',
  final:'最后一锤落空。炉门打开，一个姑娘跑进来，握住了那只冰凉的左手。',
  home:'我在告示板旁挂了一把停炉钳。现在谁听见铜管里有人喊救命，都能拉闸。',
  call:'新炉子有停火闸了。'},
 {host:'wanderer',title:'被割掉的那个字',relic:'还名笔',
  past:'末席书记空言发现王誓里少了个“不”字。他把自己的脸刮成白纸，想把那个字补回去。三百年后，他只记得要找人落款。',
  clues:['跪在王庭前的人，右手都攥着一粒黑灰。','把黑灰撒在誓纸上，能看见被刮掉的一竖和两点。','“不向空位跪拜。”我想起来了。把这句原话带到无字王庭。'],
  summons:'留意他递笔的手。你可以接那支笔，也可以让他自己写。',
  crossing:'下路那面白旗是末席的草稿。拔了它，近卫就再也看不见跪令。',
  flag:'誓纸从中裂开，压在膝盖上的墨痕一层层剥落。',
  arrival:'白面具上有道浅浅的凹槽。正好写得下一个字。',
  unbroken:'替我落款。从今往后，人人都得跪。',disarmed:'他们站起来了。是谁准许的？',
  final:'笔尖在面具上停住，补完一个“不”字。满庭近卫扶着彼此，第一次站直。',
  home:'我把笔拴在告示板边。那本寻名册多了一行空白，谁想改名，就由他自己写。',
  call:'有人给自己换了名字。'},
];

type Progress=Pick<CampaignState,'clears'>;
export const legionPosts=armies.map((_,army)=>nightHunts.filter(h=>h.army===army));
export const lordPainting=(army:number)=>'assets/armies/lord-'+army+'.webp';

export function nightReport(army:number,state:Progress){
 const posts=legionPosts[army],lord=posts[7],story=legends[army];
 const seats=posts.reduce((n,h)=>n+Number(state.clears[h.id]>0),0);
 const returned=state.clears[lord.id]>0;
 const clue=returned?story.home:seats>=6?story.summons:story.clues[Math.floor(seats/2)];
 return {lord,story,seats,returned,clue};
}
export function nightWitness(state:Pick<CampaignState,'clears'|'town'>,npc:string){
 const index=legends.findIndex((story,i)=>story.host===npc&&legionPosts[i][7].town===state.town);
 if(index<0)return;
 const report=nightReport(index,state);
 return report.seats?report:undefined;
}
export function nightEvidence(site:NightHunt,room:string,cut:boolean){
 if(site.rank!==7)return;
 const tale=legends[site.army];
 if(room==='post1')return {title:'军旗分路',line:tale.crossing};
 if(room==='ward')return {title:'军旗已断',line:tale.flag};
 if(room==='post5')return {title:tale.title,line:cut?tale.arrival:tale.arrival+' 亲卫还在。'};
}
