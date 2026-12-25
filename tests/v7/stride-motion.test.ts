import {expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {ActorView,actorGeometry} from '../../src/game/animation/ActorView';
import coverage from '../../src/game/animation/visibility-data.json';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type InputFrame} from '../../src/shared/types';
import {makeActorProbe} from '../v6/support/visualProbe';

vi.mock('phaser',()=>({default:{TintModes:{MULTIPLY:0,FILL:1}}}));
vi.mock('../../src/game/animation/swordTrimRaster',()=>({bindSwordTrimRaster(){},swordTrimRasterStatus:()=>null}));

const heroes=['mage','elementalist','priest','guardian','assassin','paladin'] as const;
function kit(job:typeof heroes[number]|'swordsman',throwShield=false){
  const c=Campaign.newGame(job==='mage'||job==='elementalist'?'mage':'swordsman','standard',null);
  if(job!=='swordsman'&&job!=='mage')c.switchProfession(job);
  if(throwShield)expect(c.bindProfessionSkill('guardian_boomerang',0)).toBe(true);
  const sim=new CombatSystem({player:c.getLoadout(),difficulty:'standard',width:1800,spawn:{x:680,y:445},enemies:[]});
  // Send the same real inputs, combat events and state to two renderers,
  // one of which only has the original resident sheets.
  const outputs=[true,false].map(loaded=>{
    const probe=makeActorProbe();
    probe.scene.textures.exists=(key:string)=>key.startsWith('actor:steps:')?loaded:
      key.startsWith('actor:')||key.startsWith('vault:');
    const view=new ActorView(probe.scene,sim.player);
    return {probe,view};
  });
  function play(input:Partial<InputFrame>){
    sim.update(1/60,{...EMPTY_INPUT,...input});
    const p=sim.player,events=sim.drainEvents();
    const [shown,base]=outputs.map(({probe,view})=>{
      if(events.length)view.sync(p,0,p,0,undefined,events);
      view.sync(p,1/60,p);
      const g=actorGeometry(probe.scene,p.uid)!;
      return {atlas:probe.s.texture.key,frame:Number(probe.s.frame.name),x:probe.s.x,y:probe.s.y,
        mirrored:probe.s.flipX,tip:g.inkSockets?.tip,emit:g.emit,sole:g.footY};
    });
    return {shown,base,x:p.x,y:p.y,pose:p.pose,action:p.action?.id,phase:p.action?.phase,
      away:p.statuses.shieldAway>0,strike:events.some(e=>e.phase==='strike'||e.phase==='release')};
  }
  return {play,dispose(){outputs.forEach(({view})=>view.destroy());sim.dispose();}};
}

it.each(heroes)('%s runs both halves of the stride in order on a continuous ground path',job=>{
  const {play,dispose}=kit(job);
  try{
    for(const x of [1,-1]){
      const run=Array.from({length:53},()=>play({x})).filter(s=>s.pose==='run');
      const poses=run.filter((f,i)=>!i||f.shown.frame!==run[i-1].shown.frame);
      expect(new Set(poses.map(p=>p.shown.frame)).size).toBe(8);
      // Consult the real downsampled alpha for the submitted frames too.
      // Repeating a painting in eight numbered cells must not pass.
      const sheets:Record<string,string>=coverage.sheets;
      const bytes=coverage.columns*coverage.rows/8;
      const silhouettes=poses.map(({shown:{atlas,frame}})=>
        atob(sheets[atlas]).slice(bytes*frame,bytes*(frame+1)));
      expect(new Set(silhouettes).size).toBe(8);
      expect(new Set(run.map(f=>f.base.atlas+'/'+f.base.frame)).size).toBeLessThan(8);
      for(const [i,f] of poses.entries()){
        expect(f.shown.mirrored).toBe(x<0);
        expect(f.shown.x).toBe(f.x);
        expect(f.shown.sole).toBe(f.y);
        if(i)expect(f.shown.frame).toBe((poses[i-1].shown.frame+1)%8);
      }
    }
  }finally{dispose();}
});

it.each(heroes)('%s draws new step transitions without replacing the live staff, shield or blade contact',job=>{
  const {play,dispose}=kit(job);
  try{
    const frames=Array.from({length:66},(_,i)=>play({x:1,lightPressed:i===24}));
    const resolve=frames.filter(f=>f.phase==='active'||f.strike);
    expect(resolve.length).toBeGreaterThan(1);
    for(const f of resolve)expect(f.shown).toEqual(f.base);
    const steps=frames.filter(f=>f.phase==='recovery'&&f.shown.atlas.startsWith('actor:steps:'));
    expect(new Set(steps.map(s=>s.shown.frame)).size).toBeGreaterThanOrEqual(2);
  }finally{dispose();}
});

it('never redraws a shield during a real throw, then resumes the loaded stance after recall',()=>{
  const {play,dispose}=kit('guardian',true);
  try{
    const frames=Array.from({length:138},(_,i)=>play({x:1,skill:i===0?0:null}));
    const bare=frames.filter(s=>s.away&&s.pose==='run');
    expect(bare.length).toBeGreaterThan(3);
    expect(bare.every(s=>s.shown.atlas==='vault:guardian-empty-movement')).toBe(true);
    expect(frames.at(-1)!.shown.atlas).toBe('actor:steps:guardian');
  }finally{dispose();}
});

it('passes the raised wrist into a full three-tick sword load and lands on the oblique edge',()=>{
  const {play,dispose}=kit('swordsman');
  try{
    const chain=Array.from({length:150},(_,i)=>play({lightPressed:i%30===0}));
    const first=chain.filter(s=>s.action==='ground_1');
    const returnCut=chain.filter(s=>s.action==='ground_2');
    const windup=returnCut.filter(f=>f.phase==='startup');
    expect(first.at(-1)!.shown.frame).toBe(7);
    expect(windup.map(f=>f.shown.frame)).toEqual([1,2,2,2]);
    expect(returnCut.find(f=>f.phase==='active')!.shown.frame).toBe(4);
    const wheel=chain.filter(s=>s.action==='ground_5'&&s.phase==='startup');
    expect(wheel.map(f=>f.shown.frame)).toEqual([0,1,2,2,2]);
  }finally{dispose();}
});

it.each(heroes)('%s settles on a grounded drawing when holding a direction at a wall',job=>{
  const {play,dispose}=kit(job);
  try{
    const frames=Array.from({length:410},()=>play({x:1})).slice(-15);
    expect(new Set(frames.map(f=>f.x)).size).toBe(1);
    expect(frames.every(f=>!f.shown.atlas.startsWith('actor:steps:'))).toBe(true);
  }finally{dispose();}
});
