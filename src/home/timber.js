import * as T from 'three';

// The quantised left and bottom edge are stable even after room batching.
// One 32-bit key describes the cut, oil uptake, transverse cup and bow.
export function staveLot(bounds){
  const x=Math.floor((bounds[0]+5)*1000+.5),z=Math.floor((bounds[2]+5)*1000+.5);
  let k=(Math.imul(x,40503)+Math.imul(z,91079))>>>0;
  k=Math.imul(k^(k>>>13),2654435761)>>>0;
  k=(k^(k>>>16))>>>0;
  return [0,8,16,24].map(i=>((k>>>i)&255)/127.5-1);
}

export function timberAlbedo(bounds,base){
  const [tone,oil]=staveLot(bounds);
  return base.map((v,i)=>v*(1+tone*[.081,.101,.128][i]-oil*[.04218,.06498,.08949][i]));
}

const boards=/*glsl*/`
  // Relative coordinates across one stave, with both edges at zero
  // height. Positive values of depth give a concave face. This shallow
  // relief changes the normal only, leaving the bearing plane intact.
  vec2 span=max(jointDistance.xy+jointDistance.zw,vec2(.001));
  vec2 q=(jointDistance.xy-jointDistance.zw)/span;
  float depth=.000118+.000229*vLot.z;
  float taperDepth=.000052*vLot.w;
  float rel=depth+taperDepth*q.y;
  vec2 slope=vec2(4.*rel*q.x/span.x,2.*taperDepth*(q.x*q.x-1.)/span.y);
  vec3 upright=mat3(viewMatrix)*vec3(0.,1.,0.);
  float face=smoothstep(.84,.998,dot(nonPerturbedNormal,upright));
  float patina=timberFilm((vTimber.xz/8.54+.5)*vec2(.75,1.));
  float oiled=.57*vLot.y+.91*patina;
  // Drier timber scatters more light within the pores, with a weaker
  // yellow cast. Fresh oil and burnishing narrow the microfacet lobe.
  vec3 tint=vec3(.081,.101,.128)*vLot.x-vec3(.074,.114,.157)*oiled;
  diffuseColor.rgb*=1.+uWoodAmount*tint;
  roughnessFactor=clamp(roughnessFactor+uWoodAmount*(-.074*oiled+.010*vLot.w),.12,.98);
  vec3 pore=normal-nonPerturbedNormal;
  vec3 roll=mat3(viewMatrix)*vec3(slope.x,0.,slope.y);
  normal=normalize(normal-uWoodAmount*face*(roll+.152*oiled*pore));
`;

const table=/*glsl*/`
  vec3 p=vTimber;
  vec2 st=vec2(1536.,0.)+vec2(512.,896.)*(.5+p.zx/vec2(.696,1.216));
  float top=smoothstep(.419,.448,p.y);
  float oil=timberFilm(st/vec2(2048.,1536.))*top;
  // Repeated toe contact is concentrated on the outside of the taper,
  // above the felt. The housed stretcher sits just below the worktop.
  float rail=exp(-dot(vec2(p.z/.043,(p.y-.402)/.029),vec2(p.z/.043,(p.y-.402)/.029)));
  vec2 taper=abs(p.xz)-vec2(.361,.202)+vec2(.063,.121)*p.y;
  float contact=smoothstep(-.007,.012,dot(taper,vec2(.36,.93)));
  float height=(p.y-.064+.33*taper.x)/.017;
  float front=1.-smoothstep(-.19,-.05,p.z);
  float toe=exp(-height*height)*contact*(.55+.45*front);
  oil+=.27*rail*smoothstep(.1,.32,abs(p.x))-.97*toe;
  oil*=uWoodAmount;
  // Use the wiping field on the top few millimetres of the eased lip.
  vec2 rim=p.xz/vec2(.575,.32);
  float burnish=smoothstep(.94,.992,dot(rim,rim))*smoothstep(.449,.457,p.y);
  roughnessFactor=clamp(roughnessFactor-.157*oil-.079*burnish*max(0.,oil),.135,.98);
  diffuseColor.rgb*=1.-vec3(.173,.218,.255)*oil;
  normal=normalize(mix(normal,nonPerturbedNormal,.27*oil));
`;
const chair=/*glsl*/`
  vec3 p=vTimber;
  vec2 st=vec2(1536.,928.)+vec2(512.,608.)*(.5+p.xz/vec2(.808,.876));
  float palm=smoothstep(.52,.572,p.y)*(1.-smoothstep(.6,.64,p.y));
  float thumb=timberFilm(st/vec2(2048.,1536.))*palm;
  // The inner face of the rising leg is within reach of a lifted shoe.
  // Follow the splay so the rub stays on that face as the leg narrows.
  vec2 taper=vec2(abs(p.x)-.32,p.z-.33)+vec2(.027,.186)*p.y;
  float contact=smoothstep(-.008,.011,dot(taper,vec2(-.89,.45)));
  float height=(p.y-.058-.39*taper.y)/.017;
  float toe=exp(-height*height)*contact*smoothstep(.22,.28,p.z);
  float oil=uWoodAmount*(thumb-.86*toe);
  roughnessFactor=clamp(roughnessFactor-.202*oil,.135,.98);
  diffuseColor.rgb*=1.-vec3(.147,.173,.236)*oil;
  normal=normalize(mix(normal,nonPerturbedNormal,.33*oil));
`;

export const lot=/*glsl*/`
  uvec2 mm=uvec2(floor((jointBounds.xz+5.)*1000.+.5));
  uint k=mm.x*40503u+mm.y*91079u;
  k=(k^(k>>13u))*2654435761u;
  k=k^(k>>16u);
  vLot=vec4(uvec4(k,k>>8u,k>>16u,k>>24u)&255u)/127.5-1.;
`;

function finish(mat,key,texture,amount,inverse=null){
  const prior=mat.onBeforeCompile;
  const cache=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>cache+'-oil-'+key;
  mat.onBeforeCompile=function(shader,renderer){
    prior.call(this,shader,renderer);
    if(shader.defines?.UNTREATED)return; // Matched timer control
    // The light assembler clones the ground material before it supplies
    // jointBounds and jointDistance. The development shell temporarily
    // renders the source material while mismatched plates are rebuilt.
    if(key==='boards'&&this===mat)return;
    shader.uniforms.uOil={value:texture};
    shader.uniforms.uWoodAmount=amount;
    const slab=key==='boards';
    const channels='varying highp vec3 vTimber;\n'+(slab?'flat varying highp vec4 vLot;\n':'');
    if(!slab)shader.uniforms.uPiece={value:inverse};
    shader.vertexShader=channels+(slab?'':'uniform highp mat4 uPiece;\n')+
      shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n'+(slab?lot+'vTimber=transformed;':'vTimber=(uPiece*modelMatrix*vec4(transformed,1.)).xyz;'));
    shader.fragmentShader=channels+/*glsl*/`
      uniform sampler2D uOil;
      uniform float uWoodAmount;
      float timberFilm(vec2 uv){return (texture2D(uOil,uv).r*255.-128.)/127.;}
    `+shader.fragmentShader.replace('#include <normal_fragment_maps>',
      '#include <normal_fragment_maps>\n{\n'+(slab?boards:key==='chair'?chair:table)+'\n}\n');
  };
}

export function oilFinish(assets,ground,breakfast){
  const oil=assets.loader.load(assets.compact?'/home/oil-small.webp':'/home/oil.webp');
  oil.format=T.RedFormat;
  oil.flipY=false;
  oil.anisotropy=assets.compact?2:4;
  const amount={value:1};
  finish(ground,'boards',oil,amount);
  for(const key of ['table','chair']){
    const piece=breakfast[key],seen=new Set();
    piece.updateWorldMatrix(true,false);
    const inverse=piece.matrixWorld.clone().invert();
    piece.traverse(o=>{
      if(!o.isMesh||o.material?.userData.surface!==(key==='chair'?'ash':'oak')||seen.has(o.material))return;
      seen.add(o.material);
      finish(o.material,key,oil,amount,inverse);
    });
  }
}
