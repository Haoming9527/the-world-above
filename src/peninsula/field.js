// Coordinate conversion and interpolation shared by the district materials.
// The atlas has four filtered scalar channels on each half of the sheet.
import {charts,width,rows,beds,air} from './layout.js';
import {R} from '../base/space.js';
import {FLOOR,INBOARD,BANK,ramp,stair} from '../harbour/plan.js';
import {COURT} from '../quay/address.js';

const f=v=>Number.isInteger(v)?v+'.':String(+v.toFixed(8));
const vec=a=>'vec'+a.length+'('+a.map(f).join(',')+')';
const id=name=>'pen_'+name;
const step=c=>[(c.bounds[1]-c.bounds[0])/(c.w-1),(c.bounds[3]-c.bounds[2])/(c.h-1)];
const byName=Object.fromEntries(charts.map(c=>[c.name,c]));
const table=(c,palette)=>`
  const PenChart ${id(c.name)}=PenChart(${vec(c.bounds)},${vec([c.x,c.y,c.w,c.h])},
    ${vec(palette[c.name])},${f(c.cols)},${vec(step(c))});`;

function shared(meta,compact){
  return /*glsl*/`
  uniform sampler2D uPenField;
  uniform vec4 uPenSeason;
  uniform vec3 uPenSky,uPenBeam;
  uniform float uPenWeight,uPenGlow;
  struct PenChart {
    vec4 bounds;
    vec4 atlas;
    vec3 fixture;
    float cols;
    vec2 spacing;
  };
  ${charts.map(c=>table(c,meta.palette)).join('')}
  float penEdge(PenChart chart,vec2 sz){
    vec4 b=chart.bounds;
    vec2 gap=min(sz-b.xz,b.yw-sz);
    return min(gap.x,gap.y);
  }
  void penAccum(vec2 uv,float weight,inout vec4 light,inout vec4 colorInfo){
    vec4 u=texture2D(uPenField,uv);
    vec4 v=texture2D(uPenField,uv+vec2(.0,.5));
    light+=u*u*weight;
    v.xy*=v.xy;
    v.y/=max(.052,1.-v.y);
    colorInfo+=v*weight;
  }
  vec3 penDecode(vec4 light,vec4 colorInfo,vec3 fixture){
    vec3 dye=clamp(vec3(1.+(colorInfo.b-.5)/.76,1.,1.+(colorInfo.a-.5)/.76),vec3(.538),vec3(1.55));
    dye/=dot(dye,vec3(.28,.592,.128));
    float sun=dot(uPenSeason,vec4(light.yzw,colorInfo.x));
    return light.x*uPenSky*mix(vec3(1.),dye,.41)+uPenBeam*sun*dye
      +colorInfo.y*fixture*uPenGlow;
  }
  vec2 penSlot(float index,float cols){
    float row=floor(index/cols+.00001);
    return vec2(index-cols*row,row);
  }
  // At this district's small angular extent, the inverse tangent series
  // avoids mobile atan error on the five-centimetre pontoon grid.
  vec3 penMetric(vec3 p,out vec2 up){
    vec2 radial=vec2(-p.x,${f(R)}-p.y);
    float r=length(radial);up=radial/r;
    float k=-radial.x/radial.y,z=k*k;
    float s=${f(R)}*k*(1.+z*(-.333333333+z*(.2-.142857143*z)));
    return vec3(s,${f(R)}-r,p.z);
  }
  `;
}

// The packer has already interpolated each patch to its predecessor
// along common edges. The fragment needs only one selected chart.
function choose(name){
  const c=byName[name];
  return `if(penEdge(${id(name)},q.xz)>.0){
      chart=${id(name)}; ${c.levels?'layer='+strata(c)+';':''}
    }`;
}

function strata(c){
  const h=c.levels;
  const step=Math.min(.85,Math.max(.145,(h[1]-h[0])*.446));
  const b='(q.y+'+f(step)+'*n.y)';
  // One ramp per interval permits arbitrary spacings between vertical probes.
  return h.slice(1).map((v,i)=>
    'clamp(('+b+'-('+f(h[i])+'))*'+f(1/(v-h[i]))+',0.,1.)'
  ).join('+');
}

const landing=/*glsl*/`
  float penDeck(vec2 sz){
    float s=sz.x,z=sz.y;
    if(z>=${f(BANK)}||s< -7.||s>48.)return ${f(COURT)};
    if(z<=${f(INBOARD)})return ${f(FLOOR)};
    if(s>=${f(ramp.f)}&&s<=${f(ramp.e)}){
      float t=clamp((s-${f(ramp.a)})/${f(ramp.b-ramp.a)},.0,1.);
      // Sag of the rigid chord above the shell arc, under 0.3 mm error.
      return mix(${f(FLOOR)},${f(COURT)},t)+t*(1.-t)*${f((ramp.b-ramp.a)**2/(2*R))};
    }
    if(s>=${f(stair.a)}&&s<=${f(stair.b)}&&z<${f(stair.z0)}){
      float tread=clamp(floor((${f(stair.z0)}-z)*${f(stair.n/(stair.z0-stair.z1))}),0.,${f(stair.n-1)});
      return ${f(COURT)}-(tread+.5)*${f((COURT-FLOOR)/stair.n)};
    }
    return z> -132.58 ? ${f(COURT)} : ${f(FLOOR)};
  }
`;

export function fieldGLSL(meta,compact,mode='both'){
  const bed=/*glsl*/`
    chart=pen_plain;
    ${beds.slice(1).map(choose).join('\n    ')}
    n=vec3(1.,0.,0.);
  `;
  const volume=/*glsl*/`
    chart=pen_city;
    layer=${strata(byName.city)};
    ${air.slice(1).map(choose).join('\n    ')}
    vec2 shift=min(vec2(${compact?'1.23':'.96'}),chart.spacing*${compact?'.849':'.563'});
    q.xz+=shift*n.xz;
  `;
  const both=/*glsl*/`
    bool overWater=q.z< -132.&&q.x> -7.&&q.x<48.;
    float delta=abs(q.y-penDeck(q.xz));
    if(n.y>.639&&delta<(overWater?.021:.127)){
      ${bed}
    }else{
      ${volume}
    }
  `;
  const integrate=/*glsl*/`
    vec2 span=size/${f(width)};
    float h=floor(layer),t=layer-h,total=0.;
    for(int i=0;i<3;i++){
      float k=n[i]*n[i];
      if(k<${compact?'.007':'.0024'})continue;
      float index=6.*h+float(i)+step(.0,-n[i])*3.;
      penAccum(base+penSlot(index,chart.cols)*span,k*(1.-t),light,colorInfo);
      if(t>.0001)penAccum(base+penSlot(index+6.,chart.cols)*span,k*t,light,colorInfo);
      total+=k;
    }
    light/=total;colorInfo/=total;
  `;
  return shared(meta,compact)+(mode==='both'?landing:'')+/*glsl*/`
  vec3 penReceive(vec3 p,vec3 normal,vec3 previous){
    if(uPenWeight<.0001||p.y>18.||p.y< -1.97||abs(p.x+25.)>205.||abs(p.z-3.)>151.)return previous;
    vec2 up;
    vec3 q=penMetric(p,up);
    float weight=smoothstep(0.,6.,penEdge(pen_plain,q.xz))*uPenWeight;
    weight*=smoothstep(-1.955,-1.597,q.y)*(1.-smoothstep(4.86,7.55,q.y));
    if(weight<.001)return previous;
    vec3 n=vec3(dot(normal.xy,vec2(up.y,-up.x)),dot(normal.xy,up),normal.z);
    float layer=0.;
    PenChart chart;
    ${mode==='bed'?bed:mode==='air'?volume:both}
    vec2 local=(q.xz-chart.bounds.xz)/chart.spacing+.5;
    vec2 size=chart.atlas.zw;
    float border=${compact?'1.':'.5'};
    vec2 base=(chart.atlas.xy+clamp(local,vec2(border),size-border))/vec2(${f(width)},${f(2*rows)});
    vec4 light=vec4(.0),colorInfo=vec4(.0);
    ${mode==='bed'?'penAccum(base,1.,light,colorInfo);':integrate}
    vec3 value=penDecode(light,colorInfo,chart.fixture);
    return mix(previous,value,weight);
  }
`;
}
