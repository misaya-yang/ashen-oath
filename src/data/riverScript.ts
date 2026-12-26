import {company} from './company';
import {V7_OATH_ACT_IDS, type StoryBeat, type StoryChoice, type StoryExpression, type StoryScene} from './v7NarrativeCore';
import type {PathId} from './advancedArts';
import {RIVER_STOPS, riverCount, riverRecord, riverDeedRecord, type RiverReply} from '../domain/riverWatch';
import type {CampaignState} from '../domain/types';

// The voice that answered the bell belongs to the character on duty that night.
// A later change of class must not recast an earlier scene.
const voices: Record<PathId, readonly [string,string,string,string,string,string]> = {
  swordsman: [
    '燕迟。断刃碰了一下铁索。灰港的铃，怎么响到林子里来了？',
    '我拿刀背一笔一划刻的。一百九十九，末了这一格，空着。',
    '刀尖一挑就能捞回来。碗底刻了个九，是你家的？',
    '我见过有人把剑留在桥上充数。桑九，你穿了自己的筹？',
    '我这把刀断过。断口要合得上，得先把里头的铁屑挑出来。',
    '有人替我收了半把断刀。今天，换我替人接半截绳。',
  ],
  mage: [
    '泠砂。潮来早了三天。铃索也跟着涨潮，从山下传到这里？',
    '我拿潮线记人头。岸上只有一百九十九个影子。',
    '木碗还在打转。碗底的九字朝北，正对着扳闸台。',
    '涨潮后，只有闸台的影子一直没动。你把自己算过岸了？',
    '过半刻会有道回水。只要它肯顶一顶，闸杆就能抬起来。',
    '师父那张图，画到断桥就没了。等你上岸，我俩接着画。',
  ],
  paladin: [
    '贺兰。往钟楼去的。你这渡铃，连林子里的誓钟都带响了。',
    '我守着桥头。一个人报一次名，只听到一百九十九声。',
    '我帮你把碗扶正了。底下那个九字，跟你胸前的一样。',
    '渡口的誓词，扳闸的人最后过。桑九，你先把自己的筹穿了？',
    '闸上还有半枚旧徽，背面一道磨痕。前人也想拆开它。',
    '我守着铃。得等你自己答一声，今夜的誓才算完。',
  ],
  assassin: [
    '墨灯。有人跟踪我。我割开一根绊索，怎么听见个活人说话？',
    '两个哨位我都查过。上岸一百九十九，没人从侧巷溜走。',
    '我给这碗做过记号。碗底那个九字，是你偷偷添的吧？',
    '你打的是左手结。末尾那枚铜筹，是你自己穿上去的。',
    '留神闸齿背后。有道暗槽，刚够藏一枚活销。',
    '从前账上差一个人，我就得去灭一盏灯。今晚我要把人带回来。',
  ],
  guardian: [
    '磐岳。盾往地上一搁，里面有人说话。你在桥哪一头？',
    '我架着盾，来一个放一个。一百九十九。我不会再漏数了。',
    '我拿盾把碗挡回来了。碗底一个九字，你那碗还没吃？',
    '最后一个人负责收盾。桑九，你把自己的筹先交了？',
    '闸齿跟盾扣一样，硬掰就卡死。先让我替你顶住那一下。',
    '我送迟过一封归令。这次，我等最后一个人答到。',
  ],
  priest: [
    '乌铎。矿井里的铃跟你一口音。谁在下面？',
    '一个人过，锤子磕一下。还差一下，这条胳膊记着呢。',
    '我听见碗磕在船舷上。底下那个九字，跟你渡铃上一个样。',
    '井里收工，领班也得交牌。你交了牌，人还在下面？',
    '老矿井下放吊笼也用这套闸。来，我教你听铁里哪儿有裂。',
    '当年井口最后一趟吊笼，空着上来的。这一趟，我等你。',
  ],
  elementalist: [
    '曜璃。炭火一旺，铁丝就传人声。是炉子里又困了人？',
    '我把脚印上的水冻住了。来回数了三遍，一百九十九。',
    '我让碗边结了一圈冰。沉不了。底下这个九字是你刻的？',
    '别人吐气都是白的。只有绞盘后头还冒热汽。你没走！',
    '炉里有人敲三下，我一直想再听一次。这回我来开炉。',
    '从前我隔着铁听人敲。桑九，这次你得听见我敲回来。',
  ],
};

type Offer = {label:string; cost:string; order:string; line:string};
const replies: Record<RiverReply,Offer>[] = [
  {
    answer: {label:'分三拨，听铃过桥', cost:'先送孩子，炭工得在雨里多等两趟。',order:'把铃绳往山上递。你摇第一下，我替最后一拨听着。',line:'头一船全是孩子。非要替我扳闸，六只小手连杆都够不着。'},
    divert: {label:'拆炭棚，搭一条便道',cost:'木板铺到水边，过冬的炭会淋湿。',order:'先卸棚顶。欠炭工的，回头我去生火烘。',line:'路接上了！老炭头脱了外衣去盖炭，嘴上骂你，手里还在递板。'},
  },
  {
    answer: {label:'敲响渡钟，叫回过桥人',cost:'耽搁一趟船，当面挨个点名。',order:'每叫到一个人，叫他亲口答。别替谁应。',line:'喊到最后，连灶边睡着的都爬起来了。还少一个。饭摊那头你再瞧瞧。'},
    divert: {label:'割下钟绳，拦一道护栏',cost:'护住摇晃的浮桥，手牵手重新数人。',order:'绳头送到对岸，沿绳摸过去。一个手结算一个人。',line:'一百九十九个结。绳子到饭摊那儿，还多出一截。别割，留着。'},
  },
  {
    answer: {label:'把饭温在闸台边',cost:'守住这碗热的，晚船摸黑靠岸。',order:'我护着掌勺人上闸台。谁还没吃，就等谁来揭盖。',line:'隔着盖子都闻着了。咳。劳驾，再替那人添一勺葱油。'},
    divert: {label:'借空碗做一盏浮灯',cost:'晚船能认路，留饭的那只碗会漂走。',order:'借你这只碗一程。过了盐闸，我去下游接。',line:'那盏小灯拐了个弯，照出闸杆底下一双鞋。行了，别往这儿照。'},
  },
  {
    answer: {label:'请过桥人回来换班',cost:'每人守一刻，先到岸的人要折返。',order:'问一声，谁肯回来搭把手？别写名单，让他们自己来。',line:'老炭头回来了。他说守一刻就走……你帮我看看，后面还排了多少人？'},
    divert: {label:'拆担架，顶住闸杆',cost:'能腾出手来，伤员得靠乡亲们背。',order:'我去架木杠。等渡工背起伤员，我护他们下山。',line:'袖子里那张图，渡工捎给你了吧？木头还在响，撑不到天亮。'},
  },
  {
    answer: {label:'照旧图铸一枚活销',cost:'得踩准退水那一瞬，否则拔不出来。',order:'销孔朝着岸上开，拉绳的人得能看见扳闸的人。',line:'从试模里拔出来了？好，拿布裹着。可别烫了手，待会儿还得靠你装销呢。'},
    divert: {label:'熔掉旧闸把，浇成配重',cost:'闸杆能抬起，往后只能两岸一起放闸。',order:'闸把也放进炉膛。别给下一个人留下独自撑闸的念想。',line:'两头都留了绳眼？好。等你把配重挂上，往后谁想一个人扛，门儿都没有。'},
  },
  {
    answer: {label:'回敲三声，两岸接绳',cost:'保住渡棚。今后每班都得有人来接手。',order:'两短，一长。桑九，换班了。现在，请你上船。',line:'一、二……哎，别拽我！我会自己走。……二百。最后这一声，我自己数。'},
    divert: {label:'斩开旧闸，放平浮桥',cost:'今夜全员能走，明早得从头搭渡棚。',order:'先解你腰上的绳。今夜最后一个过桥的，也该有人迎。',line:'渡棚漂走喽！明早谁来给我搭？……一百九十九只手。行，算上我两百。'},
  },
];

export function riverReceipt(index:number,reply:RiverReply){
  const {label,line}=replies[index][reply];
  return {label,line};
}

function exchange(index:number,previous:RiverReply|undefined,oath?:string):[string,string,string]{
  const answered=previous==='answer';
  switch(index){
    case 0: return [
      '听得见吗？别松手。渡铃的索子从这儿一直牵到灰港。你叫什么？',
      '我是扳闸的桑九。断桥这头两百人，一人一枚铜筹。上了岸，就穿到红绳上。',
      '灰潮来得太快，老的跑不过小的。你在高处，替我看一眼，怎么走？',
    ];
    case 1: return [
      answered?'第三拨听见你摇铃了。红绳上穿了整整两百枚，你那边呢？':'棚顶铺到桥边，最后一块板刚好够长。两百枚铜筹齐了，你数数人。',
      oath==='shelter'?'昨夜住过门廊的炭工我挨个问了，没谁领过两枚。':
        oath==='open_road'?'沿白布走来的那拨，我挨个问了，没谁领过两枚。':'我发出去的筹，一枚也没重。怎么还能多出一枚？',
      '风把桥板掀起来了。要找人得把大伙儿叫住，可这根钟绳还得救急。',
    ];
    case 2: return [
      answered?'点过名的人都来领饭了。咦，最后那只空碗怎么掉水里了？':'绳头拴在饭摊底下。那儿有一只空碗，正往水里滑。',
      oath==='post_names'?'我认得墙上那二十九个名字。别往那上头添，咱找的是今晚的活人。':
        oath==='private_copies'?'东岸的家书我让船捎去了。这只碗嘛……你先放着。':'我家九个孩子，一个一只碗。娘说人到齐了才好洗锅。',
      '锅里还剩一份饭，油只剩一勺了。生火热饭，还是点灯引路？',
    ];
    case 3: return [
      answered?'替我把碗往左挪挪。再一寸。手松不开，闻着倒挺香。':'你拓在碗底的那双鞋印，我认得。右脚后跟，我拿船帆补过。',
      oath==='burn_deed'?'你烧了那张代签的契。我却替自己签了个到……脚还在这头。':
        oath==='keep_well'?'井边还给人留着灯。我也想留一盏。那枚筹，是我先穿上的。':'我先穿了自己的筹。他们看着还少个人，就谁也不肯走。',
      '松手，闸就落，最后一条船得砸在底下。你别光顾生气，倒是帮我想招啊。',
    ];
    case 4: return [
      answered?'换到第七班，人还有的是，可闸齿已经快磨平了。':'担架木裂了三道缝。你听，这响声还能撑多久？',
      oath==='forge_axles'?'打门轴的师傅捎来一包碎铁。老图上还画了个活销。':
        oath==='old_ring_edge'?'铁匠封炉了。船坞里还有一炉火，够我熔掉这把老闸。':'我爹留下的闸图上画了个活销。旧闸把也能熔，就够打一件。',
      '我爹守了一辈子闸，最恨别人夸他死也不松手。给我做个能松手的吧。',
    ];
    default: return [
      answered?'退水了，快带活销来。扳闸这头的绳，你接不接？':'把配重带来。你先挂西岸，再赶去东边压桩。手别往齿轮里伸。',
      oath==='sever_hearth'?'你跟守火人吵过一架？好。最怕你也一样，什么苦都往自己身上揽。':
        oath==='shared_dawn_spark'?'你带来的火，一家分了一点。现在两边都看得见对方了。':
        oath==='stand_together'?'璃灯说给我留了把椅子。问她一声，湿衣裳能坐吗？':'那一百九十九个，都还在岸边。他们说得听我亲口报一声平安。',
      '我想回去吃饭了。这句话憋了一路。船就在脚底下，最后一道闸，怎么开？',
    ];
  }
}

export function riverScene(state:CampaignState,index:number):StoryScene|undefined{
  const stop=RIVER_STOPS[index];
  if(!Number.isInteger(index)||!stop||index>riverCount(state))return;
  const record=riverRecord(state,index);
  const path=record?.path??state.profession??state.classId;
  const oath=record?record.oath:state.v7Oaths?.[V7_OATH_ACT_IDS[index-1]];
  const previous=riverDeedRecord(state,index-1);
  const lines=exchange(index,previous?.reply,oath);
  // A skipped battlefield remains an outstanding job, not a successful event
  // silently narrated because the player heard the next bell from a book.
  const first=index>0&&!previous?'前一道铃的活儿还挂在簿上。先别替谁报平安，我把这一处的情形也说给你听。':lines[0];
  const [,turn,question]=lines;
  const voice=(text:string,expression:StoryExpression):StoryBeat=>({
    speakerId:'sangjiu', speakerName:'桑九', speakerTag:'灰港 · 扳闸人', side:'right',expression,text,
  });
  const hero=(text:string):StoryBeat=>({
    speakerId:path, speakerName:company[path].name, speakerTag:stop.location, side:'left',expression:'neutral',text,
  });
  const response=(reply:RiverReply):StoryBeat[]=>{
    const {order,line}=replies[index][reply];
    const intention=[
      ['我领孩子们到滩头。等苇兽扑到铃下再敲，能震松它的牙。','那堆炭我不要了，先帮我把板子搭稳。'],
      ['我会挨个问姓名；你来敲钟，我们当场数。','西堤有一股绳。等蜡偶进了那一排，拉紧了绊它一跤。'],
      ['盐灶还是冷的，帮我把锅烧起来。','带上这碗油吧，灯往哪边走，你就跟到哪边。'],
      ['我先撑着。得看见下一班到闸前，我才敢松手。','横木就在伤员身下，把他先扶起来。'],
      ['等熔工靠近再开风箱，炉火正好能逼退它。水退时才能起销。','这把铁够浇两只绳眼，你得亲手把两端接好。'],
      ['绞盘还没稳，我在闸上等你。最后一声，等我真上岸再数。','浮桥还悬着。我等你把它放下来。']
    ][index][reply==='answer'?0:1];
    return [hero(order),{...voice(riverDeedRecord(state,index)?line:intention,riverDeedRecord(state,index)?'warm':'neutral'),cue:'ember'}];
  };
  const choices:StoryChoice[]=(['answer','divert'] as const).map(reply=>{
    const offer=replies[index][reply];
    return {id:reply,tag:reply==='answer'?'应声':'改道',label:offer.label,consequenceHint:offer.cost,
      river:{reply,response:response(reply)}};
  });
  return {
    id:'river_'+stop.dungeon, riverStop:index, title:'第二百人 · '+stop.title,
    subtitle:(record?'回听':'渡铃')+'　'+(index+1)+' / 6　'+stop.location,
    backdrop:'assets/v7/river-gate.webp',
    beats:[voice(first,'neutral'),hero(voices[path][index]),voice(turn,index===3?'sorrow':'grim'),
      {...voice(question,'neutral'),...(!record?{choices}:{})},...(record?response(record.reply):[])],
  };
}
