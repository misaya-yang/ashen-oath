import type Phaser from 'phaser';
import {describe,expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {riverFieldClaim,type RiverReply} from '../../src/domain/riverWatch';
import {riverMemory,riverAsides} from '../../src/game/scenes/riverMemory';
import {SanctuaryMemory} from '../../src/game/scenes/sanctuaryMemory';
import {TownSpeech} from '../../src/game/scenes/townSpeech';

function veteran(town='sanctuary'){
  const c=Campaign.newGame('mage','standard',null);
  c.state.town=town;
  c.state.defeated.push('rootwarden','bellsaint','tidalwidow','frostking','sunbeast','ringless');
  return c;
}
// Town rendering consumes the field receipt, not the reply screen; the campaign
// tests exercise how that receipt is earned. Do not mock the rendering state.
function earned(c:Campaign,index:number,reply:RiverReply){
 const accepted=c.answerRiver(index,reply);
 if(accepted)c.state.claims[riverFieldClaim(index)]=true;
 return accepted;
}
function sceneProbe(){
  const lines:string[]=[],textures=new Set<string>();
  let uploads=0,images=0;
  const plate={y:0,setPosition(_x:number,y:number){this.y=y;return this;},setAlpha(){return this;},setName(){return this;},setDepth(){return this;},destroy(){}};
  const graphics={
    fillStyle(){return this;},fillRoundedRect(){return this;},strokeRoundedRect(){return this;},
    lineStyle(){return this;},fillTriangle(){return this;},fillCircle(){return this;},
  };
  const gradient={addColorStop(){}};
  const pen={scale(){},translate(){},save(){},rotate(){},restore(){},stroke(){},fill(){},setLineDash(){},
    drawImage(){},fillRect(){},beginPath(){},ellipse(){},createLinearGradient(){return gradient;},createRadialGradient(){return gradient;}};
  const scene={
    textures:{
      createCanvas(key:string){textures.add(key);return {getContext(){return pen;},refresh(){uploads++;}};},
      exists(key:string){return textures.has(key);},remove(key:string){textures.delete(key);},get(){return {getSourceImage(){return {};}};},
    },
    add:{
      text(_x:number,_y:number,line:string){lines.push(line);return {width:Array.from(line).length*14,setResolution(){return this;},setOrigin(){return this;},setY(){return this;}};},
      graphics(){return graphics;},container(){return plate;},
      image(){images++;return {...plate,setOrigin(){return this;},setScale(){return this;},destroy(){images--;}};},
    },
  } as unknown as Phaser.Scene;
  return {scene,lines,plate,stats:()=>[uploads,images,textures.size]};
}

describe('第二百人 · 渡灯摊和街坊',()=>{
  it('只答应去救时，物件不会出现在镇上，街坊不会提前宣布获救',()=>{
    const c=veteran();
    for(let i=0;i<6;i++)expect(c.answerRiver(i,'answer')).toBe(true);
    expect(riverMemory(c.state)).toBeUndefined();expect(riverAsides(c.state)).toEqual([]);
  });
  it('有清关记录也不会替玩家选，断档之后不提前出现归岸遗物或证词',()=>{
    const c=veteran('moonquay');
    expect(riverMemory(c.state)).toBeUndefined();expect(riverAsides(c.state)).toEqual([]);
    earned(c,0,'answer');earned(c,1,'divert');
    expect(riverMemory(c.state)).toBeUndefined();
    earned(c,2,'divert');earned(c,3,'answer');earned(c,4,'answer');earned(c,5,'divert');
    expect(riverAsides(c.state).map(x=>x.line).join('')).toContain('桑九');
    delete c.state.flags['river.bonepass'];
    const lines=riverAsides(c.state).map(x=>x.line).join('');
    expect(lines).toContain('白碗');expect(lines).not.toContain('桑九');
    expect(riverMemory(c.state)?.home).toBeUndefined();
  });

  it.each([
    ['sanctuary',0,'铃','湿炭'],['greyharbor',1,'一百九十九','拦住'],
    ['moonquay',2,'饭温','白碗'],['frostwatch',3,'一刻钟','撑杆'],
    ['frostwatch',4,'活销','配重'],['sanctuary',5,'牵绳','冲走'],
  ] as const)('%s 第 %i 站两种决定各有可见证物和本地口述', (town,index,yes,no)=>{
    const answer=veteran(town),divert=veteran(town);
    for(let i=0;i<=index;i++){
      expect(earned(answer,i,'answer')).toBe(true);
      expect(earned(divert,i,i===index?'divert':'answer')).toBe(true);
    }
    expect(riverMemory(answer.state)?.key).not.toBe(riverMemory(divert.state)?.key);
    function townCalls(c:Campaign){
      return riverAsides(c.state).filter(a=>c.currentTown().people.includes(a.id)).map(a=>a.line).join('');
    }
    expect(townCalls(answer)).toContain(yes);
    expect(townCalls(divert)).toContain(no);
    expect(townCalls(divert)).not.toContain(yes);
  });

  it('行走与异地的决定不重画。换记忆时退还纹理，离镇后整摊清理',()=>{
    vi.stubGlobal('Path2D',class {});
    const c=veteran('greyharbor'),p=sceneProbe(),m=new SanctuaryMemory(p.scene,c.currentTown());
    try{
      m.sync(c.state);expect(p.stats()).toEqual([0,0,0]);
      earned(c,0,'divert');earned(c,1,'answer');m.sync(c.state);
      expect(p.stats()).toEqual([1,1,1]);
      for(let i=0;i<60;i++){c.state.townPosition.x+=1;m.sync(c.state);}
      earned(c,2,'divert');m.sync(c.state);earned(c,3,'answer');m.sync(c.state);
      earned(c,4,'answer');m.sync(c.state);expect(p.stats()).toEqual([1,1,1]);
      earned(c,5,'divert');m.sync(c.state);expect(p.stats()).toEqual([2,1,1]);
      m.destroy();expect(p.stats()).toEqual([2,0,0]);
    }finally{m.destroy();vi.unstubAllGlobals();}
  });

  it('街坊接话会让开任务、羁绊和画面外的人，不抢正在说的交互台词',()=>{
    const c=veteran(),p=sceneProbe(),speech=new TownSpeech();
    earned(c,0,'divert');
    const keeper={interaction:{id:'keeper'},label:{x:344,y:301},questBadge:{visible:true},line:'请来领走回执。'};
    const vendor={interaction:{id:'merchant'},label:{x:716,y:307}};
    const away={...vendor,label:{x:1410,y:302}};
    const bond={...vendor,moodBadge:{visible:true}};
    const pool=[keeper,bond,away,vendor];
    for(const t of [0,.2,1,4,5.3])speech.update(p.scene,c,keeper,t,pool);
    expect(p.lines).toEqual(['请来领走回执。']);
    speech.update(p.scene,c,undefined,12,pool);
    expect(p.lines[1]).toContain('炭棚');
    for(const t of [16,21,25,30,34,40])speech.update(p.scene,c,undefined,t,pool);
    expect(p.lines.filter(line=>line.includes('炭棚'))).toHaveLength(1);
  });

  it('回城已在居民身旁，原招呼完整退场后才追加一句，停留不重放',()=>{
    const c=veteran('moonquay'),p=sceneProbe(),speech=new TownSpeech();
    for(let n=0;n<=2;n++)earned(c,n,'divert');
    const resident={interaction:{id:'pilot'},label:{x:353,y:300}};
    const before=structuredClone(c.state);
    for(const t of [0,.2,1,3.9,4.3])speech.update(p.scene,c,resident,t);
    expect(p.lines).toHaveLength(1);
    for(const t of [4.7,5,9,14])speech.update(p.scene,c,resident,t);
    expect(p.lines).toHaveLength(2);expect(p.lines[1]).toContain('白碗');
    expect(c.state).toEqual(before);
  });

  it('两百枚铜筹早已穿好，归来后取下再数，伊芙拉隔街接话不压住人名和任务',()=>{
    const c=veteran(),p=sceneProbe(),speech=new TownSpeech();
    for(let n=0;n<6;n++)earned(c,n,'answer');
    const neighbours=[
      {interaction:{id:'xiaohe'},label:{x:278,y:314}},
      {interaction:{id:'keeper'},label:{x:344,y:304},questBadge:{visible:true}},
      {interaction:{id:'ivra'},label:{x:209,y:375}},
    ];
    for(const t of [6.6,7])speech.update(p.scene,c,undefined,t,neighbours);
    expect(p.lines[0]).toContain('摘下铜筹');
    expect(p.plate.y+3).toBeLessThan(304-32);
  });
});
