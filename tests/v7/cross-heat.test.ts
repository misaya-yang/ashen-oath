import {expect,it} from 'vitest';
import {crossings} from '../../src/data/crossings';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {forecasts} from '../../src/game/vfx/warningForecast';
import {contains} from '../../src/game/vfx/forecastFootprint';
import {EMPTY_INPUT,type CombatEvent,type Difficulty} from '../../src/shared/types';

const early=['comb','pendulum','keel'];
function gate(slug:string,vowHeat:number,difficulty:Difficulty='challenge',risk=true,spawnX=648){
  const site=crossings.find(x=>x.slug===slug)!;
  const c=Campaign.newGame('swordsman',difficulty,null);
  c.state.level=24;
  for(let i=1;i<=site.chapter;i++)c.state.quests['q'+i]='complete';
  c.state.clears[site.parent]=1;
  c.state.clears[site.id]=3;
  expect(c.travelTown(site.town)).toBe(true);
  expect(c.enterDungeon(site.id,difficulty)).toBe(true);
  const run=c.state.run!;
  run.room='chief';run.events[risk?'frontierRisk':'returnRoad']=true;
  return new CombatSystem({...c.roomBattle(),width:1580,player:c.getLoadout(),difficulty,vowHeat,
    spawn:{x:spawnX,y:445},seed:41});
}
const blaze=(move?:string)=>!!move?.includes('-blaze-');
function entry(s:CombatSystem){
  for(let i=0;i<350&&!s.player.dead;i++){
    s.update(1/60,EMPTY_INPUT);
    s.drainEvents();
    const z=s.snapshot.zones.find(z=>blaze(z.sourceMove)&&!z.safe);
    if(z)return z;
  }
}

it('首领余烬反击受挑战与烬度同时限制，不改变旧首领房或守将血量',()=>{
  for(const slug of [...early,'whiteout','sluice','masque']){
    const before=gate(slug,15),after=gate(slug,16),normal=gate(slug,20,'standard');
    try{
      expect(after.enemies[0].maxHp).toBe(before.enemies[0].maxHp);
      expect(after.enemies[0].maxPoise).toBe(before.enemies[0].maxPoise);
      expect(entry(before)).toBeUndefined();
      expect(entry(normal)).toBeUndefined();
      expect(!!entry(after)).toBe(early.includes(slug));
    }finally{before.dispose();after.dispose();normal.dispose();}
  }
});

it.each(early)('%s · 留在阵内有两拍真实威胁，青印或起跳终止回击并打出硬直',slug=>{
  for(const read of [false,true]){
    const s=gate(slug,20,'challenge',true,822),b=s.enemies[0],p=s.player;
    try{
      const danger=entry(s)!;
      expect(danger.delay).toBeGreaterThan(1);
      const seen:CombatEvent[]=[];
      let opened=false,jumped=false;
      const pos:number[]=[];
      for(let tick=0;tick<195&&!p.dead;tick++){
        const input={...EMPTY_INPUT},f=s.snapshot;
        const pad=f.zones.find(z=>blaze(z.sourceMove)&&z.safe);
        if(pad&&danger.delay>.04){
          pos.push(pad.x);
          const hint=forecasts(f).find(z=>z.id==='zone:'+danger.id)!;
          expect(contains(hint.holes[0],pad)).toBe(true);
        }
        if(read&&pad){
          input.x=Math.abs(pad.x-p.x)>7?Math.sign(pad.x-p.x):0;
          input.y=Math.abs(pad.y-p.y)>7?Math.sign(pad.y-p.y):0;
        }
        if(read&&slug==='pendulum'&&danger.delay<.275&&!jumped){
          input.jump=true;jumped=true;
        }
        s.update(1/60,input);
        const events=s.drainEvents().filter(e=>blaze(e.moveId));
        seen.push(...events);
        if(events.some(e=>e.kind==='ritual-opening')){
          expect(b.stagger).toBeGreaterThan(.95);
          expect(b.statuses.opening).toBeGreaterThan(.95);
          opened=true;
        }
      }
      expect(opened).toBe(read);
      expect(seen.some(e=>e.type==='zone'&&e.phase==='mark'&&e.moveId?.endsWith('-return'))).toBe(!read);
      if(read||slug==='keel')expect(seen.some(e=>e.moveId?.match(/-blaze-(swarm|knell)$/))).toBe(false);
      const hits=seen.filter(e=>e.type==='hit'&&e.targetId===p.uid);
      if(read)expect(hits).toHaveLength(0);
      else expect(hits.length).toBeGreaterThan(0);
      if(slug==='keel')expect(Math.abs(pos[0]-pos.at(-1)!)).toBeGreaterThan(98);
      if(slug==='comb')expect(Math.max(...pos)).toBe(Math.min(...pos));
    }finally{s.dispose();}
  }
});

it.each(['comb','pendulum'])('%s · 连续错过机关才封路，预告后走出锁定区仍能避开',slug=>{
  for(const escape of [false,true]){
    const s=gate(slug,20,'challenge',true,822),p=s.player;
    try{
      const follow=slug==='comb'?'-blaze-swarm':'-blaze-knell';
      const seen:CombatEvent[]=[];
      let lock:{x:number,y:number}|undefined,again=false;
      for(let n=0;n<315&&!p.dead;n++){
        const input={...EMPTY_INPUT};
        const warning=s.snapshot.zones.find(z=>z.sourceMove?.endsWith(follow));
        if(warning){
          if(!lock){
            const beats=seen.filter(e=>e.type==='hit'&&e.targetId===p.uid&&blaze(e.moveId));
            expect(beats).toHaveLength(2);
            expect(warning.delay).toBeGreaterThan(.8);
            lock={x:warning.x,y:warning.y};
          }
          if(warning.nextWarning)again=true;
          if(warning.nextWarning||warning.delay>.02){
            const mark=forecasts(s.snapshot).find(z=>z.id==='zone:'+warning.id)!;
            expect(contains(mark.shape.edge,lock)).toBe(true);
            expect([warning.x,warning.y]).toEqual([lock.x,lock.y]);
          }
          if(escape){
            if(slug==='comb')input.y=lock.y>445?-1:1;
            else input.x=lock.x>p.x?-1:1;
          }
        }
        s.update(1/60,input);
        seen.push(...s.drainEvents());
      }
      expect(lock).toBeDefined();
      expect(seen.some(e=>e.type==='hit'&&e.targetId===p.uid&&e.moveId?.endsWith(follow))).toBe(!escape);
      if(escape){
        expect(again).toBe(slug==='comb');
        expect(p.dead).toBe(false);
      }
    }finally{s.dispose();}
  }
});

it.each(['comb','pendulum'])('%s · 在危险区闪过首拍再吃回击，也不会触发封路',slug=>{
  const s=gate(slug,20,'challenge',true,822);
  try{
    const warning=entry(s)!;
    let dodged=false;
    const seen:CombatEvent[]=[];
    for(let tick=0;tick<200&&!s.player.dead;tick++){
      const input={...EMPTY_INPUT};
      if(!dodged&&warning.delay<.09){
        input.x=-1;input.dodge=true;dodged=true;
      }
      s.update(1/60,input);
      seen.push(...s.drainEvents());
    }
    expect(seen.some(e=>e.moveId==='dodge'&&e.phase==='evade')).toBe(true);
    expect(seen.some(e=>e.type==='hit'&&e.moveId?.endsWith('-blaze-return'))).toBe(true);
    expect(seen.some(e=>e.moveId?.match(/-blaze-(swarm|knell)$/))).toBe(false);
  }finally{s.dispose();}
});

it.each(early)('%s · 破势或变相撤掉未出手的追击，不与原有二阶段解法重叠',slug=>{
  for(const breakGuard of [false,true]){
    const s=gate(slug,20,'challenge',false),b=s.enemies[0];
    try{
      expect(entry(s)).toBeDefined();
      s.hit(b,{attacker:s.player,move:'sword_heavy',dir:1,element:'sword',piercesGuard:true,
        amount:breakGuard?1:b.maxHp,poise:breakGuard?b.maxPoise*4:0});
      const seen:CombatEvent[]=[];
      for(let n=0;n<150;n++){
        s.update(1/60,EMPTY_INPUT);seen.push(...s.drainEvents());
        if(breakGuard&&n>95)break;
        if(seen.some(e=>e.kind==='ritual'&&e.phase==='windup'))break;
      }
      expect(seen.some(e=>blaze(e.moveId)&&e.type==='hit')).toBe(false);
      expect(s.snapshot.zones.some(z=>blaze(z.sourceMove))).toBe(false);
      if(breakGuard)expect(seen.some(e=>e.kind==='boss-collapse')).toBe(true);
      else expect(seen.some(e=>e.kind==='ritual'&&e.phase==='windup')).toBe(true);
    }finally{s.dispose();}
  }
});

it('钟楼铜索和顶肩在同帧触及，保留玩家受击保护，不能在硬直里重复扣血',()=>{
  // From the mid-lane, this charge reaches the player on the same frame
  // as the first swing. The returning rope arrives inside the grab's recoil.
  const s=gate('pendulum',20);
  try{
    expect(entry(s)).toBeDefined();
    let paired=false,cover=0;
    for(let tick=0;tick<167;tick++){
      s.update(1/60,EMPTY_INPUT);
      const frame=s.drainEvents();
      const pulse=frame.some(e=>blaze(e.moveId)&&e.type==='zone'&&e.phase==='pulse');
      if(!pulse)continue;
      const hits=frame.filter(e=>e.type==='hit'&&e.targetId===s.player.uid);
      if(hits.some(e=>e.moveId?.endsWith('-knell')))paired=true;
      if(s.player.invulnerable>0)cover++;
      expect(hits.some(e=>blaze(e.moveId))).toBe(false);
    }
    expect(paired).toBe(true);
    expect(cover).toBe(2);
  }finally{s.dispose();}
});
