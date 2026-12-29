import {mix,TAU} from '../base/space.js';
import {half,pi,signs} from './site.js';

export const west=[-18.964,-14.076],westBays=[-14.688,-10.898,-7.108,-3.318,3.318,7.108,10.898,14.688];
export const east=[14.722,20.476],eastBays=[-18,-14.2,-10.4,-6.6,-2.8,2.8,6.6,10.4,14.2,18];
const spring=2.238,deck=4.212,skin=.648;
const aggregate=(k,m,x,y,z,w,h,d,opt={})=>k.box(m,x,y,z,w,h,d,{step:.527,faces:15,...opt});

function column(k,strong=false,patch=null){
  const p=k.p,base=strong?.828:.756;
  k.block(0,0,base,base,-.023,4.32);
  aggregate(k,p.slate,0,.075,0,base,.15,base,{faces:31});
  aggregate(k,p.jade,0,.49,0,.648,.693,.648,{v:-.148});
  aggregate(k,p.pearl,0,.873,0,base-.043,.071,base-.043,{faces:63});
  k.grid(p.ivory,24,5,(u,v)=>{
    const a=u*TAU,c=Math.cos(a),s=Math.sin(a),r=.276*(1-.114*v);
    return [[s*r,.906+1.185*v,c*r],[s,.0265,c],[u*1.702,v*1.185]];
  },{xs:3,ys:5});
  aggregate(k,p.pale,0,2.159,0,.713,.158,.713,{faces:32+15});
  k.detail(1,()=>{
    // Replacement glazed faces on the struck corners of the original
    // piers. Joints use the same 108 mm setting-out grid on both faces.
    if(patch)k.frame(0,0,0,patch[0],()=>{
      for(const [i,j,m] of patch.slice(1)){
        const x=i*.108-.324,y=.148+j*.108,d=.3256;
        k.quad(m,[x,y,d],[x+.108,y,d],[x+.108,y+.108,d],[x,y+.108,d],{v:-.148,uv:(a,b)=>[a,b]});
      }
    });
    aggregate(k,p.cobalt,0,.187,0,.658,.079,.658);
    aggregate(k,p.lemon,0,.773,0,.656,.045,.656);
    aggregate(k,p.etched,0,.834,0,.682,.023,.682);
    k.rod(p.travertine,[0,.904,0],[0,.985,0],.326,{seg:20,taper:.841,rows:1});
    k.rod(p.pale,[0,1.995,0],[0,2.11,0],.251,{seg:20,taper:1.28,rows:1});
    k.rod(p.jade,[0,1.96,0],[0,2.001,0],.253,{seg:18,open:true});
    aggregate(k,p.slate,0,2.217,0,.72,.023,.72);
  });
  k.detail(2,()=>{
    for(const y of [.989,1.951])k.ring(p.travertine,0,y,0,y<1?.281:.252,.014,{rot:[half,0,0],seg:20,cross:5});
  });
}

// A true half-round intrados, with the facing and soffit sharing each
// segment. Each reveal has a returned moulding outside the plaster line.
function opening(k,r,top,depth=skin,portal=false){
  const p=k.p,div=portal?40:24,d=depth*.5;
  for(const side of signs){
    const z=d*side;
    k.grid(p.ivory,div,4,(u,v)=>{
      const a=pi*u-half,x=r*Math.sin(a),y=mix(spring+r*Math.cos(a),top,v);
      return [[x,y,z],[0,0,side],[side*x,y]];
    },{flip:side<0,xs:portal?4:3,ys:4});
    k.detail(1,()=>{
      // Quarter round plus a narrow returned bead. The underside remains
      // plain so the whitewash can be renewed without masking the glaze.
      const band=(m,dr0,dr1,t0,t1)=>{
        const dl=dr1-dr0,dz=t1-t0,inv=1/Math.hypot(dl,dz);
        k.grid(m,div,1,(u,v)=>{
          const a=pi*u-half,x=Math.sin(a),y=Math.cos(a);
          const radius=r+mix(dr0,dr1,v);
          return [[x*radius,spring+y*radius,z+side*mix(t0,t1,v)],[-x*dz*inv,-y*dz*inv,side*dl*inv],[u*r*pi,v/inv]];
        },{flip:side<0});
      };
      band(p.travertine,0,.008,-.004,.027);
      band(p.pale,.008,.087,.027,.037);
      band(p.travertine,.087,.114,.037,-.002);
      if(portal){
        band(p.jade,.114,.182,.004,.009);
        band(p.pale,.182,.212,.009,-.002);
      }
      if(portal||side>0){
        const y=spring+r+.124;
        k.box(p.pearl,0,y,z+.043*side,.178,.271,.089);
        k.box(p.slate,0,y+.027,z+.094*side,.059,.059,.014,{rot:[0,0,pi/4]});
      }
    });
  }
  k.grid(p.ivory,div,3,(u,v)=>{
    const a=pi*u-half,c=Math.cos(a),s=Math.sin(a);
    return [[r*s,spring+r*c,mix(-d,d,v)],[-s,-c,0],[u*r*pi,depth*v]];
  },{xs:portal?4:3,ys:3});
  k.quad(p.ivory,[-r,top,d],[r,top,d],[r,top,-d],[-r,top,-d]);
}
export function opal(k,x,y,z,wall=false){
  const p=k.p;
  k.frame(x,y,z,0,()=>{
    if(wall)k.rod(p.patina,[0,0,-.217],[0,0,0],.074,{seg:10,taper:.62,rows:1});
    k.rod(p.etched,[0,.081,0],[0,.136,0],.142,{seg:12,taper:.644,rows:1});
    k.orb(p.lamp,0,-.008,0,[.121,.157,.121],{seg:10,rows:6});
    k.rod(p.green2,[0,-.159,0],[0,-.124,0],.051,{seg:10,taper:1.669,rows:1});
    k.detail(2,()=>{
      for(const yaw of [0,half])k.ring(p.bronze,0,-.011,0,.139,.0055,{seg:16,cross:5,rot:[0,yaw,0]});
      k.ring(p.etched,0,.001,0,.124,.0055,{seg:16,cross:5,rot:[half,0,0]});
    });
  });
}

function row(k,x,bays,outer,mode){
  const p=k.p,westside=mode==='west';
  const portal=westside?5.924:5.342;
  const a=westside?-half:half;
  const extent=bays.at(-1)+skin/2;
  for(const z of bays)k.frame(x,0,z,a,()=>{
    const high=Math.abs(z)<3.4;
    const cap=high?portal:deck;
    const repair=westside&&outer&&z===3.318?[0,[0,2,p.lagoon],[0,1,p.lagoon],[1,1,p.lagoon]]:
      westside&&!outer&&z===-7.108?[pi,[5,1,p.sea],[4,1,p.lagoon]]:
      !westside&&!outer&&z===-2.8?[0,[4,1,p.lagoon],[5,1,p.lagoon],[5,2,p.sea]]:
      !westside&&outer&&z===10.4?[pi,[0,1,p.lagoon],[0,2,p.lagoon]]:null;
    column(k,high,repair);
    // Above the impost use one continuous piece right through the end
    // and the central portal, so the four bearings remain load paths.
    aggregate(k,p.ivory,0,(spring+cap)/2,0,skin,cap-spring,skin,{faces:31});
    if(high||Math.abs(z)===bays.at(-1)){
      k.detail(1,()=>{
        opal(k,0,3.654,.511,true);
        const sign=z<0?-1:1;
        k.box(p.oxide,0,3.438,.364,.114,.122,.079);
        k.box(p.etched,.088*sign,3.657,.332,.021,.304,.016);
      });
    }
  });
  for(let i=1;i<bays.length;i++){
    const z0=bays[i-1],z1=bays[i],z=(z0+z1)*.5,w=z1-z0,r=(w-skin)*.5;
    k.frame(x,0,z,a,()=>opening(k,r,z===0?portal:deck,skin,z===0));
  }
  for(const s of signs){
    const begin=bays[bays.length/2]+skin*.5,run=extent-begin,mid=s*(begin+run*.5);
    k.box(p.pale,x,deck+.054,mid,.816,.114,run,{step:.721});
    k.box(p.green,x,deck+.126,mid,.843,.054,run);
    k.detail(1,()=>{
      k.box(p.jade,x,deck-.112,mid,.658,.111,run,{step:.718});
      k.box(p.pearl,x,deck-.026,mid,.71,.055,run,{step:.796});
      k.box(p.etched,x,deck+.13,mid,.862,.018,run);
    });
  }
  const centre=2*bays[bays.length/2]+skin;
  k.box(p.pearl,x,portal+.087,0,.874,.178,centre+.192,{step:.68});
  k.box(p.oxide,x,portal+.194,0,.957,.052,centre+.225);
  k.box(p.jade,x,portal-.214,0,.662,.164,centre,{step:.394});
  k.detail(1,()=>{
    k.box(p.etched,x,portal-.117,0,.68,.036,centre);
    for(const z of signs)k.box(p.pale,x,portal-.528,z*(centre*.5-.101),.682,.917,.141);
  });
}

function trellis(k){
  const p=k.p,[westEdge,court]=west,width=court-westEdge,mid=(court+westEdge)/2;
  for(const z of westBays){
    k.box(p.green,mid,4.036,z,width-.644,.301,.239,{step:.621});
    k.detail(1,()=>{
      k.box(p.green2,mid,3.923,z,width-.645,.106,.284,{step:.727});
      for(const s of signs){
        const x=mid+s*(width/2-.326);
        k.line(p.green,[x,3.217,z],[x-.917*s,3.98,z],.079,.093);
        k.box(p.etched,x-s*.083,3.265,z,.172,.191,.156);
      }
    });
  }
  // Rolling steel trellis. Open at the centre so the first view on the
  // pool axis reveals the city and the tall ventilator opposite.
  for(const sign of signs){
    const z0=westBays[4],z1=westBays.at(-1),len=z1-z0;
    for(let j=0;j<=6;j++){
      const x=westEdge+.442+(width-.884)*j/6;
      k.box(p.green,x,4.199,(z0+z1)*.5*sign,.07,.132,len+.46);
    }
    k.detail(1,()=>{
      for(let j=0;j<=21;j++){
        const z=sign*(z0+j*len/21);
        k.box(p.green,mid,4.287,z,width-.651,.059,.054);
      }
    });
  }
  for(const side of signs){
    const z=side*westBays[4];
    k.box(p.oxide,mid,5.609,z,width-.637,.214,.218,{step:.733});
    k.detail(1,()=>{
      for(const d of signs)k.line(p.green,[mid+d*2.108,4.736,z],[mid+d*1.242,5.612,z],.068,.082);
    });
  }
  k.shot('arbor',mid,0,-13.506,mid-.21,2.273,6.839);
  k.shot('collar',mid+.224,0,4.543,court+.452,1.477,5.116);
  k.shot('portal',-21.644,-.038,-1.76,4.48,3.832,1.863);
}

function shelter(k){
  const p=k.p,[first,last]=east,width=last-first,mid=(last+first)/2;
  for(const sign of signs){
    const z0=2.80,z1=18.235,len=z1-z0,zmid=(z1+z0)*.5*sign;
    // Shallow pitched zinc sheet, ribbed at 474 mm. Rain and condensate
    // are collected on the garden side and led down two corner chases.
    const r=.231/width;
    k.box(p.ivory,mid,4.189,zmid,width-.645,.223,len,{step:.612});
    k.box(p.patina,mid,4.471,zmid,width+.606,.107,len+.338,{rot:[0,0,-r],step:1.32});
    k.box(p.green,last+.39,4.349,zmid,.123,.163,len+.352);
    k.detail(1,()=>{
      for(let j=0;j<33;j++){
        const z=sign*(z0+j*len/32);
        k.box(p.oxide,mid,4.531,z,width+.652,.042,.029,{rot:[0,0,-r]});
      }
      for(const z1 of [6.6,14.2]){
        const z=sign*z1;
        k.rod(p.patina,[last+.416,.149,z],[last+.416,4.364,z],.058,{seg:10,rows:7});
        k.rod(p.etched,[last+.416,.06,z],[last+.416,.746,z],.085,{seg:9});
        for(const y of [.843,2.031,3.571]){
          k.box(p.etched,last+.369,y,z,.116,.041,.066);
          k.rod(p.etched,[last+.416,y-.021,z],[last+.416,y+.02,z],.07,{seg:9,rows:1});
        }
      }
    });
  }
  for(const z of eastBays)k.frame(mid,0,z,z<0?pi:0,()=>{
    if(Math.abs(z)===2.8){
      const w=width-skin;
      opening(k,w*.5,5.186,.568,true);
    }else{
      k.box(p.ivory,0,3.997,0,width-.646,.206,.283,{step:.721});
      k.box(p.jade,0,3.882,0,width-.645,.081,.297,{step:.436});
      k.detail(1,()=>{
        k.rod(p.bronze,[0,3.506,0],[0,3.857,0],.018,{seg:7});
        opal(k,0,3.399,0);
      });
    }
  });
  k.shot('cloister',mid+.374,0,-16.941,mid-.578,1.576,5.812);
  k.shot('passage',mid-.583,0,7.622,1.513,2.14,4.256);
  k.shot('drum',mid+.811,0,1.622,mid-.14,6.947,-.014);
}

function lantern(k){
  const p=k.p;
  const mid=(east[0]+east[1])/2;
  k.frame(mid,0,0,0,()=>{
    // Eight flat glazed lights, carried by a square-to-octagonal ring
    // beam on the four wider piers. Inverted mouth is visible from below.
    const halfSpan=2.483,bevel=halfSpan*Math.tan(pi/8);
    for(const sign of signs){
      k.box(p.ivory,0,5.296,sign*2.813,5.268,.242,.615,{step:.641});
      k.box(p.pale,0,5.414,sign*2.813,6.228,.164,.73);
    }
    for(let i=0;i<8;i++)k.frame(0,0,0,i*pi/4,()=>{
      const b=bevel,h=halfSpan;
      if(i%2===1){
        k.quad(p.ivory,[-b,5.129,h],[b,5.129,h],[0,5.129,Math.SQRT2*h],[0,5.129,Math.SQRT2*h]);
        k.quad(p.patina,[b,5.381,h],[-b,5.381,h],[0,5.381,Math.SQRT2*h],[0,5.381,Math.SQRT2*h]);
      }
      const band=(m,h0,h1,d0,d1,inward=false)=>{
        const b0=d0*Math.tan(pi/8),b1=d1*Math.tan(pi/8);
        const sign=inward?-1:1;
        k.quad(m,[-b0*sign,h0,d0],[b0*sign,h0,d0],[b1*sign,h1,d1],[-b1*sign,h1,d1],{step:.577});
      };
      // The apron carries all the way back to the square bearing. Its
      // upper lip turns under the glazing rail on each of the eight sides.
      band(p.ivory,5.108,5.108,h,h+.171);
      band(p.ivory,5.108,5.346,h+.171,h+.171);
      band(p.ivory,5.108,5.685,h,h,true);
      band(p.jade,5.346,5.797,h+.171,h+.171);
      band(p.pearl,5.685,5.773,h,h-.094,true);
      band(p.pale,5.797,5.851,h+.171,h+.146);
      band(p.pale,5.773,5.851,h-.094,h+.146,true);
      // Slim cast iron skeleton, common to interior and exterior elevations.
      k.box(p.green,-b,6.506,h,.153,1.538,.184,{step:.55});
      k.box(p.green2,0,5.851,h,2*b,.172,.173);
      k.box(p.green,0,7.181,h,2*b,.14,.211);
      k.detail(1,()=>{
        for(const sign of signs)k.box(p.green,b*.378*sign,6.571,h,.047,1.23,.091);
        k.box(p.green,0,6.82,h,2*b,.048,.119);
        k.box(p.brass,-b,6.979,h,.169,.069,.194);
        k.quad(p.pane,[-b,5.91,h],[b,5.91,h],[b,7.132,h],[-b,7.132,h]);
        for(const s of signs)k.line(p.etched,[s*b*.367,6.826,h+.034],[s*b*.68,7.124,h+.034],.033,.043);
      });
      // Join the pressed soffit to both the inward cove and the drip
      // edge on exactly shared folds. A light leak here reads from below.
      band(p.oxide,7.235,7.324,h-.118,h+.247);
      band(p.etched,7.324,7.403,h+.247,h+.242);
      band(p.green2,7.235,7.513,h-.118,h-.118,true);
      band(p.patina,7.403,7.693,h+.242,h-.318);
      band(p.oxide,7.693,8.53,h-.318,.435);
      band(p.ivory,7.513,8.394,h-.118,.329,true);
      k.detail(1,()=>{
        for(const x of [-1,-.5,0,.5]){
          const t=x*Math.tan(pi/8);
          const q=[t*(h-.318),7.704,h-.318];
          k.line(p.patina,[t*(h+.244),7.409,h+.244],q,.042,.054);
          k.line(p.patina,q,[t*.422,8.552,.422],.042,.047);
        }
      });
    });
    k.rod(p.etched,[0,8.333,0],[0,8.54,0],.486,{seg:16});
    k.rod(p.patina,[0,8.537,0],[0,8.996,0],.344,{seg:16,taper:.109});
    k.orb(p.brass,0,8.983,0,.106,{seg:12,rows:7});
    k.rod(p.brass,[0,8.375,0],[0,5.183,0],.032,{seg:8});
    k.detail(1,()=>{
      k.ring(p.bronze,0,5.17,0,.655,.031,{rot:[half,0,0],seg:32,cross:7});
      for(let i=0;i<8;i++){
        const a=i*TAU/8,x=.651*Math.cos(a),z=.651*Math.sin(a);
        k.rod(p.etched,[0,5.184,0],[x,5.184,z],.017,{seg:6});
        opal(k,x,5.031,z);
      }
    });
  });
}

function pavement(k,pair,len){
  const p=k.p,x=(pair[0]+pair[1])*.5;
  const w=pair[0]<0?3*1.264:4*1.264;
  const y=.0064;
  const mat=(m,a,b,off=0)=>k.quad(m,[a,y,len],[b,y,len],[b,y,-len],[a,y,-len],{
    uv:(u,_,z)=>[u-(x-w*.5)-off,-z],step:.433,
  });
  mat(p.carpet,x-w*.5,x+w*.5);
  for(const s of signs){
    const a=x+s*w*.5;
    const strip=(m,t,b)=>mat(m,Math.min(a+s*t,a+s*b),Math.max(a+s*t,a+s*b));
    strip(p.slate,0,.094);strip(p.pearl,.094,.169);strip(p.slate,.169,.2);
    k.box(p.slate,x,y*.56,s*(len+.043),w+.399,.007,.086);
  }
}

export function gallery(k){
  pavement(k,west,11.5*1.264);pavement(k,east,14.5*1.264);
  for(const x of west)row(k,x,westBays,x===west[0],'west');
  for(const x of east)row(k,x,eastBays,x===east[1],'east');
  trellis(k);shelter(k);lantern(k);
}
