export const LINKS={
  assassin:{name:'双刃回锋',detail:'技能追斩，背击追伤更高，回收闪避。'},
  guardian:{name:'架盾撞阵',detail:'技能再撞一次架势，架起短时护盾。'},
  priest:{name:'坠钟',detail:'技能命中震破架势，将周围杂兵扯到锤下。'},
  mage:{name:'凝星',detail:'技能命中回蓝，短暂冻结脚步。'},
  elementalist:{name:'分岔雷',detail:'技能向附近敌人传雷，独敌时雷力回灌。'}
} as const;
export function linkFor(job:string){
 return Object.hasOwn(LINKS,job)?LINKS[job as keyof typeof LINKS]:undefined;
}
