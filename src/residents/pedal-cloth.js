// Measure the actual cut of each pair of trousers and shoes. The atlas UV
// islands are unrelated between outfits. Store millimetres in the unused
// end of the existing grip texture, past the saddle and rider dimensions.
const count=16,first=176,stride=20;
export function pedalPattern(model,bytes,row,index){
  const {position,finish}=model.attributes;
  const [kx,ky,kz]=model.joints[11], [ax,ay,az]=model.joints[12];
  const base=row+4*(first+stride*index);
  const hem=new Float32Array(count).fill(255),sole=new Float32Array(count).fill(255);
  let heel=0,toe=0;
  for(let i=0;i<position.count;i++){
    const y=1000*position.getY(i);
    if(y>220)continue;
    const z=position.getZ(i),kind=finish.getX(i);
    if(kind===4){
      const a=Math.atan2(z-az,Math.abs(position.getX(i))-ax);
      const j=(count+Math.round(count*a/(2*Math.PI)))%count;
      hem[j]=Math.min(hem[j],y);
    }else if(kind===5&&y<60){
      heel=Math.max(heel,-1000*z);
      toe=Math.max(toe,1000*z);
      // Fit the rocker of the outsole. A bounded slope bridges sparse
      // sampling at the heel and under the arch.
      for(let j=0;j<count;j++)sole[j]=Math.min(sole[j],y+.42*Math.abs(1000*z+70-20*j));
    }
  }
  const put=(j,values)=>bytes.set(values.map(v=>Math.max(0,Math.min(255,Math.round(v)))),base+4*j);
  put(0,[1000*kx,1000*ky-400,1000*ax,1000*ay]);
  put(1,[1000*kz+64,1000*az+64,heel,toe]);
  // Interpolate across missing angular sectors and close the wrap.
  for(let j=0;j<count;j++)for(let k=0;k<count;k++){
    const d=Math.abs(k-j);
    hem[j]=Math.min(hem[j],hem[k]+7*Math.min(d,count-d));
  }
  for(let j=0;j<=count;j++){
    const y=.5*hem[j%count]+.25*(hem[(j+1)%count]+hem[(j+count-1)%count]);
    put(j+2,[y,sole[Math.min(j,count-1)],0,0]);
  }
}

export const pedalCloth=/*glsl*/`
// Return the fold displacement and its derivative along the leg.
vec2 tuck(float x,float width){
  float u=x/width,e=exp(-u*u);
  return vec2(e,-2.*u*e/width);
}
float cutHeight(ivec2 origin,float t,bool shoe){
  ivec2 at=origin+ivec2(2+int(t),0);
  vec2 a=texelFetch(uGrip,at,0).rg,b=texelFetch(uGrip,at+ivec2(1,0),0).rg;
  vec2 cut=mix(a,b,fract(t))*255.;
  return shoe?cut.y:cut.x;
}
vec4 pedalFit(inout vec3 p,inout vec3 n,int model,bool shoe){
  vec3 mm=1000.*p;
  if(mm.y>750.)return vec4(201.,0.,1.,0.);
  ivec2 origin=ivec2(${first}+${stride}*model,textureSize(uGrip,0).y-1);
  vec4 fit=texelFetch(uGrip,origin,0)*255.;
  vec4 cut=texelFetch(uGrip,origin+ivec2(1,0),0)*255.;
  vec2 z=cut.xy-64.;
  float y=mm.y-fit.y-400.;
  float along=clamp(-y/(fit.y+400.-fit.w),0.,1.);
  vec2 d=vec2(abs(mm.x),mm.z)-mix(vec2(fit.x,z.x),vec2(fit.z,z.y),along);
  int thigh=mm.x>0.?10:18;
  vec2 fold=vec2(0.),slope=vec2(0.);
  float height=200.,pleat=0.,crossFold=0.;
  if(shoe||mm.y<300.){
    float angle=fract(atan(d.y,d.x+.0001)*.15915494+1.)*16.;
    height=min(200.,mm.y-cutHeight(origin,angle,false));
    // As the shin inclines toward the instep the hem rides up. The
    // moving shadow underneath it follows the same foot rotation.
    vec3 shin=dressAxis(thigh+1,vec3(0.,1.,0.));
    float flex=smoothstep(-.06,.74,dot(shin,dressAxis(thigh+2,vec3(0.,0.,1.))));
    float lift=2.+flex*(5.+4.*smoothstep(-37.,44.,d.y));
    if(shoe){
      float base=cutHeight(origin,clamp((mm.z+70.)*.05,0.,15.),true);
      float shade=(1.-smoothstep(64.,125.,length(d)))*smoothstep(-32.,-1.,height-lift);
      if(saloon.w>=3.){
        // Fit the upper to the measured last. Keep the bottom 16 mm,
        // including the entire tread and both pedal contacts, rigid.
        float run=276.*(mm.z+cut.z)/(cut.z+cut.w);
        float rise=max(0.,mm.y-base);
        float upper=smoothstep(16.,47.,rise);
        float front=upper*smoothstep(93.,172.,run);
        float vamp=run-177.+.56*(rise-37.)+9.*flex;
        vec2 bend=(1.6+1.5*flex)*tuck(vamp,10.);
        p.x-=.000074*front*(mm.x-sign(mm.x)*fit.z);
        p.y-=.001*front*(min(5.,.11*rise)+bend.x);
        n.x*=1.+.08*front;
        n.z+=front*bend.y*n.y;
        n=normalize(n);
        // The upper end of the rise chart is reserved for the moving
        // cuff shadow. Negative Y identifies the shoe's heel-to-toe run.
        float h=min(72.,rise)+42.*shade*smoothstep(31.,56.,rise);
        float roll=smoothstep(24.,46.,rise)*smoothstep(112.,166.,run)*(1.-smoothstep(194.,256.,run));
        return vec4(1.+h,-2.-run-9.*flex*roll,1.,0.);
      }
      return vec4(1.+max(0.,mm.y-base),shade,1.,0.);
    }
    p.y+=.001*lift*(1.-smoothstep(8.,142.,height));
    // The shoe pushes the hem up from the instep. The folds fan out
    // toward the outside seam and meet behind the ankle.
    vec2 bias=vec2(.43,.17);
    float sweep=dot(bias,d)-9.*flex+9.;
    pleat=height-65.+sweep;
    float upper=height-92.-.76*sweep;
    float spread=smoothstep(-8.,16.,sweep);
    float slack=smoothstep(0.,21.,height)*(1.-smoothstep(83.,153.,height));
    vec2 pressed=(4.3+2.7*flex)*tuck(pleat+26.,17.)-(3.1+2.4*flex)*tuck(pleat,15.);
    vec2 crown=5.1*spread*tuck(.5*(pleat+upper),17.);
    vec2 crease=-3.6*spread*tuck(upper,17.);
    fold=slack*(pressed+crown+crease);
    slope=slack*bias*(pressed.y+.12*crown.y-.76*crease.y);
  }else if(abs(y)<144.){
    // The back of the knee bunches under compression. Keep the cloth
    // taut over the patella and ease the excess toward the outside.
    vec3 up=vec3(0.,1.,0.);
    float flex=1.-smoothstep(-.24,.84,dot(dressAxis(thigh,up),dressAxis(thigh+1,up)));
    float slack=(1.-smoothstep(110.,143.,abs(y)))*(1.-smoothstep(2.,69.,d.y))*(.49+.51*flex);
    vec2 calf=vec2(-.68,-.25),thighFold=vec2(.24,-.22);
    pleat=y+82.+dot(calf,d)+11.*flex;
    float upper=y+11.+dot(thighFold,d)+4.*flex;
    crossFold=upper;
    float gap=pleat-upper,spread=smoothstep(12.,54.,gap);
    // Ease the crest as the two pinches come together. Keep its
    // slope continuous as the knee straightens.
    float arc=length(vec2(gap-38.,8.));
    float ridge=pleat-.25*(38.+gap+arc);
    vec2 pressed=5.3*tuck(pleat+28.,18.)-6.1*tuck(pleat,16.);
    vec2 crown=6.5*tuck(ridge,18.);
    vec2 crease=-5.7*spread*tuck(upper,16.);
    vec2 axis=mix(calf,thighFold,.25*(1.+(gap-38.)/arc));
    fold=slack*(pressed+crown+crease);
    slope=slack*(calf*pressed.y+axis*crown.y+thighFold*crease.y);
    // Beyond 200 mm the cuff is out of range. Use its channel again
    // for the pressure in the narrow valley between broad folds.
    height=200.+96.*slack;
  }
  // Both sides of a turned hem move together, including duplicated
  // vertices along UV seams. Transport its normal before skinning.
  vec3 radial=vec3(sign(mm.x)*d.x,0.,d.y)/max(1.,length(d));
  p+=.001*fold.x*radial;
  vec3 g=vec3(sign(mm.x)*slope.x,fold.y,slope.y);
  n-=dot(n,radial)*(g-dot(g,radial)*radial);
  n=normalize(n);
  return vec4(1.+clamp(height,0.,296.),pleat,1.+.034*fold.x,crossFold);
}
`;

// Physical distances in the rest pattern remain attached to the cloth
// through skinning, irrespective of the atlas scale or camera angle.
export const pedalSurface=/*glsl*/`
  float rise=vCoveredUv.x-1.;
  float aa=clamp(.46*fwidth(rise),.4,3.);
  if(kind==5.&&vCoveredUv.y<0.){
    float run=-2.-vCoveredUv.y;
    float shadow=smoothstep(58.,103.,rise);
    float rubber=1.-smoothstep(12.-aa,16.+aa,rise);
    float welt=1.-smoothstep(1.3,2.7+aa,abs(rise-16.5));
    float groove=1.-smoothstep(.8,2.5+aa,abs(rise-20.));
    float upper=smoothstep(18.,26.,rise)*(1.-smoothstep(53.,75.,rise));
    // A reinforced heel counter meets the softer quarter on a diagonal.
    float seam=run-43.-.51*rise+.005*(rise-45.)*(rise-45.);
    float blur=clamp(.5*fwidth(seam),.4,8.);
    float heel=1.-smoothstep(-2.-blur,2.+blur,seam);
    float lap=upper*(1.-smoothstep(.9,3.4+blur,abs(seam)));
    float flexLine=run-177.+.56*(rise-37.);
    float crease=upper*(1.-smoothstep(1.,7.5+blur,abs(flexLine)));
    float crimp=upper*(1.-smoothstep(.6,4.+blur,abs(flexLine-10.+.19*(rise-35.))));
    // Stitches merge into the welt as the thread becomes subpixel.
    float pick=(run+.22*rise)/5.8;
    float thread=1.-smoothstep(.21,.43,abs(fract(pick)-.5));
    float strand=1.-smoothstep(.33,1.08+aa,abs(rise-17.));
    float stitch=strand*(1.41/(1.41+aa))*mix(.64,thread,1.-smoothstep(.22,.62,fwidth(pick)));
    vec3 hide=diffuseColor.rgb*vec3(.71,.64,.56);
    hide*=1.-.37*heel-.42*lap-.46*crease-.29*crimp;
    hide*=1.-.54*groove-.68*shadow;
    hide=mix(hide,vec3(.137,.083,.046),.91*welt)+vec3(.121,.086,.048)*stitch;
    diffuseColor.rgb=mix(hide,vec3(.013,.012,.011),.95*rubber);
    garmentRough=.68+.17*rubber+.15*shadow+.11*crease-.045*heel;
    garmentHeight=1.54*welt+.26*stitch-1.33*groove+1.45*heel-.86*lap-1.8*crease-.98*crimp;
  }else if(kind==5.){
    float rubber=1.-smoothstep(11.-aa,14.+aa,rise);
    float welt=1.-smoothstep(.8,2.1+aa,abs(rise-15.));
    float crease=1.-smoothstep(1.,3.4+aa,abs(rise-18.));
    diffuseColor.rgb*=vec3(.81,.76,.72)*(1.-.64*vCoveredUv.y-.43*crease+.43*welt);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.017,.015,.014),.82*rubber);
    garmentRough=.63+.17*rubber+.13*vCoveredUv.y-.065*welt;
    garmentHeight=1.4*welt-.93*crease;
  }else{
    float press=max(0.,rise-200.)/96.;
    if(rise<125.){
      float hem=1.-smoothstep(14.-aa,17.+aa,rise);
      float channel=1.-smoothstep(.46,1.92+aa,abs(rise-13.));
      float edge=1.-smoothstep(.5,4.+aa,rise);
      diffuseColor.rgb*=1.+.082*hem-.38*channel-.44*edge;
      garmentHeight+=1.97*hem-.82*channel-1.35*edge;
      garmentRough-=.061*hem;
      press=.76*smoothstep(15.,33.,rise)*(1.-smoothstep(87.,125.,rise));
      float sweep=vCoveredUv.y-rise+65.;
      float upper=rise-92.-.76*sweep;
      float valley=smoothstep(-8.,16.,sweep)*(1.-smoothstep(1.,14.+aa,abs(upper)))
        *(1.-smoothstep(109.,125.,rise));
      diffuseColor.rgb*=1.-.36*valley;
      garmentHeight-=2.4*valley;
    }else if(vSurface.z<=1.){
      // A second, higher valley runs toward the thigh seam. It folds
      // across the first as the knee bends and opens on the downstroke.
      // The visitor's own jeans use the separate fitted denim pattern.
      float hem=vSurface.w;
      float overlap=vCoveredUv.y-hem;
      float strength=press*smoothstep(14.,57.,overlap);
      float crease=1.-smoothstep(1.,12.+aa,abs(hem));
      float crest=1.-smoothstep(1.,17.+aa,abs(hem+17.));
      float draw=hem+26.-.54*(overlap-60.);
      float fine=(1.-smoothstep(.6,7.+aa,abs(draw)))*smoothstep(46.,92.,overlap);
      diffuseColor.rgb*=1.+strength*(.137*crest-.53*crease-.34*fine);
      garmentHeight+=strength*(1.26*crest-3.8*crease-2.22*fine);
      garmentRough+=strength*(.066*crease-.056*crest);
    }
    float tuck=1.-smoothstep(2.,14.+aa,abs(vCoveredUv.y));
    float ridge=1.-smoothstep(1.,19.+aa,abs(vCoveredUv.y+18.));
    diffuseColor.rgb*=1.+press*(.146*ridge-.50*tuck);
    garmentHeight+=press*(1.84*ridge-3.2*tuck);
  }
`;
