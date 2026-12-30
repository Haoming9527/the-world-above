import {beamGLSL} from '../base/beam.js';

export const glintGLSL=/*glsl*/`
${beamGLSL}
float visibilityTerm(float a2,float c) {
  return (2.*c)/(c+sqrt(a2+(1.-a2)*c*c));
}

// The broad slopes are in the wave field. Unresolved facets follow a
// Gaussian slope distribution, integrated over the solar aperture.
float glitter(vec3 n,vec3 view,vec3 sun,float variance,float footprint) {
  float nl=dot(n,sun),nv=dot(n,view);
  if(nl<=0.||nv<=0.)return 0.;
  vec3 halfVector=normalize(view+sun);
  float nh=max(0.,dot(n,halfVector));
  float nh2=max(.0001,nh*nh);
  // Project the collector disc onto the two principal directions of
  // H = normalize(V+L). Cross-incidence variance expands as sec²(beta).
  // The unnormalised cross product removes a pole at normal incidence.
  float c=dot(view,halfVector);
  float c2=max(.00001,c*c);
  float v=dot(n,cross(halfVector,view));
  float a=variance+footprint;
  float b=variance+footprint/c2;
  vec3 sine=cross(n,halfVector);
  float e=min(0.,footprint*v*v/(c2*b)-dot(sine,sine))/(a*nh2);
  float density=exp(e)/(hPi*sqrt(a*b)*nh2*nh2);
  float visible=visibilityTerm(variance,nv)*visibilityTerm(variance,nl);
  return min(2200.,fresnelWater(dot(view,halfVector))*density*visible/(4.*nv));
}`;
