import {waitingLetters} from './letters';
import {content,type QuestDefinition} from '../data/content';
import {districtFoes,REGIONAL_CHART,SOUNDING,withDistrictRoster} from '../data/districtRoster';
import {NPC_PROXIMITY_LINES,sanctuaryAside} from '../data/townLife';
import {XIAOHE_CHARM_ID} from '../data/prologue';
import {expeditionSurvey,surveyAtDeparture} from '../data/expeditionSurvey';
import {CLOTH_WALKED,whiteClothDelivered,whiteClothEligible,whiteClothEpilogue} from '../data/whiteClothPassage';
import type {Campaign} from './Campaign';
import {CREW,sentKey,homeKey,townPassage,homeGuests,incomingWord} from './homecoming';
import {keepsakeDesk} from './townKeepsakes';

const homeCalls:Record<string,string>={
  q1:'第七盏还黑着，小禾没回来。',q2:'第十三声，听见了吗？',q3:'还有一条船没靠岸。',
  q4:'把回家的命令念给他们听。',q5:'铁门还烫着，别徒手碰。',q6:'都到齐了。只差你的答案。',
};
const fieldCalls:Record<string,string>={
  q1:'炭窑下门，跟着白布走。',q2:'铅封衣室里，替我留意原页。',q3:'盐闸下门，有盏引渡灯。',
  q4:'遇见旗兵，等他拔钉再转身。',q5:'炉火一亮，把追兵引过去。',q6:'灯芯离座时，记得打断它。',
  bridge_keys:'渡口那边，别让火星沾上身。',bell_wax:'副本收好，别让蜡印化了。',
  lantern_book:'路滑，等一等阿满。',banner_hem:'雪里看不清人，就认旗角。',
  gate_axle:'一对没裂的轴，就够了。',last_signer:'名单上，别再添别人了。',
};
const coachCalls={
  paladin:'圣刃留到他出手后。',assassin:'脚步轻些，绕到他背后。',
  guardian:'举盾时别遮住自己的眼睛。',priest:'听见钟响，再收锤。',elementalist:'让火、冰、雷轮流答你。',
  mage:'起杖前，先找一条空线。',swordsman:'别盯着刀。看他的肩膀。',
};
const forgeCalls={
  paladin:'誓印还好？让我看看刃口。',assassin:'两边的刃，得一样利。',
  guardian:'把盾翻过来，我补两颗铆钉。',priest:'锤链卡灰了，拿来。',elementalist:'杖头烫手？让我瞧瞧。',
  mage:'杖芯沾灰了，搁这儿吧。',swordsman:'刃口钝了就放案上来。',
};

function nextJob(c:Campaign,host:string){
  const local=(q:QuestDefinition)=>q.town===c.state.town&&(host===q.host||host==='mentor');
  const tracked=c.trackedMission();
  if(tracked&&local(tracked))return tracked;
  const work=Object.values(content.quests).filter(local);
  return work.find(q=>c.missionStatus(q.id)==='active')??work.find(q=>c.missionStatus(q.id)==='available');
}

/** The nearby speaker is the same desk E will open. A request to hand over a
 * keepsake is never made if it is spent, the reward won't fit or we are too far. */
export function residentCall(c:Campaign,id:string,vault=false){
  const s=c.state,job=s.profession??s.classId;
  const visitor=townPassage(s,vault);
  if(visitor?.id==='vault'&&id==='keeper')return s.flags[homeKey(visitor)]?'岑石把最后一块铜牌也翻过来了。':'去钟架边看看，岑石还有人没等到。';
  if(id===CREW)return visitor?s.flags[homeKey(visitor)]?'他们到家了，过来看看。':s.flags[sentKey(visitor)]?'说好了，我在前面等你。':visitor.arrival:'听见归营钟了吗？';
  if(id==='xiaohe'){
    if(c.seventhLampHome())return '七盏窗灯都亮啦！夜里终于不怕黑了。';
    if((s.affinity?.xiaohe||0)>=7)return '只要你在守火庭，我就什么都不怕！';
    if(s.gear?.equipped?.charm===XIAOHE_CHARM_ID)return '你真的戴着我编的暖灯护符呀！要平安回来哦。';
    if(s.flags.prologueRescued)return '谢谢你救了我！找索恩大叔磨磨兵器再去打赫尔吧。';
    return NPC_PROXIMITY_LINES.xiaohe;
  }
  const report=Object.values(content.quests).find(q=>q.host===id&&q.town===s.town&&c.missionStatus(q.id)==='ready');
  if(report){
    if(report.id==='q1')return c.seventhLampHome()?'第七盏灯亮了！根誓印呢？':'根誓印带回来了？';
    if(report.id==='q2'&&c.bellRollRecovered())return '原页也在？快给我看看。';
    if(incomingWord(s,report.id))return '我听见了，跟你回来的还有脚步声。';
    if(visitor?.id===report.id)return '回来就好，我等你说说路上的事。';
    return '「'+report.title+'」有消息了？';
  }
  const letter=waitingLetters(s,id)[0];
  if(letter)return '你带回了'+letter.token+'？说给我听。';
  const desk=keepsakeDesk(s,id);
  if(desk?.canGive)return '那枚'+content.items[desk.e.material].name+'，能让我看看吗？';
  const arrival=homeGuests(s).find(g=>g.desk===id);
  if(arrival)return arrival.call;
  if(id==='mentor')return (!vault&&sanctuaryAside(s,id))||coachCalls[job];
  const q=nextJob(c,id);
  if(q){
    if(q.id==='q1'&&c.seventhLampHome())return '小禾到家了。你也要回来。';
    if(q.id==='q1'&&id==='keeper'&&s.flags.prologueRescued===true)return '你把小禾平安带回来了。第七盏窗灯还留在缠根庭院深处。';
    if(q.id==='q2'&&c.bellRollRecovered())return '原页别沾水，等你带回声誓印。';
    if(q.id==='q3'&&s.flags.tideFerryHome===true)return '灯舟回来了，就在下码头。';
    if(c.missionStatus(q.id)==='active')return fieldCalls[q.id]??'路上当心，我等你回来。';
    if(homeCalls[q.id])return homeCalls[q.id];
  }
  const aside=!vault&&sanctuaryAside(s,id);if(aside)return aside;
  if(id==='smith')return forgeCalls[job];
  if(desk?.settled===id)return desk.offer.thanks.split('。')[0]+'。';
  return NPC_PROXIMITY_LINES[id];
}

/** From the actual departure, including optional berth changes. If this
 * resident has no local commission or no specialist, don't invent one. */
export function scoutTopic(c:Campaign,id:string){
  const q=nextJob(c,id);
  if(!q||c.missionStatus(q.id)==='ready')return;
  const dungeon=withDistrictRoster(content.dungeons[q.dungeon],{
    [REGIONAL_CHART]:true,[SOUNDING]:c.state.flags[SOUNDING]===true,
  });
  const mage=c.state.classId==='mage';
  for(const room of dungeon.rooms){
    for(const spawn of [...room.foes,...room.reinforcements??[]]){
      if(!Object.hasOwn(districtFoes,spawn.type))continue;
      const foe=content.enemies[spawn.type];
      let line:string;
      if(foe.moves.some(m=>m.detonation)){
        line='它一蹲下点火，就挪不动了。把追兵引到瓮边，再往侧面躲。'+(mage?'等他们失衡，隔着火光放法弹。':'等他们被震得站不稳，回身反击。');
      }else if(foe.reinforcement){
        line='两手离灯，纸犬就快来了。'+(mage?'这时把法弹送过去，别追纸犬。':'趁它空着双手，贴过去打断。');
      }else if(foe.moves.some(m=>m.kind==='bolt'&&m.projectiles===2)){
        line='两叉分开飞，中间留了一条缝。'+(mage?'别贴近，沿着空缝还一发法弹。':'别一口气贴上去，等叉柄扫空再打。');
      }else if(foe.guard){
        line='拔钉才转得了身。'+(mage?'趁拔钉换到背面，拉开一段再施法。':'绕到背后再出手，别往盾上磕。');
      }else continue;
      return {title:'打听'+dungeon.name+'的敌情',text:room.name+'有'+foe.name+'。'+line};
    }
  }
}

const readings:Readonly<Record<string,string>>={
  rootcourt:'十二响是西桥交灯的时辰。把铜牌反过来，小禾缝在白布上的两个结也是这个数。那孩子记的是一条回家路，不是雇主的账。',
  sevenbridge:'这是我换灯油时抄的地址。守桥人借给他们一夜门灯，第二天他们又把路桩留给下一户。',
  belltower:'东桥断了，西桥还在走人。这回看见船牌，才知道有人把没念到的名字送去沉月了，不是都留在这座钟下。',
  waxarchive:'印筒做了两只，却没封死。好。我抄档不能替证人签名，连他们最后改口的地方也得留着。',
  tidalwell:'这一笔我认得。回来的伤兵若被除籍，就领不到军粮。他们留了粮驳，才没叫盐闸替他们做主。',
  lastferry:'原来阿满每夜都把船头朝北。渡客哪天不来，他还把座位留着。你替他护过船，这块牌该挂在有风的地方。',
  bonepass:'两面旗不是两道命令。正面的士兵归队，背面的担架出山。那时有人想过：等活下来，才肯让我们说回哪儿。',
  sunworks:'这不是停炉令，是借火凭据。炉砖记着借给谁；没说只许谁留火，更没许人把后来者都当成柴。',
  axleworks:'最小那只手试的是里侧。我要把孔往下打半寸，手够不着门栓的人，也得能自己开门。',
  hollowthrone:'同一批名字经过钟、船和军旗，终究没成一纸命令。最后那格空着，是因为落笔的人正在路上。',
  unsigned:'木马我还认得。要还纸就连着图还。不逼他们把画擦了、换成我们爱看的字。',
};

export function surveyTopics(c:Campaign,id:string){
  if(c.state.route!=='town')return [];
  const local=Object.values(content.quests).filter(q=>q.town===c.state.town&&q.host===id);
  const topics=local.flatMap(q=>{
    const survey=expeditionSurvey(q.dungeon),reply=readings[q.dungeon];
    if(!survey||!reply||!c.state.lore.includes(survey.evidence[2]))return [];
    return [{title:'带回 · '+survey.evidence[0],text:reply}];
  });
  const next=nextJob(c,id);
  if(!next||c.missionStatus(next.id)==='ready')return topics;
  const route=surveyAtDeparture(next.dungeon,c.state.flags);
  if(!route||c.state.lore.includes(route.evidence[2]))return topics;
  const gate=content.dungeons[next.dungeon].rooms.find(r=>r.key===route.gate);
  if(!gate)return topics;
  return [...topics,{title:'问路 · '+route.approach.name,
    text:'到'+gate.name+'走下门，经'+route.approach.name+'到'+route.landmark.name+
      '。清场以后可以查'+route.evidence[0]+'。只赶委托的话，走中门，不耽误。'}];
}

export function xiaoheReply(c:Campaign):string{
  const s=c.state;
  if(!c.seventhLampHome())return '';
  const ending=whiteClothEpilogue(s);
  if(ending)return s.ending==='break'?'西桥灯不亮了也没事。钟梯的白布在，弦生能摸着走。':'夜班把布摸得发黑了。我拆了自己袖口上的一截，等他下来就换。';
  if(s.flags[CLOTH_WALKED]===true)return '弦生来信了，说换班的人也会认那个结。下一条白布，我自己系上去。';
  if(whiteClothDelivered(s))return '钟梯的布结要朝外，手一伸才摸得到。你要是经过，替我拉紧一点。';
  if(whiteClothEligible(s))return '去灰港替我问问弦生：搬钟梯最下头那一级还松不松？我想把认台阶的办法告诉他。';
  return '还记得树洞的白布吗？第七个结系在门把上。你走夜路的时候，也数到七就回家吧。';
}
