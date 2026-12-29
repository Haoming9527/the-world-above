import * as T from 'three';
import {plantAt} from '../quay/street.js';
import {pi,half,side} from './paving.js';

// Rows of shallow tanks form a common datum above the older workshops.
// Sections with no high reservoir have hand-cranked flues instead.
export function roofwork(ctx){
  const {app,K,m}=ctx;
  const ends={p:[],uv:[],tone:[],idx:[]};
  const gable=(f,w,y,h,dye)=>{
    const a=ends.p.length/3,col=new T.Color(dye.color).multiplyScalar(dye.tone);
    for(const [x,dy] of [[-w*.5,0],[w*.5,0],[0,h]]){
      ends.p.push(...f.point(x,y+dy,0).toArray());ends.uv.push(x+w*.5,dy);
      ends.tone.push(col.r,col.g,col.b);
    }
    ends.idx.push(a,a+1,a+2);
  };
  const runOff=(x,y,z,mouth,dir)=>{
    const a=y-.51;
    K.peg(metal,[x,a,z],[x,y-.127,mouth],.054,{level:2,seg:9});
    K.post(metal,x,(a+.124)/2,z,.054,a-.124,{level:2,seg:9});
    K.post(m.cinder,x,.298,z,.071,.448,{level:3,seg:12});
    K.box(m.rail,x,.041,z,.286,.086,.31,{level:3});
    K.box(m.powder,x,.089,z,.19,.016,.198,{level:3});
    for(let h=.771;h<a-.043;h+=3.134){
      K.post(m.satin,x,h,z,.062,.068,{level:3,seg:12});
      K.box(m.guard,x,h,z*.5,.044,.052,Math.abs(z),{level:3});
    }
  };
  const metal=m.oil;
  const folded=(lot,p)=>{
    const {frame,high:y,w,d,n}=lot;
    const {rand,skin}=p;
    const lift=d*rand(.16,.267);
    const slope=lift*2/d,theta=Math.atan(slope);
    const run=d*.5+.265;
    const width=w+.352;
    const sheet=(z,s=1)=>y+.241+lift-slope*z;
    const cap=p.metal;
    K.set(frame);K.box(m.concrete,0,y+.024,0,w,.234,d,{tone:.738});
    const stripes=Math.ceil(width/.602);
    const pitch=width/stripes;
    const roofColour=rand(.67,.928);
    for(const sign of side){
      const bx=frame.offset(sign*w*.5,0,0,sign*half);
      gable(bx,d,y+.027,lift+.061,skin);
      // Internal barge flashing below the ventilated ridge.
      K.box(metal,0,y+.071,sign*(d*.5-.084),w+.112,.187,.383,{level:1});
      const a=sign*theta,L=(run+.039)/Math.cos(a);
      const z=sign*run*.5;
      const height=sheet(run*.5);
      K.box(cap,0,height,z,width,.177,L,{level:0,tone:roofColour,rot:[a,0,0]});
      K.box(m.ribbed,0,height+.09,z,width-.049,.019,L-.03,
        {level:1,color:0x586063,tone:roofColour,rot:[a,0,0]});
      for(let k=0;k<=stripes;k++){
        const x=(k-stripes*.5)*pitch;
        K.box(cap,x,height+.129,z,.031,.067,L-.01,{level:2,rot:[a,0,0]});
      }
      const gutter=sheet(run)-.093;
      K.box(metal,0,gutter,sign*(run+.068),width+.071,.127,.189,{level:1});
      K.box(m.seal,0,gutter+.062,sign*(run+.067),width-.062,.031,.152,{level:2});
      for(let k=0;k<=stripes;k+=2){
        K.box(m.rail,(k-stripes*.5)*pitch,gutter-.02,sign*(run+.041),.026,.143,.264,{level:3});
      }
      K.set(frame.offset(0,0,sign*.5*d,sign<0?pi:0));
      for(const t of side)runOff(t*(w*.5-.277),gutter,.139,.336,t);
      K.set(frame);
    }
    K.box(m.rail,0,sheet(0)+.118,0,width+.026,.069,.192,{level:1,tone:.587});
    for(const side of [-1,1]){
      // Brick flues once served the drying rooms below. Their flared caps
      // are carried on two pins to ventilate the workshops under them.
      const z=rand(.89,1.38)*side,x=(n*.5-rand(.766,1.53))*lot.pitch*side;
      const top=sheet(0)+rand(.733,1.51);
      const base=sheet(Math.abs(z)+.42)-.14;
      K.box(m.brick,x,(base+top)/2,z,.972,top-base,.773,{level:0,tone:.61});
      K.box(m.cinder,x,top-.08,z,1.101,.16,.862,{level:1,tone:.933});
      K.box(m.seal,x,top,z,.724,.027,.571,{level:2});
      for(const a of [-1,1])K.box(m.brick,x+a*.441,top+.153,z,.084,.311,.766,{level:2,tone:.874});
      K.box(metal,x,top+.305,z,1.081,.06,.858,{level:1});
      K.box(metal,x,sheet(Math.abs(z))+.24,z,1.106,.16,.937,{level:2,rot:[side*theta,0,0]});
    }
    const lights=Math.floor(rand(2,n));
    const first=Math.round((n-lights)/2);
    for(let i=0;i<lights;i++){
      const x=(first+i-(n-1)*.5)*lot.pitch;
      const z=run*.577;
      const rot=[theta,0,0];
      const flat={rot,level:2};
      K.box(m.sable,x,sheet(z)+.166,z,1.364,.146,1.785,{level:1,rot});
      K.box(m.rail,x,sheet(z)+.245,z+.028,1.269,.058,1.68,flat);
      K.box(m.steelBlue,x,sheet(z)+.281,z+.039,1.174,.033,1.57,flat);
      K.box(metal,x,sheet(z)+.29,z+.045,.043,.043,1.604,flat);
    }
  };
  function flat(lot,p){
    const {frame,high:y,w,d,family,n}=lot;
    const {rand,metal,skin}=p;
    const tower=family==='beacon',garden=family==='screen';
    const cap=frame.offset(0,y,0);
    K.set(cap);
    K.box(m.cinder,0,.019,0,w+.146,.182,d+.129,{tone:.976});
    K.box(m.paving,0,.117,0,w-.249,.042,d-.236,{tone:.732,level:1});
    for(const sign of side){
      const height=tower?.943:garden?.584:.409;
      const z=(d-.15)*.5;
      K.box(p.wall,0,height*.5+.063,sign*z,w,height,.15,skin);
      K.box(p.wall,sign*(w-.141)*.5,height*.5+.063,0,.141,height,d-.3,skin);
      K.box(m.rail,0,height+.085,sign*z,w+.095,.053,.244,{level:1,tone:.673});
      K.box(m.rail,sign*(w-.141)*.5,height+.085,0,.22,.053,d-.389,{level:1,tone:.673});
      K.set(frame.offset(0,0,sign*d*.5,sign<0?pi:0));
      for(const s of side){
        const x=s*(w*.5-.249);
        if(!garden||sign<0){
          K.box(metal,x,y+.16,.113,.247,.232,.287,{level:2});
          runOff(x,y+.188,.105,.169,s);
        }
      }
      K.set(cap);
    }
    // Cores are set back to give each person a clear line along the parapet.
    const x0=rand(-.136,.133)*w,h=tower?4.086:2.849;
    const W=tower?8.112:5.145,Z=-d*.173;
    K.box(m.concrete,x0,h*.5,Z,W,h,4.041,{tone:rand(.588,.894)});
    K.box(m.cinder,x0,h+.08,Z,W+.264,.177,4.238,{level:0});
    K.box(metal,x0,h+.167,Z,W+.29,.08,4.246,{level:1});
    K.box(metal,x0-1.219,1.269,Z+2.054,1.236,2.344,.101,{level:1});
    K.box(p.trim,x0-1.219,1.276,Z+2.102,1.113,2.165,.054,{level:2});
    K.box(m.rail,x0-1.552,1.15,Z+2.146,.035,.218,.081,{level:3});
    for(const side of [-1,1]){
      const x=x0+side*(W/2+.04);
      K.box(m.sable,x,h*.57,Z,.087,1.103,2.702,{level:1});
      for(let j=0;j<13;j++)K.box(m.ribbed,x+.046*side,h*.57+(j-6)*.077,Z,.057,.034,2.64,{level:2,tone:.455});
    }
    const masts=tower?4:1;
    for(let i=0;i<masts;i++){
      const x=x0+W*(.39-.18*i),z=Z+rand(-1.638,.841),H=rand(1.236,3.612);
      K.post(m.rail,x,h+.182+H*.5,z,.052,H,{seg:8,level:1});
      K.box(m.cinder,x,h+.353,z,.338,.362,.33,{level:1});
      K.peg(m.satin,[x-.762,h+H,z],[x+.521,h+H,z],.021,{level:2,seg:8});
    }
    const edge=rand()<.5?1:-1;
    const xTank=(w*.5-3.315)*edge;
    for(let j=0;j<(n>6?2:1);j++){
      const z=(j-.91)*2.448;
      K.post(metal,xTank,.313,z,1.162,.456,{level:1,seg:18});
      K.post(m.ribbed,xTank,1.458,z,1.11,1.911,{level:0,seg:24,tone:.743});
      K.post(metal,xTank,2.514,z,1.136,.264,{taper:.362,level:1,seg:24});
      K.post(m.rail,xTank,2.709,z,.368,.188,{level:1});
      for(let k=0;k<3;k++)K.post(metal,xTank,.714+.761*k,z,1.124,.061,{level:2,seg:24});
      K.post(m.rail,xTank+1.181*edge,1.44,z,.072,2.61,{level:2,seg:10});
    }
    if(garden){
      const step=2.434,height=2.644,count=Math.floor((w-3)/step),z=d*.5-1.93;
      for(const sign of side){
        const j=z+sign*1.136;
        for(let i=0;i<=count;i++){
          const x=(i-count*.5)*step;
          K.box(p.trim,x,.126+height*.5,j,.084,height,.086,{level:1});
          if(i<count&&rand()<.57&&sign===1){
            K.box(m.cinder,x+step/2,.41,j-.222,step-.17,.624,.582,{level:2});
            plantAt(app,cap,x+step/2,.681,j-.222,'shrub',rand(.34,.51),rand(-2.4,2.4));
          }
        }
        K.box(metal,0,height+.036,j,step*count+.117,.213,.093,{level:1});
      }
      for(let k=0;k<=count*5;k++){
        const x=(k-count*2.5)*step*.2;
        K.box(m.fumed,x,height+.227,z,.113,.18,2.776,{level:2,swap:true,tone:rand(.588,.794)});
      }
    }else{
      const meters=w*.5-2.331;
      const skip=1.211;
      const cells=Math.floor(meters*2/skip);
      const z=d*.5-1.445;
      const style={rot:[.293,0,0],level:2};
      for(let i=0;i<cells;i++){
        const x=(i-(cells-1)/2)*skip;
        K.box(metal,x,.644,z,skip-.013,.096,1.825,{level:1,rot:style.rot});
        K.box(m.steelBlue,x,.698,z+.017,skip-.091,.036,1.736,style);
        K.box(m.cinder,x,.283,z,1.079,.319,.914,{level:2});
      }
    }
  }
  function finish(){
    const g=new T.BufferGeometry(),a=ends;
    g.setAttribute('position',new T.Float32BufferAttribute(a.p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(a.tone,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(a.uv,2));
    g.setIndex(a.idx);g.computeVertexNormals();
    const mat=m.brick.clone();mat.vertexColors=true;
    const item=new T.Mesh(g,mat);
    item.name='Dyeworks · brick gables';
    item.castShadow=item.receiveShadow=true;
    K.group.add(item);app.quay.light.decorate(item);app.shadows.add(item);
  }
  return {folded,flat,finish};
}

