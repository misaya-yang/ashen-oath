/** Phase II colour and voice, matched to the actual combat definition ID, not
 * its sprite: lesser officers share artwork, but do not inherit a marshal's rite. */
export type BossPhaseMotif='roots'|'tongues'|'tide'|'standards'|'eclipse'|'seal'|
 'antlers'|'pall'|'keel'|'sleet'|'slag'|'erasures';
export interface BossPhaseCue{
 readonly motif:BossPhaseMotif;readonly line:string;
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
