import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {Campaign} from '../../src/domain/Campaign';
import {keepsakeDesk,keepsakeReturn} from '../../src/domain/townKeepsakes';
import {SAVE_KEY} from '../../src/save/storage';
import oldSave from '../v2/fixtures/cxrp-swordsman-post-q5-ending-gate.raw.json';

function memory(initial?:string){
 const raw=new Map<string,string>();if(initial)raw.set(SAVE_KEY,initial);
 return {getItem:(k:string)=>raw.get(k)??null,setItem:(k:string,v:string)=>{raw.set(k,v);}};
}
function visit(c:Campaign,who:string){const p=c.currentTown().peoplePositions[who];c.setTownPosition(p.x,p.y);}
function earn(){
 const store=memory(),c=Campaign.create('swordsman','standard',store);
 visit(c,'keeper');expect(c.acceptQuest('q1','keeper')).toBe(true);
 expect(c.enterDungeon('rootcourt')).toBe(true);
 for(const e of c.spawns().slice(0,2))expect(c.recordKill(e.id,e.definition.id)).toBe(true);
 expect(c.state.inventory.soot_token).toBe(1);
 return {c,store};
}
it('new-game earnings survive retreat; a real first-room drop buys exactly one supply bundle with next-voyage value',()=>{
 const {c,store}=earn();
 expect(c.claimTownKeepsake('keeper')).toBe(false);
 const r=c.finishRun('retreat')!;expect(keepsakeReturn(c.state,r)?.desks.map(d=>d.npc)).toEqual(['keeper','wanderer']);
 expect(keepsakeReturn(c.state,{...r,runId:'old-receipt'})).toBeUndefined();
 expect(keepsakeReturn(c.state,{...r,drops:{}})).toBeUndefined();
 expect(c.returnTown()).toBe(true);visit(c,'keeper');
 const n=c.state.inventory.ember_vial||0,revision=c.state.revision,main=c.state.quests.q1;
 expect(c.claimTownKeepsake('keeper')).toBe(true);
 expect(c.state.revision).toBe(revision+1);expect(c.state.inventory.soot_token).toBe(0);expect(c.state.inventory.ember_vial).toBe(n+2);
 visit(c,'wanderer');expect(c.claimTownKeepsake('wanderer')).toBe(false);
 const again=Campaign.load(store)!;expect(again.state.flags['keepsake:sanctuary']).toBe('keeper');
 expect(again.state.inventory.ember_vial).toBe(n+2);expect(again.state.quests.q1).toBe(main);
});
it('all eight desks can repay an old campaign; old saves do not preselect an exchange, and unrelated narrative flags remain intact',()=>{
 const old=JSON.stringify(oldSave);
 for(const [town,pair] of [['sanctuary',['keeper','wanderer']],['greyharbor',['scribe','smith']],['moonquay',['pilot','merchant']],['frostwatch',['standard','mentor']]] as const){
  for(const who of pair){
   const store=memory(old),c=Campaign.load(store)!;expect(store.getItem(SAVE_KEY)).toBe(old);
   expect(c.travelTown(town)).toBe(true);
   visit(c,who);
   const d=keepsakeDesk(c.state,who)!;expect(d).toBeDefined();
   c.state.inventory[d.e.material]=2;
   const flags={...c.state.flags},other=pair.find(n=>n!==who)!,n=c.state.inventory[d.offer.reward]||0;
   expect(c.claimTownKeepsake(other)).toBe(false); // remote counter, still in the correct city
   expect(c.claimTownKeepsake(who)).toBe(true);expect(c.state.inventory[d.offer.reward]).toBe(n+d.offer.count);
   expect(c.state.inventory[d.e.material]).toBe(1);expect(c.state.flags).toEqual({...flags,['keepsake:'+town]:who});
   visit(c,other);expect(c.claimTownKeepsake(other)).toBe(false);
   const loaded=Campaign.load(store)!;expect(loaded.state.flags['keepsake:'+town]).toBe(who);
  }
 }
});
it('short space and missing stock spend nothing and write no receipt; claim cannot be made from a different town or through an unrelated desk',()=>{
 const {c}=earn(),res=c.finishRun('retreat')!;
 c.state.inventory.ember_vial=98;
 expect(keepsakeReturn(c.state,res)?.desks.map(d=>d.npc)).toEqual(['wanderer']);
 c.state.inventory.stamina_leaf=99;expect(keepsakeReturn(c.state,res)).toBeUndefined();
 expect(c.returnTown()).toBe(true);visit(c,'keeper');
 const before=JSON.stringify(c.state);expect(c.claimTownKeepsake('keeper')).toBe(false);expect(JSON.stringify(c.state)).toBe(before);
 expect(c.claimTownKeepsake('scribe')).toBe(false);expect(c.claimTownKeepsake('constructor')).toBe(false);
 visit(c,'merchant');expect(c.claimTownKeepsake('merchant')).toBe(false);
 visit(c,'keeper');c.state.inventory.soot_token=0;c.state.inventory.ember_vial=4;
 expect(c.claimTownKeepsake('keeper')).toBe(false);expect(c.state.inventory.ember_vial).toBe(4);
 expect(content.items.soot_token.kind).toBe('material');
});
