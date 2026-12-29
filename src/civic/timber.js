import {cut,S,tone,PI,sides} from './shop.js';

// One oil-finished slat with its own growth direction, radial end cut,
// eased edges and the slightly darker first few millimetres after the saw.
export function slat(g,material,index,[w,h,d],radius=.004,bowY=0,bowZ=0){
  const tint=1+Math.sin(index*16.707)*.077;
  const stock=tone(material,tint);
  if(g.far){g.board(stock,[0,0,0],[w,h,d],index);return;}
  const long=w>.7;
  if(!g.near&&long){g.board(stock,[0,0,0],[w,h,d],index);return;}
  const length=w*.5,r=Math.min(radius,.44*Math.min(h,d));
  const steps=g.near?3:1;
  const profile=[];
  for(let j=0;j<4;j++){
    const a=j===0||j===3?1:-1,b=j<2?1:-1;
    for(let k=0;k<=steps;k++){
      const angle=(j+k/steps)*PI*.5,ny=Math.cos(angle),nz=Math.sin(angle);
      profile.push([a*(h*.5-r)+ny*r,b*(d*.5-r)+nz*r,ny,nz]);
    }
  }
  const edge=Math.min(r*.53,.0022);
  const half=long?[0,.468,.702,.744,.795,length-.033,length-edge,length]:
    g.near?[0,.089,.167,length-.018,length-edge,length]:[0,.17,length];
  const xs=half.slice(1).reverse().map(x=>-x).concat(half);
  const textureW=Math.min(1,w/1.85),textureH=Math.min(.98,(h+d)*2/.464);
  const timber=cut(stock,(1-textureW)*((.379*index)%1),(1-textureH)*((.602*index+.18)%1),textureW,textureH);
  let circumference=0;
  const run=[0],M=profile.length;
  for(let j=0;j<M;j++){
    const a=profile[j],b=profile[(j+1)%M];
    circumference+=Math.hypot(b[0]-a[0],b[1]-a[1]);run.push(circumference);
  }
  const first=g.count;
  for(const x of xs){
    const u=x/length,bow=u*u,fade=length-Math.abs(x);
    const lip=fade<1e-6&&g.near;
    for(let j=0;j<=M;j++){
      const [a,b,ny,nz]=profile[j%M];
      const dx=(lip?.72*Math.sign(x):0)-(ny*bowY+nz*bowZ)*2*u/length;
      const scale=1/Math.sqrt(dx*dx+1);
      const y=a+bowY*bow-(lip?edge*ny:0),z=b+bowZ*bow-(lip?edge*nz:0);
      const dry=(lip?.72:fade<.01?.834:1)*(.97+.076*Math.max(ny,nz*.65));
      g.point(timber,x,y,z,dx*scale,ny*scale,nz*scale,(u+1)*.5,run[j]/circumference,dry);
    }
  }
  g.join(M,xs.length-1,first);
  const cutFace=tone(S.end,tint);
  for(const sign of sides){
    const lower=g.count;
    const start=first+(sign>0?(xs.length-1)*(M+1):0);
    g.point(cutFace,length*sign,bowY,bowZ,sign,0,0,.5,.5,.869);
    for(let j=0;j<M;j++){
      const y=g.pos[3*(start+j)+1],z=g.pos[3*(start+j)+2];
      g.point(cutFace,length*sign,y,z,sign,0,0,.5+(z-bowZ)/d,.5+(y-bowY)/h,.837);
      g.triangle(lower,lower+j+1,lower+(j+1)%M+1,sign<0);
    }
  }
}

// A single strip of bent plate. x is across the strip, the centreline is
// specified in the y,z plane. Reverse faces and turned edges are physical.
export function strip(g,s,x,path,w,t){
  const m=path.length,edge=Math.min(.002,.194*w,.19*t);
  const section=[];
  for(const [a,b] of [[1,1],[-1,1],[-1,-1],[1,-1]]){
    if(g.near){
      const along=a===b?1:0;
      section.push([a*(w*.5-edge*(1-along)),b*(t*.5-edge*along)],
        [a*(w*.5-edge*along),b*(t*.5-edge*(1-along))]);
    }else section.push([a*w*.5,b*t*.5]);
  }
  const per=section.length;
  const profile=path.map(([y,z],j)=>{
    const a=path[Math.max(j-1,0)],b=path[Math.min(j+1,m-1)];
    const l=Math.hypot(b[0]-a[0],b[1]-a[1]);
    return [y,z,(b[0]-a[0])/l,(b[1]-a[1])/l];
  });
  const at=(i,j)=>{
    const [a,b]=section[i%per],[y,z,ty,tz]=profile[j];
    return [x+a,y-tz*b,z+ty*b];
  };
  const first=g.count;
  g.patch(s,per,m-1,(_u,_v,i,j)=>at(i,j),{flip:true,wrapU:true});
  if(!g.near){
    // Thin flat stock needs face normals instead of four rounded corners.
    for(let j=0;j<m;j++)for(let i=0;i<=per;i++){
      const k=(first+j*(per+1)+i)*3;
      const sign=section[i%per][1]>0?1:-1;
      g.nor[k]=0;
      g.nor[k+1]=Math.round(-profile[j][3]*sign*32767);
      g.nor[k+2]=Math.round(profile[j][2]*sign*32767);
    }
  }
  for(const sign of sides){
    const j=sign===1?m-1:0;
    const k0=g.count;
    const [y,z,ty,tz]=profile[j];
    g.point(s,x,y,z,0,ty*sign,tz*sign,.5,.5);
    for(let i=0;i<per;i++){
      const [a,b]=section[i];
      g.point(s,...at(i,j),0,ty*sign,tz*sign,.5+a/w,.5+b/t);
      g.triangle(k0,k0+1+i,k0+1+(i+1)%per,sign>0);
    }
  }
}
