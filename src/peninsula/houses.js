// Diffuse transfer for the exposed faces of housing blocks. The sun, glass,
// view-dependent reflections and district air remain the live civic shader.
import {DataTexture,InstancedBufferAttribute,LinearFilter,RGFormat,RGBAFormat} from 'three';
import {unpack} from '../base/unpack.js';
import {chartLayout,residentialParts} from './boxes.js';

const varying=/*glsl*/`
  centroid varying vec2 vHouseUV;
  flat varying vec4 vHouseRect;
`;
const vertex=/*glsl*/`
  attribute vec4 houseChart;
  ${varying}
  void houseAddress(){
    ivec2 e=ivec2(houseChart.zw);
    int order=e.y>>7;
    int i=order%3,j=order/3,k=3-i-j;
    vec3 p=vec3(position[i],position[j],position[k])+.5;
    vec3 n=vec3(normal[i],normal[j],normal[k]);
    float a=float(e.x&127),b=float(e.x>>7),c=float(e.y&127);
    vec2 start=houseChart.xy,size,loc;
    if(abs(n.x)>.5){
      loc=p.yz;size=vec2(b,c);if(n.x>.0)start.x+=b;
    }else if(abs(n.y)>.5){
      loc=p.xz;size=vec2(a,c);start.x+=2.*b;if(n.y>.0)start.x+=a;
    }else{
      loc=p.yx;size=vec2(b,a);start.y+=c;if(n.z>.0)start.x+=b;
    }
    vHouseUV=start+loc*(size-.5)+.25;
    vHouseRect=vec4(start+.5,start+size-.5);
  }
`;

// CylinderGeometry already carries the correct seam and two disc UV
// charts. The last body column repeats the first, with both coefficients
// tied together in the compressor. Caps have their own filtered bounds.
const roundVertex=/*glsl*/`
  attribute vec4 houseChart;
  ${varying}
  void houseAddress(){
    int packedChart=int(houseChart.w);
    vec2 start=houseChart.xy;
    float high=float(packedChart&127),cap=float((packedChart>>7)&127);
    vec2 size;
    if(dot(normal.xz,normal.xz)<.0001){
      size=vec2(cap);
      start+=vec2(normal.y>.0?cap:.0,high);
      vHouseUV=start+uv*(size-.5)+.25;
    }else{
      size=vec2(houseChart.z,high);
      vHouseUV=start+uv*(size-vec2(1.,.5))+vec2(.5,.25);
    }
    vHouseRect=vec4(start+.5,start+size-.5);
  }
`;

const decimal=n=>Number(n).toFixed(7);
const asVector=a=>'vec'+a.length+'('+a.map(decimal).join(',')+')';

function glsl(meta){
  const [sky,dawn,lamp,morning,noon,dusk]=meta.dye.map(asVector);
  const [a,b,c]=(meta.channels===4?meta.solar:meta.analytic).map(asVector);
  const incident=meta.channels===4?/*glsl*/`
    float f=sampled.w*2.-1.;
    float slope=f*abs(f)*${decimal(meta.slope)};
    vec4 field=${a}*(sampled.z*sampled.z*${decimal(meta.noon)})
              +${b}*max(.0,slope)+${c}*max(.0,-slope);
  `:/*glsl*/`
    float y=dot(n,groundUp(point));
    vec4 field=(${a}*max(y,.0)+${b}*max(-y,.0)+${c}*(1.-abs(y)))*min(1.,sky/.122);
  `;
  return /*glsl*/`
    ${varying}
    uniform sampler2D uHouseField;
    vec3 houseLight(vec3 point,vec3 n){
      vec2 uv=clamp(vHouseUV,vHouseRect.xy,vHouseRect.zw)/${asVector([meta.width,meta.height])};
      vec4 sampled=texture2D(uHouseField,uv);
      float sky=sampled.r*sampled.r*${decimal(meta.sky)};
      float glow=${decimal(meta.lamp)}*(exp2(12.*sampled.g)-1.);
      ${incident}
      vec4 beam=uBeamBlend*field;
      vec3 sun=beam.x*${dawn}+beam.y*${morning}+beam.z*${noon}+beam.w*${dusk};
      return sky*${sky}*uSkylight+sun*uFlux*uYardSun+glow*${lamp}*(.014+.986*uNight);
    }
  `;
}

function attach(mesh,stream,atlas,piece,tube){
  const material=mesh.material;
  const before=material.onBeforeCompile,key=material.customProgramCacheKey();
  if(!before.beforeCivic)throw Error('The civic lighting hook must run before the residential pass');
  mesh.geometry.setAttribute('houseChart',new InstancedBufferAttribute(stream,4,false));
  material.userData.houseTransfer=true;
  material.customProgramCacheKey=()=>key+'-housing2-'+atlas.format+(tube?'-round':'-flat');
  material.onBeforeCompile=function(shader,r){
    before.call(this,shader,r);
    shader.uniforms.uHouseField={value:atlas};
    const hook='receiveYard(place,wNor,ambientAt(place,wNor))';
    if(!shader.fragmentShader.includes(hook))throw Error('Missing residential light hook');
    shader.vertexShader=(tube?roundVertex:vertex)+shader.vertexShader.replace('void main() {','void main() {\n  houseAddress();');
    if(!shader.vertexShader.includes('houseAddress();'))throw Error('Missing residential vertex hook');
    shader.fragmentShader=shader.fragmentShader.replace('void main() {',piece+'\nvoid main() {')
      .replace(hook,'houseLight(place,wNor)');
  };
  material.onBeforeCompile.beforeCivic=before.beforeCivic;
  material.needsUpdate=true;
}

export function unpackHousing(raw,meta,charts){
  const {width,height,samples,levels,active,channels}=meta;
  const skip=Math.ceil(samples/8);
  if(raw.length!==skip+active*channels)throw Error('Incorrect residential stream length');
  const output=new Uint8Array(width*height*channels);
  const rgba=channels===4;
  const table=levels.map(limit=>Uint8Array.from({length:limit+1},(_,i)=>Math.round(i*255/limit)));
  const [r,g,b,a]=table;
  let sample=0,src=skip;
  function face(at,w,h){
    for(let j=0;j<h;j++,at+=width){
      for(let i=0;i<w;i++,sample++){
        const k=(at+i)*channels;
        if(raw[sample>>3]&(1<<(sample&7))){
          output[k]=r[raw[src]];output[k+1]=g[raw[src+active]];
          if(rgba){
            output[k+2]=b[raw[src+2*active]];output[k+3]=a[raw[src+3*active]];
          }
          src++;
        }else if(rgba)output[k+3]=128;
      }
    }
  }
  for(let i=0;i<charts.length;i+=4){
    const start=charts[i]+charts[i+1]*width;
    const x=charts[i+2]&127,y=charts[i+2]>>7,z=charts[i+3]&127;
    if(charts[i+3]&32768){
      const cap=(charts[i+3]>>7)&127;
      face(start,x,z);
      face(start+z*width,cap,cap);
      face(start+z*width+cap,cap,cap);
      continue;
    }
    for(let side=0;side<2;side++){
      face(start+side*y,y,z);face(start+2*y+side*x,x,z);
      face(start+z*width+side*y,y,x);
    }
  }
  if(sample!==samples||src!==skip+active)throw Error('Residential chart population mismatch');
  return output;
}

async function inflate(url){
  const response=await fetch(url);
  if(!response.ok)throw Error('Missing residential transfer data');
  return unpack(response);
}

// A changed housing layout can still use the larger district's light.
export async function loadHouses(depot,mode='sun'){
  const compact=!!depot.compact;
  const base='/peninsula/houses/'+(compact?'compact/':'full/')+mode;
  let meta=null,raw=null,atlas=null;
  const stats={attached:0};
  function fallback(message){
    raw=null;atlas?.dispose();atlas=null;
    stats.fallback=message;
    console.warn('Using district light on housing. '+message);
  }
  try{
    [meta,raw]=await Promise.all([
      fetch(base+'.json').then(r=>{if(!r.ok)throw Error('Missing residential metadata.');return r.json()}),
      inflate(base+'.bin')
    ]);
    if(meta.format!==1||meta.channels!==(mode==='sun'?4:2)||meta.levels.length!==meta.channels||
      !meta.levels.every(n=>Number.isInteger(n)&&n>0&&n<256)||!Array.isArray(meta.refine)){
      throw Error('Unrecognized housing atlas.');
    }
  }catch(e){fallback(e.message)}
  function prepare(kit){
    if(!raw)return;
    const start=performance.now();
    const parts=residentialParts(kit);
    let layout,piece,placed,ready;
    try{
      layout=chartLayout(parts,compact,meta.refine);
      placed=performance.now();
      if(['width','height','count','signature','samples'].some(k=>layout[k]!==meta[k])){
        throw Error('Residential geometry changed. Rebuild the housing atlas.');
      }
      if(parts.some(({mesh})=>!mesh.material.onBeforeCompile.beforeCivic)){
        throw Error('Civic shading unavailable on one or more surfaces.');
      }
      const pixels=unpackHousing(raw,meta,layout.charts);raw=null;
      ready=performance.now();
      piece=glsl(meta);
      atlas=new DataTexture(pixels,meta.width,meta.height,meta.channels===4?RGBAFormat:RGFormat);
      atlas.minFilter=atlas.magFilter=LinearFilter;
      atlas.name='Cooperative houses • diffuse transfer';
      atlas.generateMipmaps=false;atlas.needsUpdate=true;
      depot.uploadPlate?.(atlas);
    }catch(e){fallback(e.message);return}
    // Do not touch material hooks or instance buffers until the complete
    // atlas, its geometry signature and all material hooks are verified.
    for(const {mesh,first,count,tube} of parts){
      attach(mesh,layout.charts.subarray(first*4,(first+count)*4),atlas,piece,tube);
      stats.attached+=count;
    }
    Object.assign(stats,{layout:placed-start,decode:ready-placed,upload:performance.now()-ready,
      texels:atlas.image.data.length,attributes:layout.charts.byteLength});
  }
  return {prepare,stats,meta,dispose(){raw=null;atlas?.dispose()}};
}
