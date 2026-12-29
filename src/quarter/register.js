import {group,leaf,material} from '../base/form.js';
import {COURT} from '../quay/address.js';
import {walkingMap,sx,sy,width,height,scale} from './atlas.js';
import {shz,side} from './paving.js';
import {atGrade} from './lanterns.js';

// On every approach the visitor looks toward the water. All five pins
// are physical inserts in the same registered sheet of vitreous enamel.
export const boards=[
  ['arcade',-4.525,-9.815,COURT],
  ['pier',14,-128.03,COURT],
  ['swift',-59,-47.832,COURT],
  ['garden',-130,59.017],
  ['bathing',94,1.594]
];
const eyeLevel=1.417,glass=.083;
const w=width*scale,h=height*scale,edge=w*.5,end=h*.5;
export function pin(x,z){
  return [(sx(x)-width*.5)*scale,eyeLevel+(height*.5-sy(z))*scale];
}
export function register(ctx){
  const {K,m,letters,set,app,ways}=ctx;
  const mat=letters?walkingMap(ctx):null;
  const red=material(0xd33721,.317,.111,{emissive:0xe32f18,emissiveIntensity:.319});
  red.userData.lantern=.051;
  for(const [id,x,z,y] of boards){
    const f=y===undefined?atGrade(ways,x,z,0):shz(x,z,0,y);
    K.set(f);set.reserve(f,w+.094,.285,'survey-'+id);
    K.block(0,1.037,0,w+.068,2.088,.25);
    // Riveted double return. Slightly oversize cap and a pair of
    // projecting visors protect the seals from wash water.
    const top=eyeLevel+end;
    K.box(m.powder,0,eyeLevel,0,w+.08,h+.083,.13,{level:1});
    K.box(m.oil,0,eyeLevel,.067,w+.021,h+.021,.012,{level:2});
    K.box(m.cream,0,eyeLevel,.076,w+.002,h+.002,.013,{level:1});
    K.box(m.copper,0,top+.054,.019,w+.128,.029,.221,{level:2,tone:.75});
    K.box(m.guard,0,top+.033,.124,w+.127,.029,.012,{level:2});
    K.box(m.lamp,0,top+.021,.099,w-.118,.009,.021,{level:2});
    K.box(m.guard,0,eyeLevel-end-.018,.086,w+.066,.021,.046,{level:2});
    K.box(m.ribbed,0,eyeLevel,-.069,w-.016,h-.013,.016,{level:2,swap:true,tone:.646});
    for(const sign of side){
      const a=sign*(edge-.113);
      K.box(m.steelBlue,a,.661,-.034,.084,1.339,.103,{level:1});
      K.box(m.cinder,a,.044,-.037,.157,.101,.207,{level:1});
      K.box(m.guard,a,.13,-.037,.101,.112,.13,{level:2});
      K.box(m.champagne,a,.779,-.037,.098,.033,.115,{level:2});
      K.box(m.oil,a,eyeLevel,-.099,.093,h+.026,.052,{level:2});
      K.box(m.guard,sign*(edge+.025),eyeLevel,.072,.023,h+.051,.031,{level:2});
      for(const u of side){
        for(const t of side)K.post(m.powder,a+.058*t,.099,-.037+.08*u,.009,.014,{seg:6,level:4});
        const b=eyeLevel+u*(end-.085);
        K.peg(m.champagne,[a,b,-.124],[a,b,-.137],.014,{level:3,seg:6});
        K.peg(m.brass,[sign*(edge+.023),b,.085],[sign*(edge+.023),b,.09],.008,{level:3});
      }
    }
    const [px,py]=pin(x,z);
    K.peg(m.cream,[px,py,glass-.002],[px,py,glass+.006],.02,{level:2,seg:32});
    K.peg(red,[px,py,glass+.006],[px,py,glass+.011],.016,{level:2,seg:32});
    K.peg(m.champagne,[px,py,glass+.011],[px,py,glass+.013],.004,{level:3,seg:16});
    if(!letters)continue;
    const frame=f.align(group(letters,'Tamarind • walking survey'));
    leaf(frame,mat,[0,eyeLevel,glass],[w,h],null,'Enamel map');
    const point=f.point(0,eyeLevel,glass);
    const up=f.point(0,1,0).sub(f.p);
    app.actions.add({id:'atlas-'+id,fixed:true,point,label:'Read the street map',reach:2.697,radius:.745,
      enabled:p=>p.p.z>z+.121,
      inspect:()=>{
        const distance=Math.max(1.307,(w+.142)/(1.946*app.camera.aspect));
        const angle=span=>360/Math.PI*Math.atan(span*.5/distance);
        return {eye:f.point(0,eyeLevel,glass+distance),target:point,up,
          vertical:angle(h+.136),horizontal:angle(w+.142),lean:.497,turn:.602,back:'Step back'};
      }});
  }
}

