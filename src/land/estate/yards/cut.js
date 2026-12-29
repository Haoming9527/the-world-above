import * as T from 'three';
import {handrail,coping,burnish} from './grip.js';
import {west,east} from './threshold.js';
import {enclosures} from './boxes.js';
import {stairwork} from './steps.js';
import {Sheets} from '../../../ways/surfaces.js';

// The tread and the facing borrow the existing metric field photographs.
// Offsets are metre chainages, including the steps and the end returns.
const gravel=length=>/*glsl*/`
  float shoulder=abs(sv.x);
  vec2 aggregate=texture2D(map,mat2(.28,.10,-.10,.28)*sv.xy).rg;
  float packing=1.-smoothstep(.117,.351,abs(shoulder-.373));
  float scuff=smoothstep(.01,.37,aggregate.r);
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.799,.83,.853),packing*scuff);
  float drain=1.-smoothstep(.013,.047+stroke.x,abs(shoulder-.881));
  float scratches=smoothstep(.67,.852,texture2D(map,sv.xy*vec2(1.137,.046)).r);
  diffuseColor.rgb*=1.-.098*scratches*(1.-scuff*.531);
  diffuseColor.rgb*=.872+.44*aggregate.g-.307*drain;
  float mouth=min(sv.y,${length.toFixed(6)}-sv.y);
  float wet=(1.-smoothstep(.071,.527,1.-shoulder))*smoothstep(.0,.638,mouth);
  diffuseColor.rgb*=1.-wet*(.362+.15*aggregate.r);
  // Packed fines carry across the end joint into the path. Parallel
  // slots catch wash before it reaches the gardens, flush with the bed.
  float throat=1.-smoothstep(-.141,.276,mouth);
  float infill=1.-smoothstep(-.177,.086,mouth+.14*(aggregate.g-.27));
  diffuseColor.rgb*=1.-throat*(.071+.21*aggregate.g);
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.671,.756,.631),infill);
  vec2 grate=vec2(abs(fract(sv.x/.041+.5)-.5)*.041,abs(mouth-.134));
  vec2 slot=(1.-smoothstep(-stroke,stroke,grate-vec2(.006,.026)))*min(vec2(1.),vec2(.012,.052)/stroke);
  float strip=(1.-smoothstep(.034-stroke.y,.035+stroke.y,grate.y))*min(1.,.069/stroke.y);
  float bolt=abs(fract(sv.x/.533+.5)-.5)*.533;
  vec3 iron=vec3(.082,.081,.069)*(.852+.389*aggregate.r);
  iron*=1.-.784*slot.x*slot.y*smoothstep(.012,.023,bolt);
  diffuseColor.rgb=mix(diffuseColor.rgb,iron,strip);
`;
const stone=/*glsl*/`
  // The inner wall has a four metre offset to distinguish the lamp
  // recess from the plinth. Set the masonry bed from the common datum.
  float course=sv.x-4.*step(3.68,sv.x);
  vec2 joint=abs(fract(vec2(sv.y/1.037+.5*mod(floor((course+.09)/.299),2.),(course+.09)/.299)+.5)-.5)*vec2(1.037,.299);
  vec2 seam=(1.-smoothstep(-stroke-.0001,stroke+.0001,joint-.004))*min(vec2(1.),.008/stroke);
  vec2 index=floor(vec2((course+.09)/.299,sv.y/1.037+.5*mod(floor((course+.09)/.299),2.)));
  float block=fract(dot(fract(index*vec2(.1193,.473)),vec2(19.13,5.319)));
  float leach=1.-smoothstep(.04,.292,abs(sv.x+.146));
  float lip=1.-smoothstep(.014,.071,abs(sv.x-4.949));
  float spill=texture2D(map,sv.yx*vec2(.991,.079)).r;
  float stain=.637*smoothstep(.38,.621,spill)+.363*smoothstep(.21,.96,spill);
  float wetBand=1.-smoothstep(.189,.809,abs(sv.x-.019));
  diffuseColor.rgb*=1.-(.122*lip+.19*wetBand)*stain;
  float salts=texture2D(map,sv.yx*vec2(.416,.056)).g;
  diffuseColor.rgb*=.882+block*.124-.384*max(seam.x,seam.y)-.244*leach*salts;
  float underCap=1.-smoothstep(.002,.089,abs(sv.x-4.892));
  diffuseColor.rgb*=1.-.289*underCap*(.694+.531*salts);
`;

function surface(m,id,length=0){
  m.name='Cut '+id;
  m.vertexColors=true;
  m.customProgramCacheKey=()=>'Cut 3 '+id;
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 chainage;\n'+s.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nchainage=uv;');
    s.fragmentShader='varying vec2 chainage;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 sv=chainage.yx;
        vec2 stroke=max(vec2(.0002),.427*fwidth(sv));
        float pole=abs(fract((sv.y-4.91)/11.83+.5)-.5)*11.83;
        ${id==='grade'?gravel(length):stone}
      `).replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        ${id==='grade'?`
          float glow=pow(1.+2.43*pole*pole+.787*(1.-shoulder)*(1.-shoulder),-1.53);
          totalEmissiveRadiance+=diffuseColor.rgb*vec3(.951,.499,.221)*uNight*glow;
        `:`
          vec2 fitting=abs(vec2(sv.x-4.272,pole));
          vec2 lit=(1.-smoothstep(-stroke,stroke,fitting-vec2(.029,.154)))*min(vec2(1.),vec2(.058,.308)/stroke);
          totalEmissiveRadiance+=vec3(1.,.525,.238)*lit.x*lit.y*(.05+1.32*uNight);
        `}
      `);
  };
  return m;
}

function metalwork(m){
  const rail=m.clone();
  rail.name='Orchard enamel';rail.vertexColors=true;
  rail.color.setRGB(1.096,1.059,1.014);
  rail.roughness=.839;rail.metalness=.163;
  rail.normalScale.setScalar(.41);
  rail.customProgramCacheKey=()=>'Orchard profile 3';
  rail.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 cutMetric;\n'+s.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\ncutMetric=uv;');
    s.fragmentShader='varying vec2 cutMetric;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        // A union divides drawn lengths of about 4.4 m. On the polished
        // arc the fingers wipe the oxide back to bright metal. The
        // protected underside and the joint retain more of the patina.
        float tube=step(7.99,cutMetric.y)*(1.-step(8.6,cutMetric.y));
        float stem=step(9.99,cutMetric.y);
        vec2 fadeMetric=max(vec2(.0001),fwidth(cutMetric));
        float across=8.25-cutMetric.y;
        float reach=1.-smoothstep(.049,.219,abs(across));
        float washed=mix(.07,.267,1.-smoothstep(.02,.377,cutMetric.y));
        vec2 greaseUV=cutMetric*vec2(.946,.117);
        float drag=.48*texture2D(map,greaseUV).r+.52*texture2D(map,greaseUV*2.17+vec2(.2,.564)).r;
        float salt=smoothstep(.192,.436,drag);
        float brass=smoothstep(.061,.14,vColor.r-vColor.g);
        float joint=abs(fract(cutMetric.x+.857)-.5);
        float seam=(1.-smoothstep(.0003-fadeMetric.x,.0009+fadeMetric.x,joint))*min(1.,.0014/fadeMetric.x);
        float cuff=1.-smoothstep(.0022,.005+fadeMetric.x,joint);
        float wear=clamp((1.-cuff)*reach*(1.24-.37*salt),0.,1.);
        float grain=texture2D(map,cutMetric*vec2(3.91,19.64)).r;
        float tooth=texture2D(map,cutMetric*vec2(.661,38.88)).g;
        if(tube>.5){
          vec3 dark=vec3(.286,.133,.068)*(.704+.61*salt);
          vec3 bright=vec3(.763,.501,.247)*(.856+.162*grain+.183*tooth);
          vec3 copper=mix(dark,bright,.258+.693*wear);
          float bloom=smoothstep(.35,.83,salt)*(1.-wear);
          copper=mix(copper,vec3(.092,.134,.091),.71*bloom);
          diffuseColor.rgb=copper*(1.-.872*seam-.122*cuff);
        }else if(stem>.5){
          diffuseColor.rgb=vColor.rgb*(.724+.632*salt);
        }else{
          float joint=abs(fract((cutMetric.x-.728)/2.833+.5)-.5)*2.833;
          float seal=(1.-smoothstep(.002,.005+fadeMetric.x,joint))*min(1.,.007/fadeMetric.x);
          diffuseColor.rgb*=1.074-(1.-brass)*washed*salt-.537*seal;
          diffuseColor.rgb=mix(diffuseColor.rgb,vColor.rgb*(.539+.311*salt),.408*brass);
        }
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+.096*salt-.097*brass,.327,.837);
        if(tube>.5)roughnessFactor=.204+.181*(1.-wear)+.096*grain+.077*seam;
      `)
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        metalnessFactor=mix(.097,.583,brass);
        if(tube>.5)metalnessFactor=.583+.294*wear;
      `);
  };
  return rail;
}

const limestone=0xe7dfd4;
function edges(b,r,w,m,a,end,side,tall){
  const opt={reverse:side<0};
  const rows=r.rows(a,end);
  const top=tall?coping:.359,heel=side*(w-.216),toe=side*w;
  const frame=[ [heel,.0,4,.546],[heel,top,4+top,.874],
    [toe,top,top,.569],[toe,top-.113,top-.113,.859],[toe,-.006,-.006,.962],[toe,-3.42,-3.42,.572] ];
  b.section(m.stone,rows,frame,limestone,opt);
  // A folded enamel apron protects the top course. The copper edge
  // returns under the grip so condensation drips clear of the stone.
  const a1=side*(w-.257),a2=side*(w+.014);
  b.section(m.iron,rows,[
    [a1,top,0,.725],[a1,top+.041,.041],
    [a1+side*.015,top+.061,.066],[a2-side*.015,top+.061,.307],
    [a2,top+.041,.332],[a2,top-.014,.407,.773]
  ],0x325e54,opt);
  if(tall)handrail(b,m.iron,side*(w-.121),rows);
  for(const t of [a,end]){
    cap(b,r,m.stone,t,Math.min(heel,toe),Math.max(heel,toe),t===a,-.029,top,limestone);
    // A full-width end block closes each course. Keep the running bond
    // of the long faces out of this 216 mm return.
    const uv=b.layers.get(m.stone).uv;
    for(let k=uv.length-8;k<uv.length;k+=2)uv[k]=Math.floor(t/1.037)*1.037+.262+(Math.abs(uv[k])-w+.108);
    const lo=Math.min(a1,a2),hi=Math.max(a1,a2);
    cap(b,r,m.iron,t,lo,hi,t===a,top,top+.041,0x325e54);
    b.r={point(q,inset,y,p){r.point(t,q+(q===lo?inset:-inset),y,p)}};
    b.strip(m.iron,[lo,hi],[.015,top+.061,.061],[0,top+.041,.041,.864],0x325e54,{reverse:t!==a});
    b.r=r;
  }
}

function cap(b,r,m,t,x,z,front,low,high,tint){
  b.r={point(q,unused,y,p){r.point(t,q,y,p)}};
  b.strip(m,[x,z],[0,high,high],[0,low,low,.713],tint,{reverse:!front});
  b.r=r;
}

function steps(b,r,m,w,{start:a,end:d,count,drop},step){
  const rows=[a,d];
  let q=-w;
  for(let i=0;i<count;i++){
    const h=-drop*(i+1),next=q-step;
    b.strip(m.stone,rows,[next,h,next],[q,h,q,.76],0xd7c9b7);
    b.strip(m.stone,rows,[next,h-.27,h-.27,.77],[next,h,h],limestone);
    for(const t of [a,d])cap(b,r,m.stone,t,next,q,t===a,h-.49,h,limestone);
    q=next;
  }
}

export function buildWalk(app,r,w,openings,step){
  const g=new T.Group();
  g.name='Viaduct walk';
  const field=app.depot.field;
  const rail=metalwork(app.quay.m.rail);
  const m={
    grade:surface(new T.MeshStandardMaterial({
      map:field.texture('trail'),normalMap:field.texture('trail','n'),roughness:.828,
      normalScale:new T.Vector2(.614,.614)
    }),'grade',r.length),
    stone:surface(app.quay.m.limestone.clone(),'base'),
    iron:rail
  };
  const b=new Sheets(r);
  const rows=r.rows(-west,r.length+east);
  b.strip(m.grade,rows,[-w,0],[w,0],0xebe9e6);
  for(const {a,b:end,side,tall} of r.rails)edges(b,r,w,m,a,end,side,tall);
  const bays=[...openings,{start:-west,end:.38},{start:r.length-.35,end:r.length+east}];
  for(const o of bays){
    const row=[o.start,o.end];
    if(!o.count)b.strip(m.stone,row,[w,0],[w,-.54,-.54],limestone);
    b.strip(m.stone,row,[-w,-.54,-.54],[-w,0],limestone);
    if(o.count)steps(b,r,m,w,o,step);
  }
  for(const t of [-west,r.length+east])cap(b,r,m.stone,t,-w,w,t<0,-.38,0,limestone);
  stairwork(b,r,m,cap);
  enclosures(app,g,b,r,m,cap);
  const meshes=b.commit(g,'Orchard cutting');
  const grips=burnish(b,meshes.find(o=>o.material===m.iron));
  app.land.city.group.add(g);
  app.quay.light.decorate(g);
  app.shadows.register(g);
  return {group:g,meshes,grips};
}

