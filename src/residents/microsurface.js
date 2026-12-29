import * as T from 'three';
import {rng,TAU,clamp} from '../base/space.js';

// Local texel detail for resolved hair and skin. The long locks sample a
// white field along the measured flow. The shorter coils use a continuous
// relief map of crossing loops. Tile the fibre field before differentiating.
export function microsurface(){
  const n=128,random=rng(11627);
  const field=new Float32Array(n*n),data=new Uint8Array(n*n*4);
  const index=(x,y)=>(x&127)+(y&127)*n;
  function deposit(x,y,value){
    const i=Math.floor(x),j=Math.floor(y),s=x-i,t=y-j;
    field[index(i,j)]+=(1.-s)*(1.-t)*value;
    field[index(i+1,j)]+=s*(1.-t)*value;
    field[index(i,j+1)]+=(1.-s)*t*value;
    field[index(i+1,j+1)]+=s*t*value;
  }
  for(let i=0;i<383;i++){
    const x=random(0,n),y=random(0,n),view=random(0,TAU),start=random(0,TAU);
    const c=Math.cos(view),s=Math.sin(view);
    const rx=random(2.,7.55),ry=rx*random(.39,.95),ink=random(.34,1.);
    const steps=Math.ceil(rx*TAU*2);
    for(let j=0;j<steps;j++){
      const t=j/steps,a=start+t*TAU;
      const u=rx*Math.cos(a),v=ry*Math.sin(a);
      deposit(x+u*c-v*s,y+v*c+u*s,ink*Math.sin(Math.PI*t));
    }
  }
  const mean=field.reduce((a,b)=>a+b)/field.length;
  const shade=v=>Math.round(255*clamp(.5+v,0,1));
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=index(x,y);
    data[i*4]=Math.floor(random(0,256));
    data[i*4+1]=shade((field[i]-mean)*.246);
    data[i*4+2]=shade((field[index(x-1,y)]-field[index(x+1,y)])*.193);
    data[i*4+3]=shade((field[index(x,y+1)]-field[index(x,y-1)])*.193);
  }
  const film=new T.DataTexture(data,n,n,T.RGBAFormat,T.UnsignedByteType);
  film.name='Quay • fibre relief';
  film.wrapS=film.wrapT=T.RepeatWrapping;
  film.magFilter=T.LinearFilter;film.minFilter=T.LinearMipmapLinearFilter;
  film.generateMipmaps=true;
  film.needsUpdate=true;
  return film;
}

