import type {DungeonDefinition,RoomDefinition} from './content';
import {SLING} from './districtRoster';

export const SURVEY_EDITION=1 as const;
export const SURVEY_ROOMS=['survey-approach','survey-landmark'] as const;
export const SURVEY_EVIDENCE='survey-evidence';
export type StoryItinerary='survey'|'hunt';

type Formation=readonly (readonly [enemy:string,x:number,y:number])[];
interface SurveyRoom {
  name:string;
  feature:string;
  width:number;
  formations:readonly Formation[];
}
interface Survey {
  gate:string;
  onward:string;
  approach:SurveyRoom;
  landmark:SurveyRoom;
  evidence:readonly [name:string,prop:string,message:string];
}

const surveys:Readonly<Partial<Record<string,Survey>>>={
  rootcourt:{
    gate:'path',onward:'kiln',
    approach:{name:'沉炭旧道',feature:'弓手从煤道高处放箭，亡卒从低处堵来。',width:1330,formations:[
      [['cinderbow',696,376],['ashbone',476,501]],
    ]},
    landmark:{name:'旧送灯台',feature:'荆犬先追来，树根后的守卫还没离岗。',width:1420,formations:[
      [['thornhound',458,476],['ashbone',669,482]],
      [['rootguard',836,407],['cinderbow',1038,376]],
    ]},
    evidence:['送灯铜牌','desk','铜牌背面还能认出灰港的收货栏：“十二响交灯，十三响西桥换班。”最后一栏被同一把刀割去。'],
  },
  belltower:{
    gate:'script',onward:'choir',
    approach:{name:'旧响索道',feature:'引钟人退向上方，飞蛾会从斜后接近。',width:1400,formations:[
      [['censer',774,384],['moth',522,493]],
    ]},
    landmark:{name:'卸铜井',feature:'盾卫会封住井口，续芯司铃躲在后侧。',width:1410,formations:[
      [['bellpilgrim',491,474],['moth',677,391]],
      [['bellsentinel',729,467],['wick_choirmaster',1016,386]],
    ]},
    evidence:['浸水的船牌','desk','压在铜舌下的船牌写着：“东桥停渡后，未唱到姓名的人，先乘船去沉月，交给守灯人。”'],
  },
  tidalwell:{
    gate:'steps',onward:'sluice',
    approach:{name:'潮簿走廊',feature:'飞叉守着后排，溺灵贴低岸游来。',width:1410,formations:[
      [['harpooner',754,383],['drownedglider',497,508]],
    ]},
    landmark:{name:'北岸粮船泊位',feature:'涨潮前两拨盐卫换班，分潮叉会封住侧道。',width:1460,formations:[
      [['drownedglider',529,390],['brineknight',731,489]],
      [['moon_fork',961,397],['harpooner',640,513]],
    ]},
    evidence:['粮驳缆签','desk','寄往霜守关的缆签只剩一条批注：“勿把南来的粮记成军饷。归营的伤兵也可以领一份。”'],
  },
  bonepass:{
    gate:'ribs',onward:'camp',
    approach:{name:'雪下归营道',feature:'奔兽沿低坡冲锋，祭者站在它身侧远处。',width:1370,formations:[
      [['icecharger',585,494],['frostseer',830,380]],
    ]},
    landmark:{name:'军需转辙房',feature:'钉旗盾卒会钉在轨头，留意右翼的奔兽。',width:1390,formations:[
      [['frostdead',490,490],['icecharger',700,395]],
      [['flag_buckler',745,482],['bonewyrm',1004,386]],
    ]},
    evidence:['两面军需旗','banner','旗的正面叫士兵回营。背面用细线加了一句：“要让担架出山。替山门配轴的人还在日核冶场。”'],
  },
  sunworks:{
    gate:'lift',onward:'crucible',
    approach:{name:'炉籍偏房',feature:'弩卫隔炉守望，小鬼从账架旁抢近。',width:1380,formations:[
      [['moltenarcher',792,383],['furnaceimp',495,487]],
    ]},
    landmark:{name:'日链检修桥',feature:'背瓮炭鬼先封近路，巨卫在桥的另一侧。',width:1450,formations:[
      [['ember_pot',594,461],['furnaceimp',710,510]],
      [['suncolossus',813,449],['moltenarcher',1062,386]],
    ]},
    evidence:['检修墙上的旧刻','desk','炉火最早记在守火庭的借火簿上。半块炉砖留下埃瑟的记号：“停炉之后到庭院。带齐五枚旧印。”'],
  },
  hollowthrone:{
    gate:'court',onward:'axis',
    approach:{name:'无印候见席',feature:'游影会左右夹行，把星术师和契刃分开。',width:1400,formations:[
      [['ringshade',520,391],['starseer',841,493]],
    ]},
    landmark:{name:'点名残厅',feature:'两侧先出现游影，禁军会替观星者断后。',width:1450,formations:[
      [['ringshade',514,389],['ringshade',644,520],['hollowblade',761,456]],
      [['oathbreaker',779,489],['starseer',1064,390]],
    ]},
    evidence:['空椅列名册','desk','二十九个名字从灰港的钟册转到潮簿，又进过归营册。最后的签名格依旧空着——没有人被迫替他们把名字写完。'],
  },
  sevenbridge:{
    gate:'ford',onward:'cages',
    approach:{name:'桥腹巡道',feature:'压低身位避开桥腹的斜射，荆犬从下方来。',width:1350,formations:[
      [['cinderbow',793,379],['thornhound',515,489]],
    ]},
    landmark:{name:'木牌晾棚',feature:'炭鬼看守湿木牌，先离开爆裂处再找射手。',width:1320,formations:[
      [['ashbone',486,410],['thornhound',644,514]],
      [['ember_pot',755,478],['cinderbow',966,386]],
    ]},
    evidence:['七户旧路桩','banner','路桩背面刻着七处借宿门牌。两块叫人从桥腹走，一块指向更远的灰港。'],
  },
  waxarchive:{
    gate:'press',onward:'stack',
    approach:{name:'副本回字廊',feature:'飞蛾守在外圈，提炉者隔一条走道放咒。',width:1360,formations:[
      [['moth',523,492],['censer',806,398]],
    ]},
    landmark:{name:'空印筒库',feature:'卫兵拦前门，等后排露头再绕盾。',width:1360,formations:[
      [['bellpilgrim',543,493],['moth',689,386]],
      [['bellsentinel',736,465],['wick_choirmaster',972,404]],
    ]},
    evidence:['未封的空卷筒','desk','同一份证词抄了两遍。一份留给证人，另一份送去沉月渡口；两枚印筒都还没上锁。'],
  },
  lastferry:{
    gate:'pier',onward:'tow',
    approach:{name:'泊缆棚',feature:'交叉的飞叉压过栈道，背阴处还有溺灵。',width:1380,formations:[
      [['harpooner',724,388],['drownedglider',514,479]],
    ]},
    landmark:{name:'风挡船闸',feature:'盐盾堵水门，分潮叉手守着开闸的辘轳。',width:1420,formations:[
      [['drownedglider',508,389],['harpooner',779,493]],
      [['brineknight',749,476],['moon_fork',1028,390]],
    ]},
    evidence:['阿满的值夜牌','desk','阿满每晚把船头朝北。牌上分开写了渡客和船夫的名，谁也不必定在码头前守到天亮。'],
  },
  axleworks:{
    gate:'valve',onward:'quench',
    approach:{name:'灰渣水道',feature:'铁匠离开火钳会贴上来，斜坡还有炉鬼。',width:1370,formations:[
      [['forgesmith',627,480],['furnaceimp',740,388]],
    ]},
    landmark:{name:'废轴试门间',feature:'弩卫守高处，巨卫稍晚从水道破门。',width:1430,formations:[
      [['furnaceimp',514,506],['moltenarcher',814,389]],
      [['suncolossus',787,474],['furnaceimp',562,406]],
    ]},
    evidence:['试门上的刻痕','wheel','冬钉夹在门里的试样有许多手印。最小的一枚才够到下沿：这副轴连孩子也扳得动。'],
  },
  unsigned:{
    gate:'vestibule',onward:'record',
    approach:{name:'签泥洗池',feature:'湿石两边各有游影，先清近处再转身。',width:1370,formations:[
      [['ringshade',524,398],['ringshade',696,512]],
    ]},
    landmark:{name:'未递签柜',feature:'契刃探路后，钉旗盾卒和星术师同时来压阵。',width:1400,formations:[
      [['hollowblade',576,456],['ringshade',777,516]],
      [['flag_buckler',757,482],['starseer',1027,393]],
    ]},
    evidence:['一摞退回的空纸','desk','纸角只有九枚画的木马记号。没有手印，没有旁人的署名，整摞留给终于能亲手写字的人。'],
  },
};

export function expeditionSurvey(id:string):Survey|undefined{
  return Object.hasOwn(surveys,id)?surveys[id]:undefined;
}
export function surveyAtDeparture(id:string,flags:Readonly<Record<string,unknown>>){
  // With the quay crew's sling, the lower press door is the direct haul route.
  return id==='waxarchive'&&flags[SLING]===true?undefined:expeditionSurvey(id);
}
export const isSurveyRoom=(key:string)=>key===SURVEY_ROOMS[0]||key===SURVEY_ROOMS[1];

const charts=new WeakMap<DungeonDefinition,DungeonDefinition>();

export function withExpeditionSurvey(base:DungeonDefinition,edition?:typeof SURVEY_EDITION):DungeonDefinition{
  const survey=expeditionSurvey(base.id);
  if(edition!==SURVEY_EDITION||!survey)return base;
  const cached=charts.get(base);
  if(cached)return cached;
  const [approachKey,landmarkKey]=SURVEY_ROOMS;
  const [evidenceName,prop,message]=survey.evidence;
  const approachName=survey.approach.name,landmarkName=survey.landmark.name;
  const onwardName=base.rooms.find(room=>room.key===survey.onward)!.name;
  const source=(room:SurveyRoom,key:string,scene:number,exit:string,scale:number):RoomDefinition=>({
    key,sceneId:'d_'+base.id+'_survey_'+scene,name:room.name,width:room.width,exits:[exit],optional:true,
    foes:room.formations.flatMap((pack,i)=>pack.map(([type,x,y])=>({type,x,y,pack:i}))),
    waves:true,rewardScale:{xp:scale,runes:scale},feature:room.feature,
  });
  const approach=source(survey.approach,approachKey,1,landmarkKey,.31);
  const landmark=source(survey.landmark,landmarkKey,2,survey.onward,.34);
  landmark.objects=[{id:SURVEY_EVIDENCE,name:evidenceName,prop,message,x:survey.landmark.width-328,y:408,optional:true}];
  landmark.forkHint='前门汇入'+onwardName+'。';
  const rooms=base.rooms.flatMap(room=>room.key===survey.gate?[
    {...room,exits:[...room.exits,approachKey],
      exitHeights:{...room.exitHeights,[survey.onward]:449,[approachKey]:533},
      exitLabels:{...room.exitLabels,[survey.onward]:'继续 · '+onwardName,[approachKey]:'调查 · '+approachName},
      forkHint:'中门继续前往'+onwardName+'。下门调查'+approachName+'与'+landmarkName+'，再汇回。'},
    approach,landmark,
  ]:[room]);
  const chart={...base,rooms};
  charts.set(base,chart);
  return chart;
}
