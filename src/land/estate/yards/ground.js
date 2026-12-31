import * as T from 'three';

// Ground cover under the licence is shaded by the existing terrain pass.
// The wall body and this receiver use the same plan, including yaw, rise
// and clipped ends. Returning the actual substrate keeps lamp shadows and
// rain scars attached to changes in terrain resolution.
const courtGLSL=/*glsl*/`
uniform highp ivec3 uCourt;
float courtD(vec2 q){return length(max(q,vec2(0.)))+min(0.,max(q.x,q.y));}
float courtLine(float x,float w,float pixel){
  return clamp(.5+(w-abs(x))/pixel,.0,1.)*min(1.,2.*w/pixel);
}
float courtNoise(vec2 q){
  vec2 p=floor(q),a=fract(q);
  a=a*a*(3.-2.*a);
  return mix(mix(r21(p),r21(p+vec2(1,0)),a.x),
             mix(r21(p+vec2(0,1)),r21(p+vec2(1)),a.x),a.y);
}
void courtSurface(vec2 loc,float dist,vec2 px,vec3 U,vec3 L,inout vec3 base,inout vec3 sky,inout float light,inout vec3 pool){
  if(dist>1462.||uCourt.x==0)return;
  ivec2 tile=lotCellAt(loc);
  if(tile.y<0||tile.y>=640)return;
  int bits=parcelIndex(uCourt.x+(tile.x&511)+512*tile.y);
  if(bits==0)return;
  int begin=uCourt.z+(bits>>6),finish=begin+(bits&63);
  float nearest=2.493;
  vec2 st=vec2(.0),bounds=vec2(.0),cs=vec2(.0),source=vec2(.0);
  int kind=-1;
  float height=.0;
  for(int j=begin;j<finish;j++){
    int k=uCourt.y+parcelIndex(j)*2;
    vec4 p=parcelAt(k),dims=parcelAt(k+1);
    vec2 lane=mat2(p.z,p.w,-p.w,p.z)*(loc-p.xy);
    float apron=dims.z>=16.?.07:dims.z>=8.?.351:0.;
    vec2 extra=vec2(.0,apron);
    float d=courtD(abs(lane-extra)-dims.xy-extra);
    if(d<nearest){nearest=d;st=lane;bounds=dims.xy;cs=p.zw;source=p.xy;height=dims.w;kind=int(dims.z);}
  }
  if(kind<0)return;
  float pixel=max(.001,.682*max(px.x,px.y));
  float fade=1.-smoothstep(841.,1462.,dist);
  float gap=max(.0,nearest);
  float occlusion=.0;
  if(kind<8){
    bool green=kind==2||kind==3||kind==7;
    bool open=kind==1||kind==4||kind==6;
    float rise=height*(open?.566:.993);
    // Sky cut by a near-vertical obstruction, with a finite taper beyond
    // the end of the last coping stone. At the tangent this tends to 1/2.
    float block=(1.-gap*inversesqrt(gap*gap+rise*rise))*.486;
    occlusion=(block+.174*exp(-10.17*gap))*(1.-smoothstep(1.468,2.491,gap));
    if(light>.003&&dist>5.61){
      // Project the silhouette in the current solar direction along the
      // exact tangent axes of the coping. Retain softer full-scene shadows
      // where the main atlas already resolves the return.
      vec2 groundRay=vec2(dot(L.xy,vec2(U.y,-U.x)),L.z);
      vec2 axis=mat2(cs.x,cs.y,-cs.y,cs.x)*groundRay;
      vec2 inv=(2.*step(vec2(.0),axis)-1.)/max(abs(axis),vec2(.0001));
      vec2 centre=-st*inv,extent=bounds*abs(inv);
      vec2 entry=centre-extent,exitEdge=centre+extent;
      float up=max(.071,dot(U,L));
      float top=height/up;
      float a=max(.0,max(entry.x,entry.y));
      float b=min(top,min(exitEdge.x,exitEdge.y));
      float blur=.083+.459*pixel+.031*top;
      float footprint=smoothstep(-blur,blur,b-a);
      float full=kind==6?.136:kind==4?.671:kind==1?.713:green?.914:.977;
      float shade=full*footprint*fade*smoothstep(5.61,14.37,dist)*(1.-smoothstep(1.318,2.493,gap));
      light=min(light,1.-shade);
    }
    float garden=r21(source);
    float bed=green?.247+.344*garden:.111+.121*garden;
    float moisture=courtNoise(loc*.513);
    float border=1.-smoothstep(.069,max(.073,bed*2.869+pixel),gap);
    vec3 mixSoil=mix(vec3(.91,.926,.716),vec3(.64,.79,.607),moisture);
    base*=mix(vec3(1.),mixSoil,border*fade);
    float dry=green?.168:.097;
    if(nearest<dry+.068+pixel){
      float stone=courtNoise(st*vec2(13.,9.));
      float loam=courtNoise(loc*vec2(31.4,35.));
      float width=dry+(.368*stone-.184)*min(.314,pixel<.087?.314:.13);
      float shoulder=(1.-smoothstep(-pixel-.019,pixel+.019,nearest-width))*fade;
      vec3 colour=green?vec3(.076,.048,.028):vec3(.135,.116,.097);
      float wet=(1.-smoothstep(.012,.107,gap))*.276;
      float tint=.757+.258*stone+.235*loam-wet;
      base=mix(base,colour*tint,shoulder);
      light*=1.-shoulder*wet;
    }
  }else{
    float shoulder=1.-smoothstep(-pixel,pixel,nearest);
    if(shoulder>.001){
      vec2 dims=kind==11?vec2(.427,.193):kind>=16?vec2(.467,.328):vec2(.733,.442);
      vec2 q=(st+bounds)/dims;
      q.x+=.5*mod(floor(q.y),2.);
      vec2 grout=abs(fract(q+.5)-.5)*dims;
      float seam=courtLine(min(grout.x,grout.y),.0043,pixel);
      float frame=courtLine(nearest+.147,.0058,pixel);
      float strips=courtLine(nearest+.091,.029,pixel);
      float pores=.57*courtNoise(st*41.)+.43*courtNoise(loc*15.);
      float hue=r21(floor(q));
      vec3 lime=kind==11?vec3(.142,.102,.072):kind==9?vec3(.152,.155,.147):vec3(.207,.178,.147);
      float value=.842+pores*.211+.165*(hue-.5)-.399*seam-.67*frame-.182*strips;
      base=mix(base,lime*value,fade*shoulder);
    }
    if(kind==8||kind==9){
      vec2 corner=abs(st)-bounds+vec2(.221,.217);
      float foot=courtD(abs(corner)-.09);
      float contact=.689*exp(-7.19*max(foot,.0));
      float beam=st.y+bounds.y-.437;
      if(kind==8){
        float seat=courtD(abs(vec2(st.x,beam))-vec2(bounds.x-.484,.281));
        contact=max(contact,.683*exp(-3.08*max(.0,seat)));
      }
      float falloff=1./(1.+.217*dot(st,st));
      occlusion=contact+(1.-contact)*.378*falloff;
      pool+=vec3(.117,.066,.029)*base*pow(falloff,1.52)*uNight*(1.-contact)*fade;
    }else if(kind==11){
      float bed=courtD(abs(vec2(abs(st.x)-bounds.x*.566,st.y))-vec2(.318*bounds.x,bounds.y-.21));
      occlusion=.739*exp(-4.167*max(.0,bed));
    }else if(kind>=16){
      vec2 halfSpan=max(vec2(.02),bounds-vec2(.361,.619));
      float d=courtD(abs(st)-halfSpan);
      float weight=kind==16?.283:kind==24?.32:kind==22?.464:.685;
      // A removed bicycle no longer occludes the sky. Dock shoes
      // remain beneath the handlebars even when every bay is empty.
      if(kind==16)weight*=1.-height;
      if(kind==17)weight*=1.-height*smoothstep(-.89,-.33,st.y);
      occlusion=weight*exp(-4.85*max(.0,d));
    }
    occlusion*=1.-smoothstep(1.467,2.493,gap);
  }
  sky*=1.-fade*occlusion;
}
`;

export function courtyards(ground){
  const key=new T.Vector3();
  for(const part of ground.parts??[]){
    const shader=part.mesh.material;
    const anchor='footprint(loc,dist,vHeight,fwidth(loc),base,sky,light,footLamp);';
    if(shader.fragmentShader.includes('void courtSurface('))continue;
    if(!shader.fragmentShader.includes(anchor))throw Error('Court substrate must follow the parcel registration');
    shader.uniforms.uCourt={value:key};
    shader.fragmentShader=shader.fragmentShader
      .replace('void main(){',courtGLSL+'\nvoid main(){')
      .replace(anchor,anchor+'\n  courtSurface(loc,dist,fwidth(loc),orientation,incident,base,sky,light,footLamp);');
    shader.needsUpdate=true;
  }
  return grid=>key.set(grid.head,grid.table/4,grid.list);
}

