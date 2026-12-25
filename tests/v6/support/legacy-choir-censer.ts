import {Campaign} from '../../../src/domain/Campaign';
import {CombatSystem} from '../../../src/game/combat/CombatSystem';
import {content} from '../../../src/data/content';
import {EMPTY_INPUT,type CombatEvent} from '../../../src/shared/types';
/** A controlled lane; use the live combat kill, death velocity, front & depth
 * contact and AI interruption. The director/FX and moving corpse are not mocked. */
export function choirCenserContact(depth=0,gap=52,move='ground_3',delay=12){
 const guard='choir/mob2',priest='choir/mob1',pg=content.enemies.bellpilgrim,pc=content.enemies.censer;
 const s=new CombatSystem({player:Campaign.newGame('swordsman','standard',null).getLoadout(),width:1340,seed:11,difficulty:'standard',spawn:{x:520,y:445},enemies:[
 {id:guard,x:745,y:445,pack:0,definition:{...pg,speed:0,moves:pg.moves.filter(x=>x.id==='bellpilgrim-1')},authoredMoves:true},
 {id:priest,x:1115,y:490,pack:0,definition:{...pc,speed:0,moves:[]}}]});
 const g=s.enemies[0],c=s.enemies[1],journal:(CombatEvent&{tick:number})[]=[],states:{tick:number;action?:string;stagger:number;hp:number;opening:number;poise:number;dead:boolean;front:number;previous:number;lane:number}[]=[];
 let wind=-1,killed=-1,relay=-1;
 try{for(let tick=0;tick<255;tick++){
  if(wind>=0&&tick===wind+delay){
   c.x=g.x+g.dir*gap;c.y=g.y+depth;
   s.hit(c,{attacker:s.player,move,amount:999,poise:15,knock:450,dir:-g.dir as -1|1,element:'sword'});
  }
  const punish=relay>=0&&tick===relay+4;
  if(punish){s.player.x=g.x+g.dir*60;s.player.y=g.y;s.player.dir=-g.dir as -1|1;}
  s.update(1/60,{...EMPTY_INPUT,light:punish,lightPressed:punish});const es=s.drainEvents();
  for(const e of es){journal.push({...e,tick});if(wind<0&&e.actorId===guard&&e.phase==='windup'&&e.moveId==='bellpilgrim-1')wind=tick;
   if(e.type==='kill'&&e.targetId===priest)killed=tick;if(e.kind==='fallen-censer'&&e.phase==='shield-open')relay=tick;}
  states.push({tick,action:g.action?.id,stagger:g.stagger,hp:g.hp,opening:g.statuses.opening||0,poise:g.poise,dead:c.dead,front:(c.x-g.x)*g.dir,previous:(c.previous.x-g.x)*g.dir,lane:Math.abs(c.y-g.y)});
  if(wind>=0&&tick>wind+105)break;
 }
 return{journal,states,wind,killed,relay,guard,priest};
 }finally{s.dispose();}
}
