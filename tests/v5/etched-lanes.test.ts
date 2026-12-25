import type Phaser from 'phaser';
import {expect,it,vi} from 'vitest';
import {nightHunts} from '../../src/data/nightHunts';
import {nightPatrol} from '../../src/data/nightPatrol';
import {content} from '../../src/data/content';
import {Campaign} from '../../src/domain/Campaign';
import {nightChief} from '../../src/game/ai/nightChief';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {BossArts} from '../../src/game/vfx/BossArts';
import {CombatEffects} from '../../src/game/vfx/CombatEffects';
import {enemyStroke} from '../../src/game/vfx/EnemyStroke';
import {GroundEtching} from '../../src/game/vfx/GroundEtching';
import {EMPTY_INPUT,type CombatSnapshot,type EnemySpawn,type ZoneViewState} from '../../src/shared/types';

const rig=vi.hoisted(()=>({texture:'actor:officer-00',hand:{x:870,y:354},tip:{x:841,y:296},emit:{x:826,y:294}}));
vi.mock('phaser',()=>({default:{BlendModes:{NORMAL:0,ADD:1},WEBGL:2}}));
vi.mock('../../src/game/animation/ActorView',()=>({actorGeometry:()=>rig}));

function fight(id:string,close=false){
  const site=nightHunts.find(h=>h.id==='frontier_night'+id)!;
  const difficulty=close?'challenge':'standard';
  const player=Campaign.newGame('mage',difficulty,null).getLoadout();
  const definition=nightChief(site,{difficulty,entryLevel:site.level,events:{}});
  return new CombatSystem({player,width:1650,seed:7,difficulty,spawn:{x:close?864:450,y:445},
    enemies:[{id:'captain',x:930,y:445,pack:0,chief:true,definition}]});
}
function recorder(){
  const ops:{key:string;args:number[]}[]=[];
  const pen=new Proxy({},{get:(_,key:string)=>(...args:number[])=>{ops.push({key,args});return pen;}}) as Phaser.GameObjects.Graphics;
  return {pen,ops};
}

function inspect(frame:CombatSnapshot,zone:ZoneViewState,low:boolean){
  const {ops,pen}=recorder();
  const wash=new GroundEtching({add:{}} as Phaser.Scene,750);
  const burns=vi.spyOn(wash,'burn');
  const pass=Object.assign(Object.create(CombatEffects.prototype),{latest:frame,ground:pen,ink:pen,
    warning:pen,etching:wash,settings:{effects:!low,reducedFlash:low}});
  pass.warningZone(zone);
  expect(ops.some(op=>/Rect|closePath|fillPath/.test(op.key))).toBe(false);
  const tangents=ops.flatMap((op,i)=>op.key==='lineTo'&&ops[i-1]?.key==='moveTo'?
    [[...ops[i-1].args,...op.args]]:[]);
  expect(tangents).toHaveLength(2);
  const alongY=zone.x===zone.targetX;
  // A right-angled turn here would mean we painted an arena wall as an
  // attack edge. Each uninterrupted ink path must follow the attack axis.
  for(const [x,y,X,Y] of tangents){
    expect(alongY?x:y).toBeCloseTo(alongY?X:Y,6);
    expect(Math.abs(alongY?Y-y:X-x)).toBeGreaterThan(200);
  }
  if(!low){
    expect(burns).toHaveBeenCalledTimes(2);
    for(const [x,y,dx,dy,depth] of burns.mock.calls){
      const step=depth/Math.hypot(dx,dy);
      const from=alongY?x-zone.x:y-zone.y;
      const to=from+step*(alongY?-dy:dx);
      expect(Math.abs(to)).toBeLessThan(Math.abs(from));
    }
  }
  return tangents.map(([x,y])=>alongY?x:y).sort((a,b)=>a-b);
}

it.each(['17','37','57'])('night %s leaves wall cuts open and its painted tracks separate the same dodge and hit at full and reduced detail',id=>{
  function trial(move:boolean){
    const sim=fight(id);
    try{
      let armed=false;
      let edges:number[]=[];
      for(let i=0;i<170;i++){
        const {player}=sim;
        const x=move&&armed&&id!=='17'&&player.x<544?1:0;
        const y=move&&armed&&id==='17'&&player.y<510?1:0;
        sim.update(1/60,{...EMPTY_INPUT,x,y});
        const frame=sim.snapshot;
        const batch=sim.drainEvents();
        const z=frame.zones.find(z=>z.kind==='ritual-line'&&!z.active&&
          (id==='17'||Math.abs(z.x-450)<2));
        if(!armed&&z){
          edges=inspect(frame,z,false);
          expect(inspect(frame,z,true)).toEqual(edges);
          armed=true;
        }
        if(batch.some(e=>e.phase==='pulse'&&e.kind==='ritual-line')){
          const foot=id==='17'?player.y:player.x;
          expect(armed).toBe(true);
          expect(foot>edges[0]&&foot<edges[1]).toBe(!move);
          return {edges,hurt:player.hp<player.maxHp};
        }
      }
      throw new Error('Missing first contact');
    }finally{sim.dispose();}
  }
  const held=trial(false),left=trial(true);
  expect(held.edges).toEqual(left.edges);
  expect([held.hurt,left.hurt]).toEqual([true,false]);
});

it('an illustrated officer conducts the opening cast solely through the painted grip and emitter',()=>{
  const sim=fight('00'),art=new BossArts();
  try{
    for(let i=0;i<160;i++){
      sim.update(1/60,EMPTY_INPUT);
      const frame=sim.snapshot,act=frame.enemies[0].action;
      if(!act||act.kind!=='ritual'||act.phase!=='startup'||act.elapsed<.38)continue;
      const trace=()=>{
        const {pen,ops}=recorder();
        art.draw({} as Phaser.Scene,pen,pen,frame,1);
        return ops.filter(v=>v.key==='lineBetween').flatMap(v=>[v.args[0],v.args[2]]);
      };
      const a=trace();
      expect(a.length).toBeGreaterThan(12);
      for(const p of [rig.tip,rig.hand,rig.emit])p.x-=38;
      const b=trace();
      for(const p of [rig.tip,rig.hand,rig.emit])p.x+=38;
      expect(b).toHaveLength(a.length);
      for(let j=0;j<a.length;j++)expect(a[j]-b[j]).toBeCloseTo(38,4);
      return;
    }
    throw new Error('No officer opening');
  }finally{sim.dispose();}
});

it('a close guard rings and glints on the lit edge before contact, never on the overlapping heavy rite',()=>{
  for(const army of [0,1,2,3,4,5]){
    const sim=fight(army+'7',true),chief=sim.enemies[0];
    chief.hp=Math.floor(chief.maxHp*.52);
    let bell=-1,contact=-1;
    const sparks:number[]=[];
    try{
      for(let i=0;i<148;i++){
        sim.update(1/60,EMPTY_INPUT);
        const frame=sim.snapshot;
        const events=sim.drainEvents();
        if(events.some(e=>e.kind==='night-reflect'))bell=i;
        for(const z of frame.zones.filter(z=>z.sourceMove?.endsWith('-rite'))){
          const {pen,ops}=recorder();
          const pass=Object.assign(Object.create(CombatEffects.prototype),{latest:frame,ground:pen,ink:pen,
            warning:pen,settings:{effects:false,reducedFlash:true}});
          pass.warningZone(z);
          if(ops.some(op=>op.key==='fillStyle'&&op.args[0]===0xffcf6c)){
            expect(z.color).toBe('#ffdf8a');
            sparks.push(i);
          }
        }
        if(events.some(e=>e.type==='hit'&&e.targetId==='player')){contact=i;break;}
      }
      expect(bell).toBeGreaterThan(0);
      expect(sparks).toHaveLength(2);
      expect(Math.abs(sparks[0]-bell)).toBeLessThanOrEqual(1);
      expect(contact-sparks[0]).toBeGreaterThanOrEqual(8);
      expect(contact-sparks[0]).toBeLessThanOrEqual(10);
    }finally{sim.dispose();}
  }
});

it('the tongs and ink patrols strike through each actual grip rather than a fixed point in front of the soldier',()=>{
  for(const army of [4,5]){
    const site=nightHunts.find(h=>h.army===army&&h.rank===7)!;
    const squad:EnemySpawn[]=[{id:'soldier',pack:0,x:575,y:445,definition:content.enemies.ashbone}];
    nightPatrol(site,'post1',squad);
    const player=Campaign.newGame('mage','standard',null).getLoadout();
    const sim=new CombatSystem({player,width:1650,seed:7,difficulty:'standard',spawn:{x:450,y:445},enemies:squad});
    try{
      let painted=false;
      for(let i=0;i<180;i++){
        sim.update(1/60,EMPTY_INPUT);
        const frame=sim.snapshot,enemy=frame.enemies[0];
        if(enemy.action?.phase!=='active')continue;
        const arcs=(x:number)=>{
          const {pen,ops}=recorder();
          enemyStroke(pen,pen,enemy,{x:561,y:367,tipX:x,tipY:354},frame,
            {effects:true,reducedShake:true,reducedFlash:false,muted:true});
          return ops.filter(v=>v.key==='lineBetween').map(v=>v.args[2]);
        };
        const a=arcs(514),b=arcs(482);
        expect(a.length).toBeGreaterThan(5);
        for(let j=0;j<a.length;j++)expect(a[j]-b[j]).toBeCloseTo(32,4);
        painted=true;break;
      }
      expect(painted).toBe(true);
    }finally{sim.dispose();}
  }
});
