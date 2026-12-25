import {describe,expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {currentLoadout} from '../../src/domain/progression';
import {content} from '../../src/data/content';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {Effects} from '../../src/game/combat/Effects';
import {actorBase,type Arena} from '../../src/game/combat/model';
import {CombatEffects} from '../../src/game/vfx/CombatEffects';
import {EMPTY_INPUT,type CombatSnapshot} from '../../src/shared/types';

vi.mock('phaser',()=>({default:{}}));
vi.mock('../../src/game/animation/ActorView',()=>({actorHand:()=>null}));

const DT=1/60,move=content.enemies.drownedglider.moves.find(m=>m.id==='drownedglider-1')!;
function paint(s:CombatSnapshot){
  const ink:number[][]=[];
  const trace={strokeEllipse(...v:number[]){ink.push(v);return this;},lineBetween(){return this;},lineStyle(){return this;},
    fillStyle(){return this;},clear(){return this;}};
  const view=Object.assign(Object.create(CombatEffects.prototype),{
    ground:trace,ink:trace,trail:trace,warning:trace,shots:new Map(),fields:new Map(),arcs:[],stamps:[],trapBursts:[],dashContacts:[],free:[],
    settings:{effects:false,reducedFlash:true,reducedShake:true,muted:true},emit:{preUpdate(){}}
  }) as {sync(s:CombatSnapshot,t:number):void;fields:Map<number,unknown>};
  view.sync(s,DT);
  expect(view.fields.size).toBe(0);
  return ink;
}

function encounter(distance:number,maxHp?:number){
  const p=currentLoadout(Campaign.newGame('mage','standard',null).state,true);
  if(maxHp!==undefined)p.stats={...p.stats,maxHp}; // controlled base-stat fixture, independent of the saved-route replay
  return new CombatSystem({player:p,difficulty:'standard',width:1280,seed:23,spawn:{x:345+distance,y:445},enemies:[
    {id:'glider',definition:{...content.enemies.drownedglider,speed:0,moves:[move]},x:345,y:445,pack:0}
  ]});
}

describe('敌方扩张环末拍是一张真取样，不是又一个危险区',()=>{
  
  it('同一拍阵亡时不会把末样本留在持续不动的死者镜头上',()=>{
    const game=encounter(160.979,1);
    try{
      for(let i=0;i<220&&!game.snapshot.player.dead;i++){game.update(DT,EMPTY_INPUT);game.drainEvents();}
      expect(game.snapshot.player.dead).toBe(true);
      expect(game.snapshot.zones.some(z=>z.kind==='ring')).toBe(false);
      expect(game.snapshot.terminalEnemyRings).toBeUndefined();
      game.update(.17,EMPTY_INPUT);
      expect(game.snapshot.terminalEnemyRings).toBeUndefined();
    }finally{game.dispose();}
  });
  it('取消、友方环和仪式按原常规消失，不提供额外落地图或新事件',()=>{
    const p=actorBase('player',176,445),f=actorBase('hostile',500,445);p.team='player';
    const emit=vi.fn(),a={player:p,enemies:[f],width:1280,emit,hit:()=>false} as Arena;
    const fx=new Effects(a),done=vi.fn(),early=vi.fn();let canceled=false;
    const common={x:500,y:445,radius:131,depth:79,element:'physical',dir:-1 as const,delay:0,duration:.05,count:0,move:'fixture'};
    fx.zone({...common,owner:f,kind:'ring',every:done});
    fx.zone({...common,owner:f,kind:'ring',cancel:()=>canceled,every:early});
    fx.zone({...common,owner:f,kind:'ritual-ring'});
    fx.zone({...common,owner:p,kind:'ring'});
    fx.update(DT);canceled=true;fx.update(DT);fx.update(DT);
    expect(done).toHaveBeenCalledTimes(3);expect(done.mock.lastCall?.[1]).toBeCloseTo(1);
    expect(early).toHaveBeenCalledTimes(1);
    expect(fx.zones).toHaveLength(0);expect(fx.terminalEnemyRings).toHaveLength(1);
    expect(emit).toHaveBeenCalledTimes(4); // only original mark events
    fx.clear();expect(fx.terminalEnemyRings).toBeUndefined();
  });
});
