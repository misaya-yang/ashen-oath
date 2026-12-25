import {describe,it,expect} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {residentCall,scoutTopic} from '../../src/domain/residentVoice';
import {SAVE_KEY} from '../../src/save/storage';
import oldSave from '../v2/fixtures/cxrp-swordsman-post-q5-ending-gate.raw.json';

function visit(c:Campaign,who:string){
  const pos=c.currentTown().peoplePositions[who];
  c.setTownPosition(pos.x,pos.y);
}

describe('驻地见闻',()=>{
  it('法师首访、接取、回城交还战利品后都能听到不同的招呼，交谈本身不会领走材料',()=>{
    const c=Campaign.create('mage','standard',null);
    visit(c,'keeper');
    expect(residentCall(c,'keeper')).toContain('小禾');
    expect(scoutTopic(c,'keeper')?.text).toMatch(/背瓮炭鬼.*法弹/);
    expect(c.acceptQuest('q1','keeper')).toBe(true);
    expect(residentCall(c,'keeper')).toContain('白布');
    expect(c.enterDungeon('rootcourt')).toBe(true);
    for(const e of c.spawns().slice(0,2))expect(c.recordKill(e.id,e.definition.id)).toBe(true);
    c.finishRun('retreat');expect(c.returnTown()).toBe(true);
    visit(c,'keeper');
    const receipt=JSON.stringify(c.state);
    expect(residentCall(c,'keeper')).toContain('铜扣');
    expect(JSON.stringify(c.state)).toBe(receipt);
    expect(c.claimTownKeepsake('keeper')).toBe(true);
    expect(residentCall(c,'keeper')).not.toContain('铜扣');
    expect(c.missionStatus('q1')).toBe('active');
  });

  it('教头指路跟随追踪委托，转职后改口，其他窗口不会抢话',()=>{
    const c=Campaign.create('swordsman','standard',null);
    visit(c,'mentor');
    expect(scoutTopic(c,'mentor')?.title).toContain('缠根庭院');
    expect(c.trackQuest('bridge_keys')).toBe(true);
    expect(scoutTopic(c,'mentor')?.text).toMatch(/浅灰渡口.*回身/);
    expect(scoutTopic(c,'smith')).toBeUndefined();
    expect(c.switchProfession('guardian')).toBe(true);
    expect(residentCall(c,'mentor')).toContain('盾');
    expect(c.switchProfession('elementalist')).toBe(true);
    expect(residentCall(c,'mentor')).toMatch(/火、冰、雷/);
    expect(scoutTopic(c,'mentor')?.text).toContain('法弹');
    expect(residentCall(c,'smith')).toContain('杖');
  });

  it.each([
    ['greyharbor','scribe','bell_wax','铅字工房','续芯司铃','打断'],
    ['moonquay','pilot','lantern_book','沉底引桥','分潮叉手','叉柄'],
    ['frostwatch','standard','banner_hem','雪线岔路','钉旗盾卒','背'],
    ['sanctuary','keeper','q6','环轴之下','续芯司铃','打断'],
  ])('旧档去 %s：询问的房间与敌人确实会在该次出发遭遇',(town,host,quest,room,threat,counter)=>{
    const c=Campaign.load({getItem:k=>k===SAVE_KEY?JSON.stringify(oldSave):null,setItem:()=>{}})!;
    expect(c.travelTown(town)).toBe(true);visit(c,host);
    expect(c.acceptQuest(quest,host)).toBe(true);
    expect(c.trackQuest(quest)).toBe(true);
    const report=scoutTopic(c,host)?.text;
    for(const word of [room,threat,counter])expect(report).toContain(word);
    const dungeon=c.trackedMission()!.dungeon;
    expect(c.enterDungeon(dungeon)).toBe(true);
    const target=c.currentDungeon()!.rooms.find(r=>r.name===room)!;
    expect([...target.foes,...target.reinforcements??[]].some(e=>e.type===
      ({续芯司铃:'wick_choirmaster',分潮叉手:'moon_fork',钉旗盾卒:'flag_buckler'} as Record<string,string>)[threat])).toBe(true);
  });
});
