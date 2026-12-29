import {GROVE} from '../grove/index.js';
import {H,pi,signs} from './site.js';

function plant(k,id,x,z,size,y=-H-.009,variant=-1){
  const spec=GROVE[id],margin=spec.radius*size+.068;
  if(x-margin< -28||x+margin>26||z-margin< -30||z+margin>30||y+H+spec.height*size>=14)
    throw Error('Lido planting outside the lot '+[id,x,z,size]);
  k.plant(id,x,y,z,size,variant,k.rng(-pi,pi),k.rng(.841,1.019));
  if(['pear','willow','plane'].includes(id))k.circle(x,z,spec.trunk*size+.038,y-.11,5.94);
}
function grove(k){
  // One deciduous windbreak at each end of the covered walk, leaving the
  // middle open to catch sunrise along the axis of the water.
  for(const [n,x,z,r,v] of [
    ['plane',-22.58,-22.91,.633,0],['plane',-22.176,21.162,.624,1],
    ['pear',-24.02,-9.036,.932,1],['pear',-22.146,11.136,.751,0],
    ['pear',-12.243,-25.702,1.021,0],['pear',11.34,-25.628,1.08,1],
    ['pear',23.536,-13.44,.621,0],['pear',23.481,11.472,.611,1],
    ['pear',-15.286,24.936,.892,1],['willow',16.013,26.221,.482,1]
  ])plant(k,n,x,z,r,-H-.01,v);

  const t=k.rng;
  for(const s of signs){
    for(let j=0;j<19;j++){
      const z=s*(4.487+j*1.131+t(-.41,.41));
      const x=t(-22.136,-20.869),size=t(.67,1.092);
      // The west side now has a second path at the lower level. Prune
      // each hedge to the verge so the paving stays clear at maturity.
      const radius=Math.min(x+23.052,-20.304-x);
      const hedge=s>0?Math.min(size,(radius-.023)/1.2):size;
      plant(k,j%4?'grass':'shrub',x,z,j%4?size:hedge);
      plant(k,j%4===2?'shrub':'grass',t(22.162,23.375),z+t(-.422,.447),t(.648,1.128));
    }
    for(let j=0;j<15;j++){
      const x=s*(3.181+j*1.272+t(-.33,.33));
      plant(k,j%3===1?'grass':'shrub',s*Math.max(Math.abs(x),3.392),t(-23.968,-23.072),t(.674,1.082));
      const z=t(24.358,25.637),size=t(.614,1.024),family=j%3?'shrub':'grass';
      if(x> -13.34&&x< -8){
        // Low grass behind the Bathers Walk bench. Only 717 mm between
        // the limestone seat pad and the original garden wall.
        plant(k,'grass',x,24.126+(z-25)*.064,size*.431);
      }else{
        const r=GROVE[family].radius*size;
        const centre=Math.max(23.79+r,s<0?Math.min(z,26.27-r):z);
        plant(k,family,x,centre,size);
      }
    }
    // Mown-verge transition at each approach.
    for(let j=0;j<7;j++){
      const f=j/7;
      const dz=t(3.563,3.887);
      if(s<0)plant(k,'grass',-26.62+f*5.754,-dz,t(.61,.968));
      else plant(k,'grass',-22.233+1.24*f,dz+f*2.2,t(.611,.944));
      const dx=t(2.646,3.294);
      if(s>0)plant(k,'grass',dx,24.402+f*4.662,t(.609,.918));
      else plant(k,'grass',-dx-4.15*f,25.515-.508*f,t(.609,.918));
    }
  }
}
function bed(k,x,z,w,d,pear){
  const p=k.p;
  k.block(x,z,w,d,-.039,.591);
  k.box(p.travertine,x,.188,z,w-.093,.379,d-.093,{faces:15,step:.481});
  k.box(p.mulch,x,.309,z,w-.119,.078,d-.119,{faces:16,step:.293});
  for(const side of signs){
    const a=x+side*(w/2-.124),b=z+side*(d/2-.124);
    k.box(p.jade,x,.259,b,w-.042,.095,.195,{step:.534});
    k.box(p.jade,a,.259,z,.195,.095,d-.236,{step:.491});
    k.box(p.pearl,x,.412,b,w,.084,.248,{step:.458});
    k.box(p.pearl,a,.412,z,.248,.084,d-.499,{step:.458});
  }
  if(pear)plant(k,'pear',x,z,.748,.339,pear-1);
  const t=k.rng;
  for(let j=0;j<10;j++){
    const a=j*2.39996,wx=(w/2-.32)*.713*Math.sin(a),wz=(d/2-.26)*.68*Math.cos(a);
    plant(k,j%4?'grass':'shrub',x+wx,z+wz,t(.53,.871),.332);
  }
}
export function gardens(k){
  grove(k);
  bed(k,-15.244,-19.44,4.229,2.21,1);
  bed(k,14.683,-20.189,3.641,1.841,2);
  bed(k,-16.931,20.818,3.841,2.316,2);
  bed(k,16.288,20.68,3.244,2.171,0);
  k.shot('south',-14.811,0,16.777,7.182,1.734,5.57);
}
