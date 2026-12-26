import {crossings, type Crossing, type CrossingSlug} from './crossings';
import {riverRecord,riverHomecoming} from '../domain/riverWatch';
import type {CampaignState} from '../domain/types';

// Old saves prove a rescue, but not which door was used. The short undated
// note is still theirs. The two eyewitness accounts require their own runs.
interface Watch {
  name:string;
  title:string;
  letter:string;
  road:string;
  risk:string;
  answer:string;
  divert:string;
}
const watches:Record<CrossingSlug,Watch>={
  comb:{
    name:'蜂农的女儿',title:'头一班，跑调',
    letter:'爹教我吹开船的哨子。头一回，河对岸连狗都来了，船没来。我把这事讲给桑九听，她说好，明天你来叫我起床。',
    road:'爹说我隔着院墙回他的那一声，足够把一条街喊醒。',
    risk:'我吹第一遍，总有只小蜜蜂从我掌心飞出去，绕一圈又回来。',
    answer:'等哨一响，孩子们自己分好了三队。没人催最后那一队。',
    divert:'我跟老炭头借来晒炭的竹筛，倒扣在地上。现在矮个子也够得着铃了。',
  },
  pendulum:{
    name:'巷尾的孩子',title:'一刻钟那么长',
    letter:'我原以为阿爹的送葬队到了巷尾，我就没事干了。今天我坐在这里，专看谁走得慢。快到点才来的，也准他坐这趟船。',
    road:'阿爹借我的那一刻钟，拿铜扣压在棺盖上还了。今天我又攒下一刻，想借给别人。',
    risk:'那天卸下配重以后，九声钟挤在了一起。我把剩下的八个空当，一人分了一点。',
    answer:'我也会点名了。点到最后一个，等他自己说在。',
    divert:'钟绳短了，手够不到。我借过桥人的肩膀，站上去敲了一下。',
  },
  keel:{
    name:'隔舱的铆工',title:'碗底下的水线',
    letter:'桑九把一只缺口碗交给我，问能补不能。能倒是能。修一条船的工夫都够了，她还在旁边守着，怕我把那个九字磨平了。',
    road:'我在吊梯上敲了三短一长，满河的船都应了。她说，今日开饭也照这个来。',
    risk:'我把旧船名钉回了门楣。门下空着的地方，接了一张两人吃饭的小桌。',
    answer:'锅里还有葱油。她终于坐下，吃了这半天里第一口热的。',
    divert:'碗沿上留着一圈灯油印。她说往后舀汤，舀到这根线就好。',
  },
  whiteout:{
    name:'北坡的巡哨',title:'第八件披风',
    letter:'七个人轮流替她守渡。起先她隔一会儿就回头，一回头，看见谁都想问他冷不冷。我把披风倒过来披在她身上，兜帽往下一拉。',
    road:'那晚我们拿炭火指路。今天剩的小半篓炭，够把换下来的湿靴烘干。',
    risk:'拆了假旗，一人分到一片旧补丁。拼在一块儿，给她缝了件新的。',
    answer:'我在她手里塞了个换班的绳结。绳结要等一刻才解，她就安心坐了一刻。',
    divert:'山下捎来一副新担架。头一个躺上去的是她，没受伤，困了。',
  },
  sluice:{
    name:'领工钱的矿工',title:'今天少打一枚',
    letter:'账房问我，扳闸这活儿一天算几个人的工？今天我把窗支开，让他看了半个时辰。账房回屋换了本厚的。',
    road:'底账上师傅那只灰手印还在。我临走又描了一遍，没叫人擦掉。',
    risk:'旧钱模碎了。营棚那串铜钱风铃，今日搬到闸台上报换班。',
    answer:'活销外头，我多钻了个眼儿。来换手的人挂一枚牌，走的人才能取下自己的。',
    divert:'配重两边各有一个绳眼。账房头一次把同一个时辰的工钱，分开写了两行。',
  },
  masque:{
    name:'卸妆的女伶',title:'给台下空一把椅子',
    letter:'我问桑九，头一回得闲，想听哪出戏？她很认真，说想坐在河边看别人上班。我们就给她演了一出《开船》。',
    road:'影子接了我最后一句台词。这回她演船客，我演扳闸的。',
    risk:'半面镜子搁在空椅上。岸边的观众挪了挪，真给镜子里那位让了个座。',
    answer:'演到交绳那一段，台下伸过来十几双手，抢着替我把绳接了去。',
    divert:'演到渡棚散架那一段，台下有人笑得把热汤洒在了鞋上。',
  },
};

export function shiftLetter(s:CampaignState,site:Crossing){
  const index=crossings.findIndex(place=>place.id===site.id);
  if(!s.ending||!riverHomecoming(s)||index<0||!(s.clears[site.id]>0))return;
  const letter=watches[site.slug];
  const road=s.flags['river.road.'+site.slug]===true;
  const risk=s.flags['river.risk.'+site.slug]===true;
  const reply=riverRecord(s,index)!.reply;
  return {...letter,road,risk,lines:[letter.letter,...(road?[letter.road]:[]),...(risk?[letter.risk]:[]),letter[reply]]};
}

export function dayOff(s:CampaignState){
  const last=riverHomecoming(s)?riverRecord(s,5):undefined;
  if(!s.ending||!last)return;
  const help=crossings.filter(site=>s.clears[site.id]>0).length;
  return {
    name:'桑九',title:'半天假',help,
    lines:[
      s.ending==='break'?'最后一支火把也熄了。太阳照常从桥洞里爬上来。':
      s.ending==='shared_dawn'?'两岸的灯还亮着。长桌往外挪了一截，刚好够我搁碗。':
      '换班簿今年厚了一倍。守火庭第一班下来的人，抢着坐我的早船。',
      last.reply==='answer'?'老炭头从我手里接过绳。我在他旁边站了半天，他说，你挡着我看水了。':
      '大伙儿忙着捞渡棚的旧木头。我刚挽起裤脚，就让人赶回了岸上。',
      help===6?'六班人齐了。往后每逢开集，我都有半天假。今早我花了一文钱，终于晓得坐船是什么滋味。':
      '我要了半天假，兜里揣着一文钱。等船靠岸，劳驾谁教教我，头一回坐船，钱交给哪一个？',
    ],
  };
}
