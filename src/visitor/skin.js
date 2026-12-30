// Local bird units are millimetres. The detached skeleton stays near its own
// origin, preserving submillimetre detail high above the quay.
import * as T from 'three';

export const tau=2*Math.PI;
export const mix=(a,b,t)=>a+(b-a)*t;
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)};
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const Q=()=>new T.Quaternion();
export const rgb=c=>new T.Color(c).toArray();
export function random(seed=118){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}
const tile=(x,y,w,h)=>(u,v)=>[(x+5+clamp(u)*(w-10))/1536,1-(y+5+(1-clamp(v))*(h-10))/1280];
export const crownUV=tile(0,0,960,480),bodyUV=tile(0,480,960,800);
export const legUV=tile(960,1024,288,256),beakUV=tile(1248,1024,288,256);
export const vaneUV=Array.from({length:18},(_,i)=>tile(960+i%6*96,i<6?0:640+Math.floor((i-6)/6)*192,96,i<6?640:192));
export const coat=0,vane=1,horn=2,eye=3,lid=4;

// A vane or claw may cover a single MSAA sample far from the pixel centre.
// Extrapolation there can even give a negative pigment under a square root.
// Interpolate the surface at a covered point, keeping the shadow and depth
// declarations and the renderer’s shared shader chunks untouched.
function covered(source){
  return source
    .replace(/#include <((?:uv|color|normal)_pars_(?:vertex|fragment))>/g,(_,slot)=>T.ShaderChunk[slot])
    .replace(/varying (vec[234] (?:vNormal|vViewPosition|vPlume|vMapUv|vNormalMapUv|vColor));/g,'centroid varying $1;');
}

export function materials({loader,compact},rig){
  const map=loader.load('/visitor/plumage.webp'),normalMap=loader.load('/visitor/relief.webp');
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=normalMap.anisotropy=compact?2:6;
  const maps={map,normalMap,vertexColors:true};
  const list=[
    new T.MeshStandardMaterial({...maps,name:'Contour plumage',roughness:.843,alphaToCoverage:true}),
    new T.MeshStandardMaterial({...maps,name:'Flight feathers',side:T.DoubleSide,roughness:.78,alphaTest:.33,alphaToCoverage:true}),
    new T.MeshStandardMaterial({...maps,name:'Horn and tarsus',roughness:.572}),
    new T.MeshStandardMaterial({name:'Cornea',vertexColors:true,roughness:.123}),
    new T.MeshStandardMaterial({name:'Nictitating membrane',vertexColors:true,roughness:.44,transparent:true,depthWrite:false,opacity:.39})
  ];
  const sweep={value:0},spread={value:0};
  list[vane].userData.extension=spread;
  list[lid].visible=false;
  list[lid].userData.sweep=sweep;
  list[lid].onBeforeCompile=shader=>{
    shader.uniforms.eyeSweep=sweep;
    shader.vertexShader='varying vec2 lidUv;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n lidUv=uv;');
    shader.fragmentShader='varying vec2 lidUv;uniform float eyeSweep;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        float leading=1.18*eyeSweep-.09-.26*(lidUv.y-.5)*(lidUv.y-.5);
        if(lidUv.x>leading)discard;
        outgoingLight*=1.-.35*smoothstep(leading-.08,leading,lidUv.x);
        #include <opaque_fragment>
      `);
  };
  const local={
    birdAnchor:{value:V()},birdSolar:{value:1},birdPerched:{value:1}
  };
  list[coat].userData.local=local;
  const uniforms=rig?.uniforms;
  if(uniforms){
    // A sun-facing vane transmits a fraction of the backlight. Corneal sky
    // reflection follows the eye, the viewer and the outdoor illuminant.
    for(const i of [coat,vane,horn,eye]){
      const mat=list[i];
      mat.customProgramCacheKey=()=>`passer-${i}-${Number(!!local.birdField)}`;
      mat.onBeforeCompile=shader=>{
        if(i===coat||i===vane){
          shader.vertexShader='attribute vec2 plume;varying vec2 vPlume;\n'+shader.vertexShader
            .replace('#include <begin_vertex>','#include <begin_vertex>\n vPlume=plume;');
          shader.fragmentShader='varying vec2 vPlume;\n'+shader.fragmentShader;
        }
        Object.assign(shader.uniforms,local);
        if(local.birdField){
          // Apply the same directional irradiance as the moving plants.
          // Read the normal after skinning and relief, including the
          // reverse face of each flight feather. Beyond the last probe,
          // hand back smoothly to the outdoor hemisphere.
          shader.fragmentShader='uniform highp sampler3D birdField;\n'+shader.fragmentShader
            .replace('#include <lights_fragment_end>',`
              vec3 fieldPoint=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
              vec3 fieldN=inverseTransformDirection(geometryNormal,viewMatrix);
              vec3 cell=(fieldPoint-vec3(-4.,54.17,-6.25)+fieldN*.15)*2.;
              vec3 where=clamp(cell,vec3(0.),vec3(16.,5.,20.));
              float outside=length(cell-where);
              vec3 localField=vec3(0.);
              for(int j=0;j<3;j++){
                vec3 index=where+vec3(.5);
                index.y+=6.*(float(j)+3.*step(fieldN[j],0.));
                localField+=fieldN[j]*fieldN[j]*texture(birdField,index/vec3(17.,36.,21.)).rgb;
              }
              irradiance=mix(localField*PI,irradiance,smoothstep(.82,2.62,outside));
              #include <lights_fragment_end>
            `);
        }
        shader.uniforms.wingOpen=spread;
        shader.uniforms.birdSun=uniforms.uSun;
        shader.uniforms.birdFlux=uniforms.uFlux;
        shader.uniforms.birdSky=uniforms.uSkylight;
        // First diffuse bounce from the sunlit rail. Integrate the strip's
        // projected solid angle along its length. The reflectance is from
        // the same fumed oak sample used by the room. The correction fades
        // in flight and the bird masks some of the high overhead beam.
        const rail=`
        vec3 offset=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz-birdAnchor;
        float height=max(offset.y,.0002);
        vec3 mainFlux=birdFlux*birdSolar;
        vec3 incidentSun=mainFlux;
        #if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
          incidentSun=min(incidentSun,directLight.color);
        #endif
        vec3 wood=vec3(.191646,.097046,.038335);
        vec3 reflectedSun=wood*mainFlux*(.31830989*max(0.,birdSun.y)*birdPerched)*
          (1.-.56*birdSun.y*birdSun.y);
        `;
        const extra=i===eye?`
        vec3 look=normalize(vViewPosition);
        vec3 mirrorDir=inverseTransformDirection(reflect(-look,normal),viewMatrix);
        float fr=.026+.94*pow(1.-clamp(dot(look,normal),0.,1.),5.);
        float above=smoothstep(-.51,.69,mirrorDir.y);
        float openSky=1.-smoothstep(-.59,.22,mirrorDir.z-.341*mirrorDir.y);
        // A cornea is only a few pixels across during a walk. Integrate
        // the reflected lobe over the angular footprint of a pixel. Its
        // solid angle increases by the same factor that lowers its peak.
        vec3 qx=dFdx(mirrorDir),qy=dFdy(mirrorDir);
        float variance=(dot(qx,qx)+dot(qy,qy))/24.;
        float alignment=clamp(dot(mirrorDir,birdSun),0.,1.);
        float softened=1.+118.*variance;
        float haze=.16*pow(alignment,12.)+1.3*pow(alignment,118./softened)/softened;
        float railZ=offset.z+height*mirrorDir.z/max(-mirrorDir.y,.0001);
        float cap=step(mirrorDir.y,0.)*(1.-smoothstep(.031,.047,abs(railZ)));
        float arch=clamp(dot(mirrorDir,normalize(vec3(-.35,.93,.09))),0.,1.);
        float width=1.+18.*variance;
        float vault=pow(arch,18./width)/width;
        outgoingLight+=fr*(birdSky*(.069+above*(.14+.87*openSky)+2.3*vault)+haze*incidentSun+cap*reflectedSun);`:`
        vec3 worldN=inverseTransformDirection(normal,viewMatrix);
        vec2 lower=normalize(vec2(height,-.0395-offset.z));
        vec2 upper=normalize(vec2(height,.0395-offset.z));
        float down=.5*(upper.y-lower.y);
        float fac=.5*worldN.z*(lower.x-upper.x)-worldN.y*down;
        float side=.341*down*sqrt(max(0.,1.-worldN.y*worldN.y));
        float viewCap=.5*(fac+sqrt(fac*fac+4.*side*side));
        outgoingLight+=diffuseColor.rgb*reflectedSun*viewCap;
        ${i===horn?`
        // Thin scales transmit long wavelengths, most visibly at the
        // sides of the digit. Keep the nail, bill and eye rim opaque.
        if(vMapUv.x<.81){
          float tissue=smoothstep(.66,.98,vColor.r);
          float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          float back=max(0.,dot(-mat3(viewMatrix)*birdSun,normalize(vViewPosition)));
          float chord=.63-.21*facing+.41*(1.-facing)*(1.-facing);
          vec3 pigment=sqrt(max(vec3(0.),diffuseColor.rgb)*vec3(3.,6.,8.));
          outgoingLight+=tissue*pigment*(.018*birdSky+
            incidentSun*vec3(.079,.033,.018)*back*back*chord);
          outgoingLight+=(1.-tissue)*pigment*(.041*birdSky+
            incidentSun*vec3(.011,.008,.005)*back*(1.-.68*facing));
          // The pad masks its own return from the oak. A millimetre up,
          // the open sides of the toe can transmit the low morning sun.
          float clearance=smoothstep(.00004,.00117,offset.y);
          outgoingLight*=1.-.73*birdPerched*(1.-clearance);
        }`:`
        ${featherLight(i===vane)}`}`;
        shader.fragmentShader='uniform float wingOpen,birdSolar,birdPerched;uniform vec3 birdSun,birdFlux,birdSky,birdAnchor;\n'+shader.fragmentShader
          .replace('#include <opaque_fragment>',rail+extra+'\n#include <opaque_fragment>');
        shader.vertexShader=covered(shader.vertexShader);
        shader.fragmentShader=covered(shader.fragmentShader);
      };
    }
  }
  return list;
}

function featherLight(flight){
  return /*glsl*/`
    vec3 L=normalize(mat3(viewMatrix)*birdSun);
    vec3 look=normalize(vViewPosition);
    // Use the loft normal for thickness. The relief map still breaks
    // up direct reflections but does not turn every barb into an edge.
    vec3 N=normalize(vNormal);
    if(dot(N,normal)<0.)N=-N;
    float facing=clamp(abs(dot(N,look)),0.,1.);
    float back=max(0.,dot(-L,look));
    float forward=back*back*back;
    float scatter=clamp(-dot(N,L),0.,1.);
    float sunward=smoothstep(-.31,.39,dot(N,L+look*back));
    float margin=(1.-facing)*(1.-facing)*(.17+.83*sunward);
    vec3 tint=sqrt(max(vec3(0.),diffuseColor.rgb));
    // Broad sky return from the interlocking barbs. Light crossing
    // only a feather tip takes a shorter path through its pigment.
    outgoingLight+=.043*birdSky*tint;
    vec3 penFilter=mix(tint,vec3(1.,.88,.65),.17);
    ${flight?`
    float edge=max(smoothstep(.714,.978,vPlume.y),smoothstep(.884,.998,vPlume.x));
    outgoingLight+=mainFlux*diffuseColor.rgb*.017*scatter*forward;
    float transmit=mix(.017,.091,wingOpen)*scatter+
                   forward*(.129*edge+.089*margin);
    `:`
    float thin=smoothstep(.24,1.,vPlume.x)*vPlume.y;
    diffuseColor.a=1.-.74*thin;
    float transmit=.007*scatter+forward*(.117+.419*thin)*margin;
    `}
    outgoingLight+=incidentSun*penFilter*transmit;
  `;
}

// Each sampled point returns [x,y,z,uv,color,blend]. Rigid parts use a
// single transform. Only collars, vane tips and other flexible joints blend.
export class Skin {
  constructor(cache=null){
    this.cache=cache;this.vertexCount=0;
    this.p=[];this.c=[];this.uv=[];this.joints=[];this.weights=[];
    this.indices=Array.from({length:5},()=>[]);
    this.weld=[];this.bones=[];this.parts=[];this.surfaceNormals=[];this.tracts=[];
    this.base=this.bone(null,'root');
  }
  bone(parent,name){
    const b=new T.Bone();
    b.name=name;
    b.userData.slot=this.bones.length;
    parent?.add(b);
    this.bones.push(b);
    return b;
  }
  patch(name,joint,mat,n,m,point,{flip=false,via=null,to=null,plume=null}={}){
    if(plume)this.tracts.push({start:this.cache?this.vertexCount:this.p.length/3,n,m,plume});
    if(this.cache){
      const start=this.vertexCount;
      this.vertexCount+=(n+1)*(m+1);
      this.parts.push({name,start,end:this.vertexCount,mat,joint:joint.userData.slot});
      return;
    }
    const start=this.p.length/3,idx=this.indices[mat],groups=new Map();
    const number=joint.userData.slot,child=to?.userData.slot??number;
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const [x,y,z,uv,s=1,blend=0,norm]=point(i/n,j/m,i,j);
      const k=this.p.length/3;
      if(norm)this.surfaceNormals.push([k,norm]);
      if(i===0||j===0||i===n||j===m){
        const key=Math.round(x*1e5)+','+Math.round(y*1e5)+','+Math.round(z*1e5);
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(k);
      }
      this.p.push(x,y,z);
      this.uv.push(uv[0],uv[1]);
      if(typeof s==='number')this.c.push(s,s,s);else this.c.push(...s);
      if(via){
        const mid=via.userData.slot;
        const f=blend<.5?2*blend:2*blend-1;
        this.joints.push(blend<.5?number:mid,blend<.5?mid:child,0,0);
        this.weights.push(1-f,f,0,0);
      }else{
        this.joints.push(number,child,0,0);
        this.weights.push(1-blend,blend,0,0);
      }
    }
    for(const peers of groups.values())if(peers.length>1)this.weld.push(peers);
    const a=V(),b=V(),c=V();
    const triangle=(i,j,k)=>{
      a.fromArray(this.p,i*3);b.fromArray(this.p,j*3);c.fromArray(this.p,k*3);
      if(b.sub(a).cross(c.sub(a)).lengthSq()<1.e-14)return;
      if(flip)idx.push(k,j,i);else idx.push(i,j,k);
    };
    for(let j=0;j<m;j++)for(let i=0;i<n;i++){
      const k=start+j*(n+1)+i;
      triangle(k,k+1,k+n+1);triangle(k+n+1,k+1,k+n+2);
    }
    this.parts.push({name,start,end:this.p.length/3,mat,joint:number});
  }
  geometry(){
    if(this.cache){
      if(this.vertexCount!==this.cache.attributes.position.count||this.cache.userData.bones!==this.bones.length)
        throw Error('Sparrow rig changed. Run node scripts/visitor/pack.mjs');
      return this.cache;
    }
    const g=new T.BufferGeometry();
    for(const [name,data,size] of [['position',this.p,3],['color',this.c,3],['uv',this.uv,2],['skinWeight',this.weights,4]]){
      g.setAttribute(name,new T.Float32BufferAttribute(data,size));
    }
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.joints,4));
    const idx=[];
    this.indices.forEach((list,id)=>{
      g.addGroup(idx.length,list.length,id);
      for(const k of list)idx.push(k);
    });
    g.setIndex(idx);
    g.computeVertexNormals();
    const normals=g.attributes.normal,n=V(),q=V();
    for(const group of this.weld){
      n.set(0,0,0);
      for(const i of group)n.add(q.fromBufferAttribute(normals,i));
      n.normalize();
      for(const i of group)normals.setXYZ(i,n.x,n.y,n.z);
    }
    for(const [index,v] of this.surfaceNormals)normals.setXYZ(index,v.x,v.y,v.z);
    return g;
  }
  build(assets,rig,prepared){
    const geometry=this.geometry();
    // These two coordinates follow the patch grid directly. Regenerate
    // them for both cached and editable geometry without shipping them.
    const field=new Uint8Array(geometry.attributes.position.count*2);
    for(const {start,n,m,plume} of this.tracts){
      let k=start*2;
      for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
        const [along,thin]=plume(i/n,j/m,i,j);
        field[k++]=Math.round(255*along);field[k++]=Math.round(255*thin);
      }
    }
    geometry.setAttribute('plume',new T.BufferAttribute(field,2,true));
    const mesh=new T.SkinnedMesh(geometry,prepared??materials(assets,rig));
    mesh.name='Passer montanus';
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.frustumCulled=true;
    mesh.boundingSphere=new T.Sphere(V(0,34,0),145);
    mesh.bindMode=T.DetachedBindMode;
    const bind=new T.Matrix4();
    mesh.bind(new T.Skeleton(this.bones,this.bones.map(()=>bind.clone())),bind);
    mesh.scale.setScalar(.001);
    return mesh;
  }
}

// A circular or elliptical section perpendicular to a curved centreline.
export function tube(skin,name,joint,material,rows,n,uv,seed=[1,0,0],tip=null){
  const centers=rows.map(r=>V(...r.slice(0,3)));
  const axes=[];
  let u=V(...seed);
  const d=[0];
  for(let j=0;j<centers.length;j++){
    if(j)d.push(d[j-1]+centers[j].distanceTo(centers[j-1]));
    const t=V().subVectors(centers[Math.min(centers.length-1,j+1)],centers[Math.max(0,j-1)]).normalize();
    const v=V().crossVectors(t,u).normalize();
    u=V().crossVectors(v,t);
    axes.push([u,v]);
  }
  skin.patch(name,joint,material,n,rows.length-1,(a,b,i,j)=>{
    const [,,,r,s=r,k=1]=rows[j];
    const p=centers[j].clone().addScaledVector(axes[j][0],r*Math.cos(a*tau)).addScaledVector(axes[j][1],s*Math.sin(a*tau));
    const f=d[j]/d[d.length-1];
    return [...p.toArray(),uv(a,f),k,tip?smooth(.496,.702,f):0];
  },{to:tip});
}
