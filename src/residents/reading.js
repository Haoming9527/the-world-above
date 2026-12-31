import * as T from 'three';
import {project} from './shadows.js';

function patch(fn,u=1,v=1){
  const p=[],uv=[],ix=[];
  for(let y=0;y<=v;y++){
    for(let x=0;x<=u;x++){
      const [a,b,c,s,t]=fn(x/u,y/v);
      p.push(a,b,c);
      uv.push(s,t);
      if(x===u||y===v)continue;
      const i=(u+1)*y+x;
      ix.push(i,i+u+1,i+1,i+1,i+u+1,i+u+2);
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(ix);
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  return g;
}

function study(data,light){
  const {header:{sheet},albedo}=data;
  const [[u,v],[s,t]]=sheet;
  const g=patch((x,y)=>{
    // The sheet rests on the writing board. Most of its height comes
    // from a curl in the far corner, opposite the reader's right wrist.
    const curl=.0039*(1.-x)**6*(1-y)**5;
    const rib=.00031*Math.exp(-36.*Math.abs(.5-y));
    return [-.018+(.5-x)*.208,.76984+rib+curl,.641+(.5-y)*.278,
      u+x*(s-u),v+y*(t-v)];
  },12,18);
  const m=new T.MeshStandardMaterial({map:albedo,roughness:.91});
  m.onBeforeCompile=s=>{
    s.uniforms.uReader={value:light};
    s.vertexShader=`
      uniform vec3 uReader[20];
      varying vec3 vReading;
    `+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 cell=clamp(vec2(.5)-(position.xz-vec2(-.018,.641))/vec2(.208,.278),0.,1.)*vec2(3.,4.);
      vec2 origin=min(floor(cell),vec2(2.,3.));
      int i=int(origin.x+4.*origin.y);
      vec2 w=cell-origin;
      vReading=mix(mix(uReader[i],uReader[i+1],w.x),mix(uReader[i+4],uReader[i+5],w.x),w.y);
    `);
    s.fragmentShader='varying vec3 vReading;\n'+s.fragmentShader.replace('#include <aomap_fragment>',`
      // Fall back to the street probes until the desk has a light sample.
      // An unconditional override strips the civic samplers and can make
      // Firefox reject this draw with INVALID_OPERATION.
      if(any(greaterThan(vReading,vec3(0.))))reflectedLight.indirectDiffuse=material.diffuseColor*vReading;
      #include <aomap_fragment>
    `);
  };
  const mesh=new T.Mesh(g,m);
  mesh.name='The lower gauge • reading copy';
  mesh.receiveShadow=true;
  return mesh;
}

function shade(parcel){
  const g=patch((u,v)=>{
    if(parcel){
      // The parcel on the eastern desk is rotated against the chair.
      const t=.246-3.064;
      const x=(.5-u)*.271,z=(.5-v)*.345;
      return [.0965+x*Math.cos(t)+z*Math.sin(t),.8193,.6344-x*Math.sin(t)+z*Math.cos(t),u,v];
    }
    return [.168-u*.381,.7711,.814-.36*v,u,v];
  });
  const m=new T.ShaderMaterial({
    uniforms:{hand:{value:new Float32Array(6)}},defines:parcel?{}:{PAPER:1},
    transparent:true,depthWrite:false,blending:T.CustomBlending,
    blendSrc:T.ZeroFactor,blendDst:T.SrcColorFactor,
    vertexShader:/*glsl*/`
      varying vec2 local;
      varying vec2 at;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        local=position.xz;
        at=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader:/*glsl*/`
      uniform vec2 hand[3];
      varying vec2 local;
      varying vec2 at;
      #include <common>
      #include <logdepthbuf_pars_fragment>
      float imprint(vec2 a,vec2 b,float r){
        vec2 d=b-a;
        float t=clamp(dot(local-a,d)/max(.000001,dot(d,d)),.0,1.);
        vec2 q=(local-a-d*t)/r;
        return exp2(-dot(q,q));
      }
      void main(){
        #include <logdepthbuf_fragment>
        float h=.247*imprint(hand[0],hand[1],.039)+.34*imprint(hand[1],hand[2],.028);
        h+=.15*imprint(hand[0],hand[2],.062);
        #ifdef PAPER
          vec2 d=abs(local-vec2(-.018,.641))-vec2(.104,.139);
          float edge=max(d.x,d.y);
          float lift=smoothstep(.028,.09,local.x)*smoothstep(.68,.78,local.y);
          h+=.289*exp(-max(.0,edge)*mix(910.,298.,lift))*smoothstep(-.00052,.00025,edge);
        #endif
        vec2 end=min(at,1.-at);
        gl_FragColor=vec4(vec3(1.-h*smoothstep(.0,.09,min(end.x,end.y))),1.);
      }
    `
  });
  const mesh=new T.Mesh(g,m);
  mesh.renderOrder=-6;
  mesh.name='Quay Archive • hand contact';
  return mesh;
}

export function readingRoom(group,data,light){
  if(!data.header.sheet)return null;
  const sheet=study(data,light),west=shade(false),east=shade(true);
  const items=[sheet,west,east];
  for(const o of items){o.visible=false;o.matrixAutoUpdate=false;group.add(o)}
  function reset(){for(const m of items)m.visible=false}
  function place(mesh,matrix){
    mesh.visible=true;
    mesh.matrix.copy(matrix);
    mesh.matrixWorldNeedsUpdate=true;
  }
  function show(actor,look,model,pose){
    const parcel=actor.id===55;
    if(!parcel)place(sheet,actor.matrix);
    const shadow=parcel?east:west;
    const hand=shadow.material.uniforms.hand.value;
    const index=parcel?9:17;
    project(hand,0,pose,index,model.joints[index],0,0,0);
    project(hand,2,pose,index,model.printPoints[0],0,0,0);
    project(hand,4,pose,index,model.printPoints[1],0,0,0);
    for(let i=0;i<6;i+=2)hand[i]*=look.scale.x;
    place(shadow,actor.matrix);
  }
  return {reset,show,dispose(){for(const o of items){o.geometry.dispose();o.material.dispose()}}};
}
