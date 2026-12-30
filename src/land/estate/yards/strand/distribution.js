import {disk,flower,label,line,paint,plaque} from '../../../../quay/wayfinding.js';
import {Group,Matrix4} from 'three';

const ends=[-1,1],turn=Math.PI*.5;

// Set the risers back over the end pier masonry. The upper barrel
// sits in saddles with through-bolts on every pier. The bends share
// the profile and radius of the straight tube at both tangent points.
export function distribution(p){
  const {style,width,bay,span}=p;
  if(style!==1&&style!==3)return null;
  const end=width*.5-(bay-span)*.25;
  const bend=style===1?.362:.439;
  const r=.36*bend;
  return {bend,r,end,z:.389+r,y:p.h-(style===1?.652:.942)};
}
function header(b,m,p){
  const pipe=distribution(p);
  if(!pipe)return;
  const {r,end,z,y,bend}=pipe;
  const coat=p.style===1?0x91ae9d:0xc1c0a9;
  const options={color:coat,tone:.943,seg:16};
  const top=end-bend,limit=y-bend;
  b.post(m.steel,0,y,z,r,top*2,{...options,rot:[0,0,turn]});
  const flange=(x,t,side)=>{
    const rot=[0,0,side?turn:0];
    b.post(m.oil,x,t,z,r*1.413,.013,{rot,level:2});
    for(const s of ends){
      b.post(m.steel,x+(side?s*.043:0),t+(side?0:s*.043),z,r*1.468,.077,{rot,color:coat,tone:.75});
      b.post(m.steel,x+(side?s*.122:0),t+(side?0:s*.122),z,r*1.102,.102,{rot,color:coat,level:2});
    }
    for(let j=0;j<8;j++){
      const u=Math.sin(j*Math.PI/4)*r*1.25,v=Math.cos(j*Math.PI/4)*r*1.25;
      b.post(m.guard,x+(side?0:u),t+(side?u:0),z+v,.018,.202,{level:3,seg:6,rot});
    }
  };
  const pin=(x,t)=>{
    b.box(m.powder,x,t,.239,.301,.221,.151,{level:2});
    b.box(m.rail,x,t,z*.5+.088,.192,.103,z-.12,{tone:.618,level:2});
    for(const s of ends)b.post(m.guard,x+.118*s,t,.314,.023,.038,{rot:[turn,0,0],seg:6,level:3});
  };
  for(const side of ends){
    const x=side*end;
    const mat=new Matrix4().makeRotationY(side<0?Math.PI:0).scale({x:bend,y:bend,z:bend});
    mat.setPosition(side*top,limit,z);
    b.item('elbow',m.steel,mat.premultiply(p.frame.mat),options);
    b.post(m.steel,x,(limit+p.bottom)*.5,z,r,limit-p.bottom,options);
    b.solidPost(x,(limit+p.bottom)*.5,z,r*1.49,limit-p.bottom);
    flange(x,limit-.29,false);
    flange(x,p.sill+.43,false);
    b.post(m.sable,x,p.sill-.154,z,r*1.359,.677,{tone:1.35});
    b.post(m.rail,x,p.sill+.181,z,r*1.438,.056,{tone:.522,level:2});
    for(const t of [p.sill+.883,limit-.849]){
      pin(x,t);
      b.post(m.rail,x,t,z,r+.017,.114,{tone:.533,level:2});
    }
  }
  for(let i=1;i<p.n;i++){
    const x=i*p.bay-p.width*.5;
    pin(x,y-r);
    b.post(m.powder,x,y,z,r+.03,.157,{rot:[0,0,turn]});
    b.post(m.rail,x,y,z,r+.034,.088,{rot:[0,0,turn],tone:.539,level:2});
    if(i%2===1)flange(x-.632,y,true);
  }
}

// Stonework framing the first distribution door is visibly older than
// the sheet-metal banks. A second pair of end piers at the long house
// rises to carry the replacement vent. The footing flares below the
// band and steps down into the original embankment.
function charter(g,w,h){
  g.fillStyle='#173a3a';g.fillRect(0,0,w,h);
  g.save();
  g.scale(w/1800,h/243);
  g.strokeStyle='#bd965c';g.lineWidth=3.2;g.strokeRect(15,15,1770,213);
  const gilt='#e4c27f';
  for(const x of [38,1762])for(const y of [38,205]){
    disk(g,x,y,8.1,'#152b28');disk(g,x-.8,y-1.6,6.8,'#a48851');
    line(g,paint.ink,2,x-4,y-3,x+4,y+2);
  }
  flower(g,177,124,161,gilt);flower(g,1623,124,161,gilt);
  label(g,'PEAR  WATER',900,139,136,paint.ivory,'center',512,'Newsreader');
  label(g,'N O R T H    S T R A N D      ·      6 0 8 8',900,196,36,gilt,'center',616);
  for(const x of [313,1246])line(g,gilt,3,x,184,x+241,184);
  g.restore();
}
function gables(b,m,p){
  if(p.style!==2&&p.style!==4)return;
  const old=p.style===2;
  const half=(p.bay-p.span)*.25,rim=p.width*.5;
  const w=half*(old?2.47:3.48),d=old?1.522:1.992;
  const z=old?.28:.37;
  const top=p.h+(old?1.711:1.246);
  for(const side of ends){
    const x=(rim-half+(old?.144:.252))*side;
    const c=z-d*.5,base=p.bottom;
    b.box(m.limestone,x,.5*(top+base),c,w,top-base,d,{tone:.623});
    b.block(x,.5*(top+base),c,w+.148,top-base+.4,d+.216);
    b.box(m.limestone,x,p.sill+.106,c,w+.202,.986,d+.211,{tone:.441});
    for(const y of [p.sill+.693,p.h-.286,top-.641]){
      b.box(m.limestone,x,y,c,w+.126,.196,d+.15,{tone:.873});
      b.box(m.rail,x,y-.106,c,w+.142,.026,d+.17,{tone:.566,level:2});
    }
    b.box(m.limestone,x,top-.084,c,w+.159,.243,d+.164,{tone:.518});
    b.box(m.steelBlue,x,top+.046,c,w+.181,.029,d+.186,{level:2});
    if(old){
      // Oil grille for cooling air, venting into the tower.
      b.box(m.seal,x,top-.423,z+.013,w*.79,.284,.041);
      for(let j=0;j<4;j++)
        b.box(m.guard,x,top-.516+j*.063,z+.054,w*.77,.032,.089,{level:2,rot:[.552,0,0]});
    }
  }
  if(old){
    const lintel=rim*2-2*(half-.146+w*.5);
    b.box(m.limestone,0,p.h+.422,-.239,lintel+.041,.886,.765,{tone:.739});
    b.box(m.limestone,0,p.h+.929,-.221,lintel+.043,.162,.912,{tone:.563});
    b.box(m.rail,0,p.h+1.013,-.221,lintel+.041,.023,.963,{level:2,tone:.821});
    b.box(m.oil,0,p.h+.356,.159,lintel-.234,.639,.056);
    b.box(m.steelBlue,0,p.h+.356,.189,lintel-.279,.592,.023);
    const sign=p.frame.align(new Group());
    sign.name='North Strand · water charter';
    sign.userData.peninsulaIgnore=true;
    b.group.add(sign);
    plaque(sign,m,[0,p.h+.356,.201],[lintel-.293,.578],charter,0,
      {plate:null,radius:0,resolution:1536,thick:.005});
    const panel=p.frame.point(0,p.h+.356,.201);
    p.lettering=camera=>{sign.visible=panel.distanceToSquared(camera.position)<145**2};
    for(let i=0;i<9;i++)b.box(m.limestone,(i-4)*.445,p.h-.291,.35,.237,.249,.175,{tone:.864});
  }
}

// Inlets at the original gravity head are below grade. The copper
// ventilators above them have a continuous opening on all four sides,
// with a rain skirt and a raised kerb. Service covers are kept clear.
const vents=[
  [[-2.597,-2.188,2.538,.81]],
  [[-4.246,-3.974,3.628,1.091],[1.125,-4.189,2.18,.741]],
  [],
  [[-9.186,-4.713,5.378,1.376],[7.183,-5.636,6.576,1.248]],
  [[-8.335,-3.787,2.795,.992],[-4.658,-3.787,2.795,.992],
   [5.846,-4.096,4.157,.786]]
];
function ventilator(b,m,x,z,w,H){
  const d=1.112+.476*H,level=2;
  b.box(m.limestone,x,.137,z,w+.158,.304,d+.159,{tone:.622});
  b.box(m.powder,x,.285,z,w+.209,.055,d+.212);
  b.box(m.seal,x,.5*(H+.267),z,w-.047,H-.294,d-.063,{tone:1.633});
  for(const side of ends){
    const u=x+side*w*.5;
    b.box(m.steelBlue,u,.5*(H+.227),z,.109,H-.227,d+.09,{tone:1.147});
  }
  for(let i=1,n=Math.floor((H-.267)/.142);i<=n;i++)for(const sign of ends){
    const y=.298+(i-.5)*(H-.299)/n;
    b.box(m.rail,x,y,z+sign*(d*.5+.041),w-.095,.029,.155,
       {tone:.813,rot:[sign*.753,0,0],level});
  }
  for(let i=1,n=Math.ceil(w/1.38);i<n;i++)for(const sign of ends){
    b.box(m.steelBlue,x+w*(i/n-.5),(H+.292)*.5,z+sign*(d*.5+.116),.044,H-.287,.056,{level});
  }
  b.box(m.rail,x,H-.047,z,w+.31,.105,d+.331,{color:0x88a398});
  b.box(m.steelBlue,x,H+.018,z,w+.267,.079,d+.273,{tone:.815});
  b.box(m.powder,x,H+.068,z,w+.274,.034,d+.296,{tone:.817});
  for(let i=1,n=Math.floor(w/.63);i<n;i++)
    b.box(m.rail,x+(w+.263)*(i/n-.5),H+.087,z,.023,.035,d+.285,{tone:.553,level});
}
function access(b,m,p){
  const {width:w,h,depth:d,style}=p;
  b.set(p.frame.offset(0,h+.094,0));
  for(const [x,z,a,bay] of vents[style])ventilator(b,m,x,z,a,bay);
  const x=[2.735,5.317,-.716,-1.12,9.846][style];
  const z=-d*[.503,.487,.635,.46,.625][style];
  const wide=style===3;
  const a=wide?2.697:1.297;
  b.box(m.limestone,x,.122,z,a+.084,.266,1.388,{tone:.641});
  b.box(m.sable,x,.274,z,a+.036,.089,1.322);
  for(const s of ends){
    const u=x+s*a*.25;
    b.box(m.steel,u,.318,z,a*.5-.014,.086,1.292,{color:style===0?0x93826c:0x637570});
    for(const side of ends){
      b.box(m.guard,x+s*(a*.5-.015),.349,z+side*.419,.149,.052,.11,{level:2});
      b.post(m.rail,x+s*(a*.5-.011),.367,z+side*.419,.028,.21,{level:2,rot:[turn,0,0],seg:12});
    }
    b.box(m.oil,x+s*.119,.379,z,.036,.045,.195,{level:2});
    for(let j=1;j<=3;j++)
      b.box(m.rail,u,.36,z-.671+j*.329,a*.414,.047,.039,{tone:.442,level:2});
  }
  if(style===1||style===3||style===4){
    // A safe stance to pull the cover off and a worn concrete walk
    // down to the mesh guard. No handrails across the incoming air.
    const width=a+2.416,at=z+1.72;
    for(let i=0,k=Math.ceil(width/.742);i<k;i++)for(let j=0;j<2;j++){
      const u=x+width*((i+.5)/k-.5);
      b.box(m.limestone,u,.019,at+(j-.5)*.677,width/k-.012,.041,.663,{tone:.577+.036*Math.cos(i*37+j*23)});
    }
    for(const sign of ends){
      const u=x+sign*(a*.5+.542),start=Math.min(-1.414,z-1.034),end=-.917;
      for(const y of [.623,1.083])b.peg(m.rail,[u,y,start],[u,y,end],.032,{seg:12,level:2});
      for(let i=0,n=Math.ceil((end-start)/1.68);i<=n;i++){
        const v=start+(end-start)*i/n;
        b.post(m.powder,u,.051,v,.117,.124,{level:2,seg:12});
        b.post(m.rail,u,.579,v,.036,1.047,{level:2,seg:12});
      }
    }
  }
  b.set(p.frame);
}

export function fitOut(b,m,p){
  header(b,m,p);
  gables(b,m,p);
  access(b,m,p);
}
