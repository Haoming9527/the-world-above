// Longer free waves ride on the measured current. Each period follows
// finite-depth dispersion with the 3 m operating depth. The current
// component here is a reach average and independent of the wake field.
export const freeModes=[
  // wavelength m, orientation east of axial degrees, amplitude m, phase
  [7.21,58.4,.017,1.86],
  [5.30,-41.6,.014,-.57],
  [4.58,23.5,.012,4.83],
  [3.78,-76.0,.009,3.27]
].map(([length,deg,height,phase])=>{
  const k=2*Math.PI/length,theta=Math.PI*deg/180;
  const x=k*Math.sin(theta),z=k*Math.cos(theta);
  const omega=Math.sqrt(9.80665*k*Math.tanh(3*k))+.43*z;
  return {x,z,k,omega,phase,height};
});
// Preserve the former mean-square slope, prior to wind modulation,
// advection, interpolation and bank masking. Take long-wave energy out
// of the short-wave field. Slope and height transform together.
const target=(.46**2+1.13**2+.73**2+.46**2)*.04**2;
const released=freeModes.reduce((s,m)=>s+.5*(m.k*m.height)**2,0);
const train=Math.sqrt((target-released)/.04**2-1.075**2-.467**2-.42**2);
export const scales=[train,1.075,.467,.42];
export const heights=scales.map((a,i)=>a*[43.8,14,3.91,.92][i]/14);
const column=key=>'vec4('+freeModes.map(m=>m[key].toFixed(10)).join(',')+')';
export const fetchGLSL=/*glsl*/`
  vec4 longWaves(vec2 p,float width,float bank,float wind){
    const vec4 x=${column('x')},z=${column('z')},k=${column('k')};
    const vec4 h=${column('height')},w=${column('omega')},p0=${column('phase')};
    vec4 phase=p.x*x+p.y*z-uTime*w+p0;
    vec4 power=h*wind*smoothstep(1.1,14.,bank);
    vec4 attenuation=exp(-.065*k*k*width*width);
    vec4 margin=power*attenuation;
    vec4 slope=-sin(phase)*margin;
    float rms2=.5*dot(k*k,power*power-margin*margin);
    return vec4(dot(slope,x),dot(slope,z),dot(margin,cos(phase)),rms2);
  }`;
