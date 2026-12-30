import * as T from 'three';
import {R,L,C,HOME,SUN_RADIUS,TAU,rng,groundQuat,toXYZ,smooth,mix} from '../base/space.js';
import {DAWN,aperture} from '../base/day.js';
import {beamGLSL} from '../base/beam.js';
import {landVertex,worldFragment} from '../land/haze.js';
import {assetBytes} from '../base/transfer.js';

let xs,zs,hs;
function segment(axis,v){
  let a=0,b=axis.length-1;
  while(a+1<b){const m=(a+b)>>1;if(axis[m]>v)b=m;else a=m;}
  return a;
}
export function height(s,z){
  if(!hs)return .119-5.238*smooth(-120,-130,z)*smooth(-305,-295,z);
  s-=C*Math.floor(s/C+.5);
  const i=segment(xs,s),k=segment(zs,z),w=xs.length,j=k*w+i;
  const u=(s-xs[i])/(xs[i+1]-xs[i]),v=T.MathUtils.clamp((z-zs[k])/(zs[k+1]-zs[k]),0,1);
  // Same diagonals as the rendered ground. Include the chord's height
  // above the circular datum except on the tightly spaced promenade.
  const h=u+v<1?hs[j]+(hs[j+1]-hs[j])*u+(hs[j+w]-hs[j])*v:
    hs[j+w+1]+(hs[j+w]-hs[j+w+1])*(1-u)+(hs[j+1]-hs[j+w+1])*(1-v);
  return h+(xs[i+1]-xs[i]>10?(xs[i+1]-xs[i])**2*u*(1-u)/(2*R):0);
}
function grid(x,z,water=false){
  const w=x.length,n=z.length*w,geo=new T.BufferGeometry(),v=new T.Vector3();
  const p=new Float32Array(n*3),uv=new Float32Array(n*2),ix=new Uint16Array((w-1)*(z.length-1)*6);
  for(let k=0,a=0;k<n;k++){
    const s=x[k%w],b=z[Math.floor(k/w)];
    toXYZ(s,water?-2.5:hs[k],b,v).toArray(p,k*3);
    uv[k*2]=s/C+.5;uv[k*2+1]=b/L+.5;
    if(k%w<w-1&&k+w<n){
      ix[a++]=k;ix[a++]=k+w;ix[a++]=k+1;
      ix[a++]=k+1;ix[a++]=k+w;ix[a++]=k+w+1;
    }
  }
  geo.setIndex(new T.BufferAttribute(ix,1));
  geo.setAttribute('position',new T.BufferAttribute(p,3));
  geo.setAttribute('uv',new T.BufferAttribute(uv,2));
  geo.computeVertexNormals();return geo;
}

const surface=worldFragment(`
uniform sampler2D atlas;
uniform sampler2D turf;
uniform sampler2D groundPlan;
uniform highp sampler3D swell;
void main(){
  #include <logdepthbuf_fragment>
  vec3 up=groundUp(vP),l=dirLight(vP),v=normalize(cameraPosition-vP);
  vec2 sz=(vT-.5)*vec2(16084.9544,20480.);
  float d=distance(vP,cameraPosition);
  vec3 tint=texture2D(atlas,vT).rgb;
  float grey=dot(tint,vec3(.2126,.7152,.0722));
  vec3 base=max(vec3(.021),mix(vec3(grey),tint,1.175)*vec3(1.18,1.16,1.08));
  vec3 n=normalize(vN);
  vec3 col;
  if(heightAt(vP)<-2.36){
    vec2 p=sz-vec2(.21,.09)*uTime;
    float lod=clamp(log2(max(1.,d/138.)),0.,5.);
    vec2 a=textureLod(swell,vec3(p/14.,uTime*.125),lod).rg;
    vec2 b=textureLod(swell,vec3(p.yx/4.3,uTime*.209),lod+.19).gr;
    vec2 slope=(a-.502)*.292+(b-.502)*.189;
    n=normalize(up+vec3(up.y,-up.x,0.)*slope.x+vec3(0.,0.,slope.y));
    float F=.022+.978*pow(1.-clamp(dot(n,v),0.,1.),5.);
    vec3 r=reflect(-v,n);
    float glint=max(dot(r,l),0.);
    float reflection=smoothstep(.09,.20,dot(r,up))*.69+.31;
    col=vec3(.015,.068,.073)*uSkylight+F*(uAir*.32*reflection+uFlux*(.021+pow(glint,32.)*.058));
    col+=uFlux*F*(pow(glint,9500.)*23.+pow(glint,435.)*.31);
  }else{
    if(d<900.){
      vec3 grain=texture2D(turf,sz/3.85).rgb;
      float variation=dot(grain,vec3(1.7,3.8,1.));
      float park=1.-smoothstep(235.,480.,max(abs(sz.x),abs(sz.y)));
      base=mix(base,vec3(.10,.152,.056),park);
      base*=mix(clamp(.35+variation,.51,1.58),1.,smoothstep(60.,895.,d));
    }
    vec2 plan=(sz+vec2(768.,1128.))/1536.;
    vec2 edge=min(plan,1.-plan);
    float weight=smoothstep(.0,.06,min(edge.x,edge.y));
    vec2 site=texture2D(groundPlan,plan).rg*weight;
    vec2 screen=texture2D(groundPlan,plan+l.xz*.006).rg*weight;
    base=mix(base,vec3(.154,.149,.134),site.y*.89);
    float diffuse=max(dot(n,l),0.)*(1.-screen.x*.8);
    col=base*(uSkylight*.72+uFlux*diffuse*.293)*(1.-site.x*.87);
    vec2 pool=(sz+vec2(19.,0.))/vec2(18.,14.);
    vec2 center=fract(pool)-.5;
    float light=exp(-dot(center,center)*35.);
    col+=uNight*site.y*vec3(.008,.004,.0012)*light;
  }
  gl_FragColor=vec4(lightThroughAir(col,vP),1.);
}`);

const courtVertex=landVertex.replace('void main(){',`
varying vec3 tone;
varying float roof;
void main(){
  tone=instanceColor;
  vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
  roof=abs(normal.y);
`).replace('modelMatrix*vec4(position','modelMatrix*instanceMatrix*vec4(position')
  .replace('mat3(modelMatrix)*normal','mat3(instanceMatrix)*normal')
  .replace('vT=uv;', 'vT=uv*vec2(mix(dims.x,dims.z,abs(normal.x)),dims.y);')
  .replace('modelViewMatrix*vec4(position','modelViewMatrix*instanceMatrix*vec4(position');
const courtFrag=worldFragment(`
varying vec3 tone;
varying float roof;
float seed(vec2 q){
  vec3 f=fract(q.xyx*vec3(.137,.157,.119));f+=dot(f,f.yzx+19.72);
  return fract((f.x+f.y)*f.z);
}
void main(){
  #include <logdepthbuf_fragment>
  vec3 n=normalize(vN),l=dirLight(vP),v=normalize(cameraPosition-vP);
  vec2 tile=vT/vec2(2.8,3.48);
  vec2 size=fwidth(tile);
  vec2 a=abs(fract(tile)-.5);
  vec2 pane=1.-smoothstep(vec2(.36,.31)-.5*size,vec2(.36,.31)+.5*size,a);
  float distant=smoothstep(.42,1.3,max(size.x,size.y));
  float glass=mix(pane.x*pane.y,.455,distant)*(1.-roof);
  float lamp=seed(floor(tile)+tone.rg);
  float occupancy=seed(floor(tile*vec2(.3,.75))+tone.gr);
  vec3 albedo=mix(tone,vec3(.15,.143,.121),roof*.82);
  float shade=.48+.52*smoothstep(0.,22.,vT.y);
  vec3 lum=albedo*shade*(uSkylight*.58+uFlux*max(dot(n,l),0.)*.25);
  vec3 paneColor=uAir*(.048+.16*pow(1.-abs(dot(n,v)),5.));
  paneColor+=uFlux*pow(max(0.,dot(l,reflect(-v,n))),212.)*2.;
  paneColor+=vec3(1.,.63,.29)*(.023+uNight*.063)*mix(step(.77,lamp),.19,distant)*mix(.1,1.,smoothstep(.35,.72,occupancy));
  gl_FragColor=vec4(lightThroughAir(mix(lum,paneColor,glass),vP),1.);
}`);

function courts(data,uniforms){
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.ShaderMaterial({
    uniforms,vertexShader:courtVertex,fragmentShader:courtFrag
  }),data.length/10);
  mesh.name='Terraces and high leases';
  const o=new T.Object3D(),color=new T.Color();
  for(let k=0;k<data.length;k+=10){
    const s=data[k],z=data[k+1],bottom=data[k+6],foot=bottom<=.05?2:0;
    toXYZ(s,height(s,z)+bottom+(data[k+4]-foot)*.5,z,o.position);
    groundQuat(s,o.quaternion);o.rotateY(data[k+2]);
    o.scale.set(data[k+3],data[k+4]+foot,data[k+5]);o.updateMatrix();
    mesh.setMatrixAt(k/10,o.matrix);mesh.setColorAt(k/10,color.fromArray(data,k+7));
  }
  return mesh;
}

const endShader=worldFragment(`
float gridLine(float x,float width){
  float a=max(.0001,.58*fwidth(x));
  return mix(1.-smoothstep(width-a,width+a,abs(fract(x+.5)-.5)),width*2.,smoothstep(.24,.55,a));
}
float noiseAt(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1487,.10732,.15519));
  q+=dot(q,q.yzx+39.56);return fract((q.x+q.y)*q.z);
}
void main(){
  #include <logdepthbuf_fragment>
  vec2 p=vP.xy-vec2(0.,2560.);
  float radius=length(p);
  float spoke=atan(p.y,p.x)*11.459156;
  vec2 panel=vec2(spoke,radius/74.);
  float shutter=noiseAt(floor(panel));
  float strut=gridLine(spoke,.023);
  float hoop=gridLine(panel.y,.068);
  float gallery=gridLine((radius-72.)/352.,.025);
  vec3 metal=mix(vec3(.055,.076,.103),vec3(.312,.365,.412),shutter);
  metal*=1.-.52*strut-.32*hoop-.14*gridLine(radius/5.9,.14);
  metal*=radius<220.?.27:1.;
  vec3 col=metal*(uSkylight*(.39+shutter*.66)+uFlux*(.026+.11*max(0.,dot(normalize(vN),dirLight(vP)))));
  col+=vec3(1.,.63,.32)*gallery*gridLine(spoke*6.,.1)*(.65*uDay+.048*uNight);
  gl_FragColor=vec4(lightThroughAir(col,vP),1.);
}`);

// Three intersecting azimuthal samples use the original surveyed canopy.
function woods(points,leaves,uniforms){
  leaves.flipY=false;leaves.colorSpace=T.SRGBColorSpace;
  const treeMaterial=new T.ShaderMaterial({
    uniforms:{...uniforms,stands:{value:leaves}},side:T.DoubleSide,
    vertexShader:courtVertex.replace('vT=uv*vec2(mix(dims.x,dims.z,abs(normal.x)),dims.y);',
      'vT=(vec2(tone.r,tone.g)+vec2(uv.x,1.-uv.y)*.984+.008)/vec2(4.,12.);'),
    fragmentShader:worldFragment(`
      varying vec3 tone;
      uniform sampler2D stands;
      void main(){
        #include <logdepthbuf_fragment>
        vec4 leaf=texture2D(stands,vT);
        if(leaf.a<.37)discard;
        float crown=1.-fract(vT.y*12.);
        vec3 col=leaf.rgb*tone.b*(uSkylight*.9+uFlux*(.03+.16*crown))*mix(.42,1.,crown);
        gl_FragColor=vec4(lightThroughAir(col,vP),1.);
      }
    `)
  });
  const bank=new T.InstancedMesh(new T.PlaneGeometry(1,1),treeMaterial,points.length);
  const obj=new T.Object3D(),random=rng(84372),tone=new T.Color();
  bank.name='Tamarind · forests of the south shore';
  for(let k=0;k<points.length;k+=3){
    const s=points[k],z=points[k+1],h=points[k+2];
    const yaw=random(0,TAU),row=Math.floor(random(0,12)),sun=random(.59,1.22);
    toXYZ(s,height(s,z)+h*.44,z,obj.position);
    obj.scale.set(h*random(.89,1.23),h,1);
    for(let j=0;j<3;j++){
      groundQuat(s,obj.quaternion);obj.rotateY(yaw+j*TAU/6);obj.updateMatrix();
      bank.setMatrixAt(k+j,obj.matrix);
      bank.setColorAt(k+j,tone.setRGB(j,row,sun));
    }
  }
  return bank;
}

function structure(group,uniforms){
  const cap=new T.ShaderMaterial({uniforms,vertexShader:landVertex,fragmentShader:endShader});
  for(const side of [-1,1]){
    const m=new T.Mesh(new T.CircleGeometry(R+80,128),cap);
    m.position.set(0,R,L*.5*side);
    m.rotation.y=side===1?Math.PI:0;
    group.add(m);
  }
  const hardware=new T.InstancedMesh(new T.BoxGeometry(),new T.ShaderMaterial({
    uniforms,vertexShader:courtVertex,fragmentShader:worldFragment(`
      varying vec3 tone;
      void main(){
        #include <logdepthbuf_fragment>
        vec3 n=normalize(vN),l=dirLight(vP),v=normalize(cameraPosition-vP);
        vec3 col=tone*(uSkylight*.76+uFlux*max(0.,dot(n,l))*.31);
        col+=uFlux*pow(max(0.,dot(l,reflect(-v,n))),84.)*.7;
        col+=uNight*vec3(.045,.024,.009)*max(0.,tone.r-.5);
        gl_FragColor=vec4(lightThroughAir(col,vP),1.);
      }
    `)
  }),1660);
  hardware.name='Optical feed and transfer rings';
  const o=new T.Object3D(),c=new T.Color();
  let count=0;
  function beam(a,b,w,h,color){
    o.position.lerpVectors(a,b,.5);o.lookAt(b);
    o.scale.set(w,h,a.distanceTo(b)+.36);o.updateMatrix();
    hardware.setMatrixAt(count,o.matrix);hardware.setColorAt(count++,c.set(color));
  }
  const metal=0x6f797c,pale=0xc5c3b9;
  for(const [z,r] of [[-7920,2010],[-3824,2080],[3390,2010],[7760,1974]]){
    for(let j=0;j<120;j++){
      const point=(k,d=0,offset=0)=>toXYZ(C*k/120,R-r-d,z+offset);
      beam(point(j),point(j+1),9,9,metal);
      beam(point(j,14,10),point(j+1,14,10),4,4,pale);
      if(j%10===0){
        const h=height(j*C/120,z);
        for(const side of [-1,1]){
          for(const sign of [-1,1])beam(point(j-.06*sign),point(j+sign*.32,R-r-h+12,side*41),10,8,metal);
          beam(point(j,.45*(R-r-h),side*18),point(j+.33,.62*(R-r-h),side*26),5,5,pale);
        }
      }
    }
  }
  let prev;
  for(let i=0;i<=112;i++){
    const f=1-Math.abs(1-i/56);
    const hour=DAWN+2*Math.asin(f**(1/.9))*(12-DAWN)/Math.PI;
    const p=aperture(i<=56?hour:24-hour);
    p.addScaledVector(new T.Vector3(-.3986,.917,0),p.distanceTo(new T.Vector3(0,HOME+1.6,0))*SUN_RADIUS+26);
    if(prev){
      beam(prev,p,18,12,pale);
      beam(prev.clone().addScalar(5),p.clone().addScalar(5),3,8,metal);
      beam(prev.clone().add(new T.Vector3(0,-10,0)),p.clone().add(new T.Vector3(0,-10,0)),32,3,0xe4ded1);
    }
    prev=p;
  }
  hardware.count=count;group.add(hardware);
  const sun=new T.Mesh(new T.SphereGeometry(1,20,12),new T.ShaderMaterial({
    uniforms,vertexShader:landVertex,fragmentShader:worldFragment(`
      ${beamGLSL}
      void main(){
        #include <logdepthbuf_fragment>
        float angle=abs(dot(normalize(vN),normalize(cameraPosition-vP)));
        gl_FragColor=vec4(lightThroughAir(uFlux*emission*mix(1.-limbLoss,1.,angle),vP),1.);
      }
    `)
  }));
  group.add(sun);
  const base=new T.Vector3(0,HOME+1.6,0);
  return function update(){
    sun.position.copy(uniforms.uAperture.value);
    sun.scale.setScalar(sun.position.distanceTo(base)*SUN_RADIUS);
    sun.visible=uniforms.uFlux.value.r>.0001;
  };
}

export async function buildArc(app){
  const group=new T.Group();group.name='Tamarind valley · ©swisstopo';
  const loader=app.depot.loader;
  const atlas=await loader.loadAsync('/geography/land.webp');
  atlas.flipY=false;atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4;
  // Release the image once the driver owns it. A lost context is handled
  // by the page's recovery route, which starts with a new scene.
  if(!atlas.isCompressedTexture)atlas.onUpdate=()=>{atlas.image=null;atlas.onUpdate=null};
  app.renderer.initTexture(atlas);
  const file=name=>assetBytes('/pocket/arc/'+name+'.bin');
  const [data,buildings,waves,turf,shore,trees,canopy]=await Promise.all([
    file('rim'),file('courts'),file('waves'),loader.loadAsync('/fieldmats/compact/meadow-c.webp'),
    file('shore'),file('woods'),loader.loadAsync('/forest/stands.webp')
  ]);
  turf.colorSpace=T.SRGBColorSpace;turf.wrapT=turf.wrapS=T.RepeatWrapping;
  const rim=new Float32Array(data),[w,h]=rim;
  xs=rim.subarray(2,2+w);zs=rim.subarray(2+w,2+w+h);hs=rim.subarray(2+w+h);
  const swell=new T.Data3DTexture(new Uint8Array(waves),64,64,48);
  swell.format=T.RGFormat;swell.wrapS=swell.wrapT=swell.wrapR=T.RepeatWrapping;
  swell.magFilter=T.LinearFilter;swell.minFilter=T.LinearMipmapLinearFilter;
  swell.generateMipmaps=true;swell.needsUpdate=true;
  const groundPlan=new T.DataTexture(new Uint8Array(shore),768,768,T.RGFormat);
  groundPlan.minFilter=T.LinearMipmapLinearFilter;groundPlan.magFilter=T.LinearFilter;
  groundPlan.generateMipmaps=true;groundPlan.needsUpdate=true;
  const uniforms={...app.rig.uniforms,groundPlan:{value:groundPlan},atlas:{value:atlas},turf:{value:turf},swell:{value:swell}};
  const mat=new T.ShaderMaterial({uniforms,vertexShader:landVertex,fragmentShader:surface});
  group.add(new T.Mesh(grid(xs,zs),mat));
  const river=Array.from({length:129},(_,i)=>(i-64)*5);
  group.add(new T.Mesh(grid(river,[-335,-120],true),mat));
  group.add(courts(new Float32Array(buildings),uniforms));
  group.add(woods(new Float32Array(trees),canopy,uniforms));
  const update=structure(group,uniforms);
  app.scene.add(group);update();
  return {height,group,update};
}
