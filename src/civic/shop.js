import * as T from 'three';
import {Bench,finish,X,Y,Z,sides,TAU,PI,v3,between,shift} from '../cycles/workshop.js';
export {X,Y,Z,sides,TAU,PI,v3,between,shift};

// Coordinates in scripts/civic/atlas.py, measured from the top-left. Keep the
// print edges and marked metal swatches away from neighbour mips.
const cells={
  timber:[0,0,1024,256],stone:[0,256,512,512],
  steel:[512,256,256,256],coat:[768,256,256,256],sack:[512,512,256,256],
  brass:[768,512,128,128],sole:[896,512,128,128],glaze:[768,640,128,128],kraft:[896,640,128,64],end:[896,704,128,64],
  paper:[0,768,192,192],glass:[192,768,192,192],metal:[384,768,192,192],screen:[576,768,256,192],
  flower:[880,768,96,96],label:[0,960,256,64],water:[256,960,256,64],
  works:[512,960,256,64],mail:[768,960,256,64],
};
const tileNames=Object.keys(cells);

export function swatch(name,color=0xffffff,dye=0){
  const id=tileNames.indexOf(name),s=finish(id+20,color,Math.round(dye*255));
  const [x,y,w,h]=cells[name];
  const p=h<100?4:h<200?7:11;
  s.area=[x+p,1024-y-h+p,w-2*p,h-2*p];
  return s;
}
export const S={
  steel:swatch('steel',0xe1e0db),nickel:swatch('steel',0xfffff6),iron:swatch('steel',0x665e55),
  gun:swatch('steel',0x4f5250),cast:swatch('coat',0x303a3b),lock:swatch('coat',0x202824),
  paint:swatch('coat',0xffffff,1),seal:swatch('sole',0x393932),rubber:swatch('sole',0x292928),
  sole:swatch('sole',0x4b473e),cove:swatch('sole',0x171817),linen:swatch('sack',0xeee4d4),
  strap:swatch('sack',0x555441),hem:swatch('sack',0x774226),web:swatch('sack',0xffffff,1),
  enamel:swatch('coat',0xeddfbf),amber:swatch('coat',0xd99755),silt:swatch('sole',0x827366),
  green:swatch('coat',0x2a635c),stone:swatch('stone'),ash:swatch('timber',0xb2a293),
  wood:swatch('timber',0xdaaa88),end:swatch('end',0xd4bc9b),glaze:swatch('glaze',0x539691),brass:swatch('brass'),
  brassDark:swatch('brass',0xa9856c),kraft:swatch('kraft'),label:swatch('label'),
  paper:swatch('paper'),glass:swatch('glass'),metal:swatch('metal'),
  works:swatch('works'),water:swatch('water'),mail:swatch('mail'),flower:swatch('flower'),screen:swatch('screen'),
};
export function tone(s,amount){return {...s,rgb:s.rgb.map(v=>v*amount)};}
export function cut(s,x,y,w,h){
  const [a,b,c,d]=s.area;
  return {...s,area:[a+c*x,b+d*y,c*w,d*h]};
}
const q=new T.Quaternion(),e=new T.Euler(),n=new T.Vector3(),p=new T.Vector3();

export class Shop extends Bench {
  constructor(level){super(level,true);}

  point(s,x,y,z,nx,ny,nz,u,v,brightness=1){
    const i=this.count++,j=i*3;
    if(i===this.palette.length)this.reserve(i*2);
    this.pos[j]=x;this.pos[j+1]=y;this.pos[j+2]=z;
    this.nor[j]=Math.round(nx*32767);this.nor[j+1]=Math.round(ny*32767);this.nor[j+2]=Math.round(nz*32767);
    const r=s.area;
    this.uv[i*2]=Math.round((r[0]+r[2]*Math.max(0,Math.min(1,u)))*(65535/1024));
    this.uv[i*2+1]=Math.round((r[1]+r[3]*Math.max(0,Math.min(1,v)))*(65535/1024));
    this.tint[j]=s.rgb[0]*brightness;this.tint[j+1]=s.rgb[1]*brightness;this.tint[j+2]=s.rgb[2]*brightness;
    this.palette[i]=s.palette;
    this.coating[i]=s.tile;
  }

  // Group without a scene node. Normals and position are transformed once.
  pose(at,rotation,build){
    const start=this.count;
    build();
    q.setFromEuler(e.set(...rotation));
    for(let k=start*3;k<this.count*3;k+=3){
      p.fromArray(this.pos,k).applyQuaternion(q);
      this.pos[k]=p.x+at[0];this.pos[k+1]=p.y+at[1];this.pos[k+2]=p.z+at[2];
      n.fromArray(this.nor,k).applyQuaternion(q);
      this.nor[k]=Math.round(T.MathUtils.clamp(n.x,-32767,32767));
      this.nor[k+1]=Math.round(T.MathUtils.clamp(n.y,-32767,32767));
      this.nor[k+2]=Math.round(T.MathUtils.clamp(n.z,-32767,32767));
    }
  }

  // Slot in a recessed button, below the catching edge of the rim.
  screw(at,axis,r=.005,s=S.steel){
    if(!this.near)return;
    this.turn(s,at,axis,[[-.18*r,.91*r],[.08*r,r],[.32*r,.79*r],[.33*r,.38*r],[.09*r,.38*r]],12);
    this.barrel(S.lock,at,axis,.39*r,.26*r,6);
  }

  // A folded blade or a rectangular rail between exact centres.
  rail(s,from,to,w,d=w,r=0){
    const v=v3(to).sub(v3(from)),length=v.length();
    const m=new T.Matrix4();
    // The first width remains along X for a member in the YZ plane.
    const a=v.clone().normalize();
    const b=Math.abs(a.x)>.96?new T.Vector3(0,0,1):new T.Vector3(1,0,0);
    b.addScaledVector(a,-b.dot(a)).normalize();
    const rot=new T.Euler().setFromRotationMatrix(m.makeBasis(b,a,b.clone().cross(a)));
    this.box(s,between(from,to,.5),[w,length,d],r,rot.toArray());
  }

  // A mm-scale strip of timber or accent cut from a wider board. Align U
  // with the long axis on both faces, even through a section of curved seat.
  board(s,p,scale,index=0,r=.003,rotation=null){
    const [w,h,d]=scale;
    const v=Math.min(.96,Math.max(h,d)/.446),u=Math.min(1,w/1.8);
    const a=(index*.618034)%1,b=(index*.381966+.13)%1;
    const wood=cut(s,(1-u)*b,(1-v)*a,u,v);
    this.box(wood,p,scale,r,rotation);
  }
}
