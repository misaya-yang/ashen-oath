import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {withDistrictRoster,REGIONAL_CHART,SLING,SOUNDING,CARE} from '../../src/data/districtRoster';
import {SURVEY_EDITION,withExpeditionSurvey} from '../../src/data/expeditionSurvey';
import {HUNT_EDITION,storyRoute} from '../../src/data/returnHunts';
import {Campaign} from '../../src/domain/Campaign';
import {signalPosition} from '../../src/domain/homecoming';
import {RIVER_STOPS} from '../../src/domain/riverWatch';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {riverBellPoint} from '../../src/game/scenes/riverBell';
import {EMPTY_INPUT} from '../../src/shared/types';

it.each(RIVER_STOPS)('$dungeon · 直行经过渡铃可停步，继续向右不会与出口抢交互',({dungeon,room})=>{
 const chart=withExpeditionSurvey(storyRoute(content.dungeons[dungeon],HUNT_EDITION),SURVEY_EDITION);
 const area=withDistrictRoster(chart,{[REGIONAL_CHART]:true,[CARE]:true,[SLING]:true,[SOUNDING]:true});
 const scene=area.rooms.find(r=>r.key===room)!;
 const width=scene.width??1280,bell=riverBellPoint(dungeon,width);
 const nearby=[signalPosition,...scene.objects??[],{x:Math.round(width*.56),y:392}];
 for(const pos of nearby)expect(Math.hypot(pos.x-bell.x,(pos.y-bell.y)*1.5)).toBeGreaterThan(230);
 const kit=Campaign.newGame('swordsman','standard',null).getLoadout();
 expect(scene.exits.length).toBeGreaterThan(0);
 for(const [i,exit] of scene.exits.entries()){
  const y=scene.exitHeights?.[exit]??(scene.exits.length===1?449:i===0?381:519);
  const sim=new CombatSystem({player:kit,spawn:{x:180,y},enemies:[],width,difficulty:'standard'});
  try{
   let reachesBell=0,through=false;
   for(let tick=0;tick<420;tick++){
    sim.update(1/60,{...EMPTY_INPUT,x:1});
    const p=sim.player;
    const atBell=Math.hypot(p.x-bell.x,(p.y-bell.y)*1.5)<=115;
    const atDoor=Math.hypot(p.x-(width-103),(p.y-y)*1.32)<116;
    if(atDoor&&atBell)throw new Error('渡铃与出口交互范围重合');
    if(atBell)reachesBell++;
    if(atDoor&&p.x>width-108){through=true;break;}
   }
   expect(reachesBell).toBeGreaterThan(12);
   expect(through).toBe(true);
  }finally{sim.dispose();}
 }
});
