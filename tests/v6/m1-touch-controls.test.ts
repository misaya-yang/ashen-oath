import {expect,it} from 'vitest';
import {stickAxes,stickKeys} from '../../src/ui/TouchJoystick';
import {InputController} from '../../src/game/combat/bindings';
import {portraitPan} from '../../src/game/rendering/portraitFraming';

it('diagonal stick motion, a second-finger attack and releasing the stick do not clear the attack',()=>{
 const input=new InputController(new EventTarget() as Window);let active=new Set<typeof stickKeys[number]>();
 const drag=(x:number,y:number)=>{const next=stickAxes(x,y,active);
  for(const key of active)if(!next.has(key))input.setKey(key,false);
  for(const key of next)if(!active.has(key))input.setKey(key,true);
  active=next;
 };
 try{
  drag(.09,-.07);expect(input.sample()).toMatchObject({x:0,y:0});
  drag(.76,-.62);input.setKey('TouchLight',true);
  const attack=input.sample();expect(attack).toMatchObject({x:1,y:-1,light:true});
  // Light records the horizontal attack facing; the movement axes remain independent.
  expect(attack.events?.filter(e=>e.kind==='light')).toHaveLength(1);
  drag(.61,.19);expect(input.sample()).toMatchObject({x:1,y:0,light:true});
  drag(0,0);expect(input.sample()).toMatchObject({x:0,y:0,light:true});
  input.cancelPointerKey('TouchLight');expect(input.sample()).toMatchObject({x:0,y:0,light:false});
 }finally{input.dispose();}
});

it('portrait framing holds the hero and close threats in the visible aperture at both edges of a room',()=>{
 const visible=390/(844*.48*16/9);
 for(const h of [0,.05,.18,.35,.5,.66,.8,.95,1])for(const offset of [-.20,.12,.40,-.50]){
  const target=Math.max(0,Math.min(1,h+offset)),pan=portraitPan(h,target,offset>0?1:-1,visible);
  const left=(1-visible)*pan,r=(h-left)/visible;
  expect(pan).toBeGreaterThanOrEqual(0);expect(pan).toBeLessThanOrEqual(1);
  expect(r).toBeGreaterThanOrEqual(-.000001);expect(r).toBeLessThanOrEqual(1.000001);
  if(Math.abs(h-target)<visible*.55){expect(target).toBeGreaterThanOrEqual(left-.000001);expect(target).toBeLessThanOrEqual(left+visible+.000001);}
 }
 expect(portraitPan(.5,undefined,-1,visible)).toBeLessThan(portraitPan(.5,undefined,1,visible));
});
