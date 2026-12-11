import type {ActorViewState} from '../../shared/types';

const W=1280,H=720;
const clamp=(n:number,l:number,h:number)=>Math.max(l,Math.min(h,n));
type Subject=Pick<ActorViewState,'x'|'y'|'z'|'dead'|'boss'|'action'>;

/** A tighter stage lens enlarges the entire world, not the bodies relative to their swords or hitboxes.
 * The attack envelope wins over the closer portrait shot. Coordinates returned are Phaser's
 * centre-origin scroll values, NOT the world rectangle's left/top at non-unit zoom. */
export class ExpeditionLens{
  zoom=1; x=0; y=0;
  private ahead=135;
  private ready=false;
  sample(width:number,hero:Pick<ActorViewState,'x'|'y'|'z'|'dir'>,foes:readonly Subject[],dt:number,renderX=hero.x){
    const decay=(rate:number)=>this.ready?1-Math.exp(-Math.max(0,dt)*rate):1;
    this.ahead+=((hero.dir>0?135:-115)-this.ahead)*decay(5.2);
    let left=renderX-122,right=renderX+122,top=hero.y-hero.z-164,bottom=hero.y+34,boss=false;
    for(const e of foes){
      if(e.dead)continue;
      const attacking=e.action?.phase==='startup'||e.action?.phase==='active';
      const dx=Math.abs(e.x-renderX);
      // Include a distant committed tell before it becomes a projectile. Don't pan after
      // waiting enemies that for this player were already outside the original 1280-wide view.
      if(dx>(attacking||e.boss?1080:685))continue;
      const margin=e.boss?158:90;
      left=Math.min(left,e.x-margin);right=Math.max(right,e.x+margin);
      top=Math.min(top,e.y-e.z-(e.boss?255:140));bottom=Math.max(bottom,e.y+24);
      boss||=e.boss;
    }
    left=clamp(left,0,width);right=clamp(right,0,width);top=clamp(top,0,H);bottom=clamp(bottom,0,H);
    const preferred=boss?1.12:1.25;
    // Frame the whole actionable rectangle. Back out promptly, drift back in slowly so
    // sword strikes and entering/leaving enemies don't pump the lens.
    const fit=clamp(Math.min(preferred,W/Math.max(1,right-left),H/Math.max(1,bottom-top+70)),1,preferred);
    this.zoom+=(fit-this.zoom)*decay(fit<this.zoom?10:1.4);
    const hx=W/(2*this.zoom),hy=H/(2*this.zoom);
    const low=right-hx,high=left+hx;
    const center=low>high?(low+high)/2:clamp(renderX+this.ahead,low,high);
    const cx=clamp(center,hx,width-hx);
    // Keep the near lane and boots above the action bar; give a tall launch some headroom.
    const cy=clamp(clamp(389,bottom-hy+47,top+hy-25),hy,H-hy);
    this.x+=(cx-W/2-this.x)*decay(10.5);this.y+=(cy-H/2-this.y)*decay(8.5);
    this.x=clamp(this.x,hx-W/2,width-hx-W/2);this.y=clamp(this.y,hy-H/2,H-hy-H/2);
    this.ready=true;return this;
  }
}
