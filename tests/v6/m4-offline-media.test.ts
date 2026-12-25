import {createHash} from 'node:crypto';
import {basename} from 'node:path';
import {describe,expect,it} from 'vitest';
import {clipFormat,fileBytes,localClips} from './support/offlineAudioProbe';
import inventory from '../../assets/manifest-v2.json';
import groups from '../../src/game/audio/impact-samples.json';
const themes=['boss','dungeon','ending','town','vault'].map(x=>'assets/audio/bgm/bgm-'+x+'.ogg');
const original=(s:string)=>/^(knifeSlice2?|drawKnife1|impact(?:Bell_heavy|Metal_medium|Plate_light|Punch_heavy|Punch_medium|Soft_medium|Wood_medium)_00[012])\.ogg$/.test(basename(s));
const sha=(b:Uint8Array)=>createHash('sha256').update(b).digest('hex');
describe('M4 • distributable local recordings, not labels or generated runtime stand-ins',()=>{
 it('the five distinct complete stereo Ogg programmes meet the 4 MB and per-file budgets',()=>{
  const files=localClips().filter(n=>n.includes('/bgm/bgm-'));expect(files.sort()).toEqual(themes);
  const sizes:number[]=[],digests=new Set<string>();
  for(const f of files){const bytes=fileBytes(f),ogg=clipFormat(bytes);sizes.push(bytes.length);digests.add(sha(bytes));
   expect(ogg.channels,f).toBe(2);expect(ogg.duration,f).toBeGreaterThanOrEqual(20);expect(ogg.rate,f).toBeGreaterThanOrEqual(44100);
   // Header/page and final Opus padding modestly affect measured average versus the nominal encoder rate.
   expect(ogg.kbps,f).toBeGreaterThanOrEqual(94);expect(ogg.kbps,f).toBeLessThanOrEqual(131);
   expect(bytes.length,f).toBeLessThanOrEqual(800000);}
  expect(sizes.reduce((a,b)=>a+b,0)).toBeLessThanOrEqual(4000000);expect(digests.size).toBe(5);
 });
 it('preserves the 24 previous recordings byte-for-byte and ships at least 30 more distinct complete playable streams',()=>{
  const files=localClips().filter(n=>n.includes('/sfx/')),old=files.filter(original).sort(),next=files.filter(n=>!original(n));
  const h=createHash('sha256');for(const f of old)h.update(basename(f)).update('\0').update(createHash('sha256').update(fileBytes(f)).digest());
  expect(old).toHaveLength(24);expect(h.digest('hex')).toBe('e484b5e91a4a95be228b414ab666a04fa427463e569d0e8794fcd089132b6e8a');
  expect(next.length).toBeGreaterThanOrEqual(30);
  const decoded=next.map(f=>{const bytes=fileBytes(f),m=clipFormat(bytes);expect(m.duration,f).toBeGreaterThan(.025);
   expect(m.duration,f).toBeLessThan(6);expect(m.channels,f).toBeGreaterThan(0);return sha(bytes);});
  expect(new Set(decoded).size).toBe(next.length);
  const routed=Object.values(groups).flat();
  for(const f of next)expect(routed,basename(f)+' exists on disk but is unreachable from the actual bank').toContain(basename(f));
 });
 it('every catalogue SHA and length refers to real bytes the offline launcher can actually serve',()=>{
  const rows=inventory.files.filter(e=>e.kind==='audio'),files=localClips();expect(rows.length).toBeGreaterThanOrEqual(59);
  for(const f of files){const record=rows.find(r=>r.path===f),bytes=fileBytes(f);
   expect(record,f).toBeDefined();expect(record!.sha256,f).toBe(sha(bytes));expect(record!.bytes,f).toBe(bytes.length);}
 });
});
