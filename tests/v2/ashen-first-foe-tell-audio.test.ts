import {describe,expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {Soundscape} from '../../src/game/audio/Soundscape';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {RecordedInput as InputController} from '../v6/support/replayClock';
import {foeClip,foeModel,monsterId,nativeFoe} from '../../src/game/animation/foeRig';
import type {CombatEvent,VisualSettings} from '../../src/shared/types';

const low:VisualSettings={effects:false,reducedFlash:true,reducedShake:true,muted:false};
const moves=['ashbone-0','thornhound-0'];
type Arm='wait'|'cut-cleaver'|'cut-pounce';
function run(classId:'swordsman'|'mage',arm:Arm='wait',settings=low){
  const c=Campaign.create(classId,'standard',null);
  expect(c.acceptQuest('q1','keeper')).toBe(true);expect(c.enterDungeon('rootcourt')).toBe(true);
  expect([c.state.level,c.state.run?.room,c.state.runCounter]).toEqual([1,'path',1]);
  const sim=new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),width:c.currentRoom()!.width||1280,
    difficulty:c.state.difficulty,seed:c.state.runCounter+17,spawn:{x:176,y:445}});
  const input=new InputController(new EventTarget() as Window),sound=new Soundscape({} as never);
  const audio=sound as unknown as {ready():boolean;note(f:number,...args:unknown[]):void;rustle(f:number,...args:unknown[]):void};
  const ready=vi.spyOn(audio,'ready').mockReturnValue(true),note=vi.spyOn(audio,'note').mockImplementation(()=>{}),
    rustle=vi.spyOn(audio,'rustle').mockImplementation(()=>{});
  const journal:Array<CombatEvent&{tick:number}>=[],samples=new Map<number,{tone:number[];noise:number[]}>();
  const poses:Array<{tick:number;id:string;phase:string;frame:number;clip:string;dy:number}>=[];
  try{
    for(let tick=0;tick<=344;tick++){
      const press=arm==='cut-cleaver'&&tick===155?'KeyI':arm==='cut-pounce'&&tick===201?'KeyO':null;
      if(press){input.setKey(press,true);input.setKey(press,false);}
      sim.update(1/60,input.sample());const batch=sim.drainEvents();journal.push(...batch.map(e=>({...e,tick})));
      for(const e of batch){
        if(e.type!=='action'||!moves.includes(e.moveId??'')||e.phase!=='windup'&&e.phase!=='strike')continue;
        const a=sim.enemies.find(a=>a.uid===e.actorId)!;if(!a.action)continue;
        const clip=foeClip(a,nativeFoe(a)??monsterId(a)),m=foeModel(a,clip,0);
        poses.push({tick,id:a.uid,phase:a.action.phase,frame:m.frame,clip,dy:m.tip[1]-m.hand[1]});
      }
      note.mockClear();rustle.mockClear();sound.consume(batch,settings);
      if(note.mock.calls.length||rustle.mock.calls.length)samples.set(tick,{tone:note.mock.calls.map(a=>a[0]),noise:rustle.mock.calls.map(a=>a[0])});
    }
  }finally{input.dispose();sim.dispose();sound.destroy();}
  return {journal,poses,samples,ready:ready.mock.calls.length,
    at:(tick:number)=>samples.get(tick)??{tone:[],noise:[]},
    beats:journal.filter(e=>e.type==='action'&&moves.includes(e.moveId??'')&&(e.phase==='windup'||e.phase==='strike')).map(e=>[e.tick,e.moveId,e.phase]),
    damage:journal.filter(e=>e.type==='hit'&&e.targetId==='player').map(e=>[e.tick,e.moveId,e.amount]),
    tells:[...samples].flatMap(([tick,a])=>a.noise.filter(n=>[2120,2920,655,1285].includes(n)).map(n=>[tick,n]))
  };
}
describe('首房两个敌人的动作不用听成同一声地面警告',()=>{
  it('已有攻击动画的真实起势与击发各响自己的材质；受击还是原时刻和原声',()=>{
    const a=run('swordsman');
    // V3 waves place a second bone in the formation; match by real owner and
    // material rather than assuming path/mob1 always denotes a hound.
    const first=a.beats.slice(0,4);expect(first).toEqual([[43,'thornhound-0','windup'],[79,'thornhound-0','strike'],[137,'ashbone-0','windup'],[173,'ashbone-0','strike']]);
    expect(a.poses.map(p=>[p.tick,p.frame,p.phase])).toEqual(a.beats.map(([tick,,phase])=>[tick,phase==='windup'?0:1,phase==='windup'?'startup':'active']));
    expect(a.poses.every(v=>v.clip==='attack')).toBe(true);expect(a.poses[2].dy).toBeLessThan(-80);expect(a.poses[3].dy).toBeGreaterThan(20);
    const tone=(id:unknown,phase:unknown)=>id==='ashbone-0'?(phase==='strike'?2920:2120):(phase==='strike'?1285:655);
    expect(a.tells).toEqual(a.beats.map(([tick,id,phase])=>[tick,tone(id,phase)]));
    expect(a.journal.filter(e=>e.type==='zone'&&e.phase==='pulse'&&moves.includes(e.moveId??'')).map(e=>[e.tick,e.kind]))
      .toEqual(a.beats.filter(([, ,phase])=>phase==='strike').map(([t,id])=>[t,id==='ashbone-0'?'tell-melee':'tell-charge']));
    expect(a.damage.slice(0,2)).toEqual([[100,'thornhound-0',18],[173,'ashbone-0',14]]);
    for(const [t] of a.damage)expect(a.at(Number(t)).tone).toContain(121);
  });
  it('新档实际挑月截停柴刀和叩星截停扑击：起势仍真，未出刃/扑不响；友效关开相同，静音不调度',()=>{
    const plain=run('swordsman'),cleaver=run('swordsman','cut-cleaver'),mage=run('mage'),dog=run('mage','cut-pounce');
    expect(cleaver.journal.filter(e=>e.tick<155)).toEqual(plain.journal.filter(e=>e.tick<155));
    expect(dog.journal.filter(e=>e.tick<201)).toEqual(mage.journal.filter(e=>e.tick<201));
    const dogKey=mage.journal.find(e=>e.moveId==='thornhound-0'&&e.phase==='windup'&&e.tick>=197)!.actorId!;
    for(const [active,control,id,start,stop,cast,actor] of [[cleaver,plain,'ashbone-0',137,173,'sky_break','path/mob0'],[dog,mage,'thornhound-0',197,233,'spark_chain',dogKey]] as const){
      const within=(e:{tick:number})=>e.tick>=start&&e.tick<=stop;
      expect(active.journal.find(e=>within(e)&&e.type==='hit'&&e.moveId===cast&&e.targetId===actor)?.amount).toBeGreaterThan(0);
      const edge=(r:typeof active)=>r.journal.filter(e=>within(e)&&e.type==='action'&&e.actorId===actor&&e.moveId===id&&(e.phase==='windup'||e.phase==='strike')).map(e=>e.phase);
      expect(edge(control)).toEqual(['windup','strike']);expect(edge(active)).toEqual(['windup']);
      const tail=id==='ashbone-0'?2920:1285;expect(control.at(stop).noise).toContain(tail);expect(active.at(stop).noise).not.toContain(tail);
    }
    expect(run('swordsman','wait',{...low,effects:true}).samples).toEqual(plain.samples);
    const muted=run('swordsman','wait',{...low,muted:true});
    expect(muted.journal).toEqual(plain.journal);expect(muted.poses).toEqual(plain.poses);
    expect(muted.samples.size).toBe(0);expect(muted.ready).toBe(0);
  });
});
