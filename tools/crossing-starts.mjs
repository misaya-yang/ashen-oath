// Offline preparation only. The keyboard replay always starts in room one.
// No checkpoint, slain enemy, spent cooldown or open door is supplied.
import {createServer} from 'vite';
import {isAbsolute,join} from 'node:path';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const out=process.argv[2];
assert(out && isAbsolute(out),'Pass a new absolute directory for isolated saves');
mkdirSync(out);
const server=await createServer({configFile:false,logLevel:'error',appType:'custom',server:{middlewareMode:true,watch:null,ws:false,hmr:false},optimizeDeps:{noDiscovery:true}});
try{
  const load=name=>server.ssrLoadModule('/src/'+name+'.ts');
  const {Campaign}=await load('domain/Campaign'),{creditXP,xpNeeded}=await load('domain/progression');
  const {PROFESSIONS}=await load('data/professions'),{content}=await load('data/content');
  const {crossings}=await load('data/crossings'),{forgeMarkKey}=await load('domain/crossingForge');
  const {ASHEN_VOWS}=await load('data/v7Endgame');
  const {restoreCampaign}=await load('save/migrate');
  const jobs=['swordsman','mage','paladin','assassin','guardian','priest','elementalist'];
  const mixes=[['hearth','astral'],['astral','gale'],['breaker','hearth'],['gale','breaker'],
    ['vigil','reliquary'],['reliquary','vigil'],['astral','hearth']];
  for(const [i,job] of jobs.entries()){
    for(let n=0;n<4;n++){
      const site=crossings[(i+[0,2,5,3][n])%crossings.length];
      const difficulty=n?'challenge':'standard';
      const c=Campaign.newPrologueGame(PROFESSIONS[job]?.baseClass??job,difficulty,null,PROFESSIONS[job]?job:undefined);
      assert(c.completePrologueRescue(true));
      const s=c.state;
      for(const d of crossings){
        s.quests[d.mission]='complete';
        s.clears[d.parent]=1;s.claims['first:'+d.parent]=true;
        s.defeated.push(content.dungeons[d.parent].boss);
      }
      while(s.level<24)creditXP(s,xpNeeded(s.level)-s.xp);
      const slots=['weapon','coat','greaves','boots','charm'];
      s.gear={version:1,storyUnified:true,
        materials:{iron:54,dust:46,cores:5},
        items:slots.map((slot,k)=>({slot,id:'runway-'+slot,level:3,roll:.75,rarity:'epic',
          setId:mixes[i][k<3?0:1],affixes:{attackPct:3,critPct:3,maxHp:18}})),
        equipped:Object.fromEntries(slots.map(slot=>[slot,'runway-'+slot]))};
      s.runes=3000;s.huntSeals=4;
      s.settings.effects=true;s.settings.muted=true;s.runCounter=17*i+3*n+24;
      if(n){
        s.clears[site.id]=n;
        s.claims['first:'+site.id]=true;
        s.flags[forgeMarkKey(site.id)]=true;
      }
      if(n===2){
        for(const [id,rank] of Object.entries({boss_remix:1,volatile_grounds:1,
            relentless_cadence:1,scarce_flasks:1,ashen_timer:1}))assert(c.setAshenVow(id,rank));
      }
      if(n===3)for(const vow of ASHEN_VOWS)assert(c.setAshenVow(vow.id,vow.maxRank));
      assert(c.travelTown(site.town));
      assert(c.enterDungeon(site.id,difficulty));
      const saved=restoreCampaign(JSON.parse(JSON.stringify(c.state)),null);
      assert.equal(saved.run.room,site.rooms[0].key);assert.equal(saved.run.checkpoint,null);
      assert.equal(saved.run.vowHeat??0,[0,0,10,20][n]);
      assert.equal(saved.profession??saved.classId,job);
      const branch=n===2?'road':n===0&&i%2?'road':'risk';
      const rooms=site.rooms.map(({key,width,exits,objects,escort,chief})=>({key,width,exits,objects,escort,chief}));
      writeFileSync(join(out,job+'-'+n+'.json'),JSON.stringify({job,slug:site.slug,branch,difficulty,rooms,saved}),{flag:'wx'});
    }
  }
}finally{await server.close();}
