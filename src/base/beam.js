import {HOME,SUN_RADIUS} from './space.js';

// The exposed image and the reflected one share the directed component
// of the collectors. The remaining illumination is unresolved relay light.
export const chiefFraction=.33;
export const limb=.46;
export const solarRadiance=chiefFraction/(Math.PI*SUN_RADIUS**2*(1-limb/3));
// Second moment of either image coordinate divided by the squared radius.
// In slope space a 1D Gaussian with exponent -x²/a² has variance a²/2.
// Normalisation of V+L halves the incident displacements in-plane.
export const slopeFactor=(15-7*limb)/(40*(3-limb));

export const beamGLSL=/*glsl*/`
const float chiefFraction=${chiefFraction.toFixed(7)};
const float limbLoss=${limb.toFixed(7)};
const float emission=${solarRadiance.toFixed(9)};
const float slopeBlur=${slopeFactor.toFixed(10)};
const float referenceAngle=${SUN_RADIUS.toFixed(8)};
float headRadius(vec3 head){
  return referenceAngle*length(head-vec3(0.,${(HOME+1.6).toFixed(2)},0.));
}`;
