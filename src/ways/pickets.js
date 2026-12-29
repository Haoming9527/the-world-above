import * as T from 'three';
import {toSHZ} from '../base/space.js';

// Integral of a periodic box, for the apparent width of narrow steel
// members and the exact pattern of light they admit across the deck.
export const grateGLSL=/*glsl*/`
float slatIntegral(float t,float fill){
  return floor(t)*fill+clamp(fract(t)-.5+.5*fill,0.,fill);
}
float grating(float x,float pitch,float width,float footprint){
  float t=x/pitch+.5;
  float f=clamp(width/pitch,0.,1.);
  float h=max(.0035,footprint*.5/pitch);
  if(h>4.)return f;
  return clamp((slatIntegral(t+h,f)-slatIntegral(t-h,f))/(2.*h),0.,1.);
}
`;

// A nearby section is actual steel in the scene. Beyond the distance at
// which an individual picket is resolved, integrate its angular coverage
// over the pixel instead. Both representations use a single 120 mm pitch.
export function pickets(app,parent,r,paint){
  const p=[],uv=[],index=[];
  for(const sign of [-1,1]){
    for(const [a,b] of r.rails(sign)){
      const rows=r.cuts(a,b,2.5);
      for(let i=0;i<rows.length;i++){
        const k=p.length/3;
        for(const y of [.168,1.127]){
          const q=sign*(r.radius-.158+.085*y);
          const pos=r.point(rows[i],q,y);
          p.push(pos.x,pos.y,pos.z);uv.push(rows[i],sign);
        }
        if(i)index.push(k-2,k-1,k,k,k-1,k+1);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere();
  const proxy=new T.MeshStandardMaterial({color:0x25443b,roughness:.51,metalness:.12});
  proxy.name='Distant balusters';proxy.side=T.DoubleSide;
  proxy.alphaToCoverage=true;
  const limit=new T.Vector4(0,0,0,0),direction=new T.Vector2(r.ds,r.dz);
  const msaa={value:1};
  proxy.customProgramCacheKey=()=>'ways-grille-1';
  proxy.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,{uSolid:{value:limit},uRoadDir:{value:direction},uAA:msaa});
    sh.vertexShader='varying vec2 vAxis;\n'+sh.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvAxis=uv;');
    sh.fragmentShader='varying vec2 vAxis; uniform vec4 uSolid;uniform vec2 uRoadDir;uniform float uAA;\n'+grateGLSL+sh.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 cut=vAxis.y<0.?uSolid.xy:uSolid.zw;
        vec3 viewRay=(vec4(vViewPosition,0.)*viewMatrix).xyz;
        vec3 pt=cameraPosition-viewRay;
        vec3 radial=groundUp(pt);
        vec2 local=vec2(dot(vec3(radial.y,-radial.x,0.),viewRay),viewRay.z);
        float along=abs(dot(local,uRoadDir));
        float across=abs(dot(local,vec2(-uRoadDir.y,uRoadDir.x))-.085*vAxis.y*dot(viewRay,radial));
        float thick=.015+.027*along/max(.002,across);
        float amount=grating(vAxis.x,.12,thick,fwidth(vAxis.x));
        if((vAxis.x>=cut.x&&vAxis.x<cut.y)||amount<.009)discard;
        float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        if(uAA<.5&&amount<jitter)discard;
        diffuseColor.rgb*=.72;
        diffuseColor.a=uAA<.5?1.:clamp(amount+(jitter-.5)*.223,0.,1.);
      `);
  };
  const distant=new T.Mesh(g,proxy);
  distant.onBeforeRender=renderer=>{msaa.value=renderer.getRenderTarget()?.samples?1:0};
  distant.name=r.name+' • filtered rail';
  distant.renderOrder=1;distant.matrixAutoUpdate=false;
  parent.add(distant);
  const box=new T.BoxGeometry(.015,.967,.027);
  const solid=new T.InstancedMesh(box,paint,1500);
  solid.name=r.name+' • rolled blades';
  solid.castShadow=false;
  solid.receiveShadow=true;
  solid.instanceMatrix.setUsage(T.DynamicDrawUsage);
  solid.count=0;solid.visible=false;solid.matrixAutoUpdate=false;
  solid.boundingSphere=g.boundingSphere;
  parent.add(solid);

  let quality=app.settings.tier;
  const pos=new T.Vector3(),next=new T.Vector4();
  const rot=new T.Matrix4(),matrix=new T.Matrix4();
  function update(camera){
    toSHZ(camera.position,pos);
    const [u,q]=r.from(pos.x,pos.z);
    const above=pos.y-r.grade(u)-.64;
    const extent=[20,28,41,61][quality];
    for(const side of [-1,1]){
      const offset=Math.abs(side*(r.radius-.11)-q);
      const d2=Math.max(0,extent*offset-offset*offset-above*above);
      const d=Math.sqrt(d2);
      const i=side<0?0:2;
      const a=Math.max(0,Math.floor((u-d)/2.16)*2.16-.06);
      const b=Math.min(r.length,Math.ceil((u+d)/2.16)*2.16-.06);
      next.setComponent(i,d>0&&a<b?a:0);
      next.setComponent(i+1,d>0&&a<b?b:0);
    }
    if(next.equals(limit))return;
    limit.copy(next);
    let n=0;
    for(const side of [-1,1]){
      const lo=side<0?limit.x:limit.z,hi=side<0?limit.y:limit.w;
      if(hi<=lo)continue;
      rot.makeRotationX(side*.0848);
      for(const [a,b] of r.rails(side)){
        const start=Math.ceil(Math.max(lo,a+.09)/.12);
        const stop=Math.min(hi,b-.09);
        for(let i=start;i*.12<stop;i++){
          if(i%18===0)continue;
          const f=r.frame(i*.12,side*(r.radius-.103));
          matrix.multiplyMatrices(f.mat,rot.setPosition(0,.646,0));
          solid.setMatrixAt(n++,matrix);
        }
      }
    }
    if(n>solid.instanceMatrix.count)throw Error('Baluster budget exceeded');
    solid.count=n;solid.visible=n>0;
    if(n){
      solid.instanceMatrix.clearUpdateRanges();
      solid.instanceMatrix.addUpdateRange(0,n*16);solid.instanceMatrix.needsUpdate=true;
    }
  }
  return {solid,distant,update,setQuality(n){quality=n}};
}
