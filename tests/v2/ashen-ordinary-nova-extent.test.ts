import {describe,expect,it,vi} from 'vitest';
import {content} from '../../src/data/content';
import {CombatEffects} from '../../src/game/vfx/CombatEffects';
import {GROUND_DEPTH_SCALE,ENEMY_NOVA_HALF_BAND} from '../../src/game/combat/groundGeometry';
import type {ZoneViewState} from '../../src/shared/types';

vi.mock('phaser',()=>({default:{}}));
vi.mock('../../src/game/animation/ActorView',()=>({actorHand:()=>null}));

function zone(id:number,owner:string,kind:string,radius=131,progress=0):ZoneViewState{
  return {id,owner,team:'enemy',kind,element:'physical',x:517,y:477,radius,width:2*radius,depth:radius*.61,
    dir:-1,life:1,duration:1,delay:kind.startsWith('tell')?.4:0,progress,active:!kind.startsWith('tell'),color:'#92d1ce'};
}
function draw(z:ZoneViewState,live:ZoneViewState[]=[z],casters:Array<{uid:string;definitionId:string}>=[]){
  const strokes:number[][]=[],fills:number[][]=[];
  const graphics={lineBetween(){return this;},fillStyle(){return this;},lineStyle(){return this;},
    strokeEllipse(...v:number[]){strokes.push(v);return this;},
    fillEllipse(...v:number[]){fills.push(v);return this;}};
  const pass=Object.assign(Object.create(CombatEffects.prototype),{warning:graphics,latest:{zones:live,enemies:casters}}) as {warningZone:(z:ZoneViewState)=>void};
  pass.warningZone(z);return {strokes,fills};
}

describe('扩张环的预警是最后会扫到的真实外沿，不是模型半径的小圆',()=>{
  const r=content.enemies.drownedglider.moves.find(m=>m.id==='drownedglider-1')!.radius!;
  
  it.each([0,1/33,.25,31/33,1])('在每一可画的扩张拍 %d 只画真实半带',t=>{
    const live=zone(3,'float','ring',r,t),v=draw(live).strokes;
    expect(v[0].slice(0,2)).toEqual([live.x,live.y]);
    expect(v[0][2]/2).toBeCloseTo(r*t+ENEMY_NOVA_HALF_BAND,9);
    expect(v[0][3]/2).toBeCloseTo((r*t+ENEMY_NOVA_HALF_BAND)/GROUND_DEPTH_SCALE,9);
    if(r*t<=ENEMY_NOVA_HALF_BAND)expect(v).toHaveLength(1);
    else{
      expect(v).toHaveLength(2);
      expect(v[1][2]/2).toBeCloseTo(r*t-ENEMY_NOVA_HALF_BAND,9);
      expect(v[1][3]/2).toBeCloseTo((r*t-ENEMY_NOVA_HALF_BAND)/GROUND_DEPTH_SCALE,9);
    }
  });
  
  
});
