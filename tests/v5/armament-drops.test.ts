import {it,expect} from 'vitest';
import {grantGearLoot,gearName,itemGearStats,normalizeGear} from '../../src/domain/gear';
import {Campaign} from '../../src/domain/Campaign';
import {boonOffers} from '../../src/data/vaultBoons';
import {restoreCampaign} from '../../src/save/migrate';

it('法系和近战的武器词根跟随领队，封存后品型、实际加成和副词条不变',()=>{
 const profiles=new Map<string,number>();
 for(let i=0;i<48;i++){
   const roll=grantGearLoot(undefined,{source:'boss',difficulty:'challenge',enemyId:'war',runId:'first'+i,
     guaranteedEpic:true,quarry:'gale',targetSlot:'weapon',caster:i%2===0});
   const weapon=roll.item!;
   const after=normalizeGear(JSON.parse(JSON.stringify(roll.gear)))!.items[0];
   expect(after).toEqual(weapon);
   expect(gearName(after,'mage')).toContain('法杖');expect(gearName(after,'guardian')).toContain('塔盾');
   const line=itemGearStats({...after,affixes:undefined});
   if(after.form==='focus')expect(line.elemDmgPct).toBeGreaterThan(0);
   if(after.form==='cleave')expect(line.poisePct).toBeGreaterThan(0);
   profiles.set(after.form!,line.attackPct!);
 }
 expect(profiles.size).toBe(4);
 expect(new Set(profiles.values()).size).toBeGreaterThan(1);
});

it('普通怪依然会掉神话，远少于首领，史诗保底仍有小概率升级',()=>{
 const count=(source:'ordinary'|'boss',guaranteedEpic=false)=>{
   let reds=0;
   for(let i=0;i<12000;i++){
    const item=grantGearLoot(undefined,{source,runId:'sample'+i,enemyId:'t',difficulty:'challenge',guaranteedEpic}).item;
    if(item?.rarity==='mythic')reds++;
    else if(guaranteedEpic&&item?.rarity!=='epic')throw Error('missed guarantee');
   }
   return reds;
 };
 const ordinary=count('ordinary'),boss=count('boss'),paid=count('boss',true);
 expect(ordinary).toBeGreaterThan(0);expect(ordinary).toBeLessThan(35);
 expect(boss).toBeGreaterThan(ordinary*6);expect(boss).toBeLessThan(580);
 expect(paid).toBeGreaterThan(420);expect(paid).toBeLessThan(800);
});

it('同一塔段第二次执火不再无条件发红，途中读档不改变约定',()=>{
 let c=Campaign.newGame('mage','standard',null);
 c.state.level=20;c.state.runes=6000;
 c.state.gear={version:1,items:[],equipped:{},materials:{iron:0,dust:0,cores:30}};
 const colors=[];
 for(let i=0;i<3;i++){
  expect(c.enterDelve('tower')).toBe(true);
  for(let n=1;n<=5;n++){
   if(n!==1)expect(c.enterRoom('vault-'+n)).toBe(true);
   const wave=c.spawns().sort((a,b)=>a.pack-b.pack);
   c.recordKills(wave.map(f=>({uid:f.id,definitionId:f.definition.id})));
   const gift=boonOffers(c.state.run!)[0];
   if(gift)c.chooseBoon(gift);
   if(n===2){
    expect(c.chooseBrazier('risk')).toBe(true);
    c=new Campaign(restoreCampaign(JSON.parse(JSON.stringify(c.state)),null)!,null);
    expect(c.chooseBrazier('risk')).toBe(false);
   }
  }
  colors.push(c.state.gear!.items.at(-1)!.rarity);
  c.returnTown();
 }
 expect(colors[0]).toBe('mythic');expect(colors.slice(1)).toContain('epic');
});

it('武器改型改变实战主属性，锁定、同型与材料不足不扣款，读档保留打造结果',()=>{
 const c=Campaign.newGame('mage','standard',null);
 const drop=grantGearLoot(undefined,{source:'boss',runId:'forge',enemyId:'ward',difficulty:'standard',
   guaranteedEpic:true,caster:true,targetSlot:'weapon',quarry:'hearth'});
 c.state.gear=drop.gear;const item=drop.item!,id=item.id;
 c.state.gear.equipped.weapon=id;c.state.runes=900;
 c.state.gear.materials={dust:10,iron:15,cores:2};
 const before=c.getLoadout().stats.poise,choice={kind:'recast',form:'cleave'} as const;
 expect(c.temperRelic(id,choice)).toBe(false);c.state.huntSeals=2;item.locked=true;
 expect(c.temperRelic(id,choice)).toBe(false);item.locked=false;
 expect(c.temperRelic(id,choice)).toBe(true);expect(c.temperRelic(id,choice)).toBe(false);
 expect(c.state.huntSeals).toBe(1);expect(c.state.runes).toBe(700);
 expect(c.state.gear.materials).toEqual({dust:6,iron:7,cores:2});
 const after=new Campaign(restoreCampaign(JSON.parse(JSON.stringify(c.state)),null)!,null);
 expect(after.getLoadout().stats.poise).toBeGreaterThan(before);
 expect(after.state.gear?.items[0].affixes).toEqual(item.affixes);
});
