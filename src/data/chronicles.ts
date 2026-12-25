import type {Frontier} from './frontiers';
import type {RoomDefinition} from './content';
import {GEAR_SLOT_CONFIG,type GearSlot,type GearSetId} from './gearConfig';
import world from './world-content.json';

type Foe=Frontier['elite'];
type Parent=keyof typeof world.dungeons;
const patrols={
 rootcourt:['ashbone','thornhound','cinderbow','ember_pot','rootguard','wick_choirmaster'],
 belltower:['bellpilgrim','moth','censer','wick_choirmaster','bellsentinel','toll_sawyer'],
 tidalwell:['harpooner','drownedglider','moon_fork','brineknight','tidepriest','salt_lamplighter'],
 bonepass:['frostdead','icecharger','frostseer','flag_buckler','bonewyrm','white_flag'],
 sunworks:['forgesmith','furnaceimp','moltenarcher','ember_pot','suncolossus','chain_custodian'],
 hollowthrone:['hollowblade','ringshade','starseer','flag_buckler','oathbreaker','unwritten_shadow'],
} satisfies Partial<Record<Parent,Foe[]>>;

// One letter selects a local fighter. Spaces mark a second or third arrival.
// Front, lower flank, rear, upper flank and pinch are distinct positions.
const ranks=[[473,444],[702,506],[963,406],[654,378],[1128,475],[875,524]];
const layouts={
 breach:['ab bc','ca bd','bdaa ebc','ecb fa dc','bed cad','abc ddc','efb ace dbc','ac'],
 flank:['bcb aa','abd cd','ec ab','fdb bcc ae','cca bae','bbe cd ad','ebbc cfd','db'],
 rescue:['aad cb','ce abb','be cda','dbd ec fb','bbc fe','dc ba','ea bd fc','bc'],
 hunt:['cab dc','ebc ba','acb ed','cef bba ed','ba bdc','eca db','cb adf ce','ab'],
} as const;
type Layout=keyof typeof layouts;
type Pattern='fork'|'surge'|'pincer'|'volley'|'siege'|'reap';
type Episode={
 parent:keyof typeof patrols;key:string;name:string;previous?:string;
 set:GearSetId;slot:GearSlot;captain:string;elite:Foe;pattern:Pattern;layout:Layout;
 hook:string;order:string;clue:string;outcome:string;task:string;escort?:string;
 rooms:[string,string,string,string,string,string,string,string];
};
const episodes:Episode[]=[
 {parent:'rootcourt',key:'ford',name:'炭烬渡口',set:'hearth',slot:'boots',elite:'cinderbow',captain:'猎灯人 · 鸦九',pattern:'volley',layout:'rescue',
  hook:'小禾认出了渡口的童谣。最后一句本该唱回家，可河对岸一直在唱别回头。',order:'解开缆绳，跟上最后一盏过河的灯。',clue:'缆绳上拴着六个空饭盒。第七个还热着。',task:'放下渡篮',escort:'渡篮孤灯',
  outcome:'篮底压着一封没寄出的信。收信人住在已经烧光的木匠街。',rooms:['沾炭石阶','断缆埠','晒网坡','暗筏营','炉底木栈','返照滩','逆风堤','无桨泊位']},
 {parent:'rootcourt',key:'rafters',name:'火中木匠街',previous:'ford',set:'breaker',slot:'weapon',elite:'rootguard',captain:'封梁匠 · 沉拙',pattern:'siege',layout:'breach',
  hook:'每夜有人把烧断的梁重新架好。早晨一到，整条街又会倒在逃难的人身上。',order:'找出承重梁，替木匠敲下最后一锤。',clue:'梁上刻的不是生辰，是孩子长高的刻度。',task:'取出铜楔',
  outcome:'房子终于塌进空院，露出六户人家的地窖。小禾听见里面有人把童谣唱完了。',rooms:['半截门楼','量木坊','柴垛','藏楔夹层','风箱走廊','刻痕墙','斧痕长街','最后一梁']},
 {parent:'belltower',key:'tithe',name:'无声税所',set:'astral',slot:'charm',elite:'censer',captain:'秤声使 · 罗音',pattern:'fork',layout:'hunt',
  hook:'弦伯收到了女儿的声音。它被封在一枚印有税所官押的铜钱里。',order:'截住收税队，读清存声的账簿。',clue:'女儿的名字旁边写着「已缴十年」。下一行，是她还没出生的弟弟。',task:'翻查铜簿',
  outcome:'最后一页把所有债务都指向了钟塔地下的铸币炉。',rooms:['封蜡口','悬秤间','印泥桥','销账暗仓','缺口银库','细响廊','追缴队列','封声秤盘']},
 {parent:'belltower',key:'mint',name:'迟鸣铸坊',previous:'tithe',set:'vigil',slot:'coat',elite:'bellsentinel',captain:'倒拨人 · 拾二',pattern:'reap',layout:'flank',
  hook:'铜钱在炉里熔化时，一声啼哭越过了十年。弦伯要你把这声音带到天光下。',order:'逆行穿过冲床，护送封声灯出炉。',clue:'铜模内壁有一圈很小的指甲印。',task:'撬开母模',escort:'封声灯',
  outcome:'弦伯没问哪一声是女儿的。他把灯挂在桥头，让每家人自己来听。',rooms:['沉钟底座','十年铸痕','落钱井','铜芯封室','灰渣沟','冲床阵','退火台','天光口']},
 {parent:'tidalwell',key:'brackish',name:'逆流鱼市',set:'gale',slot:'greaves',elite:'harpooner',captain:'倒网客 · 沨',pattern:'pincer',layout:'flank',
  hook:'旧鱼市重新开了张。卖家拿着死人的船票，只收活人的鞋。',order:'追索船票，从倒灌的鱼市抢回航标。',clue:'翻到背面，每一张票都写着相同的靠岸时辰。',task:'拔起潮标',
  outcome:'足印在海边消失，六排桅杆从没有水的盐田里升了起来。',rooms:['潮头秤','空篓巷','盐巷','沉网场','倒灌沟','鱼骨棚','黑帆码头','赤足台']},
 {parent:'tidalwell',key:'saltfleet',name:'盐田船冢',previous:'brackish',set:'reliquary',slot:'charm',elite:'tidepriest',captain:'引汐客 · 螺娘',pattern:'surge',layout:'rescue',
  hook:'船没有离开过盐田。每逢涨潮，船长就把乘客的鞋丢到海上，假装他们出了远门。',order:'割断拖缆，护送船灯回到水边。',clue:'拖缆下压着一块发亮的船牌，刻着「归来」。',task:'割断拖缆',escort:'归来号舷灯',
  outcome:'潮退后，船底下的人第一次踩上了干地。鱼市上多了六家修鞋铺。',rooms:['盐白岸','下沉舰桥','水线','锁舵舱','暗礁','顺流滩','漂木围场','归来港']},
 {parent:'bonepass',key:'truce',name:'雪盲哨',set:'vigil',slot:'boots',elite:'icecharger',captain:'踏雪旗手 · 群青',pattern:'pincer',layout:'hunt',
  hook:'北哨挂出了两面白旗。一面在求援，另一面在替人指路。',order:'沿假旗追到哨塔，找出被调走的巡夜兵。',clue:'旗杆上缠着一缕蓝绒，只有送伤员的雪橇才用这种绳子。',task:'解下白旗',
  outcome:'雪橇的车辙折向封冻的药谷，沿途洒满没有化开的药粉。',rooms:['蓝绒坡','哑哨','伏雪岭','猎旗棚','横风台','换防桥','三栅口','瞭望台']},
 {parent:'bonepass',key:'herb',name:'冻脉药谷',previous:'truce',set:'hearth',slot:'coat',elite:'frostseer',captain:'封脉者 · 蓟',pattern:'volley',layout:'rescue',
  hook:'受伤的人都还活着。药师把最后一口气封进冰里，等一盏不会熄灭的火。',order:'护送药炉，在风暴转向前把伤兵唤醒。',clue:'药炉里尚有三颗炭，两颗留给了没回来的人。',task:'接续炉火',escort:'药师暖炉',
  outcome:'担架排成了一线。第一个醒来的人问，护送他们的那名旗兵在哪。',rooms:['覆霜棚','余炭室','白崖','冰窖','雪线下','药圃','伤营外','回春泉']},
 {parent:'sunworks',key:'rail',name:'日落铁道',set:'breaker',slot:'greaves',elite:'moltenarcher',captain:'卸轨人 · 七钉',pattern:'siege',layout:'breach',
  hook:'工棚的午饭送了七趟，车每次都原封不动地回来。只有车轴越来越烫。',order:'挪开熔车，沿轨道下到换班场。',clue:'半熔的钉子下面压着一枚停工牌。',task:'扳动道岔',
  outcome:'整列矿车都在往地下运冰。卸货的地方，是一座不再转动的日轮。',rooms:['废料坡','归轨站','翻斗口','断轨侧线','熔车道','冷铁池','换班场','落日终站']},
 {parent:'sunworks',key:'solstice',name:'冬至日轮',previous:'rail',set:'astral',slot:'weapon',elite:'suncolossus',captain:'守昼人 · 熔心',pattern:'fork',layout:'flank',
  hook:'太阳并没有停。工匠用整座矿井的冰，把最热的一天锁在了轮轴里。',order:'重开冷却水，让旷日不停的白班结束。',clue:'阀门背后写了一句小字。「等我们下班，去看星星。」',task:'打开水闸',
  outcome:'最后一班人走出洞口时，天上只有一颗星。所有人都停了下来。',rooms:['封光门','水闸','熔芯径','熄火井','散热槽','长昼道','烧红的轮齿','夜班台']},
 {parent:'hollowthrone',key:'census',name:'借名巷',set:'reliquary',slot:'coat',elite:'ringshade',captain:'誊名者 · 乌羽',pattern:'reap',layout:'hunt',
  hook:'巷里的人每天互换姓名。今天所有门上都写了你的名字。',order:'沿门牌找回原稿，烧去复写的誓约。',clue:'纸背有第二层字迹。有人拿你的名字，签收了一顶空冠。',task:'揭开门牌',
  outcome:'墨迹向王座背后流去。一条从来不存在的阶梯显了形。',rooms:['同名路','复写堂','墨河','钤印房','折纸市','倒影桥','长夜署','誊录尽头']},
 {parent:'hollowthrone',key:'renounce',name:'辞冠之阶',previous:'census',set:'gale',slot:'weapon',elite:'oathbreaker',captain:'代誓者 · 空席',pattern:'surge',layout:'breach',
  hook:'阶梯上坐满替你许过愿的人。他们只问一件事，你愿不愿意替他们当一次王。',order:'穿过六重旧誓，把名字交还给它们的主人。',clue:'末页是空的，纸角还留着撕下去的毛边。',task:'放下空冠',
  outcome:'你没有落笔。第一声开门响起，随后是第二声、第三声。城里又有了清晨。',rooms:['无主门','留白殿','石誓径','断笔台','折返阶','众声廊','万名录','最后的空席']},
];

export interface Chronicle extends Frontier {
  requiresClear:string;captain:string;outcome:string;pattern:Pattern;volume:1|2;
}
function theatre(e:Episode):Chronicle{
 const d=world.dungeons[e.parent],id='frontier_'+e.key,local=patrols[e.parent];
 const names=['entry','clue','road','risk','pass','lamp','pursuit','chief'];
 // The junction and the escort do not always occur in the same order.
 const order={breach:[0,1,2,3,4,5,6,7],flank:[0,5,1,2,3,6,4,7],rescue:[0,1,5,4,2,3,6,7],hunt:[0,4,6,2,3,1,5,7]}[e.layout];
 const rooms=order.map((idx,pos):RoomDefinition=>{
   const key=names[idx],next=order[pos+1],fork=next===2;
   const exits=fork?['road','risk']:idx===7?[]:[names[idx===2?order[pos+2]:next]];
   const packs=layouts[e.layout][idx].split(' ');
   if(e.parent==='bonepass'&&key==='pursuit')packs[0]='abc';
   const foes=packs.flatMap((group,pack)=>Array.from(group,(letter,k)=>{
     const [x,y]=ranks[(k+(pack%2)*2)%ranks.length];
     return {type:local[letter.charCodeAt(0)-97],x:idx===7?x+220:x,y:pack%2?890-y:y,pack};
   }));
   const room:RoomDefinition={key,sceneId:'d_'+id+'_'+key,name:e.rooms[idx],width:idx===7?1610:idx===6?1520:1350,
     exits,foes,waves:packs.length>1};
   if(fork){
     room.exitLabels={road:e.rooms[2]+' · 补缺',risk:e.rooms[3]+' · '+GEAR_SLOT_CONFIG[e.slot].label};
     room.forkHint='上路补缺。下路破阵锁定部位，守将换用追兵。';
   }
   if(idx===1)room.objects=[{id:id+'-clue',prop:e.layout==='hunt'?'banner':e.layout==='breach'?'wheel':'desk',
     name:e.task,x:867,y:433,message:e.clue}];
   if(idx===3){room.optional=true;room.feature='拔除守军，首领改为呼叫援兵';}
   if(idx===5&&e.escort)room.escort={body:'window-lamp',name:e.escort,start:292,end:988,y:445};
   if(idx===7){room.chief=true;room.feature=e.captain;}
   room.feature??=room.objects?.[0].name??(room.escort?'护送'+e.escort:room.forkHint);
   return room;
 });
 return {id,rooms,name:e.name,parent:e.parent,region:d.region,town:d.town,chapter:d.chapter,mission:d.mission,
   side:true,deep:true,level:d.level+(e.previous?5:2),firstXP:Math.round(d.firstXP*.56),bossXP:Math.round(d.bossXP*.65),
   salvage:d.salvage,firstItem:d.salvage,hook:e.hook,objective:e.order,set:e.set,preferred:e.slot,elite:e.elite,
   volume:e.previous?2:1,requiresClear:e.previous?'frontier_'+e.previous:e.parent,pattern:e.pattern,captain:e.captain,outcome:e.outcome};
}
export const chronicles=episodes.map(theatre);
const index=new Map(chronicles.map(route=>[route.id,route]));
export const chronicle=(id:string)=>index.get(id);
