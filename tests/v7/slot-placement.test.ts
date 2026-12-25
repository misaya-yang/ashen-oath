import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {lessonsFor} from '../../src/data/learnable';
import {runtime} from '../../src/game/Runtime';
import {Skills} from '../../src/ui/Skills';

it.each(['swordsman','mage','assassin','priest','guardian','paladin','elementalist'] as const)(
 '%s can put a newly learned minor art on a permanent slot and then move it into the main row',path=>{
  const original=runtime.campaign;
  const c=runtime.campaign=Campaign.newGame(path==='mage'?'mage':'swordsman','standard',null);
  const job=path!=='mage'&&path!=='swordsman';
  if(job)c.switchProfession(path);
  c.state.level=25;
  c.currentBook().points=42;
  const lesson=lessonsFor(path)[0];
  const show=()=>renderToStaticMarkup(createElement(Skills));
  runtime.openPanel('skills',lesson.id);
  try{
   expect(show()).not.toContain('data-pin-selected');
   expect(job?c.learnProfessionSkill(lesson.id):c.learn(lesson.id)).toBe(true);
   const before=JSON.stringify(c.state);
   const learnt=show();
   expect(learnt.match(/data-pin-selected=/g)).toHaveLength(4);
   expect(JSON.stringify(c.state)).toBe(before);
   expect(c.pinNumber(lesson.id,2)).toBe(true);
   expect(show()).toContain('常驻 3');
   expect(job?c.bindProfessionSkill(lesson.id,1):c.equipSkill(lesson.id,1)).toBe(true);
   expect(show()).toContain('已装 I');
   expect(show()).not.toContain('data-pin-selected');
   expect(c.getLoadout().numberPins??[]).not.toContain(lesson.id);
  }finally{runtime.closePanel();runtime.campaign=original;}
 });
