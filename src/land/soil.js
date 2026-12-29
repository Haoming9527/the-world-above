import {fieldGLSL} from '../fieldmats/index.js';

export function soilMaps(assets){
  const table={};
  for(const id of ['meadow','cliff','bank']){
    table['t_'+id]={value:assets.field.texture(id)};
    table['n_'+id]={value:assets.field.texture(id,'n')};
  }
  return table;
}

export const groundSkin=/*glsl*/`
${fieldGLSL}
uniform sampler2D t_meadow;
uniform sampler2D t_cliff;
uniform sampler2D t_bank;
#ifdef NORMAL_LAYERS
  uniform highp sampler2DArray uSoilNormals;
  vec3 soilSlope(int layer,FieldUV uv){
    vec3 n=textureGrad(uSoilNormals,vec3(uv.a,layer),uv.dx,uv.dy).rgb*uv.weight.x
          +textureGrad(uSoilNormals,vec3(uv.b,layer),uv.dx,uv.dy).rgb*uv.weight.y
          +textureGrad(uSoilNormals,vec3(uv.c,layer),uv.dx,uv.dy).rgb*uv.weight.z;
    n=n*2.-1.;
    return normalize(vec3(n.xy,n.z*length(uv.weight)));
  }
#else
  uniform sampler2D n_meadow;
  uniform sampler2D n_cliff;
  uniform sampler2D n_bank;
  vec3 soilSlope(int layer,FieldUV uv){
    if(layer==0)return fieldNormal(n_meadow,uv);
    if(layer==1)return fieldNormal(n_cliff,uv);
    return fieldNormal(n_bank,uv);
  }
#endif
// Reflection from the film in damp pores. Use a broad GGX lobe with
// water's air-interface F0. The exposed sky fades below the local horizon.
vec3 wetReturn(vec3 n,vec3 up,vec3 eye,vec3 lightDir,vec3 sky,vec3 beam,float film){
  vec3 halfWay=eye+lightDir;
  halfWay*=inversesqrt(max(1.e-6,dot(halfWay,halfWay)));
  float nv=clamp(dot(n,eye),.004,1.),nl=clamp(dot(n,lightDir),0.,1.);
  float nh=clamp(dot(n,halfWay),0.,1.),vh=clamp(dot(eye,halfWay),0.,1.);
  float alpha=.197,alpha2=alpha*alpha;
  float den=nh*nh*(alpha2-1.)+1.;
  float D=alpha2/(3.14159265*den*den);
  float G=.25/(mix(nv,1.,.5*alpha)*mix(nl,1.,.5*alpha));
  float F=.0204+.9796*pow(1.-vh,5.);
  float open=smoothstep(-.61,.31,dot(reflect(-eye,n),up));
  vec3 sheen=sky*(.013+.147*pow(1.-nv,4.))*(.38+.62*open);
  return film*(sheen+beam*(nl*F*D*G));
}
// A vertical outcrop has no single planar UV frame. Blend colours and
// tangent gradients on three projections, never coordinates on different
// axes. The orthogonal axes are circumferential, axial and radial.
void outcrop(vec2 tile,vec2 dx,vec2 dy,float weight,vec3 U,vec3 V,inout vec3 color,inout vec3 slope){
  if(weight<=.0001)return;
  FieldUV uv=fieldUV(tile);
  uv.dx=dx;uv.dy=dy;
  color+=weight*fieldColor(t_cliff,uv,vec3(.344,.329,.286));
  vec3 m=soilSlope(1,uv);
  slope+=weight*(m.x*U+m.y*V);
}
vec2 alluvium(vec2 p){
  vec2 cell=floor(p),a=fract(p);
  a=a*a*(3.-2.*a);
  return mix(mix(fieldOffset(cell),fieldOffset(cell+vec2(1.,0.)),a.x),
             mix(fieldOffset(cell+vec2(0.,1.)),fieldOffset(cell+vec2(1.)),a.x),a.y)-.5;
}
vec3 silt(vec2 p,float sea,float d,float h,vec3 cover,vec3 up,inout vec3 n,vec3 base,float exposed,out float moisture){
  moisture=0.;
  vec3 outX=dFdx(vec3(p,h))*.07901,outY=dFdy(vec3(p,h))*.07901;
  // All map coordinates in metres. The downhill spacing of a steep
  // terrace is longer than its footprint in the original plan.
  vec2 metric=p;
  vec3 circ=vec3(up.y,-up.x,0.);
  float beta=dot(n,up);
  vec2 tilt=vec2(dot(n,circ),n.z);
  // Steep scarps expose bedrock. Loose weathered fragments persist on
  // benches mapped as scree, while upland pastures retain their turf.
  float rubble=exposed*(1.-.63*smoothstep(.29,.89,cover.g));
  float outcropping=1.-smoothstep(.673,.951,beta);
  float rock=max(1.-smoothstep(.615,.843,beta),rubble*(.087+.71*outcropping));
  float waterline=1.-smoothstep(sea+.249,sea+1.244,h);
  float bank=max(waterline,.91*smoothstep(.365,.732,cover.b));
  float cliff=smoothstep(.14,.91,rock);
  float slick=clamp(.77*waterline+cliff*.139,.0,.9);
  float shade=smoothstep(.043,.539,cover.g)*.51;
  float soil=max(max(bank,rubble*.58),clamp(cover.r*1.19-cover.g*1.05-.161,.0,.73));
  float useful=1.-smoothstep(73.,372.,d);
  if(useful<.001)return base;
  vec3 grit=vec3(0.),gritN=vec3(0.),coarse=vec3(.116,.09,.058);
  vec2 u=metric;
  u.y+=.112*sin(p.x*.263)+.472*sin(p.y*.081);
  u.x+=.145*sin(p.y*.481);
  FieldUV grass=fieldUV(.5*u+vec2(.744,1.117));
  // A full layer of gravel occludes the meadow. Keep the derivatives
  // on both sides of the moving boundary before skipping its samples.
  if(soil<1.){
    grit=fieldColor(t_meadow,grass,vec3(.138,.181,.0577));
    // Pull out the scan's coarse moisture patch as the eye moves above
    // the grass. The actual survey then supplies variation across the field.
    float detiling=smoothstep(4.7,19.,d)*.89;
    if(detiling>.001){
      float level=log2(float(textureSize(t_meadow,0).x))-3.1;
      vec3 low=textureLod(t_meadow,grass.a,level).rgb*grass.weight.x
        +textureLod(t_meadow,grass.b,level).rgb*grass.weight.y
        +textureLod(t_meadow,grass.c,level).rgb*grass.weight.z;
      grit=max(vec3(.012),grit-(low-vec3(.138,.181,.0577))*detiling*inversesqrt(dot(grass.weight,grass.weight)));
    }
    if(d<129.)gritN=soilSlope(0,grass);
    vec3 scaleRGB=max(base,vec3(.024))/vec3(.138,.181,.0577);
    scaleRGB=clamp(scaleRGB,vec3(.48),vec3(1.84,1.64,2.64));
    grit*=mix(vec3(1.),scaleRGB,.68-.27*shade);
  }
  if(soil>.003){
    FieldUV gritUV=fieldUV(metric*(1./1.3));
    coarse=fieldColor(t_bank,gritUV,vec3(.116,.090,.058));
    grit=mix(grit,coarse*mix(vec3(1.),vec3(.79,.87,.96),slick),soil);
    if(d<129.)gritN=mix(gritN,soilSlope(2,gritUV),soil);
    if(rubble>.001){
      vec2 rubblePatch=alluvium(.115*metric);
      float scatter=clamp(.5+rubblePatch.x+.77*(coarse.g-.09)+.49*alluvium(.037*metric).y,0.,1.);
      vec3 dust=coarse*mix(vec3(1.,1.13,1.33),vec3(1.78,2.08,2.77),scatter);
      grit=mix(grit,dust,rubble*(.66+.35*rubblePatch.y));
    }
  }
  vec3 tangent=normalize(circ-n*dot(circ,n)+vec3(.0001));
  vec3 bitangent=normalize(cross(tangent,n));
  vec3 slope=tangent*gritN.x+bitangent*gritN.y;
  if(rock>.001){
    vec3 stone=vec3(metric,h)*.07901,ledge=vec3(0.),crag=vec3(0.),axis=vec3(0.,0.,1.);
    vec3 weights=vec3(tilt,beta);
    weights*=weights;
    weights=max(weights*weights-.008,vec3(0.));
    weights/=dot(weights,vec3(1.));
    outcrop(stone.xy,outX.xy,outY.xy,weights.z,circ,axis,ledge,crag);
    outcrop(stone.xz,outX.xz,outY.xz,weights.y,circ,up,ledge,crag);
    outcrop(stone.yz,outX.yz,outY.yz,weights.x,axis,up,ledge,crag);
    grit=mix(grit,ledge*(.61+.46*base),rock);
    slope=mix(slope,crag-n*dot(crag,n),rock);
  }
  float above=h-sea;
  if(above<1.32){
    vec2 wick=alluvium(p*.53);
    float delta=clamp((coarse.g-.09)*.39+.125*wick.x+.051*wick.y,-.091,.091);
    float wet=1.-smoothstep(.104,.438,above-delta);
    float edge=1.-smoothstep(.63,1.19,above-delta*1.44);
    float lime=rock*smoothstep(.14,.63,above);
    float grains=(1.-rock)*edge;
    // A narrow strip of sorted, pale alluvium. Wetting reduces the
    // diffuse return, strongest on the absorbent limestone faces.
    grit=mix(grit,coarse*vec3(1.51,1.69,2.14),grains*.86);
    grit*=mix(vec3(1.),mix(vec3(.54,.57,.61),vec3(.378,.349,.305),rock),wet);
    float film=smoothstep(-.08,.225,wick.y+(coarse.g-.09)*1.84);
    grit*=mix(vec3(1.),vec3(.65,.77,.47),film*edge*(.21+.73*lime));
    moisture=(.27+.27*film)*wet*(1.-smoothstep(29.,148.,d));
  }
  float nearFactor=(1.-smoothstep(23.,129.,d))*(.663+.17*rock);
  n=normalize(n+.87*nearFactor*slope);
  return mix(base,grit,useful*(1.-.52*smoothstep(67.,256.,d)));
}
`;
