// App can select a real slot and stage its save without a renderer. The
// first committed destination starts Phaser exactly once; only scene arrival
// (Runtime.attachScene), not successful download, is allowed to write it.
export function createEntryGate(){
 let started=false,destination:string|undefined;
 const listeners=new Set<()=>void>();
 return {started:()=>started,peek:()=>destination,
  subscribe:(fn:()=>void)=>{listeners.add(fn);return ()=>{listeners.delete(fn);};},
  request:(scene:string)=>{if(started)return;started=true;destination=scene;for(const fn of listeners)fn();},
  arrive:()=>{const scene=destination;destination=undefined;return scene;}
 };
}
export const firstJourney=createEntryGate();
