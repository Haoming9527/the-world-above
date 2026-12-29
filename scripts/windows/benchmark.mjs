// Served in memory by check-browser.mjs, with the same Three.js as the app.
// This is an isolated GPU workload. No ambient occlusion, shadow-map renders,
// motion, simulation or network transfer is hidden in the timing.
import * as T from 'three';
import {loadWindows, windowGLSL} from '/src/windows/index.js';

const vertexShader = /* glsl */`
varying vec3 vWorld;
void main(){
  vWorld = (modelMatrix*vec4(position,1.)).xyz;
  gl_Position = projectionMatrix*viewMatrix*vec4(vWorld,1.);
}`;

const fragmentShader = /* glsl */`
#include <common>
varying vec3 vWorld;
uniform vec2 uOpening, uUnit;
uniform float uNight, uSeed;
uniform bool uEnabled;
${windowGLSL}
void main(){
  vec3 sky = mix(vec3(.56,.70,.87),vec3(.019,.028,.052),uNight);
  vec3 beam = (1.-uNight)*vec3(8.7,7.74,6.4);
  vec3 solar = normalize(vec3(.32,.42,.9));
  vec2 spacing = uOpening+vec2(1.28,1.123);
  vec2 cell = floor(vWorld.xy/spacing+.5);
  vec2 q = (vWorld.xy-cell*spacing)/uOpening+.5;
  vec2 px = max(vec2(.000001),fwidth(vWorld.xy));
  vec2 inset = min(q,1.-q)*uOpening;
  vec3 eye = cameraPosition-vWorld;
  vec3 V = normalize(eye);
  vec3 c = vec3(.442,.413,.347)*(.394*sky+beam*solar.z*.31831);
  if (min(inset.x,inset.y)>=0.) {
    float key = uSeed>=0. ? uSeed : dwRand(uint(int(cell.x)+187*int(cell.y)+112333)).x;
    vec3 interior = .046*sky+uNight*.018;
    if (uEnabled) interior = behindWindow(q,uOpening,eye,sky,beam,solar,uNight,key,px,uUnit);
    vec3 reflection = mix(vec3(.175,.143,.086)*sky,sky*.941,smoothstep(-.31,.13,-V.y));
    c = mix(interior*.937,reflection,.04+.96*pow(1.-V.z,5.));
  } else if (min(inset.x,inset.y)>-.094) c *= vec3(.214,.188,.144);
  gl_FragColor = vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

async function measure(gl,timer,draw) {
  for(let i=0;i<5;i++) draw();
  gl.finish();
  const queries = [];
  for(let i=0;i<120;i++) {
    const query = gl.createQuery();
    gl.beginQuery(timer.TIME_ELAPSED_EXT,query);
    draw();
    gl.endQuery(timer.TIME_ELAPSED_EXT);
    queries.push(query);
  }
  gl.flush();
  const end = performance.now()+15000;
  while(!gl.getQueryParameter(queries.at(-1),gl.QUERY_RESULT_AVAILABLE)) {
    if(performance.now()>end) throw Error('Timer query timeout');
    await new Promise(resolve=>setTimeout(resolve,4));
  }
  if(gl.getParameter(timer.GPU_DISJOINT_EXT)) throw Error('GPU clock changed during timing');
  const times = queries.map(query=>{
    const result = gl.getQueryParameter(query,gl.QUERY_RESULT)*1e-6;
    gl.deleteQuery(query);
    return result;
  }).sort((a,b)=>a-b);
  return [times[60],times[114]];
}

const trials = [
  ['Balconies', [0,-3.87,19.4], 44, [4.21,2.848], [.027,0], 0],
  ['Night', [0,-3.87,19.4], 44, [4.21,2.848], [.027,0], 1],
  ['Desk', [0,0,1.38], 44, [2.56,2.12], [-1,0], 0, 115/16384],
  ['Ceramics', [.39,-.988,2.56], 47, [3.058,3.31], [.933,5], 0, 310/16384],
  ['120 metres', [0,0,120], 59, [2.56,2.12], [-1,0], 1],
  ['850 metres', [0,0,850], 59, [2.56,2.12], [-1,0], 1]
];

export async function benchmark() {
  const renderer = new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
  const gl = renderer.getContext();
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if(!timer) return {gpu:'No disjoint timer query support',rows:[]};
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'WebGL2';
  renderer.toneMapping = T.AgXToneMapping;
  const rows = [];
  for(const compact of [false,true]) {
    const [width,height] = compact ? [412,892] : [1920,1080];
    renderer.setSize(width,height,false);
    const camera = new T.PerspectiveCamera(44,width/height,.01,1e5);
    const manager = new T.LoadingManager();
    const tables = await loadWindows({manager,loader:new T.TextureLoader(manager),compact});
    const uniforms = {
      ...tables, uSeed:{value:-1}, uEnabled:{value:true}, uNight:{value:0},
      uOpening:{value:new T.Vector2()}, uUnit:{value:new T.Vector2()}
    };
    const material = new T.ShaderMaterial({uniforms,vertexShader,fragmentShader});
    const mesh = new T.Mesh(new T.PlaneGeometry(1e4,1e4),material);
    for(const [name,xyz,fov,opening,unit,night,seed] of trials) {
      uniforms.uSeed.value = seed ?? -1;
      uniforms.uNight.value = night;
      uniforms.uOpening.value.fromArray(opening);
      uniforms.uUnit.value.fromArray(unit);
      renderer.toneMappingExposure = night ? 5.81 : .745;
      camera.position.fromArray(xyz);
      camera.lookAt(0,unit[1]===5 ? -.636 : 0,0);
      camera.fov=fov;
      camera.updateProjectionMatrix();
      const draw = ()=>renderer.render(mesh,camera);
      uniforms.uEnabled.value = false;
      const [baseline] = await measure(gl,timer,draw);
      uniforms.uEnabled.value = true;
      const [median,p95] = await measure(gl,timer,draw);
      rows.push({name,width,height,baseline,median,p95});
    }
    for(const u of Object.values(tables)) u.value.dispose();
    mesh.geometry.dispose();
    material.dispose();
  }
  renderer.dispose();
  return {gpu,rows};
}
