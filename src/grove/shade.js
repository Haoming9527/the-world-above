import * as T from 'three'
import {motion,coverage} from './material.js'

// The block maps encode metric distance in RGB. The default opaque caster
// would turn every shoot into a solid rectangle, so use matching cutouts.
export function streetDepth(maps,uniforms){
  return new T.ShaderMaterial({
    name:'Grove • street depth',side:T.DoubleSide,
    uniforms:{uTime:uniforms.uTime,sprigs:{value:maps.sprigs}},
    vertexShader:/*glsl*/`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      ${motion}
      varying vec3 vP;
      varying vec3 vMask;
      void main(){
        vMask=vec3(uv,mod(floor(twig.z*255.+.5),8.));
        vec4 wp=modelMatrix*instanceMatrix*vec4(swayGrove(position),1.);
        vP=wp.xyz;
        gl_Position=projectionMatrix*viewMatrix*wp;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader:/*glsl*/`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D sprigs;
      varying vec3 vP;
      varying vec3 vMask;
      ${coverage}
      void main(){
        #include <logdepthbuf_fragment>
        float threshold=leafEdge(vMask.xy);
        if(vMask.z>3.5 && texture2D(sprigs,vMask.xy).a<threshold)discard;
        float d=floor(length(vP-cameraPosition)*640.);
        vec3 rgb=mod(floor(d*vec3(1./65536.,1./256.,1.)),vec3(256.));
        gl_FragColor=vec4(rgb/255.,1.);
      }
    `
  })
}

// Directional cutouts in the actual pair of receiver maps. Close trees
// already contribute a branch-level caster in the shared grove system.
export function crownDepth(grove){
  const m=new T.ShaderMaterial({
    name:'Woodland • solar silhouette',
    side:T.DoubleSide,
    uniforms:{
      canopy:{value:grove.canopy},
      uVisitor:{value:new T.Vector3()},
      uShadowBand:{value:new T.Vector2(120,870)}
    },
    vertexShader:/*glsl*/`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      uniform vec3 uVisitor;
      uniform vec2 uShadowBand;
      varying vec2 vT;
      varying vec2 vB;
      varying vec4 vTop;
      varying vec2 vRoof;
      varying vec3 vP;
      vec2 crownUV(float col,float row,vec2 st){
        if(mod(col,6.)>=3.)st.x=1.-st.x;
        return (vec2(mod(col,3.),row)+vec2(st.x,1.-st.y))*vec2(.25,.125);
      }
      void main(){
        vec3 A=instanceMatrix[0].xyz,B=instanceMatrix[1].xyz,C=instanceMatrix[2].xyz;
        vec3 root=instanceMatrix[3].xyz;
        float d=distance(root+B*.53,uVisitor);
        if(d<uShadowBand.x||d>uShadowBand.y){
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        vec3 ray=normalize(cameraPosition-root-B*.53);
        vec3 east=normalize(A),up=normalize(B),north=normalize(C);
        vec2 v=vec2(dot(east,ray),dot(north,ray));
        vec2 bearing=length(v)>.0001?normalize(v):vec2(0.,1.);
        float elevation=smoothstep(.50,.841,dot(up,ray));
        vec2 st=position.xy;
        vec2 uvTop=.5+mat2(bearing.y,bearing.x,-bearing.x,bearing.y)*(st-.5);
        float lateral=length(vec2(length(A)*bearing.y,length(C)*bearing.x));
        vec3 horizontal=east*bearing.y-north*bearing.x;
        vec3 body=B*((st.y-.06)/.88)+horizontal*(st.x-.5)*1.4*lateral;
        vec3 roof=B*.55+A*((uvTop.x-.5)*1.4)-C*((uvTop.y-.5)*1.4);
        vP=root+mix(body,roof,elevation);
        float phase=atan(bearing.x,bearing.y)*3./PI;
        float first=floor(phase);
        float row=floor(instanceColor.y);
        vT=crownUV(first,row,st);
        vB=crownUV(first+1.,row,st);
        vec2 uv=vec2(uvTop.x,1.-uvTop.y);
        vTop=vec4((vec2(3.,row)+uv)*vec2(.25,.125),smoothstep(.32,.68,fract(phase)),elevation);
        vRoof=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader:/*glsl*/`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D canopy;
      varying vec2 vT;
      varying vec2 vB;
      varying vec4 vTop;
      varying vec2 vRoof;
      varying vec3 vP;
      void main(){
        #include <logdepthbuf_fragment>
        float a=texture2D(canopy,vT).a;
        float b=texture2D(canopy,vB).a;
        float top=texture2D(canopy,vTop.xy).a;
        if(any(greaterThan(abs(vRoof-.5),vec2(.485))))top=0.;
        float cover=mix(mix(a,b,vTop.z),top,vTop.w);
        if(cover<.38)discard;
        float d=floor(length(vP-cameraPosition)*640.);
        vec3 rgb=mod(floor(d*vec3(1./65536.,1./256.,1.)),vec3(256.));
        gl_FragColor=vec4(rgb/255.,1.);
      }
    `
  })
  return m
}

