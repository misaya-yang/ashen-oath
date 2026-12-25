import {afterEach,describe,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {audioProbe,settleAudio,type ProbeNode} from './support/offlineAudioProbe';
import {campaignTape} from './support/m4CampaignAudio';
import {Campaign} from '../../src/domain/Campaign';
import {SAVE_KEY} from '../../src/save/storage';
import {Soundscape} from '../../src/game/audio/Soundscape';
import {scoreForArea} from '../../src/game/audio/ScorePlayer';
import type {VisualSettings} from '../../src/shared/types';
const settings:VisualSettings={muted:false,reducedFlash:false,reducedShake:false,effects:true,effectsVolume:100,musicVolume:100};
const file=(name:string)=>'assets/audio/bgm/bgm-'+name+'.ogg';
const campaign=(fixture:string)=>{
 const raw=readFileSync(new URL(fixture,import.meta.url),'utf8');
 return Campaign.load({getItem:k=>k===SAVE_KEY?raw:null,setItem:()=>{throw Error('opening a score cannot modify a save');}})!;
};
const chest={boss:'../../design/playtest/v6/M3/bellsaint-earned.json',dungeon:'../v2/fixtures/first-rootcourt-path-entry.raw.json',
 vault:'../../design/playtest/v6/M2/ten-mob-vault-save.json',victory:'../v2/fixtures/root-receipt-first-genuine.raw.json'};
const names=(nodes:ProbeNode[])=>nodes.map(n=>n.file?.split('/').at(-1));
type Audio=ReturnType<typeof audioProbe>;
async function started(p:Audio,s:Soundscape,name:string){const has=()=>p.loops().some(n=>n.file===file(name));
 for(let i=0;i<65&&!has();i++){s.update(1/60);await new Promise<void>(r=>setTimeout(r,2));}
 expect(has(),name+' should submit its decoded Ogg as a looping source').toBe(true);return p.loops().filter(n=>n.file===file(name)).at(-1)!;}
function active(s:ProbeNode,now:number){return !s.ended&&s.opens[0]<=now&&(s.stops.at(-1)??Infinity)>now;}
function gainAlong(node:ProbeNode,t:number){
 return node.pathAtStart.filter(n=>n.typeOf==='gain').reduce((a,n)=>a*n.gain.at(t),1);
}
afterEach(()=>vi.unstubAllGlobals());
describe('M4 • public Soundscape routing / real decoded assets, zero output devices',()=>{
 it('loads the correct five songs for a real town, root path, vault, chief room and victory; retreat is not victory music',async()=>{
  const p=audioProbe(),s=Soundscape.forGame(p.scene);try{
   s.configure(settings);const town=Campaign.create('swordsman','standard',null),road=campaign(chest.dungeon),vault=campaign(chest.vault),boss=campaign(chest.boss),win=campaign(chest.victory);
   expect(town.state.town).toBe('sanctuary');expect(road.currentRoom()?.chief).not.toBeTruthy();expect(vault.state.run?.delve).toBeTruthy();expect(boss.currentRoom()?.chief).toBeTruthy();
   expect(win.state.result?.reason).toBe('victory');
   const routes=[
    scoreForArea('town'),scoreForArea('dungeon',{vault:!!road.state.run?.delve,boss:!!road.currentRoom()?.chief}),
    scoreForArea('dungeon',{vault:!!vault.state.run?.delve,boss:!!vault.currentRoom()?.chief}),scoreForArea('dungeon',{boss:!!boss.currentRoom()?.chief}),
    scoreForArea('results',{victory:win.state.result?.reason==='victory'})
   ];expect(routes).toEqual(['town','dungeon','vault','boss','ending']);
   for(const [i,track] of routes.entries()){
    p.advance(2*i);s.setScore(track);const n=await started(p,s,track!);expect(n.pathAtStart.at(-1)).toBe(p.out);
   }
   expect(names(p.loops())).toEqual(routes.map(r=>'bgm-'+r+'.ogg'));expect(new Set(p.fetches.filter(f=>f.includes('/bgm/bgm-'))).size).toBe(5);
   const loser=new Campaign(road.state,null);expect(loser.finishRun('retreat')?.reason).toBe('retreat');
   expect(scoreForArea('results',{victory:loser.state.result?.reason==='victory'})).toBeNull();expect(scoreForArea('title')).toBeNull();
  }finally{s.destroy();p.cleanup();}
 });
 it('the two real tracks overlap for 600ms across distinct Phaser owners; no stale source plays after leaving',async()=>{
  const p=audioProbe(),a=Soundscape.forGame(p.scene);const scene2={...(p.scene as object)} as never;
  try{a.configure(settings);a.setScore('town');const town=await started(p,a,'town');p.advance(1);
   const b=Soundscape.forGame(scene2);a.releaseEffects();b.configure(settings);b.setScore('boss');const boss=await started(p,b,'boss');
   expect(p.loops()).toHaveLength(2);expect(town.opens).toHaveLength(1);expect(boss.opens).toHaveLength(1);
   const both=boss.opens[0]+.30;expect(active(town,both)&&active(boss,both)).toBe(true);
   expect(gainAlong(town,both)).toBeGreaterThan(.005);expect(gainAlong(boss,both)).toBeGreaterThan(.005);
   expect(gainAlong(town,boss.opens[0]+.605)).toBeLessThan(.003);
   expect(gainAlong(boss,boss.opens[0]+.605)).toBeGreaterThan(.03);
   p.advance(2);expect(active(town,2)).toBe(false);expect(active(boss,2)).toBe(true);
   b.setScore(null);b.update(.05);p.advance(3);expect(p.loops().filter(n=>active(n,3))).toHaveLength(0);
  }finally{a.destroy();p.cleanup();}
 });
 it('the same real boss loop opens its filter and raises the authored drum at the return stage, never during the held opening, even with all combat SFX muted',async()=>{
  const p=audioProbe(),s=Soundscape.forGame(p.scene);try{
   const cfg={...settings,effectsVolume:0};s.configure(cfg);s.setScore('boss');const bed=await started(p,s,'boss');
   await s.prepareScore();const filter=bed.pathAtStart.find(x=>x.typeOf==='filter')!.frequency;
   const tape=campaignTape('bell');const enter=tape.find(t=>t.phaseStage==='draw')!,crest=tape.find(t=>t.phaseStage==='break')!,rise=tape.find(t=>t.phaseStage==='return')!;
   expect([enter.frame,crest.frame,rise.frame]).toEqual([83,104,149]);
   const drums=()=>p.voices().filter(n=>n.file==='assets/audio/bgm/boss-phase-drum.ogg');
   for(const row of tape){const t=1+row.frame/60;p.advance(t);s.consume(row.events,cfg,row.listener);
    s.setScore('boss',row.liveBossPhase===2&&(!row.phaseStage||row.phaseStage==='return'));s.update(1/60);
    if(row.frame<rise.frame){expect(filter.at(t)).toBeLessThan(4000);expect(drums()).toHaveLength(0);}
   }
   expect(filter.at(4.8)).toBeGreaterThan(13000);expect(drums().length).toBeGreaterThanOrEqual(2);
   expect(drums().every(n=>n.opens[0]>=1+rise.frame/60&&n.pathAtStart.some(q=>q===bed.pathAtStart.find(k=>k.typeOf==='filter')))).toBe(true);
   expect(p.loops()).toEqual([bed]);expect(p.voices().filter(n=>n.file?.includes('/sfx/'))).toHaveLength(0);
  }finally{s.destroy();p.cleanup();}
 });
 it('a bad first score uses the local fallback, but a different successful song returns to recordings',async()=>{
  const p=audioProbe(),s=Soundscape.forGame(p.scene);
  try{p.fail(file('town'));s.configure(settings);s.setScore('town');
   for(let i=0;i<80;i++){p.advance(i/60);s.update(1/60);await new Promise<void>(r=>setTimeout(r,i%12===0?1:0));}
   expect(p.fetches).toContain(file('town'));expect(names(p.loops())).not.toContain('bgm-town.ogg');expect(p.tones().length).toBeGreaterThan(0);
   s.setScore('vault');const working=await started(p,s,'vault');expect(working.pathAtStart.at(-1)).toBe(p.out);
   p.advance(2.5);s.update(.1);const count=p.tones().length;
   for(let k=0;k<90;k++){p.advance(2.5+k/60);s.update(1/60);}
   expect(p.tones().length).toBe(count);expect(p.loops().filter(n=>active(n,3.8)).map(n=>n.file)).toEqual([file('vault')]);
  }finally{s.destroy();p.cleanup();}
 });
 it('real weapon parry ducks the playing music path then recovers, without reloading or lowering the sample gain',async()=>{
  const p=audioProbe(),s=Soundscape.forGame(p.scene);
  try{s.configure(settings);s.setScore('boss');const boss=await started(p,s,'boss');
   expect(await settleAudio(()=>p.decoded.some(f=>f.includes('v6-parry-ring')))).toBe(true);
   p.advance(2);
   const row=campaignTape('guard').find(r=>r.events.some(e=>e.type==='parry'))!;expect(row.frame).toBe(112);
   const before=gainAlong(boss,1.9);s.consume(row.events,settings,row.listener);
   const under=gainAlong(boss,2.1),after=gainAlong(boss,2.85);
   expect(before).toBeGreaterThan(0);expect(under).toBeLessThan(before*.9);expect(after).toBeCloseTo(before,2);expect(p.loops()).toHaveLength(1);
   const sample=p.voices().find(n=>n.file?.includes('v6-parry-ring'));expect(sample).toBeDefined();
   const musicDucks=boss.pathAtStart.filter(n=>n.typeOf==='gain'&&n.gain.events.some(e=>e.t===2));
   expect(musicDucks.length).toBeGreaterThan(0);expect(sample!.pathAtStart.some(n=>musicDucks.includes(n))).toBe(false);
  }finally{s.destroy();p.cleanup();}
 });
});
