import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {it,expect,vi} from 'vitest';
import {InputController} from '../../src/game/combat/bindings';
import {PROFESSION_PASSIVES,advancedSkillsFor} from '../../src/data/advancedArts';
import {lessonsFor} from '../../src/data/learnable';
import {freeTechnique} from '../../src/data/freeTechniques';
import {signatureArt} from '../../src/data/signatureArts';
import {content} from '../../src/data/content';
import {PROFESSIONS} from '../../src/data/professions';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';

const jobs=['swordsman','mage','paladin','assassin','guardian','priest','elementalist'] as const;
const webp=/data:image\/webp;base64,([A-Za-z0-9+/=]+)/g;
function images(html:string){
 return Array.from(html.replace(/<link [^>]*>/g,'').matchAll(webp),m=>Buffer.from(m[1],'base64'));
}
it.each(jobs)('%s 的冷开、十键、三十三招与触控头像在独立载入后无需额外图像请求',async job=>{
 // A previous hero must not mask a missing illustration on this one.
 vi.resetModules();
 const {prepareBattlePaint}=await import('../../src/ui/battlePaint');
 const {Icon}=await import('../../src/ui/components');
 const {CombatHotbar}=await import('../../src/ui/CombatHotbar');
 const {PortraitBattle}=await import('../../src/ui/PortraitBattle');
 const {runtime}=await import('../../src/game/Runtime');
 const primary=job==='swordsman'||job==='mage';
 const known=primary?undefined:job;
 const base=primary?job:PROFESSIONS[job].baseClass;
 const c=Campaign.newVaultGame(base,'standard',null,known)!;
 c.state.level=30;c.currentBook().points=40;
 c.state.inventory['ember_vial']=2;
 const reserve=lessonsFor(job).at(0)!;
 expect(known?c.learnProfessionSkill(reserve.id):c.learn(reserve.id)).toBe(true);
 expect(c.bindExtraSkill(reserve.id,0)).toBe(true);
 const sim=new CombatSystem({player:c.getLoadout(),difficulty:'standard',
   enemies:[],width:1280,spawn:{x:300,y:450}});
 const prior=runtime.combat,oldInput=runtime.input;
 runtime.combat=sim;
 const input=runtime.input=new InputController(new EventTarget() as Window);
 try{
  const view={...runtime.getSnapshot(),campaign:c.state,scene:'Dungeon',combat:sim.snapshot};
  const raw=renderToStaticMarkup(createElement(CombatHotbar,{view}));
  const art=[...raw.replace(/<link [^>]*>/g,'').matchAll(/assets\/muster\/art-([\w-]+)\.webp/g)].map(m=>readFileSync(m[0]));
  expect(art.length).toBe(10);
  await prepareBattlePaint(job);
  const bar=renderToStaticMarkup(createElement(CombatHotbar,{view}));
  const painted=images(bar);
  for(const original of art)expect(painted.some(b=>b.equals(original))).toBe(true);
  expect(bar).not.toContain('assets/muster/art-');
  const flask=readFileSync('assets/icon-flask.webp');
  expect(painted.filter(b=>b.equals(flask))).toHaveLength(2);
  expect(input.selectPage(1)).toBe(true);
  const page=renderToStaticMarkup(createElement(CombatHotbar,{view,touch:true}));
  expect(page).toContain('data-combat-skill="'+reserve.id+'"');
  expect(page).not.toContain('assets/muster/art-');
  const drawer=renderToStaticMarkup(createElement(CombatHotbar,{view,touch:true,drawer:true}));
  expect(drawer).toContain('data-combat-slot="8"');
  expect(drawer).not.toContain('assets/muster/art-');
  const portrait=renderToStaticMarkup(createElement(PortraitBattle,{s:c.state,p:sim.player,place:'炉纹',task:'',action:null,combo:0,brief:true}));
  expect(images(portrait)[0].equals(readFileSync('assets/muster/face-'+job+'.webp'))).toBe(true);

  const basics=known?[...PROFESSIONS[known].skills,...PROFESSION_PASSIVES[known]]:Object.values(content.skills).filter(m=>m.classId===base);
  for(const move of [...basics,...lessonsFor(job),...advancedSkillsFor(job),signatureArt(job),freeTechnique(job)]){
    const html=renderToStaticMarkup(createElement(Icon,{id:move.icon??move.id,move:move.id}));
    const bytes=images(html);
    expect(bytes.length,move.id).toBe(1);
    expect(bytes[0].subarray(8,12).toString(),move.id).toBe('WEBP');
  }
 }finally{runtime.combat=prior;runtime.input=oldInput;input.dispose();sim.dispose();}
});
