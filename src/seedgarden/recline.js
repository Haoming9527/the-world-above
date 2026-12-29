import * as T from 'three';
import {Y,TAU,rng} from '../base/space.js';
import {group,wire,turn as spin,material,luminary,ring,cyl} from '../base/form.js';
import {arrow,disk,line,label,plaque,flower} from '../quay/wayfinding.js';
import {half,both} from './site.js';

const verdant='#1c352f',paper='#ded8bd',copper='#b96739',gold='#d7af72';
// A slatted double chaise under the roof light. The change of slope across
// the thighs stops the body sliding forward when the back is reclined.
export function repose(ctx,f,details){
  const {app,m,K,letters}=ctx,rand=rng(919503);
  const x=-2.724;
  const face=f.offset(x,0,0);
  const holder=group(details,'Chestnut recliner',[x,0,0]);
  const profile=[
    [-.989,.198],[-.944,.245],[-.571,.317],[-.168,.474],[.011,.501],
    [.264,.437],[.521,.431],[.651,.451],[.884,.659],[1.151,.942],[1.354,1.078],[1.525,1.094]
  ];
  const curve=new T.CatmullRomCurve3(profile.map(([z,y])=>new T.Vector3(0,y,z)));
  const width=1.786,count=Math.round(curve.getLength()/.0593);
  const slats=curve.getSpacedPoints(count);
  K.set(face);
  for(let i=0;i<count;i++){
    const a=slats[i],b=slats[i+1],z=(a.z+b.z)*.5,y=(a.y+b.y)*.5;
    const angle=-Math.atan2(b.y-a.y,b.z-a.z);
    const t=rand(.814,1.129);
    for(const s of both){
      K.box(m.oak,s*(width*.25+.008),y,z,width*.5-.022,.038,a.distanceTo(b)-.006,
        {level:1,swap:true,rot:[angle,0,0],tone:t*rand(.882,1.067),color:0xf6dda9});
      if(i%2===0)for(const d of [.097,.796]){
        K.post(m.champagne,s*d,y+.0187*Math.cos(angle),z+.0187*Math.sin(angle),.0051,.004,
          {rot:[angle,0,0],level:4,seg:8,tone:.646});
      }
    }
  }
  for(const u of [-.796,-.097,.097,.796]){
    wire(holder,m.powder,profile.map(([z,y])=>[u,y-.047,z+.019]),.023,10,54);
    for(const [z,y] of [[-.591,.282],[.48,.393],[1.138,.874]]){
      K.box(m.steelBlue,u,y*.5,z,.04,y,.063,{level:2});
      K.box(m.champagne,u,y*.37,z,.046,.058,.066,{level:3});
    }
    K.box(m.steelBlue,u,.059,.293,.059,.061,1.974,{level:1});
    for(const z of [-.592,.479,1.189])K.box(m.seal,u,.021,z,.086,.042,.091,{level:3});
    K.peg(m.powder,[u,.072,.568],[u,.752,.99],.023,{level:2});
  }
  for(const z of [-.592,.479,1.189])K.box(m.guard,0,.059,z,1.686,.042,.037,{level:2});
  for(const s of both){
    K.box(m.fumed,s*.915,.608,.483,.107,.046,.858,{level:1});
    for(const z of [.131,.767]){
      K.box(m.guard,s*.913,.328,z,.037,.565,.048,{level:2});
      K.box(m.powder,s*.863,.062,z,.143,.045,.051,{level:2});
      K.post(m.brass,s*.916,.632,z,.008,.003,{level:3});
    }
    const eye=face.point(.424*s,1.041,1.016);
    const target=face.point(.108*s,3.329,.41);
    const up=Y.clone().applyQuaternion(face.q);
    app.actions.add({id:s===1?'moon-east':'moon-west',label:'Lie back under the roof light',
      point:face.point(s*.484,.505,.134),radius:.706,reach:2.91,weight:.866,
      inspect:{eye,target,up,vertical:70,horizontal:71,back:'Sit up',lean:.895,turn:1.34}});
  }
  K.block(0,.449,.245,1.933,.889,2.545);
  // A narrow tablet set into the foot rail.
  const name=group(holder,'Noon marker',[0,.199,-1.039]);name.rotation.x=-.434;
  plaque(name,m,[0,0,0],[.516,.079],(g,w,h)=>{
    g.fillStyle=verdant;g.fillRect(0,0,w,h);
    label(g,'BOTH BANKS   /   5 120 m',w*.5,h*.65,h*.38,paper,'center',618);
  },0,{resolution:576,emissive:.065,plate:m.champagne});
}

export function glow(ctx,f,details){
  const {m,K}=ctx;
  const lamp=luminary(0xffc284,7.482,0xf7dfbc);
  lamp.name='Blown glass · Moon Room';
  lamp.userData.lantern=.031;lamp.userData.bakePower=16.5;
  const lens=luminary(0xffd69a,13.44,0xf2dace);
  lens.name='Gardener’s work light';
  lens.userData.lantern=.021;lens.userData.bakePower=33.;
  K.set(f);
  for(const [x,z,h] of [[.47,-2.254,2.346],[2.984,-2.238,2.346],[2.906,1.74,2.341],[-2.665,-2.577,2.25]]){
    const length=3.276-z*.041-h;
    K.post(m.guard,x,h+length-.064,z,.094,.143,{level:2,seg:20});
    K.post(m.oil,x,h+length*.5,z,.0093,length,{level:2,seg:8});
    K.post(m.champagne,x,h+.254,z,.04,.251,{level:2});
    K.post(m.guard,x,h+.121,z,.267,.287,{level:1,seg:32,taper:.252,tone:.83});
    K.post(m.guard,x,h-.011,z,.286,.036,{level:1,seg:32});
    K.post(lamp,x,h-.038,z,.261,.025,{level:1,seg:32});
    K.post(lens,x,h-.052,z,.119,.006,{level:2,seg:28});
    K.post(m.champagne,x,h-.019,z,.289,.016,{level:2,seg:32});
    K.post(m.powder,x,h+.278,z,.071,.059,{level:2});
    ctx.street.points.push(f.point(x,h-.08,z));
  }
  const signage=group(details,'Moon Room · western desk',[.712,2.43,3.336]);
  K.box(m.dark,.712,2.432,3.339,2.221,.444,.107,{level:1,swap:true});
  for(const s of both){
    K.box(m.powder,.712+s*.839,2.676,3.33,.051,.394,.05,{level:2});
    K.box(m.champagne,.712+s*.839,2.702,3.335,.074,.049,.069,{level:2});
    K.box(m.guard,.712+s*1.044,2.431,3.337,.102,.472,.193,{level:2});
    K.peg(m.brass,[.712+s*1.043,2.431,3.229],[.712+s*1.043,2.431,3.441],.018,{level:3});
  }
  plaque(signage,m,[0,0,.059],[1.961,.376],(g,w,h)=>{
    g.fillStyle=verdant;g.fillRect(0,0,w,h);
    label(g,'Moon Room',w*.462,h*.725,h*.606,paper,'center',456,'Newsreader');
    disk(g,.886*w,h*.503,h*.284,gold);
    disk(g,.867*w,h*.442,h*.248,verdant);
  },0,{resolution:1056,emissive:.23,plate:m.steelBlue});
  K.box(m.powder,.712,2.687,3.428,2.467,.069,.426,{level:2});
  K.box(m.lamp,.712,2.644,3.565,1.82,.024,.046,{level:2});
}
