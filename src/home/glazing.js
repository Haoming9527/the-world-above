import {rollers} from './roller.js';
import {channelFinish} from './shoe.js';
import {roomReflection} from '../light/reflection.js';
import * as T from 'three';
import {add,group,quad,box,cyl,panel,material,wire,ring,peg,ball,mobile,visualOnly} from '../base/form.js';
import {rng,smooth,HOME} from '../base/space.js';

const turn=Math.PI/2, H=2.737,span=1.289;
function glazing(room,assets,day){
  const m=new T.MeshStandardMaterial({
    name:'Low-iron glazing',color:0xa8caca,roughness:.057,metalness:0,opacity:.13,
    side:T.DoubleSide,transparent:true,depthWrite:false
  });
  m.forceSinglePass=true;
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,day,m.userData.reflection);
    s.fragmentShader=roomReflection+'uniform vec3 uSkylight; uniform vec3 uSun; uniform vec3 uFlux;\n'+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',/*glsl*/`
      vec3 W = normalize((vec4(normal,0.)*viewMatrix).xyz);
      vec3 V = normalize((vec4(vViewPosition,0.)*viewMatrix).xyz);
      // At normal incidence the dot product can round above one.
      // Keep the Schlick power in its domain on either side of the pane.
      float incidence=min(1.,abs(dot(V,W)));
      float F=.063+.937*pow(1.-incidence,5.);
      vec3 R=reflect(-V,W);
      float disk=smoothstep(.99988,1.,dot(R,uSun));
      float sheen=pow(max(0.,dot(R,uSun)),140.);
      vec3 outside=(.08*uSkylight+uFlux*(.27*disk+.012*sheen))*step(.22,-R.z);
      vec3 worldP=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
      vec3 gloss=F*sampleStudio(R,worldP,.045)*step(-3.9,worldP.z)+min(vec3(3.),reflectedLight.directSpecular)+outside;
      float absorption=.016+.033*(1.-incidence);
      diffuseColor.a=min(.99,F+absorption);
      outgoingLight=(1.28*gloss+absorption*uSkylight*vec3(.32,.53,.46))/max(.01,diffuseColor.a);
      #include <opaque_fragment>
    `);
  };
  return m;
}
// The gasket and oil-bronze stile sit closer to their trim than the
// directional shadow bias. Test the sun ray against the neighbouring
// extrusion in the cassette's moving cross section. Use the 45-degree
// vertices of its rounded profile and stop at the start of the end fillet,
// so the additional blocker stays entirely inside the opaque geometry.
function cassetteFinish(source,offset,size,radius,slide,sun){
  const mat=source.clone();
  const inset=radius*(1.-Math.SQRT1_2);
  const half=new T.Vector3(...size).multiplyScalar(.5).sub(new T.Vector3(inset,radius,inset));
  const before=source.onBeforeCompile;
  const key=source.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-gasket';
  mat.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    Object.assign(shader.uniforms,{
      apertureSlide:slide,apertureSun:sun,
      seat:{value:new T.Vector3(...offset)},seatSize:{value:half}
    });
    shader.fragmentShader=/*glsl*/`
      uniform float apertureSlide;
      uniform vec3 seat,seatSize,apertureSun;
      float seatPath(vec4 section,vec3 heading){
        vec3 ray=vec3(section.w*heading.x,heading.yz);
        vec3 invRay=(2.*step(vec3(0.),ray)-1.)/max(abs(ray),vec3(1.e-5));
        vec3 mid=(seat-section.xyz)*invRay,ext=abs(invRay)*seatSize;
        vec3 lo=mid-ext,hi=mid+ext;
        return min(hi.x,min(hi.y,hi.z))-max(0.,max(lo.x,max(lo.y,lo.z)));
      }
    `+shader.fragmentShader.replace('#include <lights_fragment_end>',/*glsl*/`
      #include <lights_fragment_end>
      vec3 pSeat=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
      float lane=floor((-3.747-pSeat.z)/.052+.5);
      float axis=sign(pSeat.x)*1.289*(lane+.5+step(lane,.5)*(.003+apertureSlide));
      vec4 section=vec4(.641-abs(pSeat.x-axis),pSeat.y-${(HOME+H*.5).toFixed(5)},pSeat.z+3.747+lane*.052,sign(axis-pSeat.x));
      // At glancing angles a subpixel sliver may survive while its MSAA
      // centroid lies beyond the gasket. Check both legs of the light path.
      float path=max(seatPath(section,apertureSun),seatPath(section,normalize(cameraPosition-pSeat)));
      float reach=1.-smoothstep(.00002,.00009,path);
      reflectedLight.directDiffuse*=reach;
      reflectedLight.directSpecular*=reach;
    `);
  };
  return mat;
}
export function windowWall(room,m,assets,day,state,barriers){
  const glass=glazing(room,assets,day);
  const fixed=group(room,'Three tracks • four leaves');
  const slides=[];
  const slide={value:state.slide};
  const stile=cassetteFinish(m.oil,[.017,0,.008],[.007,H-.101,.019],.001,slide,day.uSun);
  const inset=mat=>cassetteFinish(mat,[0,0,0],[.032,H-.056,.042],.0023,slide,day.uSun);
  const bead=inset(m.champagne),liner=inset(m.dark);
  stile.roughness=.54;
  for(const sign of [-1,1]){
    for(let i=0;i<3;i++){
      const moving=i===0;
      const pane=group(fixed,'Argon cassette',[sign*span*(i+.5),0,-3.747-i*.052]);
      const h=H-.056, w=span+.023;
      const v=visualOnly(quad(pane,glass,[0,H/2,0],[span-.028,H-.128]));
      v.renderOrder=4;
      for(const side of [-1,1]){
        const x=side*(w/2-.015);
        box(pane,stile,[x,H/2,0],[.032,h,.042],.0023);
        box(pane,liner,[x,H/2,.021],[.022,h-.012,.007],.0019);
        box(pane,m.seal,[x-side*.017,H/2,.008],[.007,h-.045,.019],.001);
        box(pane,bead,[x-side*.013,H/2,.022],[.003,h-.011,.003]);
      }
      for(const top of [false,true]){
        const h0=top?.045:.066, y=top?H-.027-h0/2:.02+h0/2;
        box(pane,m.oil,[0,y,0],[w-.059,h0,.041],.002);
        box(pane,m.seal,[0,y+(top?-.5:.5)*h0,0],[w-.055,.009,.025],.002);
        box(pane,m.dark,[0,y,.021],[w-.065,h0-.007,.006],.001,{swap:'x'});
      }
      if(moving){
        mobile(pane);
        const catchX=sign*(-span/2+.014);
        box(pane,m.metal,[catchX,1.078,.028],[.036,.35,.009],.003);
        for(const y of [.944,1.212]){
          cyl(pane,m.steel,[catchX,y,.033],.012,.012,20,undefined,[turn,0,0]);
          peg(pane,m.champagne,[catchX,y,.035],[catchX+.013*sign,y,.083],.01);
        }
        cyl(pane,m.fumed,[catchX+.013*sign,1.078,.082],.014,.297,24);
        const block=barriers.box(sign*span*.5,-3.747,span,.072,HOME-.1,HOME+H,0,()=>true);
        slides.push({pane,sign,block});
      }
    }
  }
  barriers.box(0,-3.747,.035,.054,HOME-.1,HOME+H,0,()=>state.slide*span<.235);
  rollers(m,slide);
  // Flush wheel path, drainage trough and weather brushes.
  box(fixed,m.seal,[0,.001,-3.795],[7.741,.025,.192],.005);
  const head=lining(m.metal,-3.719,.052,3,H-.031,.002);
  for(let i=0;i<3;i++){
    const z=-3.745-i*.052;
    box(fixed,m.champagne,[0,.012,z],[7.734,.012,.044],.002,{swap:'x'});
    box(fixed,m.steel,[0,.02,z],[7.734,.012,.009],.002);
    box(fixed,head,[0,H-.009,z],[7.734,.044,.047],.002);
  }
  for(let i=0;i<41;i++){
    box(fixed,m.seal,[-3.73+i*.186,.0183,-3.811],[.036,.001,.008]);
  }
  const update=()=>{
    slide.value=state.slide;
    for(const {pane,sign,block} of slides){
      pane.position.x=sign*span*(.503+state.slide);block.x=pane.position.x;
    }
  };
  update();return {glass,update};
}
// Area filter the two exposed faces of the drip edge as the vertical
// return falls below one pixel. Retain a sharp edge at arm's length.
function drip(source,z,height,width){
  const mat=source.clone();
  const before=source.onBeforeCompile;
  const cache=source.customProgramCacheKey();
  mat.customProgramCacheKey=()=>cache+'-drip';
  mat.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    // sampleStudio and the world eye ray are part of the relit room.
    // A bare preview without its lightmaps uses the original material.
    if(!this.customProgramCacheKey().includes('-room-light-'))return;
    shader.uniforms.liningHeight=viewportHeight(renderer);
    shader.uniforms.dripSection={value:new T.Vector4(z,HOME+2.8545,height,width)};
    const shared='varying highp vec2 fDrip;\n';
    shader.vertexShader=shared+'uniform float liningHeight; uniform vec4 dripSection;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',/*glsl*/`
      #include <begin_vertex>
      vec2 p=max(vec2(.0001),vec2(cameraPosition.z-dripSection.x,dripSection.y-cameraPosition.y));
      vec2 area=p*dripSection.zw;
      float pixels=.5*liningHeight*abs(projectionMatrix[1][1])*area.x/dot(p,p);
      float amount=(1.-smoothstep(.82,2.1,pixels))*smoothstep(.27,.8,p.x)*smoothstep(.15,.62,p.y);
      fDrip=vec2(area.x/(area.x+area.y),amount);
    `);
    shader.fragmentShader=shared+shader.fragmentShader.replace('#include <lights_fragment_end>',/*glsl*/`
      #include <lights_fragment_end>
      if(fDrip.y>0.){
        // Blend the reflected radiance from the underside and return.
        // Their normals see quite different parts of the room.
        vec3 lower=vec3(0.,-1.,0.),upper=vec3(0.,0.,1.);
        vec3 f0=material.specularColorBlended;
        vec3 a=sampleStudio(reflect(rEye,lower),localPos,roughnessFactor)
              *EnvironmentBRDF(lower,-rEye,f0,1.,roughnessFactor);
        vec3 b=sampleStudio(reflect(rEye,upper),localPos,roughnessFactor)
              *EnvironmentBRDF(upper,-rEye,f0,1.,roughnessFactor);
        reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,mix(a,b,fDrip.x),fDrip.y);
      }
    `);
  };
  return mat;
}
function viewportHeight(renderer){
  const buffer=new T.Vector2();
  return {get value(){return renderer.getRenderTarget()?.height??renderer.getDrawingBufferSize(buffer).y}};
}
// The 5 mm openings in the loggia lining subtend a fraction of a pixel
// at the bed. Close only the unresolved part of each joint in the colour
// pass, then integrate both the groove and the eased edge over a pixel.
// Keep the original profiles for the light atlas and shadow camera.
function lining(source,front,pitch,count,base,radius){
  const mat=source.clone();
  const before=source.onBeforeCompile;
  const cache=source.customProgramCacheKey();
  mat.customProgramCacheKey=()=>cache+'-lining';
  mat.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    shader.uniforms.liningHeight=viewportHeight(renderer);
    shader.uniforms.liningProfile={value:new T.Vector4(front,pitch,count-1,HOME+base)};
    shader.uniforms.roundover={value:radius};
    const shared='uniform vec4 liningProfile; uniform float roundover; varying highp vec4 liningJoint;\n';
    shader.vertexShader=shared+'uniform float liningHeight;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',/*glsl*/`
      #include <begin_vertex>
      vec3 liningP=(modelMatrix*vec4(transformed,1.)).xyz;
      float row=floor((liningProfile.x-liningP.z)/liningProfile.y);
      vec2 bounds=liningProfile.x-liningProfile.y*vec2(row+1.,row);
      vec2 dz=cameraPosition.z-bounds;
      float rise=liningProfile.w-cameraPosition.y;
      // Project each opening independently so its two sides agree even
      // through the transition from the room to the balcony.
      vec2 pixels=.0025*liningHeight*abs(projectionMatrix[1][1])*rise/
                  max(vec2(.00001),dz*dz+rise*rise);
      // Foreshortening when the lens looks along the lengths.
      pixels*=max(.28,length(vec2(viewMatrix[1].z,viewMatrix[2].z)));
      vec2 inside=vec2(step(row,liningProfile.z-.5),step(.5,row));
      vec2 amount=(1.-smoothstep(1.12,2.3,pixels))*inside*step(0.,rise);
      float z=liningP.z;
      if(liningP.y<=liningProfile.w+roundover+.00002){
        z=z<.5*(bounds.x+bounds.y)?mix(z,bounds.x,amount.x):mix(z,bounds.y,amount.y);
        transformed.z+=z-liningP.z;
      }
      liningJoint=vec4(z-bounds.x,bounds.y-z,mix(vec2(-1.),amount,inside));
    `);
    shader.fragmentShader=shared+/*glsl*/`
      // The projection of a square sample onto the cross-section has
      // trapezoidal density. Integrate from its centre to two endpoints.
      vec2 liningIntegral(vec2 x,float wide,float narrow){
        vec2 tail=clamp(.5*(wide+narrow)-abs(x),vec2(0.),vec2(narrow));
        return sign(x)*(min(abs(x),vec2(.5*(wide-narrow)))+
          .5*(narrow-tail*tail/narrow))/wide;
      }
    `+shader.fragmentShader.replace('#include <lights_fragment_end>',/*glsl*/`
      #include <lights_fragment_end>
      float distanceZ=max(0.,min(liningJoint.x,liningJoint.y));
      float level=liningJoint.x<liningJoint.y?liningJoint.z:liningJoint.w;
      float shut=max(0.,level);
      float dxZ=abs(dFdx(liningJoint.x)),dyZ=abs(dFdy(liningJoint.x));
      float wideZ=max(.000001,max(dxZ,dyZ)),narrowZ=max(.0001*wideZ,min(dxZ,dyZ));
      vec2 halfWidths=vec2(.0025,.0025+roundover);
      vec2 coverage=liningIntegral(distanceZ+halfWidths,wideZ,narrowZ)
                  -liningIntegral(distanceZ-halfWidths,wideZ,narrowZ);
      coverage=mix(coverage,halfWidths*(2./liningProfile.y),smoothstep(.81,1.85,wideZ/liningProfile.y));
      float opening=shut*clamp(coverage.x,0.,1.);
      float bevel=shut*max(0.,coverage.y-coverage.x);
      // Inward-facing lips see another batten or the solid backing
      // overhead. The exterior returns can still see direct sun.
      reflectedLight.directDiffuse*=1.-step(0.,level);
      reflectedLight.directSpecular*=1.-step(0.,level);
      reflectedLight.indirectDiffuse*=1.-.72*opening-.22*bevel;
      reflectedLight.indirectSpecular*=1.-.92*opening-.54*bevel;
    `);
  };
  return mat;
}
export function loggia(room,m,assets,glass){
  // Weathered exterior channel, dulled on the exposed faces.
  const cap=m.metal.clone();
  cap.roughness=.59;
  // Windward oak weathers to a matte, raised grain unlike oiled indoor trim.
  const slat=m.fumed.clone(),post=m.dark.clone();
  slat.roughness=post.roughness=1.72;
  const g=group(room,'Kitchen garden • south face');
  box(g,m.concrete,[0,-.218,-5.288],[8.81,.33,2.751],.018);
  box(g,m.clay,[0,-.038,-5.203],[8.407,.057,2.604],.002,{v:.69});
  box(g,m.metal,[0,-.014,-3.902],[8.417,.008,.052],.001);
  for(let i=0;i<3;i++)box(g,m.steel,[0,-.007,-3.884-i*.017],[8.401,.009,.009],.002);
  box(g,m.concrete,[0,3.038,-4.825],[8.8,.367,1.676],.019);
  box(g,drip(m.satin,-5.641,.015,.057),[0,2.864,-5.641],[8.743,.049,.057],.006);
  box(g,drip(m.oil,-5.595,.006,.027),[0,2.856,-5.595],[8.742,.015,.027],.003);
  const underside=lining(m.fumed,-4.085,.13,11,2.8335,.004);
  for(let j=0;j<11;j++){
    box(g,underside,[0,2.846,-4.15-j*.13],[8.5,.025,.125],.004,{swap:'x',u:.202*j,v:.493*j});
  }
  for(const side of [-1,1]){
    // Closed party wall tapers to a slatted wind break; perimeter bolts at each bracket.
    box(g,m.concrete,[side*4.289,1.491,-4.522],[.223,3.16,1.52],.017);
    box(g,m.tile,[side*4.281,.45,-5.913],[.251,.94,1.347],.012);
    box(g,m.oil,[side*4.244,.928,-5.915],[.208,.038,1.341],.004);
    box(g,post,[side*4.213,1.897,-5.417],[.093,1.891,.056],.005);
    for(let j=0;j<15;j++){
      const z=-5.339-j*.071,h=1.88-.058*j;
      box(g,slat,[side*4.22,.927+h*.5,z],[.116,h,.039],.005,{rot:[0,side*-.22,0],u:.19*j,v:.26*j});
    }
    // One capping channel follows the tops of all slats.
    box(g,cap,[side*4.222,2.39,-5.836],[.136,.046,1.377],.003,{rot:[-.685,0,0]});
    for(let i=0;i<4;i++){
      const z=-4.269-.681*i;
      const pocket=i<2?4.1775:4.1555;
      box(g,m.oil,[side*(pocket-.009),.485,z],[.021,.57,.045],.003);
      for(const y of [.235,.732])cyl(g,m.champagne,[side*(pocket-.022),y,z],.008,.007,6,undefined,[0,0,turn]);
    }
    box(g,m.fumed,[side*4.101,.466,-5.271],[.107,.875,1.488],.01);
    box(g,m.oil,[side*4.098,.0095,-5.271],[.086,.038,1.438],.002);
    box(g,m.oil,[side*4.163,.637,-4.882],[.032,.379,.702],.002);
    box(g,m.tile,[side*3.943,.876,-5.279],[.453,.038,1.518],.007);
    box(g,m.oil,[side*3.943,.841,-5.279],[.419,.039,1.417],.003);
    for(const z of [-5.815,-4.745]){
      peg(g,m.oil,[side*4.06,.486,z],[side*3.775,.842,z],.017);
      box(g,m.steel,[side*3.923,.824,z],[.373,.031,.025],.004);
    }
  }
  // Five laminated infills seated in separate shoes. Their edges are physically thick.
  box(g,m.concrete,[0,.031,-6.496],[8.615,.103,.261],.01);
  box(g,channelFinish(m.oil),[0,.091,-6.464],[8.582,.044,.114],.005);
  box(g,m.seal,[0,.101,-6.464],[8.543,.03,.052],.003);
  box(g,m.metal,[0,1.027,-6.465],[8.45,.047,.038],.003);
  const thickness=material(0x6e9991,.32,.14);
  for(let i=-2;i<=2;i++){
    const x=i*1.675;
    // Stagger the handrail joints to land over the shoes.
    box(g,m.fumed,[x,1.067,-6.465],[1.672,.054,.079],.012,{swap:'x',u:i*.28,v:i*.52});
    const glassPane=visualOnly(quad(g,glass,[x,.56,-6.466],[1.662,.898]));
    glassPane.renderOrder=1;
    for(const s of [-1,1]){
      box(g,thickness,[x+s*.831,.559,-6.466],[.003,.892,.017]);
      box(g,m.satin,[x+s*.623,.142,-6.464],[.096,.067,.044],.004);
      cyl(g,m.metal,[x+s*.623,.151,-6.439],.0065,.007,12,undefined,[turn,0,0]);
    }
  }
  for(let i=-2.5;i<=2.5;i++){
    box(g,m.metal,[i*1.675,.529,-6.49],[.019,1.004,.03],.002);
    box(g,m.oil,[i*1.675,1.003,-6.48],[.049,.029,.052],.003);
    box(g,m.brass,[i*1.675,1.066,-6.465],[.003,.051,.076],.009);
  }
  return g;
}
