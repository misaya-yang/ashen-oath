import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {painted} from '../../src/game/animation/frameModel';
import {mageClip,MAGE_HEIGHT,samplePaintedMage} from '../../src/game/animation/mageRig';
import {curatedPose} from '../../src/game/animation/rigSheets';
import {skillVaultFrame} from '../../src/game/animation/skillVaultArt';
import {SWORD_HEIGHT} from '../../src/game/animation/weaponGeometry';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type ClassId,type CombatEvent,type ProfessionId} from '../../src/shared/types';

const jobs:readonly (readonly [ClassId|ProfessionId,number])[]=[
  ['swordsman',6],['mage',3],['paladin',6],['assassin',5],['guardian',4],['priest',4],['elementalist',4],
];

it.each(jobs)('%s plays a complete sequence of painted normal attacks', (job,count)=>{
  const native=job==='mage'||job==='swordsman';
  const campaign=Campaign.newGame(job==='mage'?'mage':'swordsman','standard',null);
  if(!native)expect(campaign.switchProfession(job)).toBe(true);
  const sim=new CombatSystem({player:campaign.getLoadout(),enemies:[],width:1530,
    difficulty:'standard',spawn:{x:400,y:445}});
  const contactCels=new Set<string>(),moves=new Set<string>();
  try{
    for(let beat=0;beat<count;beat++){
      const startup:string[]=[],active=new Set<string>(),recovery=new Set<string>();
      let owned=false,projectiles:CombatEvent[]=[];
      for(let frame=0;frame<36;frame++){
        sim.update(1/60,frame===0?{...EMPTY_INPUT,lightPressed:true}:EMPTY_INPUT);
        const events=sim.drainEvents(),player=sim.player,action=player.action;
        if(!action){
          if(owned)break;
          continue;
        }
        owned=true;
        moves.add(action.id);
        const cel=player.profession?skillVaultFrame(player):player.classId==='mage'?
          painted(samplePaintedMage(player,mageClip(player),0),MAGE_HEIGHT):
          painted(curatedPose('hero_sword',action)!,SWORD_HEIGHT);
        if(!cel)throw new Error('No painted frame for '+action.id);
        const key=cel.key+'/'+cel.frame;
        if(action.phase==='startup')startup.push(key);
        if(action.phase==='active'){
          if(active.size===0)contactCels.add(key);
          active.add(key);
        }
        if(action.phase==='recovery')recovery.add(key);
        projectiles.push(...events.filter(e=>e.type==='projectile'&&e.phase==='release'&&e.moveId===action.id));
        if(events.some(e=>e.type==='projectile'&&e.phase==='release'&&e.moveId===action.id)){
          const x=player.x+(cel.emit[0]-cel.origin[0])*cel.scale*action.dir*cel.facing;
          const z=player.z+(cel.origin[1]-cel.emit[1])*cel.scale;
          expect(projectiles.at(-1)?.x).toBeCloseTo(x,6);
          expect(projectiles.at(-1)?.z).toBeCloseTo(z,6);
        }
      }
      expect(startup.length).toBeGreaterThanOrEqual(2);
      if(job==='swordsman')expect(startup.slice(-3)).toEqual(Array<string>(3).fill(startup.at(-1)!));
      expect(active.size).toBeGreaterThanOrEqual(2);
      expect([...recovery].some(key=>!active.has(key))).toBe(true);
      if(job==='mage'||job==='elementalist')expect(projectiles.length).toBeGreaterThan(0);
    }
    expect(moves.size).toBe(count);
    expect(contactCels.size).toBe(count);
  }finally{sim.dispose();}
});
