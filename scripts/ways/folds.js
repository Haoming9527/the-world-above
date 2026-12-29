// Grazing illumination across both open and occluded folds of a surface.
import * as T from 'three';
import {streetShadow,shadowGLSL} from '../../src/light/blocks.js';
import {groundReceiverGLSL} from '../../src/land/relief.js';

export function sampleFolds({renderer,rig}){
  const width=128,height=1024;
  const span=112,across=65;
  const rt=new T.WebGLRenderTarget(width,height,{depthBuffer:false});
  const previous=renderer.getRenderTarget();
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const output=new Uint8Array(width*height*4);
  const source=rig.uniforms.uAperture;
  const axis=new T.Vector3(1,0,0);
  const origin=new T.Vector3(0,340,0);
  const view={position:origin.clone().add(new T.Vector3(0,1.6,0))};
  const normal=new T.Vector3(),along=new T.Vector3(),crossing=new T.Vector3();
  // Each sequence specifies the desired incidence cosine on successive
  // planar facets. All-positive folds should receive unobstructed light.
  // The others include a reverse slope that casts onto its neighbours.
  const profiles=[
    {type:'open',incidence:.112,steps:[.253,.031,.183,.068,.284,.117]},
    {type:'open',incidence:.203,steps:[.091,.38,.292,.061,.22,.108]},
    {type:'open',incidence:.363,steps:[.115,.485,.298,.56,.184,.36]},
    {type:'fold',incidence:.112,steps:[.245,.153,-.15,.235,.031,.208]},
    {type:'fold',incidence:.203,steps:[.212,.259,-.258,.263,.126,.354]},
    {type:'fold',incidence:.363,steps:[.231,.53,-.274,.467,.187,.354]},
    {type:'fold',incidence:.08,steps:[.268,.031,-.079,.18,.091,.148]},
    {type:'fold',incidence:.165,steps:[.238,.382,-.12,.049,.265,.183]},
    {type:'fold',incidence:.116,steps:[.078,.043,-.148,.505,.382,.026]},
    {type:'fold',incidence:.128,steps:[.264,.507,-.138,.034,.245,.295]},
    {type:'fold',incidence:.222,steps:[.065,.041,-.332,.558,.453,.032]},
    {type:'fold',incidence:.344,steps:[.227,.599,-.225,.036,.326,.376]},
  ];
  const strips=56;
  const g=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array((strips+1)*6),3);
  const chart=new T.BufferAttribute(new Float32Array((strips+1)*4),2);
  const indices=[];
  for(let i=0;i<strips;i++){
    const n=2*i;
    indices.push(n,n+2,n+1,n+1,n+2,n+3);
  }
  g.setIndex(indices);g.setAttribute('position',pos);g.setAttribute('chart',chart);
  const rows=[];
  rig.set(10,0);source.value.set(0,2560,-5200);
  const sight=source.value.clone().sub(origin);
  const paint=new T.MeshBasicMaterial();
  const hills=new T.Mesh(g,paint);
  hills.frustumCulled=false;
  try{
    for(const quality of [0,1,2,3])for(const encoded of [false,true]){
      const map=streetShadow(renderer,rig,quality);
      const caster=map.add(hills,{defines:encoded?{GROUND_CASTER:1}:{}});
      map.setTerrain(()=>origin.y);
      const material=new T.ShaderMaterial({
        uniforms:{...map.uniforms,origin:{value:origin},normalPlane:{value:normal}},
        depthTest:false,depthWrite:false,blending:T.NoBlending,
        vertexShader:`
          varying vec3 vRelative;
          uniform vec3 origin;
          attribute vec2 chart;
          void main(){
            vRelative=position-origin;
            gl_Position=vec4(chart,0.,1.);
          }
        `,
        fragmentShader:`
          uniform vec3 origin,normalPlane;
          #define GROUND_RECEIVER
          ${shadowGLSL}
          ${groundReceiverGLSL}
          void main(){
            float v=shadowVisibility(origin+vRelative,groundReceiver(normalPlane));
            gl_FragColor=vec4(v,v,v,1.);
          }
        `
      });
      const receiver=new T.Mesh(g,material);
      receiver.frustumCulled=false;
      for(const {type,incidence,steps} of profiles)for(const pitch of [7,12,23])for(const bearing of [0,25,-45,55]){
        const elevation=Math.asin(incidence);
        const tilt=Math.atan2(sight.y,-sight.z)-elevation;
        normal.set(0,1,0).applyAxisAngle(axis,tilt);
        along.set(0,0,1).applyAxisAngle(axis,tilt);
        const yaw=bearing*Math.PI/180;
        crossing.copy(axis).multiplyScalar(Math.cos(yaw)).addScaledVector(along,-Math.sin(yaw));
        along.multiplyScalar(Math.cos(yaw)).addScaledVector(axis,Math.sin(yaw));
        const Y=sight.dot(normal),Z=sight.dot(along);
        // Rotate the ridge around its local up axis. Derive the apparent
        // light angle in this vertical section before applying the profile.
        const elevationInProfile=bearing?Math.atan2(Y,-Z):elevation;
        const slope=steps.map(a=>Math.tan(Math.asin(a)-elevationInProfile));
        const section=i=>(i+2)%steps.length;
        const sz=[],sy=[];
        let h=0;
        for(let i=0;i<=strips;i++){
          sz[i]=(i-strips/2)*pitch;
          sy[i]=h;
          h+=pitch*slope[section(i)];
        }
        const offset=sy[strips/2];
        for(let i=0;i<=strips;i++){
          sy[i]-=offset;
          const p=origin.clone().addScaledVector(normal,sy[i]).addScaledVector(along,sz[i]);
          for(const k of [0,1]){
            const x=(2*k-1)*(bearing?1024:240);
            pos.setXYZ(2*i+k,p.x+crossing.x*x,p.y+crossing.y*x,p.z+crossing.z*x);
            chart.setXY(2*i+k,x/across,-2*sz[i]/span);
          }
        }
        pos.needsUpdate=chart.needsUpdate=true;
        map.update(view,true);
        const pixel=map.uniforms.sFoot.value.x*sight.length();
        renderer.setRenderTarget(rt);renderer.render(receiver,camera);
        renderer.readRenderTargetPixels(rt,0,0,width,height,output);
        let open=0,dark=0,blocked=0,leak=0,shade=0,measured=0,deep=0,lit=0;
        for(let j=0;j<height;j++){
          const z=(.5-(j+.5)/height)*span;
          const i=Math.floor(z/pitch)+strips/2;
          const m=slope[section(i)];
          const y=sy[i]+m*(z-sz[i]);
          // Ridges run along the local X axis. For each lit face, compare
          // the ray to the height at every vertex towards the source.
          // Intervening segments are linear so their endpoints suffice.
          const ray=(Y-y)/(z-Z);
          if(ray+m<=0)continue;
          let obstruction=-Infinity;
          for(let k=0;k<=i;k++){
            obstruction=Math.max(obstruction,sy[k]-y-(z-sz[k])*ray);
          }
          const under=obstruction>0;
          // Exclude the filter transition when measuring the core.
          const core=obstruction>1.375*pixel*Math.hypot(1,ray);
          for(let k=0;k<width;k++){
            const value=output[4*(j*width+k)]/255;
            if(under){blocked++;leak+=value}
            if(core){deep++;lit+=value}
            if(!under){open++;dark+=1-value}
            measured+=1-value;
            if(under)shade++;
          }
        }
        rows.push({quality,bearing,type,encoded,incidence,pitch,pixel,dark:dark/open,
          leak:blocked?leak/blocked:null,core:deep?lit/deep:null,shade:shade?measured/shade:null,
          error:renderer.getContext().getError()});
      }
      material.dispose();caster.material.dispose();map.target.dispose();
    }
  }finally{
    renderer.setRenderTarget(previous);rt.dispose();g.dispose();paint.dispose();
  }
  return rows;
}
