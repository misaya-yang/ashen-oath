import {existsSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {freshState} from '../../src/domain/progression';
import {riverFieldClaim} from '../../src/domain/riverWatch';
import {Campaign} from '../../src/domain/Campaign';
import {
  bossColdOpen, bossFinalBreath, chapterCardForDungeon, pendingTownStoryScene,
  v7EpilogueCards, type StoryScene,
} from '../../src/data/v7Narrative';

const bosses = ['rootwarden','bellsaint','tidalwidow','frostking','sunbeast','ringless'];
const speech = (scene: StoryScene) => scene.beats.map(b=>b.text).join('\n');

describe('第二百人 · 主线相遇与回敲',()=>{
  it('不开渡铃也能追到少了谁。早期场次不揭底，冠落时无人替玩家选救法',()=>{
    const s=freshState('mage','standard');
    const chapters=bosses.map(id=>speech(bossFinalBreath(id,s)!));
    expect(chapters[0]).toMatch(/两百个人[\s\S]*灰港[\s\S]*渡铃[\s\S]*手记/);
    expect(chapters[1]).toContain('一百九十九');
    expect(chapters[2]).toContain('留在锅里');
    expect(chapters.slice(0,3).join('')).not.toMatch(/我的。我先把自己的穿|上一轮的你/);
    expect(chapters[3]).toContain('我的。我先把自己的穿');
    expect(chapters[4]).toMatch(/留在门外[\s\S]*上一轮的你/);
    expect(chapterCardForDungeon('hollowthrone')!.subtitle).not.toMatch(/上一轮/);
    expect(chapters[5]).toMatch(/回敲[\s\S]*埃瑟，长的那一声[\s\S]*我在/);
    expect(chapters.join('')).not.toMatch(/渡棚冲|两岸的人轮着牵|轮着牵绳|活销扣住|配重，绳子|两百人到齐/);
    s.ending='rekindle';
    expect(v7EpilogueCards(s).some(c=>c.portraitId==='sangjiu')).toBe(false);
  });

  it('不持凭据不会冒认交了名册，拿到一项后埃瑟只承认这一项',()=>{
    const s=freshState();
    s.v7Oaths={act5_truth:'stand_together'};
    const gate=()=>speech(bossColdOpen('ringless',s)!);
    expect(gate()).not.toMatch(/实证|名字也抄回|第七扇窗亮了/);
    s.flags.seventhLampHome=true;
    expect(gate()).toContain('第七扇窗是亮了');
    expect(gate()).not.toContain('名字也抄回');
    s.flags.seventhLampHome=false;
    s.flags.bellRollFiled=true;
    expect(gate()).toContain('二十九个名字抄齐了');
    expect(gate()).toContain('第七扇窗还黑着');
    s.flags.seventhLampHome=true;
    expect(gate()).toContain('名字也抄回了岸边');
  });

  it('城中三次誓约真的能找到舞台图，最后一拍仍能作出选择',()=>{
    for(const [town,boss] of [['greyharbor','bellsaint'],['moonquay','tidalwidow'],['frostwatch','frostking']]){
      const scene=pendingTownStoryScene({...freshState(),town,defeated:[boss]})!;
      expect(existsSync(scene.backdrop!)).toBe(true);
      expect(scene.beats.at(-1)?.choices?.length).toBe(2);
    }
  });

  it('把六次彼此独立的决定带回原剧场，即使临阵换职也不改写往事',()=>{
    const signs=[
      ['分批过','炭也淋透了'],['一声报一个','割下的钟绳'],['灶膛边','空碗在河面上引路'],
      ['一个人顶一刻','担架木'],['活销扣住了','配重，绳子'],['两百人到齐','渡棚冲走了'],
    ];
    for(let route=0;route<64;route++){
      const c=Campaign.newGame('mage','standard',null);
      c.state.defeated=[...bosses];
      for(let i=0;i<6;i++)expect(c.answerRiver(i,route&(1<<i)?'divert':'answer')).toBe(true);
      for(const [i,id] of bosses.entries()){
        const unheard=speech(bossFinalBreath(id,c.state)!);expect(unheard).not.toContain(signs[i][0]);expect(unheard).not.toContain(signs[i][1]);
        c.state.claims[riverFieldClaim(i)]=true; // See playable field coverage in river-rescue.test.ts.
      }
      expect(c.switchProfession('guardian')).toBe(true);
      const s=c.state;
      s.flags.seventhLampHome=true;
      s.flags.bellRollFiled=true;
      s.v7Oaths={act1_lamp:'shelter',act2_bell:'post_names',act3_name:'burn_deed',
        act4_anvil:'old_ring_edge',act5_truth:'stand_together'};
      for(const [i,id] of bosses.entries()){
        const before=bossColdOpen(id,s)!,after=bossFinalBreath(id,s)!;
        for(const scene of [before,after]){
          expect(scene.beats.length).toBeLessThanOrEqual(6);
          expect(scene.beats.length).toBeGreaterThanOrEqual(4);
          expect(Math.max(...scene.beats.map(b=>b.text.length))).toBeLessThanOrEqual(45);
        }
        const which=route&(1<<i)?1:0;
        expect(speech(after)).toContain(signs[i][which]);
        expect(speech(after)).not.toContain(signs[i][1-which]);
      }
      s.ending='break';
      const cards=v7EpilogueCards(s);
      expect(cards.filter(c=>c.portraitId==='sangjiu')).toHaveLength(1);
      expect(cards.find(c=>c.portraitId==='sangjiu')?.text).toContain(route&32?'新木料':'换班绳');
      expect(cards.at(-1)?.name).toBe('磐岳');
    }
  });

  it('事后补听给未完的船工留一席，不把封炉的索恩写成亲铸全部门轴',()=>{
    const c=Campaign.newGame('swordsman','standard',null);
    c.state.defeated=[...bosses];
    expect(c.answerRiver(0,'divert')).toBe(true);
    const s=c.state;
    s.ending='shared_dawn';
    s.v7Oaths={act4_anvil:'old_ring_edge',act5_truth:'shared_dawn_spark'};
    s.flags.seventhLampHome=s.flags.bellRollFiled=true;
    s.seenBeats=['bond_smith_4'];
    const cards=v7EpilogueCards(s);
    expect(cards.find(c=>c.portraitId==='sangjiu')!.text).toContain('上岸');
    expect(cards.find(c=>c.portraitId==='smith')!.text).toMatch(/封了炉.*学徒.*重铸.*碑/);
  });
});
