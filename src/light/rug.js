import {HOME} from '../base/space.js';

// A 29 mm pad disappears in a room-wide filtered shadow map. Keep the
// map for broad silhouettes and project only the lower leg onto its rug.
// Read actual section rings from the merged, stationary furniture at load.
export function profile(g,local,shapes) {
  // The support rows are horizontal in object space. A changed mount
  // should fall back to the regular room map, never project a tilted foot.
  const m=local.elements;
  if(Math.abs(m[5]-1)>1e-5||Math.abs(m[1])+Math.abs(m[9])>1e-5||
     Math.abs(Math.hypot(m[0],m[2])-1)+Math.abs(Math.hypot(m[8],m[10])-1)>1e-5)return;
  const pos=g.attributes.position;
  const legs=[new Map(),new Map(),new Map(),new Map()];
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i);
    if(y<-.00001||y>.225)continue;
    const x=pos.getX(i),z=pos.getZ(i);
    const levels=legs[(x>0?2:0)+(z>0?1:0)];
    if(!levels.has(y))levels.set(y,[]);
    levels.get(y).push([x,z]);
  }
  const rings=[],terms=[];
  for(const levels of legs){
    const heights=[...levels.keys()].sort((a,b)=>a-b);
    if(heights.length<5||Math.abs(heights[0])>1e-6||heights[3]>.015||heights[4]<.05)return null;
    for(const y of heights.slice(0,5)){
      const points=levels.get(y);
      const x=points.map(p=>p[0]),z=points.map(p=>p[1]);
      const a=(Math.min(...x)+Math.max(...x))*.5,b=(Math.min(...z)+Math.max(...z))*.5;
      // Mean projected half-width of the polygon. Cap centres and seam
      // duplicates cannot pull the estimate inward.
      // The fourth harmonic of the measured support function recovers
      // the axis and diagonal widths of the softly squared oak section.
      let r=0,c4=0,s4=0;
      for(let j=0;j<32;j++){
        const u=Math.cos(j*Math.PI/32),v=Math.sin(j*Math.PI/32);
        let width=0;
        for(const [x,z] of points)width=Math.max(width,(x-a)*u+(z-b)*v);
        r+=width/32;
        if(shapes&&y===heights[3]){
          const phase=4*Math.atan2(m[2]*u+m[10]*v,m[0]*u+m[8]*v);
          c4+=width*Math.cos(phase)/16;
          s4+=width*Math.sin(phase)/16;
        }
      }
      if(r<.005||r>.04)return null;
      if(shapes&&y===heights[3])terms.push(c4/r,s4/r);
      rings.push(m[12]+m[0]*a+m[8]*b,m[14]+m[2]*a+m[10]*b,y,r);
    }
  }
  if(shapes)shapes.push(...terms);
  return rings;
}

const projection=/*glsl*/`
uniform vec4 footRings[40];
uniform vec2 footShape[8];
// Shadow of a tapered member between two horizontal sections. The
// projected blur covers the finite solar disc and the pixel footprint.
float taper(vec2 p,vec2 ray,vec4 a,vec4 b,mat2 footprint,float disc,vec2 profile4){
  vec2 line=b.xy-a.xy;
  float q=clamp(dot(p-a.xy,line)/max(.000000001,dot(line,line)),0.,1.);
  vec4 c=mix(a,b,q);
  vec2 v=p-c.xy;
  float r=max(.000001,length(v));
  vec2 n=v/r;
  vec2 screen=n*footprint;
  float axis=dot(n,ray);
  float w=sqrt(.00000003+.4*dot(screen,screen)+disc*disc*c.z*c.z*(1.+axis*axis));
  vec2 q2=vec2(n.x*n.x-n.y*n.y,2.*n.x*n.y);
  vec2 q4=vec2(q2.x*q2.x-q2.y*q2.y,2.*q2.x*q2.y);
  return smoothstep(-w,w,c.w*(1.+dot(profile4,q4))-r);
}
// Project only the part of a segment above the local yarn. At grazing
// incidence a 2 mm height change moves the felt shadow by more than 1 cm.
float exposed(vec2 p,vec2 ray,vec4 a,vec4 b,mat2 footprint,float disc,vec2 profile4){
  if(b.z<=0.)return 0.;
  if(a.z<0.)a=mix(a,b,-a.z/max(b.z-a.z,1.e-7));
  a.xy+=ray*a.z;b.xy+=ray*b.z;
  return taper(p,ray,a,b,footprint,disc,profile4);
}
float feetShade(vec2 p,vec3 sun,bool receives,float rise){
  mat2 pixel=mat2(dFdx(p),dFdy(p));
  if(!receives||sun.y<=.02)return 0.;
  vec2 ray=-sun.xz/sun.y;
  float disc=.004625/sun.y;
  float shade=0.;
  for(int k=0;k<40;k+=5){
    vec4 a=footRings[k],e=footRings[k+4];
    a.z-=rise;e.z-=rise;
    if(e.z<=0.)continue;
    vec2 line=e.xy+ray*e.z-a.xy,v=p-a.xy;
    float u=clamp(dot(v,line)/max(dot(line,line),.000000001),0.,1.);
    vec2 delta=v-u*line;
    if(dot(delta,delta)>.044*.044)continue;
    vec4 b=footRings[k+1],c=footRings[k+2],d=footRings[k+3];
    b.z-=rise;c.z-=rise;d.z-=rise;
    vec2 basis=footShape[k/5];
    float felt=exposed(p,ray,a,vec4(b.xyz,a.w),pixel,disc,vec2(0.));
    float wood=max(exposed(p,ray,b,c,pixel,disc,basis),exposed(p,ray,c,d,pixel,disc,basis));
    float shaft=exposed(p,ray,d,e,pixel,disc,basis);
    // Only the shaft hands off to the filtered room map. Near vertical
    // sunlight can shorten its projection to less than a pad diameter.
    float x=length(v);
    float travel=max(min(u,x/.133),x/.585);
    float handoff=smoothstep(.42,.99,travel);
    shade=max(shade,max(max(felt,wood),shaft*(1.-handoff)));
  }
  return shade;
}
`;

export function rugContacts(records,furniture){
  if(!furniture?.table||!furniture?.chair||
      Math.abs(furniture.table.position.y-furniture.chair.position.y)>.0002)return;
  const rows=[],shapes=[];
  for(const obj of [furniture.table,furniture.chair]){
    let shape;
    for(const {m,g,local} of records)if(m.parent===obj&&!g.userData.lmTop){
      shape=profile(g,local,shapes);
      if(shape)break;
    }
    if(!shape)return;
    rows.push(...shape);
  }
  const carpet=records.find(({local,g})=>{
    const s=g.userData.lmTop;
    if(!s||Math.abs(local.elements[13]+s[2]-furniture.table.position.y)>.0002)return false;
    const m=local.clone().invert().elements;
    for(let i=0;i<rows.length;i+=20){
      const x=rows[i],z=rows[i+1];
      if(Math.abs(m[12]+x*m[0]+z*m[8])>.5*s[0]||Math.abs(m[14]+x*m[2]+z*m[10])>.5*s[1])return false;
    }
    return true;
  });
  if(!carpet)return;
  const value=new Float32Array(rows),bearing=(HOME+furniture.table.position.y).toFixed(8);
  return copies=>{
    const mat=copies.get(carpet.mat);
    const before=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+'-pad-silhouette';
    mat.onBeforeCompile=function(s,renderer){
      before.call(this,s,renderer);
      s.uniforms.footRings={value};
      s.uniforms.footShape={value:new Float32Array(shapes)};
      s.fragmentShader=projection+s.fragmentShader.replace('applyVeil(reflectedLight,',`
        bool receivesPad=any(greaterThan(reflectedLight.directDiffuse+reflectedLight.directSpecular,vec3(0.)));
        float reachPad=1.-feetShade(localPos.xz,sunInRoom,receivesPad,localPos.y-${bearing});
        reflectedLight.directDiffuse*=reachPad;
        reflectedLight.directSpecular*=reachPad;
        applyVeil(reflectedLight,`);
    };
  };
}
