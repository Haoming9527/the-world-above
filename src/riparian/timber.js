// Exposed piles dry paler than green timber. Contact with saturated
// gravel and intermittent wakes supports a lower film of dark algae.
// The colour and normal map are the same oak used in the dwelling.
const tide=/* glsl */`
vec3 grain=diffuseColor.rgb;
vec3 worldP=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
float head=heightAt(worldP)+2.5;
float lum=dot(grain,vec3(.2126,.7152,.0722));
float fine=texture2D(map,vMapUv*vec2(5.28,1.72)+.651).r;
float rind=texture2D(map,vMapUv*vec2(1.57,.43)+.197).g;
float swash=head+.27*(fine-.5)+.41*(rind-.53)+.33*(grain.r-.12);
float damp=1.-smoothstep(.035,.218,swash);
float splash=1.-smoothstep(.211,.921,swash+.77*(fine-.66));
float moss=smoothstep(.32,.682,fine+.19*grain.r+.41*(rind-.5))*splash;
float frost=.44+.33*smoothstep(.14,.54,head);
vec3 ash=mix(grain,vec3(1.12,1.135,1.04)*lum,frost);
vec3 exposed=ash*max(.19,.748+1.49*(fine-.5)+.932*(rind-.5))*(1.-.27*splash);
diffuseColor.rgb=mix(exposed,vec3(.051,.087,.027)*(.42+fine*.81),moss);
diffuseColor.rgb*=mix(vec3(1.),vec3(.49,.544,.429),damp);
roughnessFactor=mix(roughnessFactor,.399,damp*.89);
`;
const endGrain=/* glsl */`
// Alternating earlywood and latewood at the transverse saw cuts. Only
// resolve a ring while the projected footprint is smaller than its pitch.
vec2 pith=vDisc.xy+.038*vec2(fine-.53,rind-.49);
// Longitudinal compression shifts the pith away from the centre.
float warp=.071*sin(13.8*vDisc.x+1.77*vDisc.y)+.083*cos(8.7*vDisc.y+3.9*vDisc.x);
float radius=length(vec2(1.058*pith.x,.931*pith.y))*(1.+warp);
float phase=radius*177.+2.173*fine+4.17*radius*sin(31.*radius)+.62*sin(15.3*pith.y+7.5*pith.x);
float nyquist=1.-smoothstep(1.38,3.15,fwidth(phase));
float ring=.5+.5*sin(phase);
float split=pith.x+.33*pith.y+.016*(rind-.48)+.0032*sin(34.*pith.y);
float shake=smoothstep(.151,.483,radius)*(1.-smoothstep(.001,.009,abs(split)));
shake*=.76-.204*sign(pith.y);
float core=1.-smoothstep(.16,.49,radius+.11*(rind-.5));
float face=abs(vDisc.z);
vec3 cut=mix(diffuseColor.rgb,vec3(.149,.133,.116),.36);
cut*=.923-.23*core+.132*(fine-.5)+nyquist*(.263*(ring-.5)-.79*shake);
diffuseColor.rgb=mix(diffuseColor.rgb,cut,face);
`;

export function weather(material,round){
  const key=material.customProgramCacheKey();
  const before=material.onBeforeCompile;
  material.customProgramCacheKey=()=>key+'-saturated-oak';
  material.onBeforeCompile=function(shader,r){
    before.call(this,shader,r);
    let wet=tide;
    if(round){
      const varying='varying vec3 vDisc;\n';
      shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vDisc=vec3(position.xz+.054*sin(panelFinish.xy*16.),normal.y);
      `);
      shader.fragmentShader=varying+shader.fragmentShader;
      wet+=endGrain;
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',
      wet+'\n#include <metalnessmap_fragment>');
  };
  material.onBeforeCompile.beforeCivic=before.beforeCivic;
  material.needsUpdate=true;
}

