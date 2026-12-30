import {Matrix4, Vector2} from 'three';
import {rays} from '../view/rays.js';

// Balanced positions in a pixel. Each consecutive pair in the first half
// reaches different rows and columns. The full sequence has no image shift.
export const phases=[[1,-3],[-1,3],[5,1],[-3,-5],[-5,5],[-7,-1],[3,7],[7,-7]].map(([x,y])=>[x/16,y/16]);

// The compact profile can spend up to one 30 Hz interval collecting
// samples. Beyond that deadline age the history by the whole overrun.
export function integrationInterval(dt,compact){
  return compact?Math.min(dt,1/53)+Math.max(0,dt-1/30):dt;
}

export function offsetFrustum(camera,dx,dy,width,height){
  const p=camera.projectionMatrix;
  p.elements[8]+=dx*2/width;
  p.elements[9]+=dy*2/height;
  camera.projectionMatrixInverse.copy(p).invert();
}

// Reconstruction is centred on the unshifted pixel. The cell extent and
// the image formed by the lens both contribute. Work in linear radiance
// through the spatial filter. Previous frames must agree in projected
// position, depth and the local range of light before contributing.
export const integrationGLSL=/*glsl*/`
  uniform mat4 uPreviousClip;
  uniform sampler2D uFresh;
  uniform sampler2D uPrevious;
  uniform float uMemory;
  uniform vec2 uPhase;
  uniform float uSpread;
  uniform float uFringe;
  uniform vec2 uPitch;
  uniform float uCovered;

  // Moment-matched cubic weights on the finer scene lattice. When
  // variance is 1/3 this is a cubic B-spline. The correction spreads
  // light about the same centre, reducing it for pixel area already
  // covered by multisampling. Four taps suffice up to variance 1.
  void opticalKernel(vec3 t,float variance,out vec3 k[4]){
    vec3 f=t,g=1.-f;
    // Keep the sum, centre and width even if the unconstrained cubic
    // would give a negative outer weight near a fractional cell boundary.
    float area=clamp(variance,.125,.95);
    vec3 outer=.5*max(vec3(0.),area-f*g);
    k[3]=clamp(f*(f*f/6.+.5*(area-1./3.)),vec3(0.),outer);
    k[0]=outer-k[3];
    k[1]=g-2.*k[0]+k[3];
    k[2]=f-2.*k[3]+k[0];
  }

  // A moving film gate rarely reprojects onto the centre of a texel.
  // Repeated bilinear reads diffuse texture detail over time. Catmull-Rom
  // interpolation factors the two positive weights into one hardware read.
  vec4 previousAt(vec2 uv){
    vec2 t=uv*uSize-.5, f=fract(t), g=1.-f, base=floor(t)+.5;
    vec2 a=-.5*f*g*g, c=-.5*g*f*f;
    vec2 b=1.-a-c;
    vec2 p0=(base-1.)/uSize,p2=(base+2.)/uSize;
    vec2 p1=(base+(f+a-2.*c)/b)/uSize;
    vec4 inside=textureLod(uPrevious,p1,0.);
    vec3 rgb=inside.rgb*b.x*b.y
        +textureLod(uPrevious,vec2(p1.x,p0.y),0.).rgb*b.x*a.y
        +textureLod(uPrevious,vec2(p1.x,p2.y),0.).rgb*b.x*c.y
        +textureLod(uPrevious,vec2(p0.x,p1.y),0.).rgb*a.x*b.y
        +textureLod(uPrevious,vec2(p2.x,p1.y),0.).rgb*c.x*b.y;
    rgb/=1.-(a.x+c.x)*(a.y+c.y);
    // The depth sample must never ring past an occluder.
    return vec4(max(vec3(0.),rgb),inside.a);
  }
  void main(){
    vec2 p=vT-.5;
    vec2 scale=uSize/max(uSize.x,uSize.y);
    vec2 image=2.*p*scale;
    float height2=dot(image,image);
    vec2 lateral=image*height2*uFringe;
    // A small wavelength difference in lateral magnification changes
    // direction across the optical centre. The shared green ray is axial.
    vec3 dispersal=vec3(-.91,0.,1.);
    vec3 x=vec3(uPhase.x)-lateral.x*dispersal;
    vec3 y=vec3(uPhase.y)-lateral.y*dispersal;
    float sigma=uSpread+.052*height2;
    vec3 sum=vec3(0.),lo=vec3(1e8),hi=vec3(0.);
    vec3 mu=vec3(0.),sq=vec3(0.);
    float z=0.,minZ=1e7,maxZ=0.;
    float neighbourhood;
    if(uPitch.x>1.){
      // Sample locations use scene pixels. The filtered image, history
      // and all motion tests stay in final display pixels.
      vec2 t=(vT*uSize-uPhase)*uPitch-.5;
      vec2 entry=floor(t);
      vec2 f=t-entry;
      vec3 wx[4],wy[4];
      vec2 width=sigma*uPitch;
      opticalKernel(f.x+lateral.x*dispersal*uPitch.x,width.x*width.x-uCovered,wx);
      opticalKernel(f.y+lateral.y*dispersal*uPitch.y,width.y*width.y-uCovered,wy);
      vec2 origin=entry-.5;
      vec2 unitDist=1./(uPitch*uSize);
      ivec2 front=ivec2(f+.5)+1;
      for(int j=0;j<4;j++)for(int i=0;i<4;i++){
        vec4 s=textureLod(uFresh,(origin+vec2(i,j))*unitDist,0.);
        vec3 c=max(vec3(0.),s.rgb),w=wx[i]*wy[j];
        if(i==front.x&&j==front.y)z=s.a;
        minZ=min(minZ,s.a);maxZ=max(maxZ,s.a);
        sum+=c*w;
        vec3 root=sqrt(c);
        mu+=root;
        sq+=c;
        lo=min(lo,root);
        hi=max(hi,root);
      }
      neighbourhood=16.;
    }else{
      // A narrow sampled Gaussian walks across the film when its nearest
      // sample changes. Solve the three lens weights for each axis directly.
      // Their sum is one and their centroid cancels the aperture offset.
      // The second moment is sigma² plus offset², subject to the smallest
      // width attainable using only positive weights on this lattice.
      float variance=sigma*sigma;
      vec3 wx[3],wy[3];
      vec3 sx=max(abs(x),x*x+variance);
      vec3 sy=max(abs(y),y*y+variance);
      wx[0]=.5*(sx+x);wx[1]=1.-sx;wx[2]=.5*(sx-x);
      wy[0]=.5*(sy+y);wy[1]=1.-sy;wy[2]=.5*(sy-y);
      for(int j=0;j<3;j++)for(int i=0;i<3;i++){
        vec4 s=textureLod(uFresh,vT+vec2(i-1,j-1)/uSize,0.);
        vec3 c=max(vec3(0.),s.rgb),w=wx[i]*wy[j];
        if(i==1&&j==1)z=s.a;
        minZ=min(minZ,s.a);maxZ=max(maxZ,s.a);
        sum+=c*w;
        vec3 root=sqrt(c);
        mu+=root;
        sq+=c;
        lo=min(lo,root);
        hi=max(hi,root);
      }
      neighbourhood=9.;
    }
    vec3 current=sum;
    gl_FragColor=vec4(current,z);
    if(uMemory<=0.)return;

    vec3 point=viewRay(vT-uPhase/uSize)*z;
    vec4 previous=uPreviousClip*vec4(point,1.);
    if(previous.w<=0.)return;
    vec2 back=.5+.5*(previous.xy/previous.w);
    if(any(greaterThan(abs(back-.5),.5-.5/uSize)))return;
    vec4 kept=previousAt(back);
    vec2 speed=(vT-back)*uSize;
    float travel=length(speed);
    float difference=abs(kept.w-previous.w)/max(.015,previous.w);
    // Purely rotating the camera moves both sides of an edge by the
    // same amount. Only parallax reveals new background there. The last
    // column maps the centre of the current eye into the prior clip plane.
    // Project both ends of the local depth interval using the same ray.
    vec2 across=uPreviousClip[3].xy-(2.*back-1.)*uPreviousClip[3].w;
    float wz=(previous.w-uPreviousClip[3].w)/max(z,.001);
    vec2 limits=max(vec2(.001),vec2(minZ,maxZ)*wz+uPreviousClip[3].w);
    float baseline=.5*length(across*uSize);
    float split=baseline*(maxZ-minZ)*previous.w/(max(.001,z)*limits.x*limits.y);
    float boundary=smoothstep(.012,.076,(maxZ-minZ)/max(z,.025));
    float mismatch=smoothstep(.006,.038,difference);
    float uncovered=smoothstep(.04,1.21,split+.084*travel);
    // Project the saved depth on this pixel's ray. A large relative
    // depth error at a distant wire can mean less than 1/100 of a pixel
    // on the film. Retain overlapping rays there, with a separate depth
    // guard for disocclusions and for objects moving independently.
    float slip=baseline*abs(kept.w-previous.w)/
               max(.00001,abs(previous.w-uPreviousClip[3].w)*kept.w);
    float evidence=max(smoothstep(.01,.27,slip),smoothstep(.012,.12,difference));
    float reject=mismatch*(1.-boundary*(1.-uncovered))*evidence;
    vec3 mean=mu/neighbourhood;
    vec3 sd=sqrt(max(vec3(0.),sq/neighbourhood-mean*mean));
    vec3 center=sqrt(current);
    vec3 radius=(1.62-.42*smoothstep(.4,6.,travel))*sd+.0025;
    lo=min(center,max(lo,mean-radius));
    hi=max(center,min(hi,mean+radius));
    vec3 old=sqrt(max(kept.rgb,vec3(0.)));
    // Intersect the line from the latest colour to history with this
    // neighbourhood. Scaling all three channels prevents coloured streaks.
    vec3 unit=(hi-lo)*.5+vec3(.0005);
    vec3 mid=(hi+lo)*.5;
    vec3 metric=abs(old-mid)/unit;
    float extent=max(metric.r,max(metric.g,metric.b));
    vec3 prior=mid+(old-mid)/max(1.,extent);
    float outlier=1.-smoothstep(1.14,3.8,extent);
    float weight=uMemory*(1.-reject)*(.22+.78*outlier)/(1.+.026*travel);
    // Fractional resampling loses the most texture contrast at a half
    // cell. Do less of it over repeated moving exposures. Parallax
    // across a silhouette also shortens the useful exposure of a ray.
    vec2 f=fract(speed),loss=f*(1.-f);
    // During a pure rotation every depth still follows the same
    // angular motion. Preserve exposure until the local motion departs
    // appreciably from the ray at infinity.
    float displacement=baseline/max(.015,previous.w);
    float moving=smoothstep(.2,5.8,travel)*smoothstep(.003,.024,displacement);
    float shear=smoothstep(.03,2.,split)*smoothstep(1.,4.7,travel);
    weight/=1.+6.4*moving*dot(loss,loss)+shear;
    // A moving specular feature can cross a whole pixel in a single
    // exposure, even with both eye and receiving surface at rest.
    float before=dot(old,vec3(.2126,.7152,.0722));
    float after=dot(center,vec3(.2126,.7152,.0722));
    float bright=max(before,after);
    float jump=(before-after)/max(.125,bright);
    weight/=1.+3.*smoothstep(1.5,3.5,bright)*jump*jump;
    gl_FragColor=vec4(mix(current,prior*prior,weight),z);
  }
`;

export function integration({renderer,screenPass,hdrTarget,camera,uniforms}){
  const storage=[0,1].map(i=>{
    const t=hdrTarget(renderer,1,1,0,false);
    t.texture.name='Lens • '+(i?'even':'odd')+' exposure';
    return t;
  });
  const phase=new Vector2(),previous=new Matrix4(),projection=new Matrix4();
  const transform=new Matrix4();
  const v={...uniforms,uPitch:{value:new Vector2()},uSize:{value:new Vector2()},
           uCovered:{value:0},uPreviousClip:{value:transform},uMemory:{value:0},uFresh:{value:null},
           uPrevious:{value:null},uPhase:{value:phase},uSpread:{value:.476},uFringe:{value:.085}};
  const combine=screenPass(v,rays+integrationGLSL);
  const output={uUseFilm:{value:false},uResolved:{value:storage[1].texture}};
  Object.assign(uniforms,output);
  let age=0,slot=0,memory=0,open=false;
  const capable=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
  function reset(){age=0;phase.set(0,0);output.uUseFilm.value=false}
  function resize(width,height){
    if(storage[0].width===width&&storage[0].height===height)return;
    for(const t of storage)t.setSize(width,height);
    reset();
  }
  function expose(target,tier,dt,cut,focus,gate=target){
    const enable=capable&&api.enabled&&!focus;
    if(!enable){
      reset();if(!api.enabled)resize(1,1);
      return false;
    }
    const {width,height}=gate;
    v.uPitch.value.set(target.width/width,target.height/height);
    v.uSize.value.set(width,height);
    resize(width,height);
    if(cut||dt<=0||dt>.14)reset();
    // Match the actual raster footprint, including tiers that fell
    // back to a single sample. Each profile uses the same optical path.
    const pair=target.samples===2;
    const quad=target.samples>=4;
    const dense=target.width!==width;
    // Axis variances for ±1, ±3 eighths and ±1 quarter, observed
    // with the slanted-edge aperture chart. WebGL can place samples
    // differently. This is a reconstruction estimate.
    v.uCovered.value=quad?.078125:pair?.0625:0;
    v.uSpread.value=dense?api.dense:quad?api.spread:pair?api.paired:api.compact;
    v.uFringe.value=api.fringe*Math.min(1.7,Math.max(width,height)/1920);
    projection.copy(camera.projectionMatrix);
    if(age)phase.fromArray(phases[(age-1)%phases.length]).multiplyScalar(dense?api.fine:quad?api.quad:pair?api.stagger:1).divide(v.uPitch.value);
    offsetFrustum(camera,phase.x,phase.y,width,height);
    const exposure=integrationInterval(dt,tier<2);
    memory=Math.min(age/(age+1),Math.exp(-exposure*api.decay));
    open=true;
    return true;
  }
  function close(){
    if(!open)return;
    // Three may enable reversed depth on the first real draw. Undo only
    // the shift we own and retain the clipping convention it established.
    const active=camera.projectionMatrix;
    active.elements[8]=projection.elements[8];
    active.elements[9]=projection.elements[9];
    projection.copy(active);
    camera.projectionMatrixInverse.copy(active).invert();
    open=false;
  }
  function develop(source){
    close();
    transform.multiplyMatrices(previous,camera.matrixWorld);
    previous.multiplyMatrices(projection,camera.matrixWorldInverse);
    v.uFresh.value=source;
    v.uMemory.value=memory;
    v.uPrevious.value=storage[slot].texture;
    slot=1-slot;
    combine.draw(renderer,storage[slot]);
    age++;
    output.uResolved.value=storage[slot].texture;
    output.uUseFilm.value=true;
  }
  function dispose(){close();combine.mat.dispose();for(const t of storage)t.dispose()}
  const api={expose,develop,close,reset,dispose,phase,get age(){return age},storage,
     enabled:true,dense:.458,fine:.75,stagger:.57,quad:.9,paired:.414,spread:.391,compact:.49,fringe:.052,decay:14.1};
  return api;
}
