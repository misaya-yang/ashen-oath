/** M8: isolate a shipped move without changing its aim, timing, response, hitboxes or damage.
 * This is a controlled simulation, not a claim the old V2 world follows its original tape. */
import {Campaign} from '../../../src/domain/Campaign';
import {CombatSystem} from '../../../src/game/combat/CombatSystem';
import {content} from '../../../src/data/content';
import {EMPTY_INPUT,type CombatEvent,type InputFrame} from '../../../src/shared/types';
export function isolatedChief(id:string, move:string,range=174,hp=.8){
 const original=content.enemies[id],g=original.graph;
 const selected=g?.moves.filter(m=>m.id===move);
 const native=original.moves.filter(m=>m.id===move);
 if(!selected?.length&&!native.length)throw Error(id+' has no authored '+move);
 const player=Campaign.newGame('swordsman','standard',null).getLoadout();
 player.stats.maxHp=2000;
 const sim=new CombatSystem({player,width:1600,difficulty:'standard',seed:19,spawn:{x:700-range,y:445},enemies:[{
   definition:{...original,speed:0,...(g?{graph:{...g,moves:selected!}}:{moves:native})},id:'chief/chief',x:700,y:445,pack:0,authoredMoves:true}]});
 const boss=sim.enemies[0];boss.hp=boss.maxHp*hp;sim.drainEvents();
 const tape:{tick:number,e:CombatEvent}[]=[],frames:{phase?:string;id?:string;hp:number;x:number;y:number}[]=[];
 let tick=0;
 const step=(input:Partial<InputFrame>={})=>{sim.update(1/60,{...EMPTY_INPUT,...input}); const es=sim.drainEvents();for(const e of es)tape.push({tick,e});
 frames.push({phase:boss.action?.phase,id:boss.action?.id,hp:sim.player.hp,x:sim.player.x,y:sim.player.y});tick++;return es;};
 const until=(want:()=>boolean,cap=1200)=>{for(let n=0;n<cap&&!want();n++)step();if(!want())throw Error('unreached '+id+'/'+move+' '+JSON.stringify(tape.filter(x=>x.e.phase==='windup').slice(0,5)));};
 return {sim,boss,step,until,frames,tape,get tick(){return tick;}};
}
