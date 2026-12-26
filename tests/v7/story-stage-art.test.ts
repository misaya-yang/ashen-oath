import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {afterEach,expect,it,vi} from 'vitest';
import sanctuary from '../../assets/bg-sanctuary-hd.webp?url';
import {freshState} from '../../src/domain/progression';
import {riverScene} from '../../src/data/riverScript';
import type {StoryScene} from '../../src/data/v7NarrativeCore';
import {StoryStage} from '../../src/ui/StoryStage';
import {warmNextSpeaker,warmStory} from '../../src/ui/storyArt';

afterEach(()=>vi.unstubAllGlobals());

const state=freshState('swordsman');
state.profession='guardian';
const scene=riverScene(state,0)!;
const decision=scene.beats.findIndex(beat=>beat.choices?.length);

function stage(data:StoryScene,step:number){
 const noop=()=>{};
 return renderToStaticMarkup(createElement(StoryStage,{scene:data,step,playerPath:'guardian',onAdvance:noop,onChoose:noop,onSkip:noop,onLater:noop}));
}

it('primes the first frame only, reuses it on mount and decodes the next speaker before the next beat',()=>{
 const decoded:string[]=[];
 vi.stubGlobal('Image',class {
  src='';
  async decode(){decoded.push(this.src);}
 });
 warmStory(scene,'guardian');
 warmStory(scene,'guardian');
 expect(decoded).toEqual(['assets/v7/expr-sangjiu.webp','assets/v7/river-gate.webp']);
 warmNextSpeaker(scene,0,'guardian');
 warmNextSpeaker(scene,1,'guardian');
 expect(decoded.slice(2)).toEqual(['assets/vault/busts/guardian.webp']);
 const html=stage(scene,1);
 for(const src of decoded)expect(html).toContain(src);
});

it('shares the roster backdrop and keeps the river postponement out of all other choices',()=>{
 const guide=stage(scene,0);
 expect(guide).toContain('跳过至抉择');
 expect(guide).not.toContain('data-story-later');
 const fork=stage(scene,decision);
 expect(fork).toContain('data-story-later');
 expect(fork).not.toContain('data-story-skip');
 expect(fork).not.toContain('data-story-next');
 expect(fork).toContain('data-choice-tag="应声"');
 expect(fork).toContain('data-choice-tag="改道"');
 expect(fork).toContain('data-expr="neutral"');
 expect(fork).toContain('aria-label="桑九：');
 const old=stage({...scene,riverStop:undefined,id:'town_oath',backdrop:'assets/bg-sanctuary-hd.webp'},decision);
 expect(old).not.toContain('data-story-later');
 expect(old).toContain(sanctuary);
});

it('does not speculate across a choice or fetch a sheet per expression',()=>{
 const decoded:string[]=[];
 vi.stubGlobal('Image',class {src=''; async decode(){decoded.push(this.src);}});
 const beats=[scene.beats[decision],{...scene.beats[0],speakerId:'keeper'},{...scene.beats[0],speakerId:'keeper',expression:'grim' as const}];
 const fork={...scene,beats};
 warmNextSpeaker(fork,0,'mage');
 warmNextSpeaker(fork,1,'mage');
 expect(decoded).toEqual([]);
});
