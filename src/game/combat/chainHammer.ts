import type {Direction,Vec3} from '../../shared/types';

export function chainHammerPath(p:Vec3,side:Direction,reach:number,release:boolean):Vec3[]{
  const loom=(x:number,y:number,z:number)=>({x:p.x+side*x*reach,y:p.y+y,z:p.z+z});
  return release?[loom(.15,-37,103),loom(.60,-19,65),loom(.95,0,33),loom(.79,42,21)]:
    [loom(.18,-48,94),loom(.48,-10,74),loom(.93,0,62),loom(.65,40,49)];
}
