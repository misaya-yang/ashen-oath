import {expect,it,vi} from 'vitest';
import type Phaser from 'phaser';
import {Campaign} from '../../src/domain/Campaign';
import {crossings,type Crossing} from '../../src/data/crossings';
import {crossingChief} from '../../src/game/ai/crossingChief';
import {ActorView,actorGeometry} from '../../src/game/animation/ActorView';
import {preloadCombatActors,preloadTitleVisuals} from '../../src/game/animation/load';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {crossingMantle} from '../../src/game/vfx/CrossingRites';
import {EMPTY_INPUT} from '../../src/shared/types';
import manifest from '../../assets/manifest-v2.json';
import coverage from '../../src/game/animation/visibility-data.json';
import {makeActorProbe} from '../v6/support/visualProbe';

vi.mock('phaser',()=>({default:{WEBGL:2,TintModes:{MULTIPLY:0,FILL:1}}}));
vi.mock('../../src/game/animation/swordTrimRaster',()=>({bindSwordTrimRaster(){},swordTrimRasterStatus:()=>null}));

const chief=(site:Crossing)=>crossingChief(site,{entryLevel:site.level,difficulty:'standard',events:{}})!;
function fight(site:Crossing,x:number){
  const c=Campaign.newGame('swordsman','standard',null);
  c.state.level=site.level;
  return new CombatSystem({player:c.getLoadout(),difficulty:'standard',seed:7,width:1580,
    spawn:{x,y:445},enemies:[{id:'gate',chief:true,x:800,y:448,pack:0,definition:chief(site),authoredMoves:true}]});
}

it('六个主场按需换身，换图和回城不留副将、本体或印盘',()=>{
  const resident=new Set<string>(),queue=(key:string)=>resident.add(key);
  const scene={game:{renderer:null},load:{image:queue,spritesheet:queue},
    cache:{json:{exists:()=>true,get:()=>manifest}},textures:{getTextureKeys:()=>[...resident],
      exists:(key:string)=>resident.has(key),get:()=>({}),remove:(key:string)=>resident.delete(key)}} as unknown as Phaser.Scene;
  const bodies=()=>[...resident].filter(k=>/^actor:(officer|cross)-/.test(k)||k==='prop:night-seals');
  preloadTitleVisuals(scene);
  expect(bodies()).toEqual([]);
  for(const site of crossings){
    const room=site.rooms.find(r=>r.chief)!;
    preloadCombatActors(scene,'mage',[chief(site)],room.sceneId,undefined,{mode:'dungeon'});
    expect(bodies()).toEqual(['actor:cross-'+site.slug]);
  }
  preloadCombatActors(scene,'mage',[],undefined,undefined,{mode:'town'});
  expect(bodies()).toEqual([]);
});

it.each(crossings)('$name 首击翻面、武器释光与脚底都落在替换后的绘制上',site=>{
  const masks:Record<string,string>=coverage.sheets;
  for(const x of [427,1173]){
    const sim=fight(site,x),b=sim.enemies[0],probe=makeActorProbe();
    probe.scene.textures.exists=(key:string)=>key.startsWith('actor:');
    const view=new ActorView(probe.scene,b),node=probe.nodes.find(n=>n.name==='actor:gate')!;
    const floor=probe.scene.add.graphics(),ink=probe.scene.add.graphics();
    const commands=probe.nodes.at(-1)!.commands!;
    const paints=new Set<string>();
    let loaded=false,released=false;
    try{
      for(let n=0;n<280;n++){
        sim.update(1/60,EMPTY_INPUT);
        const events=sim.drainEvents();
        if(events.length)view.sync(b,0,undefined,0,undefined,events);
        view.sync(b,1/60);
        const g=actorGeometry(probe.scene,b.uid)!;
        expect(node.texture.key).toBe('actor:cross-'+site.slug);
        const bytes=Buffer.from(masks[node.texture.key],'base64').subarray(g.frame*72,(g.frame+1)*72);
        let last=bytes.length-1;
        while(last>=0&&!bytes[last])last--;
        expect(last).toBeGreaterThan(0);
        const bottom=(Math.floor(last/3)+1)*320/24;
        expect(Math.abs(bottom-g.originY)*g.scale).toBeLessThan(22);
        paints.add(bytes.toString('hex'));
        const act=b.action;
        if(!act)continue;
        if(act.phase==='startup'&&act.startup-act.elapsed<.04)loaded=true;
        if(act.phase!=='active')continue;
        expect(node.flipX).toBe(x<800);
        const sx=(node.flipX?-1:1)*node.scaleX;
        const dx=(g.source.tip[0]-g.originX)*sx,dy=(g.source.tip[1]-g.originY)*node.scaleY;
        const tx=node.x+dx*Math.cos(node.rotation)-dy*Math.sin(node.rotation);
        const ty=node.y+dy*Math.cos(node.rotation)+dx*Math.sin(node.rotation);
        expect(g.inkSockets!.tip.x).toBeCloseTo(tx,5);
        expect(g.inkSockets!.tip.y).toBeCloseTo(ty,5);
        ink.clear();
        crossingMantle(floor,b,g,sim.snapshot.time,true,ink);
        expect(commands.some(([op,a,b])=>op==='fillCircle'&&a===g.inkSockets!.tip.x&&b===g.inkSockets!.tip.y)).toBe(true);
        // Re-publishing a hit stop without advancing combat must keep its contact drawing.
        view.sync(b,0);
        expect(node.frame.name).toBe(String(g.frame));
        released=true;
        break;
      }
      expect(loaded&&released).toBe(true);
      expect(paints.size).toBeGreaterThanOrEqual(4);
    }finally{view.destroy();sim.dispose();}
  }
});

it.each(crossings)('$name 真实过半、结印、二拍仪式、破势不借用普通武器姿势',site=>{
  const sim=fight(site,490),b=sim.enemies[0],probe=makeActorProbe();
  probe.scene.textures.exists=(key:string)=>key.startsWith('actor:');
  const view=new ActorView(probe.scene,b);
  try{
    const strike=(damage:number,poise:number)=>sim.hit(b,{attacker:sim.player,move:'sword_heavy',dir:1,
      amount:damage,poise,element:'sword'});
    strike(2*b.maxHp,0);
    const shift=new Set<number>(),ritual=new Set<number>();
    let release=-1;
    for(let n=0;n<390&&!sim.player.dead;n++){
      sim.update(1/60,EMPTY_INPUT);
      sim.drainEvents();
      view.sync(b,1/60);
      const cel=actorGeometry(probe.scene,b.uid)!;
      if(b.statuses.bossTransition>0)shift.add(cel.frame);
      if(b.action?.kind==='ritual'){
        ritual.add(cel.frame);
        if(b.action.phase==='active'&&release<0)release=cel.frame;
        if(b.action.phase==='recovery')break;
      }else if(release>=0)break;
    }
    expect(shift.size).toBeGreaterThanOrEqual(3);
    expect(ritual.size).toBeGreaterThanOrEqual(4);
    expect(release).toBe(10);
    strike(10,b.maxPoise*10);
    view.sync(b,1/60);
    expect(actorGeometry(probe.scene,b.uid)!.frame).toBe(11);
  }finally{view.destroy();sim.dispose();}
});

it('射出后才从施法手连到已生成弹体，离手后不画假轨迹',()=>{
  const hit=new Set<string>();
  for(const site of crossings){
    const sim=fight(site,123),b=sim.enemies[0],probe=makeActorProbe();
    probe.scene.textures.exists=(key:string)=>key.startsWith('actor:');
    const view=new ActorView(probe.scene,b);
    const floor=probe.scene.add.graphics(),ink=probe.scene.add.graphics(),commands=probe.nodes.at(-1)!.commands!;
    try{
      for(let n=0;n<320;++n){
        sim.update(1/60,EMPTY_INPUT);
        sim.drainEvents();view.sync(b,1/60);
        const shots=sim.snapshot.projectiles.filter(p=>p.owner===b.uid&&p.life>0);
        if(!shots.length)continue;
        const geometry=actorGeometry(probe.scene,b.uid)!;
        ink.clear();crossingMantle(floor,b,geometry,sim.snapshot.time,false,ink,shots);
        const at=geometry.inkSockets!.emit;
        const join=commands.some(([op,x,y,sx,sy])=>op==='lineBetween'&&x===at.x&&y===at.y&&
          shots.some(p=>p.x===sx&&p.y-p.z===sy));
        if(join)hit.add(site.id);
        if(shots.every(p=>p.duration-p.life>.13)){
          expect(join).toBe(false);
          break;
        }
      }
    }finally{view.destroy();sim.dispose();}
  }
  expect(hit.size).toBeGreaterThanOrEqual(3);
});
