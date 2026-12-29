import {BufferGeometry,InstancedMesh,InstancedBufferAttribute,MeshBasicMaterial,Vector2,Vector4} from 'three';

// From above, the training wires, timber and coping project into only
// a handful of pixels. Keep the original boxes for resolved
// surfaces, all shadow passes and transport. At a distance the illuminated
// faces contribute in proportion to the sensor area that they subtend.
const common=/*glsl*/`
  attribute float courseStock;
  uniform vec2 uCourseCell;
  uniform bool uCourseTimber;
`;
const edge=/*glsl*/`
  flat varying vec3 courseEdge;
  flat varying vec4 courseSection;
`;

const project=/*glsl*/`
  float width=-1.;
  mat4 beam=modelViewMatrix*instanceMatrix;
  if(courseStock>.5&&uCourseCell.y>0.){
    vec3 axis=beam[3].xyz;
    vec2 section=vec2(length(beam[1].xyz),length(beam[2].xyz));
    if(courseStock==3.){
      // Adopt the timber frame so both parts change representation together.
      axis+=.033*normalize(beam[1].xyz);
      section=vec2(.035,.065);
    }
    float radial=length(section);
    float pixels=radial*abs(projectionMatrix[1][1])*length(axis)
      /max(1.e-7,uCourseCell.y*axis.z*axis.z);
    if(axis.z< -6.0){
      vec4 mid=projectionMatrix*vec4(axis,1.),run=projectionMatrix*beam[0];
      float span=length((run.xy-mid.xy*(run.w/mid.w))/uCourseCell)/mid.w;
      // The final river pass needs an unambiguous foreground depth. At
      // shallow angles the continuation of the ray can reach open water,
      // so use the ordinary raster coverage there as well as up close.
      float incidence=-dot(normalize(axis),normalize(beam[1].xyz));
      float distant=courseStock==4.?smoothstep(3.,4.3,pixels):smoothstep(.83,1.76,pixels);
      width=smoothstep(.2,.3,incidence)*smoothstep(.85,2.1,span)*(1.-distant);
    }
  }
  const vec4 skipBeam=vec4(2.,2.,2.,1.);
  #ifndef COURSE_APERTURE
    // The lower steel bar is embedded in the wood. Do not let the
    // geometrically hidden face show through a fractional silhouette.
    if(width>0.&&(courseStock!=3.||uCourseTimber))gl_Position=skipBeam;
  #else
    courseSection=vec4(0.);
    courseEdge=vec3(0.);
    if(width<=0.||(courseStock==3.&&(!uCourseTimber||normal.y>.5)))gl_Position=skipBeam;
    else if(abs(normal.x)<.5){
      vec3 yAxis=beam[1].xyz,zAxis=beam[2].xyz;
      float sideY=sign(-dot(yAxis,beam[3].xyz));
      float sideZ=sign(-dot(zAxis,beam[3].xyz));
      vec4 nearCorner=projectionMatrix*(beam[3]+.5*(sideY*beam[1]+sideZ*beam[2]));
      vec4 farY=nearCorner-projectionMatrix*beam[1]*sideY;
      vec4 farZ=nearCorner-projectionMatrix*beam[2]*sideZ;
      vec4 along=projectionMatrix*beam[0];
      vec2 tangent=(along.xy-nearCorner.xy*(along.w/nearCorner.w))/uCourseCell;
      float extent=length(tangent);
      if(extent>.001){
        vec2 n=vec2(-tangent.y,tangent.x)/extent;
        vec2 origin=nearCorner.xy/nearCorner.w;
        float top=dot(n,(farZ.xy/farZ.w-origin)/uCourseCell);
        float side=dot(n,(farY.xy/farY.w-origin)/uCourseCell);
        bool lid=abs(normal.y)>.5;
        if((lid?normal.y*sideY:normal.z*sideZ)<.5)gl_Position=skipBeam;
        else{
          n*=side<=0.?1.:-1.;
          courseEdge=vec3(n,dot(n,(origin+1.)/uCourseCell));
          courseSection=vec4(abs(top),abs(side),max(.001,width)*sideY,lid?courseStock:-courseStock);
          // Expand only the raster footprint for all hardware sample
          // locations. The shading point, UV, normal and caster remain
          // on the true material. The end planes keep the actual length.
          float direction=lid?-2.*position.z*sideZ:2.*position.y*sideY;
          float dilation=width*(abs(n.x)+abs(n.y)+.01);
          gl_Position.xy+=gl_Position.w*uCourseCell*n*(direction*dilation);
        }
      }
    }
  #endif
`;

// Integral of a half-plane across a unit square. The marginal along its
// normal is a trapezoid, including the limiting axis-aligned rectangle.
const integral=/*glsl*/`
  float insideCourse(float x,float a,float b){
    float cap=max(0.,.5*(a+b)-abs(x));
    float low=abs(x)<=.5*(a-b)?.5-abs(x)/a:.5*cap*cap/(a*max(b,1.e-7));
    return x<0.?low:1.-low;
  }
  float stockArea(){
    if(courseSection.w==0.)return 1.;
    vec2 kernel=abs(courseEdge.xy);
    float a=max(kernel.x,kernel.y),b=min(kernel.x,kernel.y);
    float q=dot(gl_FragCoord.xy,courseEdge.xy)-courseEdge.z;
    float centre=insideCourse(q,a,b);
    float t=courseSection.x,s=courseSection.y;
    float top=centre-insideCourse(q-t,a,b);
    float side=insideCourse(q+s,a,b)-centre;
    float later=0.;
    // The 65 × 35 timber sits 6.5 mm down into the 52 × 44 steel.
    // Subtract the overhang from the visible paint and reserve the
    // subsequent timber footprint. All dimensions here are millimetres.
    if(abs(courseSection.w)==3.){
      float lip=t*(6.5/52.)+s*(6.5/44.);
      float stem=insideCourse(q+lip,a,b);
      side=max(0.,insideCourse(q+s,a,b)-stem);
      float cover=35./44.*s+65./52.*t;
      later=stem-insideCourse(q+lip-cover,a,b);
    }
    // Indexed boxes draw Y before Z, and steel draws before timber.
    // The disjoint faces contribute their area times their own PBR light.
    float total=1.-later;
    float lidMask=1.,sideMask=1.,sharedMask=1.;
    if(abs(courseSection.z)<1.){
      // During the hand-off the rasterizer still supplies some edge
      // coverage. Condition opacity on the enlarged support it owns so
      // resolving detail returns smoothly as the aperture contracts.
      float d=abs(courseSection.z)*(a+b+.01);
      float hi=insideCourse(q+d,a,b),lo=insideCourse(q-d,a,b);
      lidMask=hi-insideCourse(q-t-d,a,b);
      sideMask=insideCourse(q+s+d,a,b)-lo;
      sharedMask=hi-lo;
    }
    float sideAlpha=clamp(side/max(total*sideMask,.00001),0.,1.);
    if(courseSection.w<0.)return sideAlpha;
    return clamp(top/max(total*(lidMask-sharedMask*sideAlpha),.00001),0.,1.);
  }
`;

function markSource(mesh,flags,cell,timber){
  mesh.geometry.setAttribute('courseStock',new InstancedBufferAttribute(flags,1));
  const mat=mesh.material;
  const prior=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-course-surface';
  mat.onBeforeCompile=function(program,renderer){
    prior.call(this,program,renderer);
    program.uniforms.uCourseCell=cell;
    program.uniforms.uCourseTimber=timber;
    program.vertexShader=common+program.vertexShader
      .replace('#include <project_vertex>','#include <project_vertex>\n'+project);
  };
  mat.onBeforeCompile.beforeCivic=prior.beforeCivic;
}

function aperture(mesh,ids){
  const geometry=new BufferGeometry(),source=mesh.geometry;
  geometry.setIndex(source.index);
  const subset=attr=>{
    const n=attr.itemSize,data=new attr.array.constructor(ids.length*n);
    for(let j=0;j<ids.length;j++)data.set(attr.array.subarray(ids[j]*n,ids[j]*n+n),j*n);
    return new InstancedBufferAttribute(data,n,attr.normalized);
  };
  for(const [name,attr] of Object.entries(source.attributes))
    geometry.setAttribute(name,attr.isInstancedBufferAttribute?subset(attr):attr);
  const base=mesh.material;
  const mat=base.clone();
  mat.transparent=true;
  mat.depthWrite=false;
  mat.customProgramCacheKey=()=>base.customProgramCacheKey()+'-aperture';
  mat.onBeforeCompile=function(program,renderer){
    base.onBeforeCompile.call(this,program,renderer);
    program.vertexShader='#define COURSE_APERTURE\n'+edge+program.vertexShader;
    program.fragmentShader=edge+integral+program.fragmentShader
      .replace('#include <opaque_fragment>','#include <opaque_fragment>\ngl_FragColor.a*=stockArea();');
  };
  const part=new InstancedMesh(geometry,mat,ids.length);
  part.name='Espalier · '+base.name;
  part.instanceColor=subset(mesh.instanceColor);
  part.instanceMatrix=subset(mesh.instanceMatrix);
  part.computeBoundingSphere();
  part.matrixAutoUpdate=false;
  part.receiveShadow=mesh.receiveShadow;
  part.renderOrder=-50;
  part.userData.peninsulaIgnore=true;
  return part;
}

// Restore the original sample depths only after blending the visible
// solid angles. Later glass, water, contact and optics read the actual
// box intersections. The colour footprints never enter this draw.
function closeDepth(parent,layers){
  const source=layers[0][1].geometry;
  const shape=new BufferGeometry();
  shape.setIndex(source.index);
  shape.setAttribute('position',source.getAttribute('position'));
  const material=new MeshBasicMaterial({transparent:true,colorWrite:false,depthWrite:true});
  const count=layers.reduce((n,[,m])=>n+m.count,0);
  const depth=new InstancedMesh(shape,material,count);
  depth.name='Espalier · exact depth';
  depth.matrixAutoUpdate=false;
  depth.renderOrder=-49;
  depth.userData.peninsulaIgnore=true;
  parent.add(depth);
  let last=-1;
  return ()=>{
    let mask=0;
    for(let j=0;j<layers.length;j++)if(layers[j][1].visible)mask|=1<<j;
    if(last===mask)return;
    last=mask;
    depth.visible=!!mask;
    let n=0;
    for(const [,part] of layers)if(part.visible){
      depth.instanceMatrix.array.set(part.instanceMatrix.array,n*16);
      n+=part.count;
    }
    depth.count=n;
    depth.instanceMatrix.needsUpdate=true;
    if(n)depth.computeBoundingSphere();
  };
}

// Address the exact fitted centre of each course member. A works batch
// can contain other, unrelated hardware made from the same stock.
export function projectedCourse(camera){
  const catalogue=new Map(),f=Math.fround;
  const cell={value:new Vector2()},view=new Vector4(),timber={value:false};
  function note(frame,y,z,kind,x=0){
    const p=frame.point(x,y,z);
    if(!catalogue.has(f(p.x)))catalogue.set(f(p.x),[]);
    catalogue.get(f(p.x)).push([f(p.y),f(p.z),kind]);
  }
  function viewport(renderer,scene,eye){
    const c=renderer.getCurrentViewport(view);
    if(eye===camera&&eye.position.y>1.8)cell.value.set(2/c.z,2/c.w);
    else cell.value.set(0,0);
  }
  function build(K){
    const layers=[];
    let cap;
    for(const {mesh,level} of K.parts){
      if(level!==1&&level!==2)continue;
      const matrix=mesh.instanceMatrix.array,ids=[],kinds=new Uint8Array(mesh.count);
      let count=0;
      for(let j=0,i=12;j<mesh.count;j++,i+=16){
        const line=catalogue.get(matrix[i]);
        if(!line)continue;
        const hit=line.find(([y,z])=>y===matrix[i+1]&&z===matrix[i+2]);
        if(!hit)continue;
        count++;
        kinds[j]=hit[2];
        ids.push(j);
        if(kinds[j]===2)cap=mesh;
      }
      if(!count)continue;
      markSource(mesh,kinds,cell,timber);
      mesh.onBeforeRender=viewport;
      if(!ids.length)continue;
      const part=aperture(mesh,ids);
      K.group.add(part);
      part.onBeforeRender=viewport;
      if(kinds[ids[0]]===3)part.renderOrder=-51;
      if(kinds[ids[0]]===4)part.renderOrder=-52;
      layers.push([mesh,part]);
    }
    catalogue.clear();
    const restore=closeDepth(K.group,layers);
    return ()=>{
      timber.value=cap.visible;
      for(const [base,layer] of layers)layer.visible=base.visible&&camera.position.y>1.8;
      restore();
    };
  }
  return {build,stay:(f,y)=>note(f,y,-.051,1),stone:(f,x,y)=>note(f,y,.002,4,x),bar(f,y){
    note(f,y+.033,0,2);note(f,y,0,3);
  }};
}
