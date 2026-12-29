import * as T from 'three';

const base=T.ShaderChunk.shadowmap_pars_fragment;
export function softenShadows(tier){
  // A fixed, concentric distribution, hardware comparison bilinear filtering
  // at each tap. The primary aperture subtends about half a degree at home.
  const rings=tier===3?[1,7,13,19]:tier===2?[1,7,13]:tier===1?[1,8]:[1,4];
  let body='shadow=0.;\n';
  let samples=0;
  rings.forEach((n,i)=>{
    for(let j=0;j<n;j++){
      const a=Math.PI*2*j/n+1.47*i;
      const r=(i+.02)/(rings.length-.7);
      const dx=(r*Math.cos(a)).toFixed(7),dy=(r*Math.sin(a)).toFixed(7);
      body+='shadow+=texture(shadowMap,vec3(shadowCoord.xy+vec2('+dx+','+dy+')*radius,shadowCoord.z));\n';samples++;
    }
  });
  body+='shadow*='+(1/samples).toFixed(10)+';\n';
  const start=base.indexOf('float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;');
  const end=base.indexOf(') * 0.2;',start);
  if(start>=0&&end>=0)T.ShaderChunk.shadowmap_pars_fragment=base.slice(0,start)+body+base.slice(end+8);
}
