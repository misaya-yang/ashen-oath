// Side rooms belong to the current main-story expedition. They reuse the area's
// collision/lighting and character atlases, not the original room's kill ledger.
import type {DungeonDefinition,ItemDefinition,RoomDefinition,RoomObject} from './content';
import {RIVER_STOPS,riverRecord,type RiverReply} from '../domain/riverWatch';
import type {CampaignState} from '../domain/types';

export type RiverStage='approach'|'landing';
export type RiverProp='bell'|'rope'|'plank'|'lantern'|'bowl'|'winch'|'furnace'|'pin'|'weight'|'ferry'|'roll';
type Action=[role:RiverProp,name:string,message:string];
type Lane={name:string;task:string;foes:[string,string,string];actions:[Action,Action];escort?:[name:string,body:string]};
const lane=(name:Lane['name'],task:Lane['task'],foes:Lane['foes'],a:Action,b:Action,escort?:Lane['escort']):Lane=>({name,task,foes,actions:[a,b],escort});
type Pair=Record<RiverReply,[Lane,Lane]>;
const route:Pair[]=[
 {answer:[
  lane('断桥下滩','先敲集合铃，再把第一拨送到滩头。',['river_reed_hound','ashbone','thornhound'],['bell','敲第一遍集合铃','雾里有孩子举起了手。离他们近些，等他们跟来。'],['plank','放第一拨下跳板','滩头的孩子一个没少。一只旧布鞋留在最后一块板上。'],['第一拨孩子','river-child']),
  lane('三拨船坞','夺回上船铃，护送最后一拨过岸。',['cinderbow','river_reed_hound','ashbone'],['bell','敲第二遍放行铃','第二拨的炭工刚靠岸，留了双鞋。把最后一拨带到红绳那头吧。'],['ferry','把末拨渡客送上船','船头一抬，最后一拨也过了河。光脚的孩子把铜筹塞进你手里。'],['末拨渡客','river-family'])
 ],divert:[
  lane('泡炭棚脚','拆下棚梁，把两端搭在同一条石脊。',['ember_pot','ashbone','river_reed_hound'],['plank','抬掉左棚梁','炭落进水里。拿着湿梁，沿上坡去找对岸的桥墩。'],['rope','捆牢对岸桥墩','绳结勒紧。炭棚保不住，但近道已经接上。']),
  lane('斜桥栈面','挡住扑桥的兽群，领最后一名背炭工过桥。',['thornhound','river_reed_hound','cinderbow'],['rope','收短扶手绳','最后一个背炭工不肯放下筐。你给他留出一只手。'],['ferry','接背炭工上岸','筐里的炭全湿了，人却还在。他把铜筹交给你。'],['背炭工','river-porter'])
 ]},
 {answer:[
  lane('回声点名棚','敲钟引出抢答的声音，再登记真名。',['moth','river_false_caller','bellpilgrim'],['bell','敲点名钟','空棚里竟先有人应了一声。摇着假筹的不是渡客。'],['roll','核对真人的口供','林下的人说得出自家门牌，假声音只会复诵。']),
  lane('空位验筹台','领认筹人横过蜡堤，找出没有主人的铜筹。',['censer','river_false_caller','moth'],['roll','翻开领筹册','一人一声，末页的指印却压了两次。'],['bowl','把多出的一筹放进空碗','实数一百九十九。饭摊往下游漂了，空碗上刻着九。'],['认筹人','river-witness'])
 ],divert:[
  lane('断绳蜡堤','不再敲钟；用钟绳系好隔水护栏。',['bellsentinel','moth','river_false_caller'],['rope','割取西侧钟绳','钟哑了，从这头牵着走，才不会有人掉进蜡沟。'],['winch','绷紧东侧绳桩','第一排握稳了。轮到末排挨个验结。']),
  lane('摸结浮梁','沿扶绳护送点绳人，亲手验最后一个结。',['river_false_caller','bellpilgrim','censer'],['rope','握住点绳人的左结','他闭上眼，沿绳一个个摸过去。'],['roll','数到绳尾空结','一百九十九个手结，第二百枚铜筹却已经穿好。'],['点绳人','river-witness'])
 ]},
 {answer:[
  lane('盐灶避风口','取干引火绒，守住灶火，把最后一份饭焐热。',['river_wick_thief','harpooner','drownedglider'],['lantern','取防潮火绒','干绒在木桶底；灶在顺风处，别把引火束丢进浪里。'],['furnace','给盐灶续火','火终于烧稳。桑九要的葱油香从锅沿漫出来。']),
  lane('送饭窄堰','护送掌勺人，把最后一碗热饭送到闸台。',['brineknight','river_wick_thief','harpooner'],['bowl','把饭装进九号碗','掌勺人双手端碗，只能跟着你走。'],['ferry','把饭交到闸台边','碗搁上了石沿。桑九的两只手都攥着闸杆，一只也没腾出来。'],['掌勺人','river-cook'])
 ],divert:[
  lane('翻碗浅沟','把最后一勺油点成浮灯，护住水上的光。',['drownedglider','river_wick_thief','tidepriest'],['bowl','在九号碗里点灯','碗顺潮进沟，灯火能照出沉在水下的叉尖。'],['lantern','在闸影下捞起浮灯','一只鞋印在水边，另一只留在闸台那头。'],['九号碗浮灯','window-lamp']),
  lane('闸下旧脚印','以灯引出水下拦路者，找到闸台的位置。',['river_wick_thief','harpooner','brineknight'],['lantern','照亮下游脚印','鞋印不是往河里去的。她一直站在闸上。'],['roll','拓下鞋印和闸台刻度','你把刻度拓在碗底。下一班终于知道该去哪里。'])
 ]},
 {answer:[
  lane('接班绞盘','两岸接力：先把西索挂稳，再锁紧东轴。',['river_rope_cutter','frostdead','frostseer'],['winch','接手西侧绞盘','左股绳涨紧。对岸举手之前，谁也不能撒手。'],['rope','落下东侧保险扣','东轴终于咬住，老炭头能把伤手从绞孔里挪出来。']),
  lane('风雪换班口','带接班人穿过射界，真正把人送到闸轮。',['icecharger','river_rope_cutter','frostseer'],['bell','摇接班铃','铃响了一回。帮新班挡住射手，他得走到闸前才接得上。'],['winch','让接班人接住闸轮','老炭头松了手；轮齿已经磨薄，桑九把旧闸图交给了你。'],['接班人','river-porter'])
 ],divert:[
  lane('拆担架的支闸棚','拆下担架横木撑闸；人不能留在雪地。',['river_rope_cutter','icecharger','frostdead'],['plank','卸下两根担架横木','伤员被背了起来；把木撑顶进对岸的齿槽。'],['winch','卡紧备用闸槽','木杠挡住一声巨响，也裂出一道白痕。']),
  lane('伤员风廊','把伤员护送到避风棚，取回桑九的旧闸图。',['frostseer','bonewyrm','river_rope_cutter'],['rope','揽紧伤员背带','背带勒紧，伤员看不见脚下，全靠你领路。'],['roll','把伤员交给避风棚','渡工递来桑九托他捎的旧闸图。木撑挨不到下一次退水。'],['背着伤员的渡工','river-injured'])
 ]},
 {answer:[
  lane('退水支炉','先夺风箱，再在东炉给活销定形。',['furnaceimp','river_bellows_jailer','forgesmith'],['winch','掀开风箱闸','风箱吐出第一口火。铁坯的尾端还没有开孔。'],['furnace','锻开活销眼','销眼成形，火色未退。水退时才能淬火取销。']),
  lane('潮歇淬销台','搬开锁模人，趁退水拔销。',['moltenarcher','river_bellows_jailer','furnaceimp'],['weight','压住淬火模','冷水涨落有声。等水位落到白线，再拔铁销。'],['pin','退水时拔出活销','活销在试模里转动了。带上它，去环轴之下替桑九锁住闸杆。'])
 ],divert:[
  lane('熔把双炉','熔掉旧闸把，浇完两端的配重，不再留单人把手。',['river_bellows_jailer','forgesmith','moltenarcher'],['furnace','熔下单人旧闸把','闸把塌进炉底，再也没有一只手能包办这道闸了。'],['weight','浇出西侧绳眼','西眼凝住了，另一端得趁同一炉铁还热时接上。']),
  lane('东西配重槽','护住双模，在潮退的低点放出双眼配重。',['suncolossus','river_bellows_jailer','forgesmith'],['weight','锁紧东侧铸模','双方都已下模。等齿缝里进冷水，再提起绳眼。'],['pin','退水时提起双眼配重','两个绳眼同落同起，能让两岸一起分担闸门。'])
 ]},
 {answer:[
  lane('末渡双岸','先把上一幕的部件装进闸轴，再牵紧两岸交接绳。',['starseer','river_reverse_keeper','hollowblade'],['pin','安装带回的闸件','两岸都听见一声轻响。桑九松开了守闸的手。'],['rope','牵起两岸交接绳','第二声铃响，两岸都有人接。旧渡棚能留下来。']),
  lane('末渡泊船台','拦下反收船的守闸者；等桑九走到船上，亲手靠岸。',['ringshade','hollowblade','river_last_warden'],['bell','给桑九敲换班铃','桑九解开腰绳，最后从闸台向船边走来。'],['ferry','扶住船舷，让桑九登岸','一百九十九声之后，桑九自己数出了第二百声。'],['桑九','river-sangjiu'])
 ],divert:[
  lane('弃闸浮桥','固定上幕闸件，斩开旧闸，让桥面落平。',['river_reverse_keeper','hollowblade','starseer'],['weight','装上闸件，承住桥板','铁件吃住力，桥板仍比岸边高出半人。'],['plank','割断旧闸，放平浮桥','旧渡棚漂走了。桥面终于和两岸一样高。']),
  lane('流棚下游','领桑九追上最后一段浮桥，对岸收绳后再报数。',['river_reverse_keeper','ringshade','river_last_warden'],['rope','把引桥绳递给桑九','桑九用没受伤的那只手接绳，走在你身后。'],['ferry','收住末板，把桑九接上岸','二百个人一个没少。明早要从头搭棚，今晚先吃饭。'],['桑九','river-sangjiu'])
 ]}
];
const scenery=[['path','hollow'],['script','vestry'],['mirror','jetty'],['ribs','trench'],['crucible','store'],['gallery','court']];
export const RIVER_RESCUE_ACTIVE='river:field:entered';
export const riverRoomKey=(index:number,stage:RiverStage)=>'river-'+(index+1)+'-'+stage;
export function riverRescueRoom(key:string){const m=/^river-([1-6])-(approach|landing)$/.exec(key);return m?{index:Number(m[1])-1,stage:m[2] as RiverStage}:undefined;}
const props:Record<RiverProp,string>={bell:'river-bell',rope:'return-light',plank:'desk',lantern:'vault-votive',bowl:'grace',winch:'lead-seal-desk',furnace:'vault-altar',pin:'vault-chest',weight:'desk',ferry:'survey-arch',roll:'lead-seal-desk'};
export function riverLane(index:number,reply:RiverReply,stage:RiverStage){return route[index][reply][stage==='approach'?0:1];}
export function riverObjectRole(key:string,id:string,reply:RiverReply='answer'){
  const field=riverRescueRoom(key);if(!field)return;
  if(key==='river-6-approach'&&id===key+'-3')return 'weight' as const;
  const ix=[key+'-1',key+'-2'].indexOf(id);
  return ix<0?undefined:riverLane(field.index,reply,field.stage).actions[ix][0];
}
export function riverObjectOrdinal(key:string,id:string){return [key+'-1',key+'-2',key+'-3'].indexOf(id);}
export function riverTideLow(seconds:number){return Number.isFinite(seconds)&&((seconds%8)+8)%8<4.8;}
const charts=new WeakMap<DungeonDefinition,Map<string,DungeonDefinition>>();
export function withRiverRooms(d:DungeonDefinition,s:CampaignState,events:Record<string,unknown>):DungeonDefinition{
  if(!events[RIVER_RESCUE_ACTIVE])return d;
  const index=RIVER_STOPS.findIndex(r=>r.dungeon===d.id),record=riverRecord(s,index);
  if(index<0||!record)return d;
  const home=RIVER_STOPS[index].room;
  const stamp=record.reply+(index===5?'/'+riverRecord(s,4)?.reply:'');
  let variants=charts.get(d);if(!variants){variants=new Map();charts.set(d,variants);}
  const existing=variants.get(stamp);if(existing)return existing;
  const rooms:RoomDefinition[]=(['approach','landing'] as const).map((stage,j)=>{
    const key=riverRoomKey(index,stage),spec=riverLane(index,record.reply,stage);
    const scene=d.rooms.find(r=>r.key===scenery[index][j])??d.rooms.find(r=>r.key===home)!;
    const exit=j?home:riverRoomKey(index,'landing'),rush=index===5&&j===1;
    const pts=record.reply==='answer'?[[508,400],[1035,491]]:[[508,500],[1035,395]];
    const objects:RoomObject[]=spec.actions.map(([role,name,message],i)=>({id:key+'-'+(i+1),name,prop:props[role],message,x:pts[i][0],y:pts[i][1],...(i===0?{midCombat:true as const}:{})}));
    // Casting in the fifth act determines which physical part goes into the sixth.
    if(index===5&&!j){
      const pin=riverRecord(s,4)?.reply==='answer';
      objects[0].name=pin?'把活销插入闸轴':'挂好西岸配重 · 听三响';objects[0].prop=props[pin?'pin':'weight'];
      if(!pin){
        objects[0].message='西端已挂上。趁三个钟响尚未散尽，跑到对岸压住东桩。';
        objects.splice(1,0,{id:key+'-3',name:'在三响内锁紧东岸配重',prop:props.weight,message:'两边同时吃住力，桥板不再侧倾。',midCombat:true,x:860,y:502});
      }
    }
    const foes=spec.foes.map((type,i)=>({type,pack:i<2?0:1,x:[670,880,955][i],y:((i+j)%2?493:397)}));
    return {key,name:spec.name,sceneId:scene.sceneId,panorama:scene.panorama,feature:spec.task,width:1340,optional:true,archetype:rush?'elite':'combat',waves:true,objects,foes,exits:[exit],exitLabels:{[exit]:j?'回主线 · '+RIVER_STOPS[index].location:'前往 · '+riverLane(index,record.reply,'landing').name},...(spec.escort?{escort:{name:spec.escort[0],body:spec.escort[1],start:420,end:902,y:445}}:{})};
  });
  const main=d.rooms.map(room=>room.key===home?{...room,bellPassage:rooms[0].key}:room);
  const chart={...d,rooms:[...main,...rooms]};variants.set(stamp,chart);return chart;
}
const gifts:[string,string,string,number,number][]=[
 ['ferry_token','湿边铜筹','铜筹边上留着一处童齿印。',8,2],['ferry_knot','验声绳结','结不靠钟响，只记得握过它的人。',14,3],
 ['ferry_bowl','九字碗扣','碗上的九字朝向活人的岸边。',20,4],['ferry_sling','换班绷带','一道缝过的肩带，把分量分给第二个人。',27,5],
 ['ferry_mould','旧闸模片','谁打造了闸，谁也就有本事改掉它。',35,6],['ferry_pass','第二百枚渡票','票面是桑九自己摁下的指印。',43,8]
];
const traits:NonNullable<ItemDefinition['relic']>[]=[
 {setId:'hearth',effect:'ember_chain',name:'护船余烬',strength:.05},
 {setId:'vigil',effect:'bell_verdict',name:'验声破招',strength:.22},
 {setId:'astral',effect:'frost_echo',name:'九字返潮',strength:.08},
 {setId:'reliquary',effect:'executioner_seal',name:'轮班守闸',strength:.09},
 {setId:'breaker',effect:'titan_grip',name:'闸轴卸力',strength:.10},
 {setId:'gale',effect:'shadow_step',name:'末渡剪影',strength:.07}
];
export const riverGift=(i:number)=>gifts[i][0];
export const riverForging=(reply:RiverReply)=>reply==='answer'?'ferry_live_pin':'ferry_twin_weight';
export const RIVER_BALANCE_WINDOW=12;
export const riverItems:Record<string,ItemDefinition>={ferry_live_pin:{id:'ferry_live_pin',kind:'key',name:'可拔出的活销',description:'退水时亲手从模中拔出的闸销。末渡可以直接锁轴，腾出双手去接桑九。'},ferry_twin_weight:{id:'ferry_twin_weight',kind:'key',name:'双眼闸配重',description:'两端都带绳眼的配重。在末渡先挂西岸，再赶在三次钟响内锁住东岸。'},...Object.fromEntries(gifts.map(([id,name,description,hp,stamina],i)=>[id,{id,name,description,kind:'talisman',hp,stamina,relic:traits[i],rarity:'rare'}]))};
