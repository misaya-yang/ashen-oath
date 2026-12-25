import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {herlGraph} from '../../src/data/herlMoves';
import {Campaign} from '../../src/domain/Campaign';
import {runtime} from '../../src/game/Runtime';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {HUD} from '../../src/ui/HUD';

it('shows a growing cast and guard key on a live charge, then removes both on release',()=>{
 const campaign=Campaign.create('swordsman','standard',null);
 const definition={...content.bosses.rootwarden,speed:0,
  graph:{...herlGraph,moves:herlGraph.moves.filter(m=>m.id==='armor_charge')}};
 const sim=new CombatSystem({player:campaign.getLoadout(),width:1420,difficulty:'standard',seed:19,spawn:{x:155,y:445},
  enemies:[{id:'chief/chief',x:340,y:445,pack:0,chief:true,definition}]});
 const input=new InputController(new EventTarget() as Window);
 const cue=()=>renderToStaticMarkup(createElement(HUD,{view:{...runtime.getSnapshot(),screen:'play',scene:'Dungeon',
  focused:true,training:false,campaign:campaign.state,combat:sim.snapshot}})).match(/<small class="boss-callout".*?<\/small>/)?.[0]??'';
 const samples:number[]=[];
 try{
  for(let i=0;i<210;i++){
   sim.update(1/60,input.sample());
   const action=sim.snapshot.enemies[0]?.action;
   if(action?.phase==='startup'&&i%6===0){
    const html=cue();
    expect(html).toContain('K 招架');
    const fraction=Number(html.match(/cast-advance[^>]*scaleX\(([\d.]+)\)/)?.[1]);
    expect(fraction).toBeGreaterThan(samples.at(-1)??-1);
    expect(fraction).toBeLessThanOrEqual(1);
    samples.push(fraction);
   }
   if(action?.phase==='active'){
    expect(cue()).not.toContain('cast-advance');
    expect(cue()).not.toContain('K 招架');
    break;
   }
  }
  expect(samples.length).toBeGreaterThan(3);
  expect(sim.snapshot.enemies[0]?.action?.phase).toBe('active');
 }finally{input.dispose();sim.dispose();}
});
