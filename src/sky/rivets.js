import * as T from 'three';
import {relief} from '../land/survey.js';
import {airGLSL} from '../land/haze.js';
import {shadowGLSL} from '../light/blocks.js';
import {cloudShadowGLSL} from '../clouds/index.js';

// k = 0 coated steel, 1 concrete, 2 enamel on a tapered shell, 3 zinc,
// 4 lens, 5 painted steel, 6 treadplate, 7–8 service roofs. Dimensions and joint spacing are in metres.
const vertex=work=>/*glsl*/`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 finish;
attribute vec3 facing;${work?.vertexHeader??''}
varying vec3 vP,vN,vView,vTint;
varying vec4 vSpec;
varying vec2 vPanel;
varying float vRadius;
void main(){
  mat4 m=modelMatrix*instanceMatrix;
  vec3 a=m[0].xyz,b=m[1].xyz,c=m[2].xyz;
  vec3 span=vec3(length(a),length(b),length(c));
  // A nonvertical shaft is a sheared cone with horizontal bearing planes.
  // Use the cofactor matrix, including shear, for the surface normal.
  vN=normalize(mat3(cross(b,c),cross(c,a),cross(a,b))*normal);
  vP=(m*vec4(position,1.)).xyz;
  vView=cameraPosition-vP;
  vTint=instanceColor*facing.z;
  float type=finish.x;
  if(facing.x>=0.)type=facing.x;
  vSpec=vec4(type,facing.y*finish.y,finish.z,finish.w);
  vRadius=1.;
  if(finish.z>0.){
    float perimeter=6.2831853*span.x;
    if(type>1.5&&type<2.5){
      // Interpolate azimuth in homogeneous radius coordinates. Linear UV
      // interpolation across a tall tapered quad twists its welded seam.
      vRadius=length(position.xz);
      vN*=vRadius;
      perimeter=round(perimeter/3.81)*3.81*vRadius;
    }
    vPanel=uv*vec2(perimeter,span.y);
  }else{
    vec2 w=vec2(abs(normal.x)>.5?span.z:span.x,abs(normal.y)>.5?span.z:span.y);
    vPanel=(uv-.5)*w;
  }
${work?.vertexBody??''}  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  #include <logdepthbuf_vertex>
}
`;

const fragment=work=>/*glsl*/`
#include <common>
#include <logdepthbuf_pars_fragment>
${airGLSL}
${relief}
${shadowGLSL}
${cloudShadowGLSL}
varying vec3 vP,vN,vView,vTint;
varying vec4 vSpec;
varying vec2 vPanel;
varying float vRadius;
uniform sampler2D apronColor;
uniform sampler2D apronNormal;
uniform sampler2D apronRough;
uniform vec4 facingFoot[2];
uniform vec4 facingHead[2];
// A long, nearly tangent shadow from the other shell can be narrower
// than one texel of the municipal atlas. Intersect the ray analytically
// in the sheared shell frame. The finite light source gives the edge
// its actual angular width rather than the atlas's projected texel size.
float oppositeShell(vec3 p,vec3 l,vec4 foot,vec4 head,float pixel,float municipal){
  vec3 delta=head.xyz-foot.xyz,a=p-foot.xyz,n=groundUp(foot.xyz);
  float h=dot(delta,n);
  if(h<=1.)return municipal;
  float u=dot(a,n)/h,du=dot(l,n)/h;
  float change=head.w-foot.w;
  float r=foot.w+change*u,dr=du*change;
  vec3 x=a-u*delta,y=l-du*delta;
  float denom=dot(y,y)-dr*dr;
  float travel=(r*dr-dot(x,y))/max(denom,.000001);
  if(travel<0.||denom<=.000001)return municipal;
  float section=u+du*travel;
  if(section<0.||section>1.)return municipal;
  float source=.004625*distance(uAperture,vec3(0.,55.6,0.));
  float blur=pixel+source*travel/max(1.,distance(uAperture,p)-travel);
  float dist=length(x+y*travel)-r-dr*travel;
  float exact=smoothstep(-blur,blur,dist);
  if(dist< -blur)return 0.;
  float margin=max(blur,.62);
  if(dist>2.5*margin)return municipal;
  // End the analytical correction at the two clevises and outside the
  // grazing strip, where other pieces of steel can intercept the beam.
  float mid=smoothstep(.03,3.5,h*min(section,1.-section));
  return mix(municipal,exact,mid*(1.-smoothstep(margin,2.5*margin,dist)));
}
// Separating-axis distance to the silhouette of an extruded rectangle.
// Dimensions in the local deck frame are metres. The moment the solar
// line clears a flange, its projected shadow moves with the same ray.
vec2 deckBox(vec2 p,vec2 halfSize,float height,vec2 slope,float px){
  vec2 sweep=slope*height;
  vec2 d=abs(p)-halfSize;
  float ambient=.56+.44*smoothstep(.01,min(1.3,height*1.08),max(d.x,d.y));
  vec2 center=p+.5*sweep;
  vec2 gap=abs(center)-halfSize-.5*abs(sweep);
  vec2 side=vec2(-sweep.y,sweep.x);
  float edge=max(gap.x,gap.y);
  if(dot(side,side)>.0001){
    side=normalize(side);
    edge=max(edge,abs(dot(side,center))-dot(abs(side),halfSize));
  }
  return vec2(ambient,smoothstep(-px,px,edge));
}
float guardShadow(vec2 p,float blur){
  vec2 edge=abs(p)-vec2(8.503,8.992);
  if(p.y<0.&&abs(p.x+5.76)<.344)return 1.;
  float gap=abs(max(edge.x,edge.y));
  return 1.-min(1.,.033/blur)*(1.-smoothstep(.033-blur,.033+blur,gap));
}
vec2 coverShade(float k,vec2 p,vec3 n,vec3 l,float px){
  vec3 x=vec3(n.y,-n.x,0.);
  vec2 slope=vec2(dot(l,x),l.z)/max(.035,dot(l,n));
  p.y=-p.y;
  if(k<6.5)return deckBox(p,vec2(9.11,9.59),4.07,slope,px+.041);
  bool broad=k>7.5;
  vec2 halfSize=broad?vec2(8.54,5.071):vec2(4.54,5.35);
  vec2 v=deckBox(p,halfSize,.315,slope,px+.005);
  if(broad){p=p.yx;slope=slope.yx;}
  for(int q=-1;q<=1;q+=2){
    vec2 pos=p-vec2(float(q)*(broad?6.823:6.566),0.);
    v=min(v,deckBox(pos,vec2(1.648,4.493),.394,slope,px+.007));
  }
  if(broad){p=p.yx;slope=slope.yx;}
  v.y=min(v.y,guardShadow(p+.488*slope,px+.007));
  v.y=min(v.y,guardShadow(p+1.097*slope,px+.012));
  return v;
}
float fleck(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1397,.1551,.1741));
  q+=dot(q,q.yzx+31.57);
  return fract((q.x+q.y)*q.z);
}
float crease(float v,float radius,float blur){
  float dist=abs(fract(v+.5)-.5),d=max(.00015,blur*.55);
  float edge=smoothstep(-d,d,radius-dist)*min(1.,radius/d);
  return mix(edge,radius*2.,smoothstep(.17,.47,d));
}
vec3 mappedNormal(vec3 n,vec2 p,vec2 slopes){
  vec3 a=-dFdx(vView),b=-dFdy(vView);
  vec3 x=cross(b,n),y=cross(n,a);
  vec2 u=dFdx(p),v=dFdy(p);
  vec3 t=x*u.x+y*v.x,r=x*u.y+y*v.y;
  float scale=inversesqrt(max(max(dot(t,t),dot(r,r)),1.e-22));
  return normalize(n+(t*slopes.x+r*slopes.y)*scale);
}
${work?.fragmentHeader??''}void main(){
  #include <logdepthbuf_fragment>
  vec3 normal=normalize(vN);
  vec3 up=groundUp(vP);
  vec3 n=normal;
  vec3 v=normalize(vView);
  vec3 l=dirLight(vP);
  vec3 base=vTint;
  float kind=vSpec.x;
  float occlusion=vSpec.y,metal=0.,rough=.58;
  float lens=step(3.5,kind)*(1.-step(4.5,kind));
  float salt=vSpec.z;
  vec2 p=vec2(vPanel.x/vRadius,vPanel.y);
  vec2 dp=max(fwidth(p),vec2(.0001));
  float footprint=max(dp.x,dp.y);
  float inspect=1.-smoothstep(.031,.43,footprint);
${work?.whenDistant??''}  if(kind>.5&&kind<1.5){
    // The original 1.805 m architectural scan is common to the dwelling
    // and the bridge works. Break up successive concrete lifts with forms,
    // plugged tie holes and rain drawn down from the exposed edge.
    vec2 uv=p*(1./1.805);
    vec3 stone=texture2D(apronColor,uv).rgb;
    vec2 scan=texture2D(apronNormal,uv).xy*2.-1.;
    rough=clamp(texture2D(apronRough,uv).g,.57,.96);
    vec2 tile=p/vec2(2.4,1.2);
    float shutter=fleck(floor(tile)+salt);
    float lift=crease(tile.y,.006,dp.y/1.2);
    float form=crease(tile.x,.0038,dp.x/2.4);
    vec2 anchors=(fract(tile*2.)-.5)*vec2(1.2,.6);
    float distanceToTie=length(anchors);
    float tie=(1.-smoothstep(.027-footprint,.031+footprint,distanceToTie))*inspect;
    vec2 drip=texture2D(apronNormal,vec2(p.x*.538+salt,p.y*.034)).xy;
    float stream=clamp(.37+(drip.g-.5)*4.8,0.,1.);
    float stain=(.14+.86*stream)*(1.-smoothstep(.23,2.63,-p.y));
    // Splashback follows the actual sloping soil and the exposed shutter
    // joints. The weather line never rises parallel to the cap on a ridge.
    vec2 sz=vec2(atan(vP.x,2560.-vP.y)*2560.,vP.z);
    float grade=heightAt(vP)-highPoint(sz);
    float splash=1.-smoothstep(.051,.73,grade+.38*(stone.g-.36)-stream*.135);
    float oxide=1.-smoothstep(.013,.245,grade+.12*scan.x);
    float below=fract(tile.y*2.+.5);
    float wash=pow(1.-min(1.,abs(anchors.x)*13.),2.)*below;
    base*=mix(vec3(1.),vec3(.65,.64,.53),splash);
    base*=1.-.35*oxide-.12*wash*inspect;
    base*=mix(vec3(1.),stone/vec3(.414,.384,.316),.88);
    base*=mix(.958,1.045,shutter)*(1.-.33*lift-.19*form-.27*tie-.24*stain);
    occlusion*=.77+.23*smoothstep(.07,.49,-p.y);
    vec2 slope=.64*scan+tie*anchors*12.;
    n=mappedNormal(n,uv,slope);
  }else if(kind>1.5&&kind<2.5){
    // Horizontal girth welds are offset from the edges of the rolled
    // skins. Dark runoff follows the drainage paths below those seams.
    float y=p.y;
    float band=1.-smoothstep(5.72,5.76,y);
    float seam=crease((y-.27)/6.,.0027,dp.y/6.);
    float longitudinal=crease(p.x/3.81,.0024,dp.x/3.81);
    float course=crease(y-5.75,.029,dp.y)*band;
    vec2 index=floor(p/vec2(3.81,6.));
    float panel=fleck(index+salt);
    vec2 weather=texture2D(apronNormal,p*vec2(.21,.017)+salt).xy-.5;
    float grime=texture2D(apronColor,p*vec2(.061,.043)).g-.384;
    float drain=clamp(.37+weather.x*5.,0.,1.)*(1.-smoothstep(.04,2.3,mod(y-.27,6.)));
    base*=1.+.218*grime-.14*weather.y;
    n=mappedNormal(n,p,weather*.07);
    vec3 paint=mix(vec3(1.),vec3(.20,.225,.231),band);
    base*=paint*(.96+.078*panel)*(1.-.48*seam-.34*longitudinal-.107*drain-.24*course);
    rough=.436+.079*panel+.08*band+.215*weather.x+.23*grime;
    occlusion*=.67+.33*smoothstep(.05,1.43,y);
  }else if(kind>2.5&&kind<3.5){
    metal=.52;
    vec2 grain=texture2D(apronNormal,p*vec2(4.71,5.06)).xy-.5;
    rough=clamp(.475+grain.x*.63,.33,.76);
    base*=1.+grain.y*.47;
    n=mappedNormal(n,p,grain*.33);
  }else if((kind>4.5&&kind<5.5)||kind>6.5){
    // Pigmented duplex paint on removable covers. Wash runs down vertical
    // sheets. The roof accumulates dust close to its lock seams instead.
    float horizontal=abs(dot(normal,up));
    vec2 s=p*mix(vec2(.391,.052),vec2(.282,.246),horizontal);
    vec2 wear=texture2D(apronNormal,s).xy-.5;
    float dirt=texture2D(apronColor,s*.53).g-.384;
    vec2 grid=p/vec2(2.05,1.7);
    float roll=crease(grid.x,.0043,dp.x/2.05);
    float seam=crease(grid.y,.0041,dp.y/1.7);
    float aging=fleck(floor(grid)+.344);
    float track=clamp(.49+wear.x*4.64,0.,1.);
    float wet=1.-smoothstep(.011,.296,fract(grid.y));
    base*=.965+.073*aging+.326*dirt-.08*wear.y;
    base*=1.-.238*roll-.226*seam-.132*wet*track*(1.-.66*horizontal);
    rough=clamp(.498+.11*aging+.074*dirt+.176*wear.x,.36,.75);
    n=mappedNormal(n,s,wear*.162);
  }else if(kind>5.5){
    // Cold-rolled nonslip deck plate. Filter the lozenges before they
    // become subpixel and retain the wider module joints.
    vec2 turn=vec2(p.x+p.y,p.y-p.x)*10.814;
    vec2 cell=fract(turn)-.5;
    float pattern=1.-smoothstep(.007,.048,footprint);
    vec2 lensSlope=vec2(-cell.x*2.8,cell.y*4.2);
    float lozenge=(1.-smoothstep(.278,.396,abs(cell.x)+abs(cell.y)*3.2))*pattern;
    float seal=crease(p.x/2.106,.004,dp.x/2.106)+crease(p.y/2.014,.004,dp.y/2.014);
    vec2 grit=texture2D(apronNormal,p*.831).xy-.5;
    base*=.856+.153*lozenge-.28*seal+.519*grit.y;
    metal=.42;
    rough=.582-.106*lozenge;
    n=mappedNormal(n,turn,grit*.39+lensSlope*lozenge);
  }else if(kind<.5&&salt==0.){
    // Field-spliced plate webs carry seams beneath the paint film.
    float joint=crease(p.x/3.27,.005,dp.x/3.27)*.24+crease(p.y/2.83,.004,dp.y/2.83)*.28;
    float plate=fleck(floor(p/vec2(3.27,2.83)));
    base*=.962+.058*plate-joint;
    rough=.49+.09*plate;
  }
${work?.endDistant??''}  vec2 local=vec2(1.);
  if(kind>5.5&&dot(normal,up)>.98){
    local=coverShade(kind,p,normal,l,clamp(footprint*.48,.006,.16));
    occlusion*=local.x;
  }
${work?.fragmentBody??''}  float incidence=max(0.,dot(n,l)),eye=clamp(dot(n,v),.001,1.);
  vec3 h=normalize(l+v);
  float halfway=clamp(dot(n,h),0.,1.),viewHalf=clamp(dot(v,h),0.,1.);
  float a2=pow(rough,4.);
  float q=halfway*halfway*(a2-1.)+1.;
  float d=a2/(hPi*q*q);
  float g=.125*(rough+1.)*(rough+1.);
  float visibility=.25/(mix(eye,1.,g)*mix(incidence,1.,g));
  vec3 f0=mix(vec3(.041),base,metal);
  vec3 f=f0+(1.-f0)*pow(1.-viewHalf,5.);
  vec3 diffuse=base*(1.-metal)*(1.-f);
  float sky=.554+.33*dot(n,up);
  vec3 reflected=reflect(-v,n);
  float side=smoothstep(-.61,.65,dot(up,reflected));
  vec3 environment=mix(vec3(.22,.238,.197)*uSkylight,uAir*.512,side);
  vec3 sheen=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-eye,5.);
  vec3 color=(sky*uSkylight*diffuse+environment*sheen)*occlusion;
  float lit=shadowVisibility(vP,normal);
  float px=clamp(length(fwidth(vP))*.28,.004,.24);
  if(vSpec.w>.5){
    int peer=int(vSpec.w-.5);
    lit=oppositeShell(vP,l,facingFoot[peer],facingHead[peer],px,lit);
  }
  lit=min(lit,local.y)*cloudVisibility(vP,uAperture,uTime);
  color+=(diffuse/hPi+f*(d*visibility))*uFlux*incidence*lit;
  color+=lens*vTint*(.17+uNight*2.2);
${work?.linkFinish??''}  gl_FragColor=vec4(lightThroughAir(color,vP),1.);
}
`;

export function primaryFinish(ground,depot,work){
  const concrete=depot.surface('concrete');
  const uniforms={...ground.uniforms,
    facingFoot:{value:[new T.Vector4(),new T.Vector4()]},
    facingHead:{value:[new T.Vector4(),new T.Vector4()]},
    apronColor:{value:concrete.map},apronNormal:{value:concrete.normalMap},
    apronRough:{value:concrete.roughnessMap}};
  return new T.ShaderMaterial({name:'Folded steel and shuttered concrete',
    uniforms,vertexShader:vertex(work),fragmentShader:fragment(work)});
}

