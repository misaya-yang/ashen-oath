import {memo} from 'react';
import type {DungeonDefinition,RoomDefinition} from '../data/content';
import {isRoomArchetype,ROOM_ARCHETYPE_META,type RoomArchetype} from '../data/v7ArenaMechanics';
import type {Expedition} from '../domain/types';

// The bell is a physical crossing, not a normal automatic exit, but it still
// connects the two rescue rooms to their original lane on the map.
function links(room:RoomDefinition|undefined):readonly string[]{
  if(!room)return [];
  return room.bellPassage?[...room.exits,room.bellPassage]:room.exits;
}
function resolveArchetype(room:RoomDefinition,run:Expedition):RoomArchetype|null{
  const explicit=room.archetype??run.roomArchetypes?.[room.key];
  return explicit&&isRoomArchetype(explicit)?explicit:null;
}

function ArchetypeNode({archetype,x,y,isCur,isVisited,isSeen,clear}:{
  archetype:RoomArchetype;x:number;y:number;isCur:boolean;isVisited:boolean;isSeen:boolean;clear:boolean;
}){
  const meta=ROOM_ARCHETYPE_META[archetype];
  const fill=isCur?(clear?'#76ddbc':meta.color):isVisited?meta.color:isSeen?meta.color:'#202d3b';
  const stroke=isCur?'#fffbeb':isSeen?'rgba(241,245,249,.82)':'rgba(100,116,139,.38)';
  const op=isCur?1:isVisited?.72:isSeen?.95:.38;
  const sw=isCur?1.9:1.25;
  return <g data-room-archetype={archetype} opacity={op}>
    <title>{meta.label+' · '+meta.tag}</title>
    {archetype==='combat'&&<>
      <rect x={x-6} y={y-5} width={12} height={10} rx={2.5} fill={fill} stroke={stroke} strokeWidth={sw}/>
      <polygon points={`${x},${y-2.5} ${x+2.4},${y} ${x},${y+2.5} ${x-2.4},${y}`} fill="#fffbeb" opacity={.85}/>
    </>}
    {archetype==='elite'&&<>
      <polygon points={`${x},${y-7} ${x+6.5},${y-3.5} ${x+5.2},${y+2.5} ${x},${y+7} ${x-5.2},${y+2.5} ${x-6.5},${y-3.5}`}
        fill={fill} stroke={stroke} strokeWidth={sw}/>
      <path d={`M${x-2.8} ${y-2.2}L${x+2.8} ${y+2.8}M${x+2.8} ${y-2.2}L${x-2.8} ${y+2.8}`} stroke="#fff5f5" strokeWidth={1.3} strokeLinecap="round"/>
    </>}
    {archetype==='altar'&&<>
      <polygon points={`${x-6.5},${y-5.5} ${x+6.5},${y-5.5} ${x},${y+5.5}`} fill={fill} stroke={stroke} strokeWidth={sw}/>
      <line x1={x-3.5} y1={y+6.8} x2={x+3.5} y2={y+6.8} stroke={stroke} strokeWidth={1.4} strokeLinecap="round"/>
    </>}
    {archetype==='hazard'&&<>
      <polygon points={`${x-3.5},${y-6} ${x+3.5},${y-6} ${x+7},${y} ${x+3.5},${y+6} ${x-3.5},${y+6} ${x-7},${y}`}
        fill={fill} stroke={stroke} strokeWidth={sw}/>
      <circle cx={x} cy={y} r={2} fill="#1c1917" stroke="#fef3c7" strokeWidth={.9}/>
    </>}
    {archetype==='echo'&&<>
      <polygon points={`${x},${y-6.8} ${x+6.8},${y} ${x},${y+6.8} ${x-6.8},${y}`}
        fill={isCur?fill:'rgba(13,26,31,.88)'} stroke={isCur?'#fffbeb':meta.color} strokeWidth={isCur?2:1.75}/>
      <circle cx={x} cy={y} r={2.2} fill={isCur?'#fffbeb':'#99f6e4'}/>
    </>}
    {archetype==='boss'&&<>
      <rect x={x-6.5} y={y-5} width={13} height={10} rx={2} fill={fill} stroke={stroke} strokeWidth={sw}/>
      <path d={`M${x-5} ${y-5.2}L${x-4.2} ${y-9.2}L${x-1.6} ${y-6.8}L${x} ${y-10.2}L${x+1.6} ${y-6.8}L${x+4.2} ${y-9.2}L${x+5} ${y-5.2}Z`}
        fill="#fde047" stroke="#78350f" strokeWidth={.7}/>
      <circle cx={x} cy={y} r={2.1} fill="#fffbeb"/>
    </>}
    {isCur&&<path d={'M'+(x-4)+' '+(y-(archetype==='boss'?16:13))+'h8l-4 4Z'} fill="#fff5d2"/>}
  </g>;
}

export function Minimap({dungeon,run,clear}:{dungeon:DungeonDefinition;run:Expedition;clear:boolean}){
  if(run.delve?.mode==='endless'||dungeon.rooms.length<2)return null;
  // Expedition appends to visited in place. Include the count in the key so
  // entering a room *does* redraw, but footsteps and cooldown ticks do not.
  return <RouteChart dungeon={dungeon} run={run} roomKey={run.room} visited={run.visited} visitCount={run.visited.length} clear={clear}/>;
}
const RouteChart=memo(function RouteChart({dungeon,run,roomKey,visited,visitCount,clear}:{
  dungeon:DungeonDefinition;run:Expedition;roomKey:string;visited:readonly string[];visitCount:number;clear:boolean;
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
    for(const next of links(room)){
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
  const stepX=28,stepY=maxRow>1?24:20,padX=15,padY=18;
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
  for(const k of visited){for(const ex of links(byKey.get(k)))visible.add(ex);}
  for(const ex of links(curRoom))visible.add(ex);
  for(const r of dungeon.rooms)if(r.chief)visible.add(r.key);

  return <aside className="dungeon-minimap" aria-label="地牢小地图"
    style={{position:'fixed',top:104,right:14,zIndex:18,padding:'4px 6px',pointerEvents:'none'}}>
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" style={{display:'block'}}>
      {dungeon.rooms.flatMap(r=>links(r).map(ex=>{
        const a=pos.get(r.key),b=pos.get(ex);
        if(!a||!b)return null;
        const lit=visited.includes(r.key)&&visible.has(ex);
        return <line key={r.key+'->'+ex} data-bell-passage={r.bellPassage===ex||undefined} strokeDasharray={r.bellPassage===ex?'2 2':undefined} x1={a.x} y1={a.y} x2={b.x} y2={b.y}
          stroke={lit?'rgba(246,210,139,.65)':'rgba(148,163,184,.25)'} strokeWidth={lit?1.8:1.2}/>;
      }))}
      {dungeon.rooms.map(r=>{
        const p=pos.get(r.key)!;
        const isCur=r.key===roomKey;
        const isVisited=visited.includes(r.key);
        const isSeen=visible.has(r.key);
        const archetype=resolveArchetype(r,run);
        if(archetype){
          return <ArchetypeNode key={r.key} archetype={archetype} x={p.x} y={p.y}
            isCur={isCur} isVisited={isVisited} isSeen={isSeen} clear={clear}/>;
        }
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
