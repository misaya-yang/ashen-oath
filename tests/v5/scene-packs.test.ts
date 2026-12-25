import {it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {scenePacks} from '../../tools/scenePacks';

// A corrupt offset would substitute somebody else's pose, even when every
// URL still returns 200. Reassemble every delivered image from build output.
it('publishes byte-exact slices for contiguous images without repacking the boot screen',()=>{
 const plugin=scenePacks();
 const config=(plugin.config as ()=>{define:Record<string,string>})();
 const slices=JSON.parse(config.define['import.meta.env.ASHEN_SHEETS']) as Record<string,[string,number,number,number,string]>;
 const outputs=new Map<string,Buffer>();
 (plugin.generateBundle as ()=>void).call({emitFile:({fileName,source}:{fileName:string;source:Buffer})=>outputs.set(fileName,source)});
 const paths=Object.keys(slices);
 expect(paths.length).toBeGreaterThan(outputs.size*2);
 expect(paths).not.toContain('assets/bg-sanctuary-hd.webp');
 for(const [path,[file,offset,length,total]] of Object.entries(slices)){
  const bytes=outputs.get(file)!;
  expect(bytes.length).toBe(total);
  expect(bytes.subarray(offset,offset+length).equals(readFileSync(path)),path).toBe(true);
 }
});
