import {content,type QuestDefinition} from '../data/content';
import {districtFoes,REGIONAL_CHART,SOUNDING,withDistrictRoster} from '../data/districtRoster';
import {NPC_PROXIMITY_LINES} from '../data/townLife';
import type {Campaign} from './Campaign';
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
export function residentCall(c:Campaign,id:string){
  const s=c.state,job=s.profession??s.classId;
  const report=Object.values(content.quests).find(q=>q.host===id&&q.town===s.town&&c.missionStatus(q.id)==='ready');
  if(report){
    if(report.id==='q1')return c.seventhLampHome()?'小禾回来了！根誓印呢？':'根誓印带回来了？';
    if(report.id==='q2'&&c.bellRollRecovered())return '原页也在？快给我看看。';
    return '「'+report.title+'」有消息了？';
  }
  const desk=keepsakeDesk(s,id);
  if(desk?.canGive)return '那枚'+content.items[desk.e.material].name+'，能让我看看吗？';
  if(id==='mentor')return coachCalls[job];
  const q=nextJob(c,id);
  if(q){
    if(q.id==='q1'&&c.seventhLampHome())return '小禾到家了。你也要回来。';
    if(q.id==='q2'&&c.bellRollRecovered())return '原页别沾水，等你带回声誓印。';
    if(q.id==='q3'&&s.flags.tideFerryHome===true)return '灯舟回来了，就在下码头。';
    if(c.missionStatus(q.id)==='active')return fieldCalls[q.id]??'路上当心，我等你回来。';
    if(homeCalls[q.id])return homeCalls[q.id];
  }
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
