import {queueBinary} from '../../base/binary.js';
import * as T from 'three';
import {names,build} from './catalogue.js';
import {span,ceiling} from './joinery.js';
import {proofs} from './press.js';

function shader(ctx){
  const {app,m}=ctx;
  const shop=new T.MeshStandardMaterial({name:'Window dressings',vertexColors:true,roughness:1});
  const leaves=proofs(app.depot.compact);
  const linen=app.depot.surface('linen');
  shop.userData.transport=true;
  shop.customProgramCacheKey=()=>'cabinet-3';
  shop.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{
      cPaper:{value:leaves},cGrain:{value:m.oak.map},cTooth:{value:m.plaster.map},cFlax:{value:linen.map},
    });
    const varying='centroid varying vec3 vWare;centroid varying vec2 vLocalUV;centroid varying vec2 vTransfer;centroid varying vec3 vCabinet;centroid varying vec3 vViewLocal;centroid varying vec3 vNormalLocal;\n';
    s.vertexShader=varying+'attribute vec3 ware;attribute vec2 transfer;\n'+s.vertexShader.replace(
      '#include <uv_vertex>',`
        #include <uv_vertex>
        vLocalUV=uv;vWare=ware;vTransfer=transfer*transfer;
        vCabinet=position;vNormalLocal=normal;
        vViewLocal=((cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix))-position;
      `);
    s.fragmentShader=varying+'uniform sampler2D cPaper,cGrain,cTooth,cFlax;\n'+s.fragmentShader
      .replace('#include <lights_pars_begin>',`
        #include <lights_pars_begin>
        // Integrate the narrow dimension of a rectangular strip over
        // an approximate GGX footprint around the reflected direction.
        float cabinetLine(vec3 c,vec3 ray,float lengthHalf,float alpha,float width){
          float t=max(.0,dot(ray.yz,c.yz)/max(.0001,dot(ray.yz,ray.yz)));
          c.x=clamp(t*ray.x,c.x-lengthHalf,c.x+lengthHalf);
          float distanceLight=max(.014,length(c));
          vec3 wi=c/distanceLight;
          float cosLight=max(.0,wi.y);
          float radius=width*cosLight/distanceLight;
          float spread=radius*radius+alpha*alpha;
          float profile=spread/(spread+max(.0,2.-2.*dot(wi,ray)));
          return radius*inversesqrt(spread)*profile*profile;
        }
        vec3 irradianceAt(){
          vec2 e=clamp(vTransfer,vec2(0.),vec2(.979));
          vec3 skylight=uSkylight+.018*uFlux*max(.0,uLocalKey.y);
          vec3 day=skylight*e.x;
          float strip=min(3.47,e.y/(1.-e.y));
          return day+vec3(1.,.685,.399)*strip*(.477-.303*uNight);
        }
      `)
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        int finish=int(floor(vWare.x*255.+.5));
        vec2 uvQ=vLocalUV;
        if(finish==1||finish==9){
          vec3 grain=texture2D(cGrain,uvQ/1.83).rgb;
          diffuseColor.rgb*=clamp(grain/vec3(.516,.323,.163),vec3(.23),vec3(2.48));
        }
        if(finish==9){
          vec2 plate=(uvQ-vec2(.158,.359))/vec2(.216,.388);
          float edge=smoothstep(.62,1.08,length(plate));
          diffuseColor.rgb*=mix(vec3(1.,.89,.77),vec3(.56,.36,.31),edge);
        }
        if(finish==2||finish>=10){
          vec3 fleck=texture2D(cTooth,uvQ*.93).rgb;
          diffuseColor.rgb*=clamp(fleck/vec3(.734,.688,.605),vec3(.53),vec3(1.7));
          if(finish>=10){
            // Project a 2 mm dark line into the pixel footprint. At
            // low DPR a bare geometric gap would flash on and off.
            float pitch=3.12/(finish==10?10.:finish==11?18.:6.);
            float d=abs(mod(uvQ.x+.5*pitch,pitch)-.5*pitch);
            float w=max(.00001,fwidth(uvQ.x));
            float cover=clamp(.001+.5*w-d,0.,min(.002,w))/w;
            diffuseColor.rgb*=1.-.72*cover;
          }
        }
        if(finish==3){
          vec3 yarn=texture2D(cFlax,uvQ/.27).rgb;
          diffuseColor.rgb*=clamp(yarn/vec3(.822,.745,.588),vec3(.21),vec3(1.73));
        }
        if(finish==4)diffuseColor.rgb*=texture2D(cPaper,uvQ).rgb;
        if(finish==5)diffuseColor.rgb*=.86+.23*texture2D(cTooth,uvQ*2.04).r;
        if(finish==8){
          float tooth=texture2D(cTooth,uvQ*2.97).g;
          float phase=.5+.5*sin(uvQ.y*464.+tooth*3.151);
          float fleck=texture2D(cTooth,uvQ*10.27).b;
          diffuseColor.rgb*=.294+.716*tooth+.089*phase+.302*fleck;
        }
        if(finish==7){
          vec2 grain=uvQ*233.;
          vec2 whole=floor(grain);
          vec2 f=fract(grain)-.5;
          float dye=.761+.401*fract(47.917*fract(dot(whole,vec2(.3721,.76103))));
          float contrast=1.-smoothstep(.42,.95,length(fwidth(grain)));
          diffuseColor.rgb*=mix(1.,(.587+.612*(1.-smoothstep(.084,.565,length(f))))*dye,contrast);
        }
      `)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(vWare.y,.114,1.);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=clamp(vWare.z,0.,.945);')
      .replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        float visibleStrip=smoothstep(.002,.076,vTransfer.y);
        reflectedLight.indirectSpecular*=.24+.76*smoothstep(.0,.163,vTransfer.x+vTransfer.y);
        if(material.roughness<.61){
          vec3 nCab=normalize(vNormalLocal);
          vec3 wo=normalize(vViewLocal),ref=reflect(-wo,nCab);
          float cone=1.88*material.roughness*material.roughness;
          float stripTop=cabinetLine(vec3(0.,2.402,-.391)-vCabinet,ref,1.413,cone,.0125);
          float sideLeft=cabinetLine(vec3(1.394-vCabinet.y,1.505+vCabinet.x,-.276-vCabinet.z),vec3(ref.y,-ref.x,ref.z),.816,cone,.0085);
          float sideRight=cabinetLine(vec3(1.394-vCabinet.y,1.505-vCabinet.x,-.276-vCabinet.z),ref.yxz,.816,cone,.0085);
          float lamps=(37.9*stripTop+3.59*(sideLeft+sideRight))*(1.-.633*uNight);
          vec3 fresnel=mix(material.specularColorBlended,vec3(1.),pow(1.-clamp(dot(wo,nCab),0.,1.),5.));
          reflectedLight.indirectSpecular+=vec3(1.,.685,.399)*visibleStrip*lamps*fresnel*(1.-smoothstep(.39,.61,material.roughness));
        }
      `)
      .replace('#include <emissivemap_fragment>','if(finish==6)totalEmissiveRadiance=vec3(2.74,1.77,1.01);');
  };
  return shop;
}

// A film of mineral residue survives where the squeegee cannot reach
// the gasket. Sample existing surface maps in pane-local coordinates and
// mix the scattered light before atmospheric attenuation.
function glazing(mat,m){
  const before=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-shop-glazing';
  mat.onBeforeCompile=function(s,r){
    before.call(this,s,r);
    s.uniforms.wipeTooth={value:m.plaster.map};
    const v='varying vec4 vWipe;\n';
    s.vertexShader=v+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vWipe=vec4(uv,panelFinish.xy);
    `);
    s.fragmentShader=v+'uniform sampler2D wipeTooth;\n'+s.fragmentShader.replace(
      'outgoingLight=lightThroughAir(outgoingLight,place);',`
        vec2 st=vWipe.xy;
        float seam=min(st.x,1.-st.x);
        float edge=1.-smoothstep(.018,.062,seam);
        float foot=1.-smoothstep(.044,.177,st.y);
        float trace=texture2D(wipeTooth,st*vec2(2.91,.241)+vWipe.zw).g;
        float flint=texture2D(wipeTooth,st*vec2(.71,1.12)+vWipe.wz).g;
        float dust=clamp(.0018+.017*edge+.023*foot,.0,.044);
        float deposit=dust*clamp(.914+(trace-.683)*5.66+(flint-.672)*4.83,.11,1.64);
        float opacityOld=diffuseColor.a;
        diffuseColor.a=min(.999,mix(opacityOld,1.,deposit));
        outgoingLight=(outgoingLight*opacityOld*(1.-deposit)+
          deposit*ambientAt(place,wNor)*vec3(.48,.429,.361))/diffuseColor.a;
        outgoingLight=lightThroughAir(outgoingLight,place);
      `);
  };
  mat.onBeforeCompile.beforeCivic=before.beforeCivic;
  mat.needsUpdate=true;
}
function jamb(ctx,p,w,h,glass){
  const {K,m}=ctx;
  const gap=(w-span)/2,head=h-ceiling,z=-p.reveal;
  const level=2,near=3;
  K.box(m.resin,0,h/2,-1.219,w,h,.034,{tone:.64});
  K.pane(glass,0,h/2,z,w+.002,h+.002,0,{level:1});
  K.box(p.sill,0,.009,z*.5+.029,w+.104,.052,p.reveal+.119,
    {level,rot:[.043,0,0],tone:p.rand(.617,.808)});
  K.box(m.oil,0,-.012,.073,w+.091,.044,.039,{level:near});
  K.box(p.trim,0,.083,z+.024,w,.113,.096,{level,swap:true});
  K.box(m.champagne,0,.054,z+.079,w-.046,.037,.012,{level:near,swap:true});
  K.box(m.seal,0,.142,z+.007,w,.014,.018,{level:near});
  K.box(p.trim,0,h-head/2,z+.018,w,head,.091,{level,swap:true});
  // Air path over the clerestory. The front of the baffled valance
  // hides the linear luminaire when viewed from the street.
  const louvers=Math.max(2,Math.floor((head-.069)/.039));
  K.box(m.seal,0,ceiling+head*.5,z+.071,span-.061,head-.061,.017,{level:near});
  for(let i=0;i<louvers;i++)K.box(p.metal,0,ceiling+.047+i*(head-.094)/(louvers-1),z+.084,span-.081,.021,.038,
    {level:near,rot:[.34,0,0]});
  for(const s of [-1,1]){
    const x=(w-gap)*.5*s;
    K.box(p.trim,x,ceiling*.5,z+.031,gap,ceiling,.112,{level});
    K.box(m.seal,s*(span/2-.003),ceiling*.5,z+.008,.012,ceiling,.022,{level:near});
    K.box(p.metal,x,ceiling*.5,z+.094,gap-.024,ceiling-.127,.018,{level:near});
    K.box(m.champagne,s*(span/2+.021),ceiling*.5,z+.104,.009,ceiling-.142,.009,{level:near});
    for(let i=0;i<5;i++)K.peg(m.brass,[x,.231+i*.487,z+.101],[x,.231+i*.487,z+.107],.007,{seg:8,level:4});
    K.box(m.resin,s*(span/2+.026),ceiling*.5,-.708,.047,ceiling,1.003,{level:1});
  }
  K.box(m.resin,0,ceiling+.023,-.711,w,.044,1.006,{level:1});
}

function clockwork(g,hands){
  const p=g.getAttribute('position'),n=g.getAttribute('normal');
  for(const h of hands){
    h.p=p.array.slice(3*h.offset,3*h.end);
    h.n=n.array.slice(3*h.offset,3*h.end);
  }
  return (hour,seconds)=>{
    for(const {x,y,offset,frequency,p:orig,n:norm} of hands){
      const a=frequency?hour*frequency*2*Math.PI:.057*Math.sin(Math.PI*seconds),c=Math.cos(a),s=Math.sin(a);
      for(let j=0;j<orig.length;j+=3){
        const u=orig[j]-x,v=orig[j+1]-y;
        p.setXY(offset+j/3,x+u*c+v*s,y-u*s+v*c);
        n.setXY(offset+j/3,norm[j]*c+norm[j+1]*s,-norm[j]*s+norm[j+1]*c);
      }
    }
    for(const a of [p,n]){
      a.clearUpdateRanges();
      for(const h of hands)a.addUpdateRange(h.offset*3,(h.end-h.offset)*3);
      a.needsUpdate=true;
    }
  };
}

export function cabinets(ctx){
  const {app,K}=ctx;
  const items=[];
  const glass=ctx.m.railGlass.clone();
  glass.userData.shopGlazing=true;
  const fit=(lot,p,b)=>{
    const frame=K.frame,f=frame.offset(b.x,b.y+b.sill,0);
    const id=names.indexOf(lot.name);
    if(id<0)throw Error('No merchant registered for '+lot.name);
    const foot=frame.offset(b.x,b.y,0),centre=foot.intrinsic(0,0,0);
    lot.display={x:centre.x,z:centre.z,yaw:foot.a,w:b.aperture,frame:foot};
    K.set(f);
    try{jamb(ctx,p,b.aperture,b.height,glass)}
    finally{K.set(frame)}
    items.push({id,f,center:f.point(0,1.24,-.617),front:new T.Vector3(0,0,1).applyQuaternion(f.q)});
  };
  const finish=()=>{
    if(!items.length)return;
    for(const {mesh} of K.parts)if(mesh.material.userData.shopGlazing)glazing(mesh.material,ctx.m);
    const material=shader(ctx);
    const root=new T.Group();
    root.name='The twelve traders';
    K.group.add(root);
    for(const item of items){
      // Match the streamed display's position and normal inputs. The first
      // compilation can then use the same program as a visit to the shop.
      const vacant=new T.BufferGeometry();
      vacant.setAttribute('position',new T.BufferAttribute(new Float32Array(0),3));
      vacant.setAttribute('normal',new T.BufferAttribute(new Float32Array(0),3));
      const mesh=item.mesh=item.f.align(new T.Mesh(vacant,material));
      mesh.name=names[item.id]+' • shop window';
      mesh.visible=false;
      mesh.userData.peninsulaIgnore=true;
      const bay=new T.Group();
      bay.userData.displaySpill={
        width:2.86,height:1.61,matrix:item.f.offset(0,1.28,-.26).mat,radiance:[.034,.022,.011]
      };
      root.add(bay);bay.add(mesh);
    }
    app.quay.light.decorate(root);
    queueBinary(app.depot.manager,'/cabinets/lanterns.bin',raw=>{
      const counts=new Uint32Array(raw,0,names.length);
      let start=counts.byteLength;
      for(let id=0;id<counts.length;id++){
        const item=items.find(i=>i.id===id);
        const bytes=counts[id]*2;
        if(item)item.light=new Uint8Array(raw,start,bytes);
        start+=bytes;
      }
    });
  };
  function mount(item){
    const {g,hands}=build(item.id,item.light.length/2);
    if(2*g.getAttribute('position').count!==item.light.length)
      throw Error('Regenerate cabinet illumination for '+names[item.id]);
    g.setAttribute('transfer',new T.BufferAttribute(item.light,2,true));
    item.mesh.geometry=g;
    if(hands.length)item.tick=clockwork(g,hands);
    item.ready=true;
    app.shadows.add(item.mesh);
  }
  const offset=new T.Vector3();
  function update(camera,tier){
    const reach=[49,67,87,114][tier];
    for(const item of items){
      const {mesh,center,front}=item;
      offset.subVectors(camera.position,center);
      const within=offset.lengthSq()<reach*reach&&offset.dot(front)>-.74;
      mesh.visible=within&&!!item.light;
      if(!mesh.visible)continue;
      if(!item.ready)mount(item);
      item.tick?.(app.rig.uniforms.uHour.value,app.rig.uniforms.uTime.value);
    }
  }
  return {fit,finish,update};
}
