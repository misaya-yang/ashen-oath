import {expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {vaultEnemy} from '../../src/data/vaultEnemies';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {Soundscape} from '../../src/game/audio/Soundscape';
import {ImpactSamples,prepareImpactSamples,type ImpactGroup} from '../../src/game/audio/ImpactSamples';
import banks from '../../src/game/audio/impact-samples.json';
import {audioProbe} from './support/offlineAudioProbe';
import {campaignTape} from './support/m4CampaignAudio';
import type {CombatEvent,VisualSettings} from '../../src/shared/types';

const settings:VisualSettings={muted:false,musicVolume:0,effectsVolume:100,effects:true,reducedFlash:false,reducedShake:false};
type Tape=ReturnType<typeof campaignTape>;
function practice(job:'swordsman'|'guardian'|'mage',key:string):Tape{
 const hero=Campaign.newPrologueGame(job==='mage'?'mage':'swordsman','standard',null,job==='guardian'?'guardian':undefined);
 const sim=new CombatSystem({player:hero.getLoadout(),width:1440,spawn:{x:520,y:445},seed:155,difficulty:'standard',
  enemies:[{id:key==='wait'?'training/bombardier':'training/hound',pack:0,x:581,y:445,authoredMoves:true,
   definition:key==='wait'?vaultEnemy('bombardier',{hp:1,damage:1,speed:1}):{...content.enemies.thornhound,hp:9800,poise:9800,speed:0,moves:[]}}]});
 const input=new InputController(new EventTarget() as Window);const out:Tape=[];
 try{
  for(let i=0;i<190;i++){
   if(key!=='wait'&&(i===0||key==='KeyJ'&&i%23===0))input.setKey(key,true);
   if(key!=='wait'&&(i===1||key==='KeyJ'&&i%23===1))input.setKey(key,false);
   sim.update(1/60,input.sample());out.push({frame:i,events:sim.drainEvents(),
    listener:{x:sim.player.x,y:sim.player.y,z:sim.player.z,classId:hero.state.classId}});
  }
 }finally{input.dispose();sim.dispose();}
 return out;
}
it('all 15 new families are reachable on real combat: installed move, actual contact, incoming warning, awakened breath or native phase audio; the 45 files are not unreferenced padding',async()=>{
 const p=audioProbe(),witness=new Map<string,{program:string;frame:number;event:string}>();
 try{
  await prepareImpactSamples(p.ctx as unknown as AudioContext);
  const tapes:[string,Tape][]=(['blade','hound','bell','frost','guard','wound'] as const).map(id=>[id,campaignTape(id)]);
  tapes.push(['vault/bombardier-vent',practice('swordsman','wait')]);
  for(const key of ['KeyJ','MouseHeavy','KeyG'])for(const job of ['swordsman','guardian'] as const)tapes.push([job+'/'+key,practice(job,key)]);
  for(const key of ['KeyJ','KeyU','KeyI','KeyO','KeyP','KeyG'])tapes.push(['mage/'+key,practice('mage',key)]);
  let timeline=1;
  for(const [program,tape] of tapes){
   const actor=new Soundscape(p.scene);
   try{
    for(const row of tape){
     p.advance(timeline+row.frame/60);const start=p.voices().length;
     actor.consume(row.events,settings,row.listener);
     for(const node of p.voices().slice(start)){
      const g=/\/v6-(.+)-[123]\.ogg$/.exec(node.file??'')?.[1];if(!g||witness.has(g))continue;
      const evidence=row.events.filter(e=>e.type==='hit'||e.type==='parry'||e.type==='sound'||e.type==='action');
      witness.set(g,{program,frame:row.frame,event:evidence.map((e:CombatEvent)=>[e.type,e.moveId,e.kind,e.phase,e.data?.material,e.targetId].filter(Boolean).join('/')).join(';')});
     }
    }
   }finally{actor.destroy();}
   timeline+=tape.length/60+1;
  }
  const groups=['blade-light','blade-heavy','blade-finish','flesh-tear','flesh-heavy','parry-ring','shield-bash','fire-burst','ice-shatter','lightning-crack','danger-chime','boss-roar','boss-bell','hero-hurt','hero-effort'];
  if(process.env.ASHEN_REPORT_FOLEY==='1')console.info('foley-live-groups '+JSON.stringify(Object.fromEntries(witness)));
  expect([...witness.keys()].sort(),JSON.stringify(Object.fromEntries(witness))).toEqual(groups.sort());
 }finally{p.cleanup();}
});

it('each of the 45 alternate takes is a distinct playable local buffer with a connected audio path',async()=>{
 const p=audioProbe(),ctx=p.ctx as unknown as AudioContext,rng=vi.spyOn(Math,'random');
 const authored=Object.entries(banks).filter(([,files])=>files[0].startsWith('v6-'));
 try{
  await prepareImpactSamples(ctx);const bank=new ImpactSamples(ctx,p.out as unknown as GainNode);
  try{
   authored.forEach(([group,files])=>files.forEach((file,i)=>{
    // Select a specific take; mastering, pan, bus connection and encoded-asset identity remain production.
    rng.mockReturnValue((i+.5)/files.length);expect(bank.play(group as ImpactGroup,.7,-.3)).toBe(true);
    const voice=p.voices().at(-1)!;expect(voice.file).toBe('assets/audio/sfx/'+file);expect(voice.chain()).toContain(p.out);
   }));
   expect(new Set(p.voices().map(v=>v.file)).size).toBe(45);
  }finally{bank.destroy();}
 }finally{rng.mockRestore();p.cleanup();}
});

it('a missing take preserves its two siblings; a fully missing family yields to fallback without losing another',async()=>{
 const p=audioProbe(),ctx=p.ctx as unknown as AudioContext,rng=vi.spyOn(Math,'random').mockReturnValue(0);
 try{
  for(const file of [banks['blade-light'][0],...banks['flesh-heavy']])p.fail('assets/audio/sfx/'+file);
  await prepareImpactSamples(ctx);const bank=new ImpactSamples(ctx,p.out as unknown as GainNode);
  try{
   expect(bank.has('blade-light')).toBe(true);expect(bank.has('flesh-heavy')).toBe(false);
   expect(bank.play('blade-light',1,0)).toBe(true);expect(bank.play('blade-light',1,0)).toBe(true);
   expect(p.voices().map(n=>n.file)).toEqual(banks['blade-light'].slice(1).map(f=>'assets/audio/sfx/'+f));
   expect(bank.play('flesh-heavy',1,0)).toBe(false);expect(bank.play('shield-bash',1,0)).toBe(true);
  }finally{bank.destroy();}
 }finally{rng.mockRestore();p.cleanup();}
});
