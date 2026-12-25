/** Phase II colour and voice, matched to the actual combat definition ID, not
 * its sprite: lesser officers share artwork, but do not inherit a marshal's rite. */
export type BossPhaseMotif='roots'|'tongues'|'tide'|'standards'|'eclipse'|'seal'|
 'antlers'|'pall'|'keel'|'sleet'|'slag'|'erasures';
export interface BossPhaseCue{
 readonly motif:BossPhaseMotif;readonly line:string;
 readonly intro?:readonly [road:string,risk:string];
 /** Stage wash, engraved body and fine edge. The tint never covers the fighters. */
 readonly colour:number;readonly body:number;readonly edge:number;
}
const cues:Readonly<Record<string,BossPhaseCue>>={
 rootwarden:       {motif:'roots',    colour:0x643626,body:0xb47549,edge:0xffda99,line:'疼的是树，还是我？'},
 bellsaint:        {motif:'tongues',  colour:0x50405e,body:0xa48aa7,edge:0xf1e5c8,line:'别敲。他们醒了。'},
 tidalwidow:       {motif:'tide',     colour:0x164a59,body:0x54b3b9,edge:0xd9f6e9,line:'再叫我一声。'},
 frostking:        {motif:'standards',colour:0x304b72,body:0x84a9cf,edge:0xeaf0ed,line:'谁写的归令？'},
 sunbeast:         {motif:'eclipse',  colour:0x713c20,body:0xe9933b,edge:0xffe7a2,line:'呜……嗷！'},
 ringless:         {motif:'seal',     colour:0x463355,body:0xb995bf,edge:0xf5e5ef,line:'门外，还有人。'},
 frontier_cross_comb:     {motif:'roots',    colour:0x542b12,body:0xffb534,edge:0xffecab,intro:['嘘。孩子刚在蜡里睡着。','那一把火，烧醒了谁？'],line:'哪一只，还认得回家的路？'},
 frontier_cross_pendulum: {motif:'tongues',  colour:0x482452,body:0xe1b5ff,edge:0xfceec9,intro:['十趟又怎样？我还没送够。','少了配重，钟也得往回走。'],line:'倒着走，能把人送回来。'},
 frontier_cross_keel:     {motif:'keel',     colour:0x123c49,body:0x37d8d2,edge:0xf0ffe9,intro:['船底敲得再响，也别放梯子。','水退了。谁准你们上岸的？'],line:'船不能搁浅。人可以。'},
 frontier_cross_whiteout: {motif:'standards',colour:0x253761,body:0x96cfff,edge:0xf3f8ff,intro:['七个人，八面旗。你跟哪面？','拔了旗，你听得懂风声吗？'],line:'他们信旗，不信我。'},
 frontier_cross_sluice:   {motif:'slag',     colour:0x5e1e0a,body:0xff8144,edge:0xffdf93,intro:['每按一个指印，再替我干一天。','敢往炉里泼水？拿你的手来。'],line:'钱是假的。饿是真的。'},
 frontier_cross_masque:   {motif:'erasures', colour:0x492644,body:0xd697eb,edge:0xf7e8ff,intro:['她忘了词。我可一句没忘。','砸光镜子，谁来认出她？'],line:'谢幕以后，换谁活着？'},
 frontier_night07: {motif:'antlers',  colour:0x523020,body:0xc68253,edge:0xf7cb83,line:'听，巢里又添了一声。'},
 frontier_night17: {motif:'pall',     colour:0x493d58,body:0xb48aa3,edge:0xefdec0,line:'空的，是谁的棺？'},
 frontier_night27: {motif:'keel',     colour:0x18464b,body:0x65b4a3,edge:0xd3eee1,line:'岸上的，也上船。'},
 frontier_night37: {motif:'sleet',    colour:0x244e76,body:0x75bddc,edge:0xe0f6ff,line:'点名。冻死的也答。'},
 frontier_night47: {motif:'slag',     colour:0x6c2029,body:0xe66444,edge:0xffca83,line:'开炉，把名字烧掉。'},
 frontier_night57: {motif:'erasures', colour:0x45324e,body:0xaa86ac,edge:0xf4deeb,line:'这一笔，不许写。'}
};
export function bossPhaseCue(definitionId:string):BossPhaseCue|undefined{
 return Object.hasOwn(cues,definitionId)?cues[definitionId]:undefined;
}
