import {content} from '../data/content';
import {districtDesk,townResidentName} from '../data/districtDesks';
import {affinityLevel} from '../data/townLife';
import {CORE_TOWN_NPC_IDS} from '../data/v7NarrativeCore';
import type {V7NpcBlessingId} from '../data/v7LivingWorld';
import type {CampaignState} from './types';

interface Letter {
 quest:string;chapter:string;token:string;kept:string;next:string;
}
export const letters:readonly Letter[]=[
 {quest:'q1',chapter:'third_wick',token:'树皮里的一粒种子',kept:'我把种子埋在窗下。他守了千年，这一次换我等。',next:'灰港的钟昨夜空响了一次。弦生说，那里封着一页活人的名字。'},
 {quest:'q2',chapter:'witness_roll',token:'穿过银线的纸角',kept:'我试着念了一行。岸对面有人应了，声音比钟还清楚。',next:'纸角有一块盐渍。把它带到月井边，织沫认得这道水线。'},
 {quest:'q3',chapter:'salt_receipt',token:'写了两次的名字',kept:'她把名字还了回来。这封信，让阿兰自己拆。',next:'送信的小船被冰卡在北岸。赤穗在等一封从没送到的归令。'},
 {quest:'q4',chapter:'return_order',token:'旗背的半道墨痕',kept:'这回口令朝着下山的方向。最后一个守旗人也能听见。',next:'人能下山，家门却没有轴。熔炉里那头幼狮已经叫了一整夜。'},
 {quest:'q5',chapter:'thirty_hinges',token:'第一片凉下来的铁',kept:'你听，又是那只鸟。炉口的孩子都学会吹这个调子了。',next:'把新门轴带到西桥。还有一个人，始终以为只能从外面把门闩上。'},
 {quest:'q6',chapter:'empty_chair',token:'门闩上的最后一道刻痕',kept:'两岸都有人按住了门。谁都能走，谁也不用一直撑着。',next:'窗灯旁空着一把椅子。来决定这座城往后怎么过夜。'},
];
export const receipt=(letter:Letter)=>'letter.received.'+letter.quest;
export function waitingLetters(s:CampaignState,host:string){
 return letters.filter(l=>{
   const q=content.quests[l.quest];
   return q.host===host&&q.town===s.town&&!s.claims[receipt(l)]&&s.clears[q.dungeon]>0&&
     s.defeated.includes(content.dungeons[q.dungeon].boss!);
 });
}
export const residentKey=(town:string,id:string)=>districtDesk(town,id)?town+'/'+id:id;
export const favorite=(id:string)=>id==='smith'||id==='merchant'?'forge_shard':
 id==='pilot'||id==='mentor'||id==='xiaohe'||id==='scribe'?'stamina_leaf':'ember_vial';
export function localPerson(s:CampaignState,id:string){
 return !!content.npcs[id]&&!!content.towns[s.town]?.people.includes(id)||
   id==='xiaohe'&&s.town==='sanctuary'&&(s.flags.prologueRescued===true||s.flags.seventhLampHome===true);
}
export function blessing(s:CampaignState,town:string,id:string){
 const key=residentKey(town,id),level=affinityLevel(s.affinity?.[key]);
 const kind=id==='smith'||id==='standard'?'impact':id==='mentor'||id==='pilot'||id==='wanderer'?'stride':'ward';
 const name=id==='xiaohe'?'小禾':townResidentName(town,id);
 const amount=(kind==='impact'?5:kind==='stride'?1:2)*level;
 const effect=kind==='impact'?'截锋额外削势 '+amount:kind==='stride'?'截锋使援护冷却缩短 '+amount+' 秒':
   '截锋获得 '+amount+'% 生命上限的短盾';
 const aid=level===5?(kind==='impact'?'援护入场额外削势 18':kind==='stride'?'援护入场冷却缩短 3 秒':'援护入场获得 5% 生命上限的短盾'):undefined;
 return {key,name,level,kind,amount,effect:aid?effect+'；满心意 · '+aid:effect};
}
export function activeBlessing(s:CampaignState){
 const id=s.flags.carrier,city=s.flags.carrierTown;
 if(typeof id!=='string'||typeof city!=='string'||!Object.hasOwn(content.towns,city))return;
 if(!content.towns[city].people.includes(id)&&!(id==='xiaohe'&&city==='sanctuary'))return;
 const item=blessing(s,city,id);
 return item.level>=2?item:undefined;
}

/**
 * Single-slot 5-choose-1 V7 Lv5 mechanical blessing resolver.
 * Returns the carried core NPC's blessing ID ONLY when that NPC is the single
 * active `carrier` AND has reached Lv5 affinity OR bond stage 4.
 */
export function activeV7NpcBlessing(s:CampaignState):V7NpcBlessingId|null{
 const id=s.flags.carrier,city=s.flags.carrierTown;
 if(typeof id!=='string'||typeof city!=='string'||!Object.hasOwn(content.towns,city))return null;
 if(districtDesk(city,id)||!(CORE_TOWN_NPC_IDS as readonly string[]).includes(id))return null;
 if(!content.towns[city].people.includes(id)&&!(id==='xiaohe'&&city==='sanctuary'))return null;
 const coreId=id as V7NpcBlessingId;
 const item=blessing(s,city,coreId);
 const bondStage=s.npcBonds?.[coreId]?.stage??0;
 return item.level>=5||bondStage>=4?coreId:null;
}
