import {afterEach,expect,it} from 'vitest';
import {runtime} from '../../src/game/Runtime';
import {chapterCardForDungeon} from '../../src/data/v7Narrative';
import {riverScene} from '../../src/data/riverScript';
import {Campaign} from '../../src/domain/Campaign';
import {RIVER_STOPS} from '../../src/domain/riverWatch';

afterEach(()=>{
 runtime.skipStoryStage();runtime.dismissChapterCard();runtime.clearPanels();
 runtime.pause.remove('focus');runtime.training=false;
});
it.each(RIVER_STOPS.map(s=>s.dungeon))('locks combat under the %s title, without dismissing the menu or releasing focus',dungeon=>{
 const card=chapterCardForDungeon(dungeon)!;
 runtime.showChapterCard(card);runtime.showChapterCard(card);
 expect(runtime.paused).toBe(true);
 expect(runtime.pause.keys).toContain('chapter-card');
 runtime.openPanel('pause');runtime.pause.add('focus');runtime.dismissChapterCard();
 expect(runtime.pause.keys).not.toContain('chapter-card');
 expect(runtime.paused).toBe(true);
 runtime.closePanel();expect(runtime.paused).toBe(true);
 runtime.pause.remove('focus');expect(runtime.paused).toBe(false);
});
it('a story replacing a title only owns its own lock',()=>{
 const c=Campaign.newGame('mage','explore',{getItem:()=>null,setItem(){}});
 runtime.showChapterCard(chapterCardForDungeon('rootcourt')!);
 runtime.openStoryStage(riverScene(c.state,0)!);
 expect(runtime.getSnapshot().chapterCard).toBeUndefined();
 expect(runtime.pause.keys).toEqual(['story']);
 runtime.skipStoryStage();runtime.deferRiverStory();
 expect(runtime.paused).toBe(false);
});
