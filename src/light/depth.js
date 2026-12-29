import {DepthTexture,FloatType} from 'three';

// The relay can be almost overhead. With a near plane of 120 mm, at
// 2.56 km a 24-bit fixed-point buffer can represent surfaces metres apart
// with the same depth. Reversed Z needs floating point to preserve its
// relative precision. Conventional log-Z hardware uses its usual D24.
export function solarDepth(renderer,width,height){
  return renderer.capabilities.reversedDepthBuffer?
    new DepthTexture(width,height,FloatType):null;
}

