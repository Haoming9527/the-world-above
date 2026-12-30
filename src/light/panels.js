import {Matrix3,Vector4} from 'three';

// Eight measured RGB responses at each point share twelve non-negative
// transfer coefficients. Interpolate the incident spectra once per update.
// The curtain motion blends between the two physically adjacent states.
export function panelLight(meta,values,map){
  const table=meta.linen;
  if(!table)return null;
  const {start,spectra}=table;
  const n=meta.vertexCount+meta.anchors.count;
  if(start+6*n!==values.length||start!==meta.anchors.start+12*meta.anchors.count||
     !map||![meta.width,2*meta.width].includes(map.image.width)||
     map.image.width*meta.height!==2*map.image.height*meta.width||
     spectra.length!==12||spectra.some(row=>row.length!==24||row.some(v=>!Number.isFinite(v)||v<0)))
    throw Error('Incomplete curtain response');
  const stream=values.subarray(start);
  const matrices=Array.from({length:4},()=>new Matrix3());
  const uniforms={panelA:{value:matrices[0]},panelB:{value:matrices[1]},
    panelC:{value:matrices[2]},panelD:{value:matrices[3]},panelMap:{value:map}};
  const weights=new Float64Array(8);
  const oldSun=new Vector4();
  let lastFold=-1;
  function update(sun,g){
    if(g===lastFold&&oldSun.equals(sun))return;
    lastFold=g;
    oldSun.copy(sun);
    const a=Math.max(0,1-2*g),b=1-Math.abs(2*g-1),c=Math.max(0,2*g-1);
    weights[0]=a*sun.x;weights[1]=a*sun.y;
    weights[2]=b*sun.x;weights[3]=b*sun.y;
    weights[4]=c*sun.x;weights[5]=c*sun.y;
    weights[6]=sun.z;weights[7]=sun.w;
    // The moving fittings still use the original room grid. Undo the
    // nonspecific gain on that incident basis for the explicit solve.
    const normalization=1/(.61+.22*g);
    for(let i=0;i<12;i++){
      const m=matrices[Math.floor(i/3)].elements;
      const row=spectra[i];
      for(let c=0;c<3;c++){
        let sum=0;
        for(let k=0;k<8;k++)sum+=weights[k]*row[k*3+c];
        m[3*(i%3)+c]=sum*normalization;
      }
    }
  }
  return {uniforms,stream,update};
}

export const panelGLSL=/*glsl*/`
#ifdef PANEL_LIGHT
uniform mat3 panelA,panelB,panelC,panelD;
vec3 integratePanels(vec3 sky,vec3 a,vec3 lamp,vec3 b,vec3 c,vec3 d){
  sky*=sky;
  lamp*=lamp*.4;
  vec3 bounce=panelA*(a*a)+panelB*(b*b)+panelC*(c*c)+panelD*(d*d);
  return sky*skyEnergy+bounce*directEnergy*bounceGain+lamp*lampGain;
}
#endif
`;
