import {expect,it} from 'vitest';
import {runtime} from '../../src/game/Runtime';
import {stabilizeQuadTextureCount} from '../../src/game/rendering/StableQuadBatch';

it('multi-texture batches reuse one capacity shader while single-texture batches stay unchanged',()=>{
 const calls:number[]=[];
 const node={maxTexturesPerBatch:4,renderOptions:{multiTexturing:true},finalizeTextureCount(count:number){calls.push(count);}};
 stabilizeQuadTextureCount(node as never);
 node.finalizeTextureCount(2);node.finalizeTextureCount(3);node.renderOptions.multiTexturing=false;node.finalizeTextureCount(1);
 expect(calls).toEqual([4,4,1]);
});

it('performance history retains a full minute of recent samples without unbounded arrays or front shifting',()=>{
 runtime.timings.frame.length=0;runtime.timings.update.length=0;
 for(let i=0;i<3605;i++)runtime.metric(i,i+.25,i%11);
 expect(runtime.timings.frame).toHaveLength(3600);expect(runtime.timings.update).toHaveLength(3600);
 expect(Math.min(...runtime.timings.frame)).toBe(5);expect(Math.max(...runtime.timings.frame)).toBe(3604);
 expect(runtime.timings.frame).toContain(3600);expect(runtime.timings.frame).not.toContain(0);
 expect(runtime.timings.update[runtime.timings.frame.indexOf(3604)]).toBe(3604.25);
 expect(runtime.timings.objects).toBe(3604%11);expect(runtime.timings.peakObjects).toBe(10);
 runtime.timings.frame.length=0;runtime.timings.update.length=0;
});
