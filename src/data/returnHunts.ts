import type {DungeonDefinition, RoomDefinition} from './content';
import {isSurveyRoom} from './expeditionSurvey';

// Frozen in the expedition at departure. An old save, a first visit or a side
// contract must never acquire new doors halfway through its story.
export const HUNT_EDITION=1 as const;
export const HUNT_ROOM='return-hunt', HUNT_CACHE='return-hunt-cache';
type Group=readonly (readonly [enemy:string,x:number,y:number])[];
interface Hunt{
  from:string; title:string; cue:string; scene:string; width:number;
  chest:readonly [number,number]; scale:number; groups:readonly Group[];
}
const hunts:Readonly<Record<string,Hunt>>={
  rootcourt:{
    from:'path',title:'折弓岗',cue:'上下两巷的弓手隔开站；先切一侧，再绕过守根卫。',scene:'switchback',width:1280,chest:[970,478],scale:.40,
    groups:[
      [['cinderbow',620,376],['thornhound',407,492],['cinderbow',800,512]],
      [['rootguard',770,455],['ashbone',515,392]],
    ],
  },
  belltower:{
    from:'script',title:'止钟梯',cue:'提炉者在卫兵身后起咒，穿过盾侧比顶着盾硬砍快。',scene:'belfry-stair',width:1390,chest:[1090,386],scale:.50,
    groups:[
      [['bellpilgrim',478,461],['moth',638,375]],
      [['bellsentinel',667,446],['censer',907,400]],
    ],
  },
  tidalwell:{
    from:'steps',title:'退潮索桥',cue:'鱼叉分守两端；趁第二批浮出前，换到缆绳另一侧。',scene:'ebb-cable',width:1500,chest:[1195,508],scale:.56,
    groups:[
      [['harpooner',753,392],['drownedglider',473,496]],
      [['harpooner',393,510],['tidepriest',930,398]],
    ],
  },
  bonepass:{
    from:'ribs',title:'逆风兽径',cue:'奔兽从上下两线冲来。让开一道冲锋，再追低飞的翼龙。',scene:'crosswind',width:1390,chest:[1120,473],scale:.56,
    groups:[
      [['icecharger',527,387],['icecharger',773,503]],
      [['bonewyrm',757,400],['frostdead',564,507],['frostseer',919,492]],
    ],
  },
  sunworks:{
    from:'lift',title:'卸渣副轨',cue:'第一班弩卫守着远端；巨卫从近侧进场，不要缩在同一条轨道上。',scene:'slag-siding',width:1470,chest:[1168,403],scale:.64,
    groups:[
      [['moltenarcher',770,381],['furnaceimp',493,469],['furnaceimp',573,513]],
      [['suncolossus',523,482],['moltenarcher',883,411]],
    ],
  },
  hollowthrone:{
    from:'court',title:'无名内廊',cue:'游影先拦路，禁军与观星者最后一同进场。把大招留给第三拨。',scene:'nameless-aisle',width:1460,chest:[1160,476],scale:.49,
    groups:[
      [['ringshade',501,387],['ringshade',621,504]],
      [['hollowblade',623,445],['ringshade',790,492]],
      [['oathbreaker',686,478],['starseer',966,385]],
    ],
  },
};

export function unlockedHunt(id:string,progress:{claims:Readonly<Record<string,boolean>>;clears:Readonly<Record<string,number>>}){
  return Object.hasOwn(hunts,id)&&progress.clears[id]>0&&progress.claims['first:'+id]===true?hunts[id]:undefined;
}
export const huntClaim=(dungeon:string)=>'return-hunt:'+dungeon+':cache';
const editions=new WeakMap<DungeonDefinition,DungeonDefinition>();
export function storyRoute(base:DungeonDefinition,edition?:typeof HUNT_EDITION):DungeonDefinition{
  const h=hunts[base.id]; if(edition!==HUNT_EDITION||!h)return base;
  const cached=editions.get(base);if(cached)return cached;
  const foes=h.groups.flatMap((group,pack)=>group.map(([type,x,y])=>({type,x,y,pack})));
  const hunt:RoomDefinition={
    key:HUNT_ROOM,name:'追猎 · '+h.title,sceneId:'d_'+base.id+'_'+h.scene,width:h.width,
    exits:['chief'],foes,waves:true,rewardScale:{xp:h.scale,runes:h.scale},optional:true,
    feature:h.cue,objects:[{id:HUNT_CACHE,name:'拆封猎匣',prop:'vault-chest',x:h.chest[0],y:h.chest[1],
      message:'猎匣已开。当地锻材已收入行囊，右门直达首领。',optional:true}],
  };
  const numbered=base.rooms.flatMap(r=>r.key===h.from?[{...r,exits:[...r.exits,HUNT_ROOM],
    feature:r.feature+'；下门通往'+h.title,forkHint:'上门走旧路；下门追猎 · '+h.title+'。'}]:
    r.chief?[hunt,r]:[r]);
  const d={...base,rooms:numbered};editions.set(base,d);return d;
}

// Visiting a new side room cannot quietly raise (or pad) the grade threshold
// of a normal rerun. A direct hunt completion has its own short itinerary.
export function gradeRouteCovered(d:DungeonDefinition,path:readonly string[],visited:readonly string[]){
  const optional=(key:string)=>key===HUNT_ROOM||isSurveyRoom(key)||/^river-[1-6]-(approach|landing)$/.test(key);
  const baseCount=d.rooms.filter(r=>!optional(r.key)).length;
  return path.at(-2)===HUNT_ROOM&&path.at(-1)==='chief'||
    visited.filter(key=>!optional(key)).length>=baseCount-1;
}
