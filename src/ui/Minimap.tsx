import {memo} from 'react';
import type {DungeonDefinition} from '../data/content';
import type {Expedition} from '../domain/types';

export function Minimap({dungeon,run,clear}:{dungeon:DungeonDefinition;run:Expedition;clear:boolean}){
  if(run.delve?.mode==='endless'||dungeon.rooms.length<2)return null;
  // Expedition appends to visited in place. Include the count in the key so
  // entering a room *does* redraw, but footsteps and cooldown ticks do not.
  return <RouteChart dungeon={dungeon} roomKey={run.room} visited={run.visited} visitCount={run.visited.length} clear={clear}/>;
}
const RouteChart=memo(function RouteChart({dungeon,roomKey,visited,visitCount,clear}:{
  dungeon:DungeonDefinition;roomKey:string;visited:readonly string[];visitCount:number;clear:boolean;
}){
  const byKey=new Map(dungeon.rooms.map(r=>[r.key,r]));
  const depth=new Map<string,number>();
  const start=dungeon.rooms[0].key;
  depth.set(start,0);
  const queue=[start];
  while(queue.length){
    const cur=queue.shift()!;
    const d=depth.get(cur)!;
    const room=byKey.get(cur);
    if(!room)continue;
    for(const next of room.exits){
      if(!depth.has(next)&&byKey.has(next)){depth.set(next,d+1);queue.push(next);}
    }
  }
  for(const r of dungeon.rooms)if(!depth.has(r.key))depth.set(r.key,dungeon.rooms.length-1);
  const cols=new Map<number,string[]>();
  for(const r of dungeon.rooms){
    const c=depth.get(r.key)!;
    const arr=cols.get(c)??[];
    arr.push(r.key);
    cols.set(c,arr);
  }
  const maxCol=Math.max(...cols.keys(),0);
  const maxRow=Math.max(...[...cols.values()].map(a=>a.length),1);
  const stepX=26,stepY=20,padX=14,padY=14;
  const pos=new Map<string,{x:number;y:number}>();
  for(const [c,keys] of cols){
    const offsetY=((maxRow-keys.length)*stepY)/2;
    keys.forEach((k,i)=>pos.set(k,{x:padX+c*stepX,y:padY+offsetY+i*stepY}));
  }
  const w=padX*2+maxCol*stepX;
  const h=padY*2+Math.max(0,maxRow-1)*stepY;
  const curRoom=byKey.get(roomKey);
  const visible=new Set<string>(visited);
  visible.add(roomKey);
  for(const k of visited){for(const ex of byKey.get(k)?.exits??[])visible.add(ex);}
  for(const ex of curRoom?.exits??[])visible.add(ex);
  for(const r of dungeon.rooms)if(r.chief)visible.add(r.key);

  return <aside className="dungeon-minimap" aria-label="地牢小地图"
    style={{position:'fixed',top:104,right:14,zIndex:18,padding:'4px 6px',pointerEvents:'none'}}>
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" style={{display:'block'}}>
      {dungeon.rooms.flatMap(r=>r.exits.map(ex=>{
        const a=pos.get(r.key),b=pos.get(ex);
        if(!a||!b)return null;
        const lit=visited.includes(r.key)&&visible.has(ex);
        return <line key={r.key+'->'+ex} x1={a.x} y1={a.y} x2={b.x} y2={b.y}
          stroke={lit?'rgba(246,210,139,.65)':'rgba(148,163,184,.25)'} strokeWidth={lit?1.8:1.2}/>;
      }))}
      {dungeon.rooms.map(r=>{
        const p=pos.get(r.key)!;
        const isCur=r.key===roomKey;
        const isVisited=visited.includes(r.key);
        const isSeen=visible.has(r.key);
        const fill=isCur?(clear?'#76ddbc':'#f7c766'):r.chief?'#cf5043':r.optional?'#6ab5d1':isVisited?'#b59c70':'#202d3b';
        const stroke=isCur?'#fffbeb':isSeen?'rgba(226,232,240,.7)':'rgba(100,116,139,.35)';
        if(r.optional&&!r.chief&&!isCur){
          return <polygon key={r.key} points={`${p.x},${p.y-6} ${p.x+6},${p.y} ${p.x},${p.y+6} ${p.x-6},${p.y}`}
            fill={fill} stroke={stroke} strokeWidth={1.3} opacity={isSeen?.95:.45}/>;
        }
        return <g key={r.key}>
          <rect x={p.x-6} y={p.y-5} width={12} height={10} rx={r.chief?2:2.5}
            fill={fill} stroke={stroke} strokeWidth={isCur?2:1.2} opacity={isSeen?1:.4}/>
          {isCur&&<path d={'M'+(p.x-4)+' '+(p.y-12)+'h8l-4 4Z'} fill="#fff5d2"/>}
          {r.chief&&<circle cx={p.x} cy={p.y} r={2} fill="#fef2f2"/>}
        </g>;
      })}
    </svg>
    <div className="route-caption">
      <span>{visitCount}/{dungeon.rooms.length} 间</span>
      <span data-route-clear={clear}>{clear?'已平定':curRoom?.chief?'首领':'探索中'}</span>
    </div>
  </aside>;
});
