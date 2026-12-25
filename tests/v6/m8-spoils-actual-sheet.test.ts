import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {type GearItem,gearBonuses} from '../../src/domain/gear';
import {SAVE_KEY} from '../../src/save/storage';
import {Spoils} from '../../src/ui/Spoils';

const raw=readFileSync(new URL('../../design/playtest/v6/M7/earned/breaker-town.json',import.meta.url),'utf8');
const present=(c:Campaign,it:GearItem)=>renderToStaticMarkup(createElement(Spoils,{campaign:c,items:[it]}));
const printed=(html:string,stat:string)=>Number(html.match(new RegExp('data-stat-change="'+stat+'" data-value="([^"]+)"'))?.[1]??0);

it.each(['lose','gain'] as const)('war spoils predicts actual assembled attack and poise on a %s, including the unequipped story flats',arm=>{
 const storage=new Map([[SAVE_KEY,raw]]),initial=new Map(storage);
 const c=Campaign.load({getItem:k=>storage.get(k)??null,setItem:(k,v)=>{storage.set(k,v);}})!;
 expect(c.state.route).toBe('town');
 const sig=c.state.gear!.items.find(x=>x.storyId==='tide_astrolabe')!;
 const low=c.state.gear!.items.find(x=>x.id==='["run-10","vault-1/mob1"]')!;
 const high=c.state.gear!.items.find(x=>x.id==='["run-56","vault-1/mob2"]')!;
 const from=arm==='lose'?sig:low,to=arm==='lose'?low:high;
 expect(storage).toEqual(initial);expect(c.equipRelic(from.id)).toBe(true);
 const before=c.getLoadout().stats,beforeAffix=gearBonuses(c.state.gear).stats.attackPct,old=storage.get(SAVE_KEY);
 const html=present(c,to);expect(html).toContain('替换');expect(html).toContain('data-wear-drop');expect(storage.get(SAVE_KEY)).toBe(old);
 expect(c.equipRelic(to.id)).toBe(true);const after=c.getLoadout().stats;
 const actual=Number((after.attack-before.attack).toFixed(1));
 if(arm==='lose'){
  expect(gearBonuses(c.state.gear).stats.attackPct-beforeAffix).toBeGreaterThan(6);
  expect(actual).toBeLessThan(-14);expect((after.poise-before.poise)*100).toBeLessThan(-20);
 }else expect(actual).toBeGreaterThan(5);
 expect(printed(html,'attack')).toBe(actual);
 expect(printed(html,'poise')).toBeCloseTo(Math.round((after.poise-before.poise)*1000)/10,6);
 expect(present(c,to)).toContain('已穿戴，下一趟生效');
});
