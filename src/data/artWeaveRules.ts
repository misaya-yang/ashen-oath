export const WEAVE_LEVEL=3,REVERSE_LEVEL=8,BRIDGE_LEVEL=16,WEAVE_WINDOW=3,WEAVE_COOLDOWN=2;
export const weaveMilestones=[
  {level:WEAVE_LEVEL,text:'连契开启：选两招相接'},
  {level:REVERSE_LEVEL,text:'逆接开启：收招也能先出'},
  {level:BRIDGE_LEVEL,text:'借式开启：两招之间可穿插一招普通技'},
] as const;
export function newWeaveMilestones(before:number,after:number){
  return weaveMilestones.filter(row=>before<row.level&&after>=row.level).map(row=>row.text);
}
