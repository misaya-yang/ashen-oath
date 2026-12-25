import type Phaser from 'phaser';
import type {ProjectileViewState,VisualSettings} from '../../shared/types';
import {PROJECTILE_PAINT,activeFlightPaint} from './paintedProjectiles';

const TRACKS=22,POINTS=16,STEP_PIXELS=11;

interface Track {
  id:number; seen:number; head:number; count:number; returning:boolean;
  x:Float32Array; y:Float32Array;
  near:Phaser.GameObjects.Image;
  far:Phaser.GameObjects.Image;
}

/** Brushed strokes follow positions the live projectile really crossed.
 * The opaque head is drawn by the projectile renderer. Decorative layers
 * stay under actors and vanish on consumption or return reversal. */
export class PaintedFlightWake {
  private readonly tracks:Track[]=[];
  private readonly byId=new Map<number,Track>();
  private frame=0;
  constructor(scene:Phaser.Scene){
    const sprite=()=>scene.add.image(0,0,PROJECTILE_PAINT,0).setDepth(1270).setName('skill:flight-wake').setVisible(false).setBlendMode?.('ADD');
    for(let i=0;i<TRACKS;i++){
      this.tracks.push({id:-1,seen:0,head:0,count:0,returning:false,x:new Float32Array(POINTS),y:new Float32Array(POINTS),
        near:sprite(),far:sprite()});
    }
  }

  begin():void{this.frame++;}

  draw(shot:ProjectileViewState,dt:number,settings:VisualSettings):void{
    if(!settings.effects||shot.life<=0)return;
    const paint=activeFlightPaint(shot);
    if(!paint)return;
    let track=this.byId.get(shot.id);
    if(!track){
      track=this.tracks.find(t=>t.id<0);
      if(!track)return;
      track.id=shot.id;track.count=0;track.head=0;track.returning=!!shot.returning;
      this.byId.set(shot.id,track);
      track.near.setFrame(paint.wakeFrame);
      track.far.setFrame(paint.wakeFrame);
    }
    track.seen=this.frame;
    const x=shot.x,y=shot.y-shot.z;
    if(track.returning!==!!shot.returning){
      track.returning=!!shot.returning;track.count=0;track.head=0;
    }
    if(track.count===0||dt>0&&Math.hypot(x-track.x[track.head],y-track.y[track.head])>=STEP_PIXELS){
      track.head=(track.head+1)%POINTS;track.x[track.head]=x;track.y[track.head]=y;
      track.count=Math.min(POINTS,track.count+1);
    }

    let lastX=x,lastY=y,travel=0,midX=x,midY=y,midDist=0;
    for(let i=0;i<track.count;i++){
      const index=(track.head-i+POINTS)%POINTS,nx=track.x[index],ny=track.y[index];
      const step=Math.hypot(nx-lastX,ny-lastY),remain=paint.wakeLength-travel;
      if(step<=remain){
        lastX=nx;lastY=ny;travel+=step;
      }else{
        const u=remain/step;lastX+=(nx-lastX)*u;lastY+=(ny-lastY)*u;travel+=remain;
      }
      if(midDist===0&&travel>=paint.wakeLength*.37){midX=lastX;midY=lastY;midDist=travel;}
      if(travel>=paint.wakeLength)break;
    }
    if(midDist===0){midX=lastX;midY=lastY;}
    const soft=settings.reducedFlash?.49:1;
    const color=shot.returning?0xe1c9f9:paint.wakeColor;
    const width=paint.wakeWidth*Math.min(1,travel/36);
    // Blend adjacent sections at the join. They travel over the real bend,
    // and stay narrower than the live body along slow turns.
    this.stroke(track.near,midX,midY,x,y,width,paint.wakeAlpha*soft,color);
    this.stroke(track.far,lastX,lastY,midX,midY,width*.67,paint.wakeAlpha*.48*soft,color);
  }

  private stroke(im:Phaser.GameObjects.Image,x0:number,y0:number,x1:number,y1:number,width:number,alpha:number,color:number):void{
    const dx=x1-x0,dy=y1-y0,d=Math.hypot(dx,dy);
    if(d<9){im.setVisible(false);return;}
    im.setVisible(true).setPosition((x0+x1)*.5,(y0+y1)*.5).setDisplaySize(d+8,width)
      .setRotation(Math.atan2(dy,dx)).setTint(color).setAlpha(alpha);
  }

  end():void{
    for(const track of this.tracks)if(track.id>=0&&track.seen!==this.frame)this.release(track);
  }

  private release(track:Track):void{
    this.byId.delete(track.id);track.id=-1;track.near.setVisible(false);track.far.setVisible(false);
  }

  clear():void{for(const track of this.tracks)if(track.id>=0)this.release(track);}
  destroy():void{for(const track of this.tracks){track.near.destroy();track.far.destroy();}this.byId.clear();}
}
