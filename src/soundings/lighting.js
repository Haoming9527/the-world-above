import * as T from 'three';
import {airGLSL} from '../land/haze.js';
import {motor,outlet,gores,podMatrix} from './flight.js';

// Independent jitter in both laminate slopes, optical thickness and gloss.
// Linear minification against a complete mip chain limits shimmer at 20×.
function laminate(){
  const data=new Uint8Array(4*128*128);
  let seed=3654197;
  for(let i=0;i<data.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    data[i]=seed>>>24;
  }
  const t=new T.DataTexture(data,128,128);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.name='Pipit • coating grain';
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
  t.generateMipmaps=true;t.needsUpdate=true;return t;
}

function crest(){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const g=canvas.getContext('2d');
  g.fillStyle='black';g.fillRect(0,0,1024,512);
  // A small pear flower, station number and pressure datum. The operator's
  // mark is printed into the coated fabric before the gores are joined.
  g.save();g.translate(256,262);
  for(let i=0;i<5;i++){
    g.beginPath();g.moveTo(-18,-31);
    g.bezierCurveTo(-117,-81,-58,-194,0,-146);
    g.bezierCurveTo(59,-192,102,-87,17,-32);
    g.quadraticCurveTo(0,-22,-18,-31);
    g.fillStyle='#f00';g.fill();g.rotate(Math.PI*.4);
  }
  g.beginPath();g.arc(0,0,23,0,Math.PI*2);
  g.fillStyle='#0f0';g.fill();g.restore();
  g.font='570 346px Manrope';g.fillStyle='#f00';
  g.textAlign='center';g.fillText('07',678,345);
  g.font='670 35px Manrope';g.letterSpacing='5px';g.fillText('RIVER  SOUNDINGS',682,409);
  g.fillStyle='#0f0';g.fillRect(474,63,413,9);
  const t=new T.CanvasTexture(canvas);t.name='Pipit • service number';t.anisotropy=4;
  return t;
}

const local=/*glsl*/`
attribute vec4 panel;
attribute vec4 finish;
uniform vec3 sPayout;
uniform mat3 sProbe;
uniform vec2 sSpin;
const vec3 shaft=vec3(${motor.x},${motor.y},${motor.z});
const vec3 reel=vec3(${outlet.x},${outlet.y},0.);
varying vec4 vMark;
varying vec3 vLocal;
varying vec3 vAxis;
void animate(){
  vec3 p=position,n=normal;
  if(panel.w>2.5){p=reel+sPayout+sProbe*p;n=sProbe*n;}
  else if(panel.w>1.5){p+=(reel.y-p.y)*(sPayout+vec3(0.,1.,0.));}
  else if(abs(panel.w)>.5){
    vec3 pivot=shaft*vec3(1.,1.,panel.w);
    mat2 spin=mat2(sSpin.x,panel.w*sSpin.y,-panel.w*sSpin.y,sSpin.x);
    p.yz=pivot.yz+spin*(p.yz-pivot.yz);n.yz=spin*n.yz;
  }
  vMark=panel;vLocal=p;vAxis=n;
}
`;
const vertex=/*glsl*/`
  ${local}
  attribute float irradiance;
  varying float bounce;
  varying vec3 vP;
  varying vec3 vN;
  varying vec4 vFinish;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main(){
    animate();
    vN=mat3(modelMatrix)*vAxis;
    vFinish=finish;bounce=irradiance;
    vP=(modelMatrix*vec4(vLocal,1.)).xyz;
    gl_Position=projectionMatrix*(modelViewMatrix*vec4(vLocal,1.));
    #include <logdepthbuf_vertex>
  }
`;

const cloth=/*glsl*/`
  uniform sampler2D sCrest;
  varying vec4 vMark;
  varying vec3 vLocal;
  varying vec3 vAxis;
  const float skinPI=3.141592654;
  const float goreAngle=2.*skinPI/${gores.toFixed(1)};
  vec3 shellStamp(vec3 p){
    vec2 q=vec2((p.x-2.22)*sign(p.z),p.y-.045)/vec2(4.24,2.12)+.5;
    return texture2D(sCrest,q).rgb;
  }
  float bound(float value,float low,float high){
    float g=max(.0007,.55*fwidth(value));
    return smoothstep(low-g,low+g,value)*(1.-smoothstep(high-g,high+g,value));
  }
  float strip(float dist,float halfWidth,float pix){
    return 1.-smoothstep(max(.0,halfWidth-pix),halfWidth+pix,dist);
  }
  // A pair of thin flexible collector strips follows the highest gores.
  float panels(vec3 p){
    return step(0.,p.y)*bound(abs(p.z),.318,.994)*bound(p.x,-5.87,2.63);
  }
`;

// Store both depth and the transmission of the first surface seen by the sun.
// Sampling the latter at the far skin accounts for the second fabric crossing.
const sunVertex=/*glsl*/`
  ${local}
  varying float metres;
  varying float incidence;
  void main(){
    animate();
    vec4 q=modelViewMatrix*vec4(vLocal,1.);
    metres=-q.z;
    incidence=(mat3(modelViewMatrix)*vAxis).z;
    gl_Position=projectionMatrix*q;
  }
`;
const sunFragment=/*glsl*/`
  ${cloth}
  varying float metres;
  varying float incidence;
  void main(){
    float x=floor(metres*1450.);
    float throughput=0.;
    if(abs(vMark.z-1.)<.1){
      vec3 ink=shellStamp(vLocal);
      throughput=max(0.,incidence)*(1.-.91*panels(vLocal))*(1.-.88*ink.r);
    }
    gl_FragColor=vec4(floor(x/256.)/255.,mod(x,256.)/255.,throughput,1.);
  }
`;

const light=/*glsl*/`
  uniform float sSun;
  uniform mat3 sBasis;
  uniform sampler2D sGrain;
  uniform mat4 sView;
  uniform sampler2D sShadow;
  uniform vec3 sPixel;
  float readMetres(vec2 v){
    return dot(v,vec2(256.,1.))*(255./1450.);
  }
  vec3 tent(float f){
    return vec3(.5*(1.-f)*(1.-f),.5+f*(1.-f),.5*f*f);
  }
  vec3 shipShadow(vec3 p,vec3 n,float cosine){
    if(sPixel.z<=0.)return vec3(1.,max(.0,-cosine),0.);
    float texel=sPixel.z;
    vec3 q=(sView*vec4(p+n*texel*(.22+.61*sqrt(1.-min(1.,cosine*cosine))),1.)).xyz;
    vec2 uv=.5+q.xy*sPixel.xy;
    if(any(greaterThan(abs(uv-.5),vec2(.493))))return vec3(1.,max(.0,-cosine),0.);
    vec2 size=vec2(textureSize(sShadow,0));
    float centre=readMetres(textureLod(sShadow,uv,0.).rg);
    float gap=max(.0,-q.z-centre);
    if(cosine<.0){
      float cone=max(0.,log2(max(.01,.49*gap)/texel));
      float transmission=textureLod(sShadow,uv,cone).b;
      return vec3(0.,transmission,gap);
    }
    // Follow the plane of the receiver and open the filter as the apparent
    // solar disc broadens the penumbra. This resolves narrow railing stays.
    vec3 axis=mat3(sView)*n;
    vec2 slope=axis.xy/max(.16,axis.z);
    float broad=min(.044,gap*.004625);
    float bias=.0012+.211*texel;
    float softness=.001+.19*texel;
    vec2 offset=uv*size;
    vec2 grid=floor(offset)+.5;
    vec2 f=fract(offset);
    vec3 x=tent(f.x),y=tent(f.y);
    float visibility=0.;
    for(int i=0;i<3;i++)for(int j=0;j<3;j++){
      vec2 move=vec2(float(i)-1.,float(j)-1.);
      vec2 st=grid+move*max(1.,floor(broad/(1.07*texel)+.5));
      float test=readMetres(texelFetch(sShadow,ivec2(st),0).rg);
      float receiver=-q.z-bias+dot(slope,(st-offset)/(sPixel.xy*size));
      visibility+=x[i]*y[j]*smoothstep(-softness,softness,test-receiver);
    }
    return vec3(visibility,0.,0.);
  }
  vec3 gloss(vec3 n,vec3 v,vec3 light,vec3 F0,float rough){
    float nl=dot(n,light);
    if(nl<=0.)return vec3(0.);
    float nv=max(.001,dot(n,v));
    vec3 halfV=normalize(v+light);
    float h=max(.001,dot(n,halfV));
    float hv=clamp(dot(halfV,v),.001,1.);
    float a=max(.025,rough*rough),a2=a*a;
    float f=h*h*(a2-1.)+1.;
    float D=a2/(skinPI*f*f);
    vec3 F=F0+(1.-F0)*pow(1.-hv,5.);
    float gv=nl*sqrt(a2+(1.-a2)*nv*nv);
    float gl=nv*sqrt(a2+(1.-a2)*nl*nl);
    return F*D*nl*(.5/max(.0001,gv+gl));
  }
`;

const fragment=/*glsl*/`
  #include <common>
  #include <logdepthbuf_pars_fragment>
  ${airGLSL}
  ${cloth}
  ${light}
  varying vec3 vP;
  varying vec3 vN;
  varying vec4 vFinish;
  varying float bounce;
  void main(){
    #include <logdepthbuf_fragment>
    vec3 p=vLocal;
    vec3 n=normalize(vN),localN=normalize(vAxis),v=normalize(cameraPosition-vP);
    if(dot(n,v)<0.){n=-n;localN=-localN;}
    vec3 sun=dirLight(vP),up=groundUp(vP);
    float type=vMark.z,nl=dot(n,sun);

    vec4 grain=texture2D(sGrain,vec2(p.x+1.15*p.y,p.z-1.49*p.y)*2.52)-.5;
    vec3 fleck=texture2D(sGrain,vec2(.21*p.x+p.z,.18*p.x+p.y)*.47).bgr-.5;
    float rough=vFinish.w+.062*grain.x+.048*fleck.y;
    vec3 diffuse=vFinish.rgb,f0=vec3(.034),emission=vec3(0.),back=vec3(0.);
    vec3 shadow=shipShadow(p,localN,nl);
    float occ=1.;
    diffuse*=1.+.061*grain.a+.038*fleck.x;
    vec3 powder=vec3(grain.xy,grain.b)*.036+fleck*.014;
    if(abs(type-1.)<.1){
      float r=max(.12,length(p.yz));
      float gore=vMark.y/goreAngle;
      float w=max(.0005,.52*fwidth(vMark.y)*r);
      float signedEdge=(fract(gore)-.5)*r*goreAngle;
      float edge=abs(signedEdge);
      float tape=strip(edge,.016,w)*min(1.,.016/w);
      float marker=strip(abs(edge-.016),.0019,w)*min(1.,.0019/w);
      vec3 crest=shellStamp(p);
      float tanLine=bound(-p.y/r,.453,.497);
      float gold=bound(-p.y/r,.431,.444);
      float mantle=panels(p);

      // Warp follows the gore. Long shallow creases gather at the fore and
      // aft fittings, tapering into the membrane as the tension evens out.
      vec2 uv=vec2(p.x,vMark.y*2.82);
      vec4 lay=texture2D(sGrain,vec2(.022*uv.x,uv.y*(3./(2.*skinPI*2.82))))-.5;
      vec3 ripple=texture2D(sGrain,vec2(.008*uv.x,uv.y/(2.*skinPI*2.82))).rgb-.5;
      float tight=smoothstep(6.2,10.65,abs(p.x));
      float support=(1.-smoothstep(.016,.62,abs(signedEdge)))*(.57+.82*tight);
      float lip=sign(signedEdge)*sign(.016-edge)*marker;
      float crease=.038*ripple.x+(.041+.127*tight)*lay.r*support;
      float slope=crease+.107*lip+.014*lay.z;
      vec3 ring=vec3(0.,cos(vMark.y),-sin(vMark.y));
      vec3 along=cross(ring,localN);
      localN=normalize(localN+ring*slope+along*(.023*ripple.b+.031*tight*lay.g));
      float lot=sin(mod(floor(gore+.5),16.)*12.37+4.3);
      diffuse*=.818*(1.+.019*lot+.031*ripple.g+.043*lay.b);
      diffuse=mix(diffuse,vec3(.021,.055,.047),tanLine);
      diffuse=mix(diffuse,vec3(.57,.243,.058),max(gold,crest.g));
      diffuse=mix(diffuse,vec3(.021,.036,.033),crest.r);
      rough=rough*.89+.104*tape+.052*ripple.x+.025*lot+.05*crest.r;
      diffuse*=1.-.045*tape-.17*marker;
      float printCoverage=max(max(crest.r,crest.g),max(max(tanLine,gold),mantle));

      // Rounded flexible PV laminates over the upper shoulder. Printed
      // current collectors follow the local panel axes.
      vec2 xy=vec2((p.x+5.87)*(18./8.50),(abs(p.z)-.318)*(3./.676));
      vec2 gaps=abs(fract(xy)-.5),fall=fwidth(xy);
      float cut=1.-smoothstep(.448,.501,max(gaps.x,gaps.y));
      cut=mix(cut,.866,smoothstep(.089,.86,length(fall)));
      vec2 pitch=abs(fract(xy*vec2(2.,6.))-.5);
      float bus=strip(pitch.x,.012,.41*fall.x)*min(1.,.009/max(.001,fall.x));
      float finger=strip(pitch.y,.024,.53*fall.y)*min(1.,.009/max(.001,fall.y));
      float module=.5+.48*sin(floor(xy.x)*5.37+floor(xy.y)*2.06);
      vec3 cell=vec3(.015,.026,.036)*(.86+.31*module);
      cell=mix(cell,vec3(.32,.21,.107),.57*bus+.22*finger);
      diffuse=mix(diffuse,mix(vec3(.071,.076,.079),cell,cut),mantle);
      rough=mix(rough,.239+.046*module,mantle);
      f0=mix(f0,vec3(.061,.064,.079),mantle);

      // Scattering spreads the far-side irradiance through a cone across the
      // helium. Only the nearby double-weld and printing remain sharp.
      float transmit=max(.0,-nl);
      float farWall=mix(transmit,shadow.y,.54*smoothstep(.16,2.87,shadow.z));
      vec3 tau=vec3(.321,.265,.197);
      back=tau*tau*(.17+1.04*farWall)*(.23+.77*transmit);
      float mu=max(0.,dot(-v,sun));
      float grazing=1.-smoothstep(.02,.455,max(.0,dot(n,v)));
      float nearSun=pow(mu,8.)*smoothstep(-.244,.152,nl);
      back+=vec3(.32,.258,.168)*grazing*nearSun;
      back*=1.-.91*printCoverage;
      back*=1.-.54*tape-.24*marker;
      back*=1.+.096*lot+.121*ripple.x+.068*lay.x;
      float nearKeel=(1.-smoothstep(1.95,3.34,abs(p.x+1.69)))*smoothstep(.89,.992,-p.y/r);
      float stay=(1.-smoothstep(6.1,10.13,p.x));
      float spar=smoothstep(5.63,6.76,p.x)*stay*(1.-smoothstep(.044,.64,min(abs(p.y),abs(p.z))));
      occ-=.19*nearKeel+.33*spar;
      back*=1.-.64*nearKeel-.54*spar;
    }else if(abs(type-2.)<.1){
      float chord=vMark.x,pitch=vMark.y;
      float rudder=bound(chord,.793,.798);
      float leading=bound(chord,-.1,.036);
      float tip=bound(pitch+.046*chord,.773,1.4);
      float band=bound(pitch+.046*chord,.715,.742);
      float rib=abs(fract(pitch*6.+.24)-.5);
      float ridge=strip(rib,.021,.44*fwidth(pitch*6.));
      diffuse*=.93+.019*cos(chord*20.)-.068*ridge;
      diffuse=mix(diffuse,vec3(.294,.073,.033),tip);
      diffuse=mix(diffuse,vec3(.034,.079,.081),band);
      diffuse*=1.-.77*rudder-.125*leading;
      rough+=.029-.107*leading;
      back=diffuse*.14*max(.0,-nl)*shadow.x;
      occ=.76+.24*smoothstep(.0,.19,pitch);
    }else if(abs(type-3.)<.1){
      f0=diffuse*.82+.031;diffuse*=.16;
    }else if(type>3.5&&type<6.5){
      emission=diffuse*(.135+3.9*uNight);
    }else if(type>7.5){
      // Enamel band follows the inside of the intake. Its edge never
      // separates from the shroud at steep angles to the sun or camera.
      float line=bound(p.x - ${motor.x.toFixed(3)},-.085,-.069)*bound(vMark.x,-.1,.43);
      diffuse=mix(diffuse,vec3(.294,.073,.033),line);
      rough+=.067*line;
    }else if(type>6.5){
      f0=vec3(.09,.104,.11);
    }
    if(type<.5||type>2.5){
      float keel=1.-smoothstep(.42,2.6,abs(p.x+1.6));
      occ-=.26*keel*max(0.,localN.y)*(1.-smoothstep(.4,2.1,abs(p.z)));
    }

    n=normalize(sBasis*normalize(localN+powder));
    nl=dot(n,sun);
    vec3 sky=uSkylight*(.455+.338*dot(n,up));
    vec3 refl=reflect(-v,n);
    vec3 highlight=uSkylight*(.16+.493*max(.0,dot(refl,up)));
    vec3 reflected=highlight*mix(f0,vec3(.56),pow(1.-clamp(dot(n,v),0.,1.),5.));
    vec3 ambient=(sky*diffuse+reflected)*occ*bounce;
    float sh=sSun*shadow.x;
    vec3 diffuseDay=diffuse*(max(0.,nl)*sh/skinPI);
    vec3 specular=gloss(n,v,sun,f0,rough)*sh;
    vec3 result=ambient+uFlux*(diffuseDay+specular+sSun*back/skinPI)+emission;
    gl_FragColor=vec4(lightThroughAir(result,vP),1.);
  }
`;

export function lighting(renderer,rig,colourTarget,coarse){
  const target=new T.WebGLRenderTarget(1,1,{minFilter:T.LinearMipmapLinearFilter,magFilter:T.NearestFilter,generateMipmaps:true});
  target.texture.name='Pipit • direct light and transmission';
  const camera=new T.OrthographicCamera(-1,1,1,-1,1,44);
  const scene=new T.Scene();scene.background=new T.Color(0xffff00);
  const px=new T.Vector3();
  const uniforms={...rig.uniforms,
    sPayout:{value:new T.Vector3()},sProbe:{value:new T.Matrix3()},sSpin:{value:new T.Vector2(1,0)},sCrest:{value:crest()},
    sPixel:{value:px},sShadow:{value:target.texture},sSun:{value:1},sBasis:{value:new T.Matrix3()},sGrain:{value:laminate()},
    sView:{value:camera.matrixWorldInverse}
  };
  const material=new T.ShaderMaterial({name:'Pipit • laminated envelope',uniforms,
    vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide});
  const depth=new T.ShaderMaterial({name:'Pipit • solar depth',uniforms,
    vertexShader:sunVertex,fragmentShader:sunFragment,side:T.DoubleSide});
  const caster=new T.Mesh(coarse,depth);
  scene.add(caster);
  // Submit the depth program to the same linear-output queue as the
  // other non-canvas passes, well before the eyepiece opens.
  const prev=renderer.getRenderTarget();
  renderer.setRenderTarget(colourTarget);
  try{renderer.compile(scene,camera)}finally{renderer.setRenderTarget(prev)}

  const inv=new T.Quaternion(),dir=new T.Vector3(),last=new T.Vector3(),right=new T.Vector3();
  const centre=new T.Vector3(0,-1.2,0),x=new T.Vector3(1,0,0),z=new T.Vector3(0,0,1);
  function update(root,st,mesh,tier,visible,close){
    uniforms.sBasis.value.setFromMatrix4(root.matrixWorld);
    uniforms.sPayout.value.copy(st.cable);
    podMatrix(st,uniforms.sProbe.value);
    uniforms.sSpin.value.set(Math.cos(st.angle),Math.sin(st.angle));
    uniforms.sSun.value=visible;
    if(!mesh||rig.uniforms.uFlux.value.r<.001){
      px.z=0;return;
    }
    const width=(close?[512,896,1536,1920]:[384,640,896,1152])[tier],height=width*.75;
    dir.subVectors(rig.uniforms.uAperture.value,root.position)
      .normalize().applyQuaternion(inv.copy(root.quaternion).invert());
    if(!close&&px.z>0&&caster.geometry===mesh.geometry&&target.width===width&&dir.dot(last)>.9999994)return;
    caster.geometry=mesh.geometry;
    target.setSize(width,height);
    last.copy(dir);
    right.copy(Math.abs(dir.x)>.94?z:x);
    right.addScaledVector(dir,-dir.dot(right)).normalize();
    camera.up.crossVectors(dir,right);
    centre.set(0,-1.2,0);
    // In flight the louvers of the instrument are large enough to see
    // their own shadows. Include every possible payout in the film gate.
    const extent=v=>{
      const hull=Math.abs(v.x)*11.36+Math.abs(v.y)*5.7+Math.abs(v.z)*4.69;
      if(!close)return hull;
      const tip=-2.39*v.x-12.42*v.y;
      const margin=1.28*Math.abs(v.x)+1.16*Math.abs(v.y)+.84*Math.abs(v.z);
      const min=Math.min(-hull,tip-margin),max=Math.max(hull,tip+margin);
      centre.addScaledVector(v,.5*(max+min));
      return .5*(max-min);
    };
    const w=extent(right),h=extent(camera.up);
    Object.assign(camera,{left:-w,right:w,bottom:-h,top:h});
    px.set(.5/w,.5/h,Math.max(2*w/width,2*h/height));
    camera.position.copy(centre).addScaledVector(dir,22);
    camera.lookAt(centre);camera.updateProjectionMatrix();
    const prev=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();
    renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(prev,face,mip);
  }
  return {material,update,dispose(){depth.dispose();material.dispose();target.dispose();uniforms.sCrest.value.dispose();uniforms.sGrain.value.dispose()}};
}
