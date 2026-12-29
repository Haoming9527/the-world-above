import * as T from 'three';

// Register a thin, close, translucent subject that has its own shader.
// A second draw borrows its vertex deformation and records camera distance
// in spare HDR alpha. The original transparency, depth and shadows survive.
export function transmissionDepth(subject){
  const base=subject.material;
  const material=new T.ShaderMaterial({
    name:'Lens | translucent subject distance',
    vertexShader:base.vertexShader,uniforms:base.uniforms,
    side:base.side,transparent:true,depthWrite:false,
    blending:T.CustomBlending,
    blendEquation:T.AddEquation,blendSrc:T.ZeroFactor,blendDst:T.OneFactor,
    blendEquationAlpha:T.AddEquation,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.ZeroFactor,
    fragmentShader:/* glsl */`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        // Within four metres, mixing even one unoccupied MSAA sample
        // (alpha one) into this value leaves a nonnegative result.
        gl_FragColor=vec4(0.,0.,0.,-.0625/gl_FragCoord.w);
      }
    `
  });
  material.forceSinglePass=true;
  const depth=new T.Mesh(subject.geometry,material);
  depth.name=material.name;
  depth.renderOrder=subject.renderOrder+1;
  depth.layers.mask=subject.layers.mask;
  subject.add(depth);
  return depth;
}
