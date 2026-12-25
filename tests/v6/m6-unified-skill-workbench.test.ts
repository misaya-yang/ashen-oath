/** Component-level controls -> production Campaign save -> independent reload. Browser evidence is separate. */
import {afterEach,expect,it,vi} from 'vitest';
import type {ReactElement} from 'react';
import {content} from '../../src/data/content';
import {PROFESSIONS,MANUAL_REWARD_LABEL} from '../../src/data/professions';
import {lessonsFor} from '../../src/data/learnable';
import {SAVE_KEY} from '../../src/save/storage';
import {Campaign} from '../../src/domain/Campaign';
import {runtime} from '../../src/game/Runtime';
import {Skills} from '../../src/ui/Skills';
import {Manual} from '../../src/ui/Manual';
import {SkillPages} from '../../src/ui/SkillPages';
import {QuickBarGuide,QuickBarDetail} from '../../src/ui/QuickBarGuide';
import {AwakeningPage} from '../../src/ui/AwakeningPage';
import {BloodMoon} from '../../src/ui/BloodMoon';
import type {CombatSnapshot} from '../../src/shared/types';
import {quickControls,quickSlots} from '../../src/ui/quickSlots';

const state=vi.hoisted(()=>({owner:'',idx:0,h:new Map<string,unknown>()}));
vi.mock('react',async load=>({...await load<typeof import('react')>(),useEffect:()=>{},useRef:<T>(current:T)=>({current}),
 useState:<T>(initial:T|(()=>T))=>{const key=state.owner+':'+state.idx++;
  if(!state.h.has(key))state.h.set(key,typeof initial==='function'?(initial as ()=>T)():initial);
  return [state.h.get(key),(next:T)=>state.h.set(key,next)];
 }}));
type Props={children?:unknown;onClick?:(e:{preventDefault:()=>void})=>void;disabled?:boolean;'aria-label'?:string;[name:string]:unknown};
interface Node{tag:string;p:Props;t:string}
const text=(x:unknown):string=>Array.isArray(x)?x.map(text).join(''):typeof x==='number'||typeof x==='string'?String(x):
 x&&typeof x==='object'&&'props' in x?text((x as ReactElement<Props>).props.children):'';
const mounted:Function[]=[Manual,SkillPages,QuickBarGuide,QuickBarDetail,AwakeningPage];
function screen(){
 const els:Node[]=[];state.owner='Skills';state.idx=0;
 function visit(x:unknown){
  if(Array.isArray(x)){x.forEach(visit);return;}
  if(!x||typeof x!=='object'||!('type' in x))return;
  const e=x as ReactElement<Props>,tag=e.type;
  if(typeof tag==='function'){
   if(mounted.includes(tag)){state.owner=tag.name+':'+(e.key??'');state.idx=0;visit((tag as (p:Props)=>unknown)(e.props));}
  }else{if(typeof tag==='string')els.push({tag,p:e.props,t:text(e.props.children)});visit(e.props.children);}
 }
 visit(Skills());return els;
}
const find=(key:string,value:unknown,arr=screen())=>{const node=arr.find(n=>n.p[key]===value);expect(node,'control '+key+'='+value).toBeDefined();return node!;};
function click(node:Node){expect(node.p.disabled).not.toBe(true);expect(node.p.onClick).toBeTypeOf('function');node.p.onClick!({preventDefault(){}});}
const paths=['swordsman','mage','paladin','assassin','guardian','priest','elementalist'] as const;
type Path=typeof paths[number];
function open(path:Path){
 const bytes=new Map<string,string>(),storage={getItem:(k:string)=>bytes.get(k)??null,setItem:(k:string,v:string)=>{bytes.set(k,v);}};
 const legacy=path==='mage'||path==='swordsman',base=legacy?path:PROFESSIONS[path].baseClass;
 const c=runtime.campaign=Campaign.newGame(base,'standard',storage);
 if(!legacy)expect(c.switchProfession(path)).toBe(true);
 c.state.level=25;c.currentBook().points=45;expect(c.save()).toBe(true);runtime.training=false;
 state.h.clear();return {c,storage,raw:()=>bytes.get(SAVE_KEY)};
}
const old=runtime.campaign,oldInput=runtime.input;
afterEach(()=>{if(runtime.input!==oldInput)runtime.input?.dispose();runtime.input=oldInput;runtime.campaign=old;runtime.training=false;state.h.clear();});

it.each(paths)('%s shares one identity → 4+1 → 2 rail; reading, paging and collapsing do not write any save bytes',path=>{
 const {c,raw}=open(path),before=raw(),nodes=screen();
 expect(nodes.filter(n=>n.p['data-primary-slot']!==undefined).map(n=>n.p['data-primary-slot'])).toEqual([0,1,2,3]);
 expect(nodes.filter(n=>n.p['data-awakening-slot'])).toHaveLength(1);
 expect(nodes.filter(n=>n.p['data-secondary-slot']!==undefined).map(n=>n.p['data-secondary-slot'])).toEqual([0,1]);
 const core=find('aria-label','核心职业特性',nodes),loop=find('aria-label','连招循环',nodes);
 expect(core.t).toContain('职业特性');expect(loop.t.length).toBeGreaterThan(4);
 expect(nodes.indexOf(core)).toBeLessThan(nodes.indexOf(find('data-primary-slot',0,nodes)));
 expect(nodes.indexOf(find('data-primary-slot',3,nodes))).toBeLessThan(nodes.indexOf(find('data-secondary-slot',0,nodes)));
 click(find('data-secondary-slot',1));expect(find('data-quick-index',1).p['aria-pressed']).toBe(true);
 for(const i of [2,3,4]){const btn=find('data-quick-index',i);expect(btn.t).toContain(quickSlots(c.getLoadout())[i]?.name??'空槽');click(btn);}
 expect(quickControls).toEqual([5,6,7,9,8]);
 click(find('data-awakening-slot',true));expect(screen().filter(n=>n.p['data-tier']===1||n.p['data-tier']===2)).toHaveLength(2);
 click(find('data-lessons',true));expect(screen().some(n=>n.p['data-skill']===lessonsFor(path)[0].id)).toBe(true);
 expect(raw()).toBe(before);
});
it.each(['swordsman','mage'] as const)('%s preserves each of the 24 native actives in exactly one authored shelf; keyboard and tab access keep their IDs',path=>{
 const {raw}=open(path),before=raw(),nodes=screen();
 const groups=nodes.filter(n=>n.p['data-heritage-school']!==undefined),acts=nodes.filter(n=>typeof n.p['data-skill']==='string').map(n=>n.p['data-skill']).sort();
 const expected=Object.values(content.skills).filter(s=>s.kind==='active'&&s.classId===path).map(s=>s.id).sort();
 expect(groups).toHaveLength(3);expect(groups.filter(n=>n.p.open)).toHaveLength(1);expect(acts).toHaveLength(24);expect(acts).toEqual(expected);
 for(let i=0;i<3;i++){const current=screen().filter(n=>n.tag==='summary')[i];if(!screen().filter(n=>n.p['data-heritage-school']!==undefined)[i].p.open)click(current);
  expect(screen().filter(n=>n.p['data-heritage-school']!==undefined&&n.p.open).map(n=>n.p['data-heritage-school'])).toEqual([i]);}
 expect(raw()).toBe(before);
});
it.each(paths)('%s buttons swap two actual main slots, preserve awakening and persist a three-folio roundtrip',path=>{
 const {c,storage}=open(path),before=c.getLoadout().equipped.slice(),sibling=path==='swordsman'||path==='mage'?null:JSON.stringify(c.currentBook().equipped);
 const [first,second]=before;expect(first&&second).toBeTruthy();
 click(find('data-build-save',0));click(find('data-primary-slot',0));click(screen().find(n=>n.p['data-equip-skill']===first&&n.p['data-slot']===1)!);
 const swapped=[second,first,...before.slice(2)];expect(c.getLoadout().equipped).toEqual(swapped);
 expect(Campaign.load(storage)!.getLoadout().equipped).toEqual(swapped);
 if(sibling)expect(JSON.stringify(c.currentBook().equipped)).toBe(sibling);
 click(find('data-build-load',0));expect(Campaign.load(storage)!.getLoadout().equipped).toEqual(before);
});
it('respects the direction switch on both shared curriculum and the Blood Moon HUD; a free finisher promises no refund',()=>{
 const {c}=open('guardian');click(find('data-primary-slot',0));expect(screen().some(n=>n.t.includes(MANUAL_REWARD_LABEL))).toBe(true);
 const combat={bloodMoon:{remaining:4,finisherReady:true}} as CombatSnapshot;
 let hud=text(BloodMoon({combat,keyLabel:'G',manualKeys:['W','S','J']}));
 expect(hud).toContain('+8%');expect(hud).not.toMatch(/消耗|冷却/);
 c.state.settings.directionCommands=false;expect(screen().some(n=>n.t.includes(MANUAL_REWARD_LABEL))).toBe(false);
 hud=text(BloodMoon({combat,keyLabel:'G',manualKeys:['W','S','J']}));expect(hud).toContain('G');expect(hud).not.toContain('手搓');
});
