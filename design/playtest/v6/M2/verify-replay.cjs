// Independent, falsifiable checkpoints; does not score aesthetics.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),base=__dirname;
const from=n=>JSON.parse(fs.readFileSync(path.join(base,n), 'utf8')),phases=['before','candidate'];
const [old,now]=phases.map(n=>from(n+'-deterministic.json'));const captures={};
for(const ref of old.runs){const c=now.runs.find(s=>s.scene===ref.scene);assert(c);for(const k of ['seed','room','site','opening','maxAlive','actions','contacts','shots','samples'])assert.deepEqual(c[k],ref[k],c.scene+' altered '+k);
const baseMarks=ref.marks.map(z=>z.filter((_,i)=>i!==5)),nowMarks=c.marks.map(z=>z.filter((_,i)=>i!==5));assert.deepEqual(nowMarks,baseMarks,'changed warning timing/geometry: '+c.scene);
captures[c.scene]={opening:c.opening,maxAlive:c.maxAlive,events:c.actions.length,contacts:c.contacts.length,marks:c.marks.length};}
const [crowd,marshal,guard]=now.runs;assert.equal(crowd.opening,10);assert(crowd.contacts.filter(c=>c[0]===152&&c[3]==='player').length>=2&&crowd.samples.some(s=>s.p[2]>0&&s.p[3]===-1));const edict=marshal.marks.find(m=>m[3]==='ritual-circle'&&m[4]==='frontier_night07-edict');assert.equal(edict[5],'danger');const safe=marshal.marks.find(m=>m[3]==='ritual-safe');assert.equal(safe[5],'none');const duos=guard.marks.filter(m=>m[4]==='bellsentinel-1');assert.deepEqual(duos.map(v=>v[5]),['guard','guard']);assert.equal(guard.contacts[0][0],112);assert.equal(guard.contacts[0][2],'parry');assert.equal(guard.contacts[1][0],136);assert.equal(guard.contacts[1][6],69);
console.log(JSON.stringify({status:'passed',captures,notice:'Checks live combat model/output only, no claim about final pixels.'},null,2));
