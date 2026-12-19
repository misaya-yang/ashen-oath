import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {crewPosition} from '../../src/domain/homecoming';
import {returnees} from '../../src/data/returnees';
import {returneePosts,stallDisplay} from '../../src/game/scenes/returneeStalls';

it.each(returnees)('$name can be approached from both sides without blocking any existing desk',person=>{
 const c=Campaign.newGame('swordsman','standard',null),s=c.state;
 s.town=person.town;
 const town=c.currentTown();
 for(const guest of returnees)s.clears[guest.deep]=1;
 const posts=returneePosts(s),here=posts.find(post=>post.person===person)!;
 const fixtures=[town.board,town.innSpot,town.gateSpot,crewPosition,...Object.values(town.peoplePositions),
  ...posts.filter(p=>p!==here)];
 if(s.town==='sanctuary')fixtures.push({x:town.peoplePositions.keeper.x-66,y:town.peoplePositions.keeper.y+2});
 for(const other of fixtures){
  c.setTownPosition(other.x,other.y);
  expect(c.meetReturnee(person.id)).toBe(false);
 }
 for(const direction of [-1,1]){
  c.setTownPosition(here.x+direction*42,here.y);
  const distance=(p:{x:number;y:number})=>Math.hypot(p.x-s.townPosition.x,(p.y-s.townPosition.y)*1.32);
  expect(distance(here)).toBeLessThan(50);
  expect(distance(here)).toBeLessThan(Math.min(...fixtures.map(distance)));
 }
 expect(c.meetReturnee(person.id)).toBe(true);
});

it.each(returnees)('$name arrives once, answers the job, then keeps working after hand-in',person=>{
 const c=Campaign.newGame('mage','standard',null),s=c.state;
 s.town=person.town;
 expect(returneePosts(s)).toHaveLength(0);
 s.clears[person.deep]=1;
 const [post]=returneePosts(s);
 c.setTownPosition(post.x,post.y);
 expect(s.townPosition).toEqual({x:post.x,y:post.y});
 const waiting=stallDisplay(s,post);
 expect(c.meetReturnee(person.id)).toBe(true);
 const sent=stallDisplay(s,post);
 s.clears[person.dungeon]=1;
 const ready=stallDisplay(s,post);
 expect(c.meetReturnee(person.id)).toBe(true);
 const rebuilt=returneePosts(s);
 expect(rebuilt).toHaveLength(1);
 const done=stallDisplay(s,rebuilt[0]);
 expect([waiting.lamps,sent.lamps,ready.lamps]).toEqual([0,1,2]);
 expect(new Set([waiting.line,sent.line,ready.line,done.line]).size).toBe(4);
 expect(ready.work).toBe(false);
 expect(done.work).toBe(true);
 expect(done.badge).toBe('');
 expect(c.meetReturnee(person.id)).toBe(false);
});
