import {
  Data3DTexture, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix3, RedFormat, RepeatWrapping,
  ShaderMaterial, UnsignedByteType, Vector2, Vector3, Vector4, WebGLRenderTarget,
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { gunzipSync } from 'three/addons/libs/fflate.module.js';
import { marchVertex, marchFragment } from './transport.js';

import { axialSpeed, columnOpacity, directVisibility, driftRate } from './shadow.js';

export { cloudShadowGLSL } from './shadow.js';
export { cloudGLSL } from './transport.js';

async function readField(name, w, h, d, maxHeight) {
  const r = await fetch('/clouds/'+name+'.bin');
  if (!r.ok) throw Error('Could not fetch cloud field '+name);
  let data;
  if (r.body && typeof DecompressionStream!=='undefined') {
    const stream = r.body.pipeThrough(new DecompressionStream('gzip'));
    data = new Uint8Array(await new Response(stream).arrayBuffer());
  } else {
    data = gunzipSync(new Uint8Array(await r.arrayBuffer()));
  }
  if (data.length !== w*h*d) throw Error('Unexpected cloud volume dimensions');
  // A conforming WebGL 2 device can cap 3D textures at 256 per side.
  // Halve the long axis of the polar field in that case.
  if (h>maxHeight) {
    const compact = new Uint8Array(data.length/2);
    for (let row=0,i=0;row<data.length;row+=2*w) {
      for (let x=row;x<row+w;x++) compact[i++]=(data[x]+data[x+w]+1)>>1;
    }
    h/=2;
    data=compact;
  }
  const field = new Data3DTexture(data,w,h,d);
  field.name = name;
  field.format = RedFormat;
  field.minFilter = field.magFilter = LinearFilter;
  field.wrapS = field.wrapT = RepeatWrapping;
  if (name==='eddies') field.wrapR = RepeatWrapping;
  field.needsUpdate = true;
  return field;
}

const divisor = [5,3,2,1.5];
const stepSize = [14.5,12.5,7.75,4.8];

// Fixed divisors leave barely 80 sky samples across a small portrait view.
// Preserve a minimum ray budget there, bounded by the drawing buffer. The
// sample count can only decrease or hold as adaptive resolution falls.
const budget = [117504,166400,230400,409600];
export function cloudSampling(w,h,quality){
  const factor=Math.max(1,Math.min(divisor[quality],Math.sqrt(w*h/budget[quality])));
  return {width:Math.ceil(w/factor),height:Math.ceil(h/factor)};
}

export async function createClouds({renderer,uniforms}) {
  const gl=renderer.getContext();
  const maxHeight=gl.getParameter(gl.MAX_3D_TEXTURE_SIZE);
  const [banks,eddies] = await Promise.all([
    readField('banks',256,512,32,maxHeight), readField('eddies',96,96,96,maxHeight)
  ]);
  const cloudColumns=columnOpacity(banks);
  // The distant mist uses the coarse liquid-water map. Projected ground
  // shadows explicitly sample level zero and keep their original precision.
  cloudColumns.generateMipmaps=true;
  cloudColumns.minFilter=LinearMipmapLinearFilter;
  const hdr = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  const target = new WebGLRenderTarget(1,1,{type:hdr?HalfFloatType:UnsignedByteType,depthBuffer:false});
  target.texture.name='Cloud radiance';
  const u = {
    ...uniforms,
    uBanks:{value:banks}, uHumidity:{value:cloudColumns}, uEddies:{value:eddies}, uSceneDepth:{value:null},
    uWind:{value:new Matrix3()}, uAdvection:{value:new Vector3()}, uCloudEye:{value:new Vector3()},
    uLens:{value:new Vector4()}, uWorld:{value:new Matrix3()}, uPixel:{value:new Vector2()},
    uStep:{value:stepSize[1]}, uRange:{value:new Vector2()},
  };
  const material = new ShaderMaterial({
    name:'Cylindrical cloud transport',
    uniforms:u, vertexShader:marchVertex, fragmentShader:marchFragment,
    depthTest:false,depthWrite:false,toneMapped:false,
  });
  const pass = new FullScreenQuad(material);
  function render(camera,sceneTarget,quality=1) {
    const {width,height}=cloudSampling(sceneTarget.width,sceneTarget.height,quality);
    target.setSize(width,height);
    u.uPixel.value.set(1/width,1/height);
    u.uStep.value=stepSize[quality];
    u.uRange.value.set(camera.near,camera.far);
    u.uSceneDepth.value=sceneTarget.depthTexture;
    const p=camera.projectionMatrix.elements;
    u.uLens.value.set(1/p[0],1/p[5],p[8],p[9]);
    u.uWorld.value.setFromMatrix4(camera.matrixWorld);
    u.uCloudEye.value.setFromMatrixPosition(camera.matrixWorld);
    const time=u.uTime.value;
    const angle=-time*driftRate;
    const c=Math.cos(angle),s=Math.sin(angle);
    u.uWind.value.set(c,-s,0,s,c,0,0,0,1);
    u.uAdvection.value.set(0,0,-axialSpeed*time);
    const previous=renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    pass.render(renderer);
    renderer.setRenderTarget(previous);
    return target.texture;
  }
  function visibilityAt(position,aperture=u.uAperture.value,seconds=u.uTime.value) {
    return directVisibility(cloudColumns,position,aperture,seconds);
  }
  function dispose() {
    cloudColumns.dispose(); banks.dispose(); eddies.dispose(); material.dispose(); target.dispose(); pass.dispose();
  }
  return {render,dispose,visibilityAt,shadowUniforms:{cloudColumns:{value:cloudColumns}}};
}
