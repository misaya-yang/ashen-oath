import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect,it} from 'vitest';
import {PROFESSIONS} from '../../src/data/professions';
import {Campaign} from '../../src/domain/Campaign';
import {prepareTrainingBook} from '../../src/domain/trainingBook';
import {runtime} from '../../src/game/Runtime';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {CombatHotbar} from '../../src/ui/CombatHotbar';
import {JourneyPaths} from '../../src/ui/JourneyPaths';
import {ProfessionBook} from '../../src/ui/ProfessionBook';
import {combatRouteGuide,routeGuideKeys} from '../../src/ui/combatRouteGuide';

// Read the painting that ends up on the actual button (src or background),
// ignoring any variations in the overlaid SVG or in the button text.
function paintings(html:string,attribute:string){
 return [...html.matchAll(new RegExp(attribute+'="([^"]+)"[^>]*>(.*?)</button>','g'))].map(([,id,body])=>{
  const file=body.match(/assets\/(?:skills|muster)\/[\w/-]+\.webp/)?.[0];
  if(!file)throw new Error('招式缺少原画 '+id);
  expect(readFileSync(file).toString('ascii',8,12)).toBe('WEBP');
  return {id,file};
 });
}

it.each(['swordsman','mage','paladin','assassin','guardian','priest','elementalist'] as const)('%s 四种开局的实战十键图案互异，选人和进场后招式一致',path=>{
 const job=path==='swordsman'||path==='mage'?undefined:path;
 const base=path==='swordsman'||path==='mage'?path:PROFESSIONS[path].baseClass;
 for(const entry of ['town','vault','prologue','practice'] as const){
  const training=entry==='practice';
  const c=entry==='vault'?Campaign.newVaultGame(base,'standard',null,job)!:
   entry==='prologue'?Campaign.newPrologueGame(base,'standard',null,job):Campaign.newGame(base,'standard',null);
  if(job&&!c.state.profession)c.switchProfession(job);
  if(training)prepareTrainingBook(c.currentBook(),base);
  const previous=runtime.combat;
  const sim=runtime.combat=new CombatSystem({player:c.getLoadout(training),difficulty:'standard',
    enemies:[],width:1280,spawn:{x:300,y:450}});
  try{
   const scene=training?'Training':entry==='town'?'Town':'Dungeon';
   const view={...runtime.getSnapshot(),scene,campaign:c.state,combat:sim.snapshot};
   const hotbar=renderToStaticMarkup(createElement(CombatHotbar,{view,touch:training}));
   const shown=paintings(hotbar,'data-combat-skill');
   const expectedCount=entry==='prologue'?3:entry==='town'?5:10;
   expect(shown).toHaveLength(expectedCount);
   expect(new Set(shown.map(s=>s.file)).size,entry).toBe(expectedCount);
   // Practice opens on the swordsman. Its other professions require pointer preview.
   if(!training||path==='swordsman'){
    const preview=renderToStaticMarkup(createElement(JourneyPaths,{
     entry,selected:path,native:false,practice:training,first:null,onSelect:()=>{},
    }));
    const roster=paintings(preview,'data-muster-art');
    expect(roster).toHaveLength(10);
    expect(new Set(roster.map(s=>s.file)).size,entry).toBe(10);
    // Progressive chapter unlock: prologue exposes 3 core arts (U/I/O),
    // Act 1 town exposes 5 core arts (U/I/O/P/G), and Vault/Practice/Act 2+ expose all 10.
    const expected=entry==='prologue'?roster.slice(1,4):entry==='town'?roster.slice(1,6):training?[...roster.slice(1,6),roster[0],...roster.slice(6)]:roster;
    expect(shown).toEqual(expected);
    if(path==='elementalist'&&entry==='vault'){
     expect(preview).toContain('极寒冲浪步</b><small>踏冰');
     expect(preview).not.toContain('三相共鸣</b><small>聚敌');
    }
   }
  }finally{runtime.combat=previous;sim.dispose();}
 }
});

it('传雷固定到 Y 后再换键，招式书和连招讲解一起显示新按键',()=>{
 const previous=runtime.campaign,oldInput=runtime.input;
 const input=runtime.input=new InputController(new EventTarget() as Window);
 try{
  const c=runtime.campaign=Campaign.newVaultGame('mage','standard',null,'elementalist')!;
  expect(c.pinNumber('elementalist_thunder',3)).toBe(true);
  expect(input.setKeyboard('slot9','KeyF',false)).toBe(true);
  const manual=renderToStaticMarkup(createElement(ProfessionBook,{id:'elementalist'}));
  expect(manual.match(/data-art="elementalist_thunder".*?<\/button>/)?.[0]).toContain('>F</kbd>');
  const keys=routeGuideKeys(combatRouteGuide.elementalist,c.getLoadout(),input);
  expect(keys.map(s=>s.key)).toEqual(['I','F']);
 }finally{runtime.input=oldInput;runtime.campaign=previous;input.dispose();}
});
