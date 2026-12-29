import * as T from 'three';
import {V,clamp} from './skin.js';

const {cos,sin}=Math;

// Integrate the projected solid angle once per occupied texel. A pad of
// area dA, height h and lateral distance r covers h² dA / π(r²+h²)² of the
// cosine-weighted hemisphere. Claw tessellation no longer sets opacity.
function padOcclusion(map,M,span){
  const sum=new Float32Array(M*M);
  const scale=M/span;
  for(let i=0;i<sum.length;i++){
    const k=4*i;
    if(!map[k+2])continue;
    const x=i%M,y=Math.floor(i/M);
    const h=Math.max(.94,(map[k]+map[k+1])*scale/170);
    const reach=Math.ceil(4*h);
    for(let dy=-reach;dy<=reach;dy++){
      if(y+dy<0||y+dy>=M)continue;
      const base=i+dy*M,d=h*h+dy*dy;
      for(let dx=Math.max(-reach,-x);dx<=Math.min(reach,M-1-x);dx++){
        const r=d+dx*dx;
        sum[base+dx]+=h*h/(Math.PI*r*r);
      }
    }
  }
  for(let i=0;i<sum.length;i++)map[4*i+3]=Math.round(255*clamp(sum[i]));
}

// Integrate the pad surface along a vertical ray. The first two channels
// bound the solid section, the third records coverage and the fourth holds
// proximity occlusion. No light or camera direction is baked into the field.
function digitField(legs,geometry,parts){
  const M=192,span=52;
  const pos=geometry.attributes.position,p=V();
  const pts=[];
  const map=new Uint8Array(M*M*4);
  for(const {foot,digits} of legs)for(const part of parts){
    if(!digits.ids.has(part.joint))continue;
    for(let k=part.start;k<part.end;k++){
      p.fromBufferAttribute(pos,k).applyQuaternion(foot.quaternion).add(foot.position);
      const x=(p.x/span+.5)*M,z=(.5-(p.z+1.8)/span)*M;
      pts[k]=[x-.5,z-.5,p.y*85];
    }
  }
  const index=geometry.index.array;
  for(let i=0;i<index.length;i+=3){
    const a=pts[index[i]];
    if(!a)continue;
    const b=pts[index[i+1]],c=pts[index[i+2]];
    const x0=Math.ceil(Math.min(a[0],b[0],c[0])),x1=Math.floor(Math.max(a[0],b[0],c[0]));
    const y0=Math.ceil(Math.min(a[1],b[1],c[1])),y1=Math.floor(Math.max(a[1],b[1],c[1]));
    const bx=b[0]-a[0],by=b[1]-a[1],cx=c[0]-a[0],cy=c[1]-a[1];
    const det=bx*cy-by*cx;
    if(Math.abs(det)<1e-8)continue;
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const dx=x-a[0],dy=y-a[1];
      const u=(dx*cy-dy*cx)/det,v=(bx*dy-by*dx)/det;
      if(u<0||v<0||u+v>1)continue;
      const at=4*(x+M*y);
      const h=Math.round((1-u-v)*a[2]+u*b[2]+v*c[2]);
      map[at]=map[at+2]?Math.min(map[at],h):h;
      map[at+1]=Math.max(map[at+1],h);
      map[at+2]=255;
    }
  }
  padOcclusion(map,M,span);
  const texture=new T.DataTexture(map,M,M);
  texture.magFilter=texture.minFilter=T.LinearFilter;texture.needsUpdate=true;
  return texture;
}

// The room sun shadow follows the whole bird, but its texels are wider
// than the 1.8 mm tarsus. Supplement it over the flat part of the timber cap
// by tracing a ray from each receiving pixel against the two thin segments.
export function railContact(legs,geometry,parts,light){
  const field=digitField(legs,geometry,parts);
  const locals={
    digitMap:{value:field},ray:{value:V(0,1,0)},heading:{value:new T.Vector2(1,0)},
    heel0:{value:legs[0].P},heel1:{value:legs[1].P},joint0:{value:legs[0].H},
    joint1:{value:legs[1].H},heightMM:{value:0},offsetMM:{value:0},strength:{value:0}
  };
  const mat=new T.ShaderMaterial({
    uniforms:locals,transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:/*glsl*/`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 cap;
      void main(){
        cap=(uv-.5)*vec2(96.,-54.9);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader:/*glsl*/`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D digitMap;
      uniform vec2 heading;
      uniform vec3 ray,heel0,heel1,joint0,joint1;
      uniform float strength,heightMM,offsetMM;
      varying vec2 cap;
      float tarsus(vec3 sampleAt,vec3 heel,vec3 joint){
        vec3 axis=joint-heel;
        vec3 d=heel-sampleAt;
        float c=dot(axis,ray);
        float u=clamp((c*dot(ray,d)-dot(axis,d))/max(.01,dot(axis,axis)-c*c),0.,1.);
        vec3 toLeg=d+axis*u;
        float t=max(0.,dot(toLeg,ray));
        float radius=.83+.19*u+.29*smoothstep(.76,1.,u);
        float penumbra=.174+.0063*t;
        return 1.-smoothstep(radius-penumbra,radius+penumbra,length(toLeg-ray*t));
      }
      vec4 sampleFoot(vec2 p){
        return texture2D(digitMap,.5+vec2(p.x,-p.y-1.8)/52.);
      }
      float occlusion(vec2 p){
        vec3 g=vec3(p.x,-heightMM,p.y);
        vec2 slope=ray.xz/max(.068,ray.y);
        float toe=0.;
        for(int i=0;i<24;i++){
          float h=.041+.109*float(i);
          vec3 field=sampleFoot(p+slope*(heightMM+h)).rgb;
          vec2 limits=3.*field.rg/max(.013,field.b);
          float d=min(h-limits.x,limits.y-h);
          toe=max(toe,field.b*smoothstep(-.22,.23,d));
        }
        float shin=max(tarsus(g,heel0,joint0),tarsus(g,heel1,joint1));
        float beam=max(shin,.88*toe)*strength*(1.-smoothstep(15.3,27.42,abs(cap.y)));
        float ambient=sampleFoot(p).a*.79*exp(-.42*heightMM);
        return 1.-(1.-beam)*(1.-ambient);
      }
      void main(){
        #include <logdepthbuf_fragment>
        vec2 p=mat2(heading.x,heading.y,-heading.y,heading.x)*(cap-vec2(0.,offsetMM));
        vec2 dx=dFdx(p),dy=dFdy(p);
        // At a grazing view, one pixel spans several millimetres of oak.
        float shade;
        if(max(dot(dx,dx),dot(dy,dy))>.29){
          vec2 a=(dx+3.*dy)*.125,b=(3.*dx-dy)*.125;
          shade=.25*(occlusion(p+a)+occlusion(p-a)+occlusion(p+b)+occlusion(p-b));
        }else shade=occlusion(p);
        float edge=1.-smoothstep(24.4,27.42,abs(cap.y));
        gl_FragColor=vec4(0.,0.,0.,edge*shade);
      }
    `
  });
  const plane=new T.Mesh(new T.PlaneGeometry(.096,.0549),mat);
  plane.position.y=.00007;
  plane.rotation.x=-Math.PI*.5;
  plane.name='Toe contact';
  const lamp=light?.uniforms;
  function update(travel){
    const y=Math.max(0,travel.position.y*1000);
    // Follow the first and last centimetres of travel across the fixed
    // support. The contact fades with height through toe-off and arrival.
    plane.visible=Math.abs(travel.position.z)<.036&&y<22;
    if(!plane.visible)return;
    plane.position.x=travel.position.x;
    const C=cos(travel.rotation.y),S=sin(travel.rotation.y);
    locals.heading.value.set(C,S);
    locals.heightMM.value=y;
    locals.offsetMM.value=travel.position.z*1000;
    if(lamp){
      const sun=lamp.uSun.value;
      locals.ray.value.set(C*sun.x-S*sun.z,sun.y,S*sun.x+C*sun.z);
      const direct=Math.max(0,sun.y)*lamp.uFlux.value.g*(light.solar??1);
      const ambient=.055+lamp.uSkylight.value.g*1.19;
      locals.strength.value=clamp(.69*direct/(ambient+direct))*(1-clamp((y-8)/14));
    }
  }
  return {plane,update};
}
