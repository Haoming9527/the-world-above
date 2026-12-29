// Radiosity in one repeating 12 m lighting bay. Transport between diffuse
// surfaces is wavelength-independent here. The opal lamps are nearly neutral,
// so only luminance needs a probe. Their specified colour is restored at draw.
import { pathToFileURL } from 'node:url';
import { writeFileSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const pi=Math.PI,period=12,slices=24,dz=period/slices;
const W=5.74,spring=2.11,rise=4.56,top=spring+rise;
const width=16,height=10;
const target=new URL('../../src/tracks/probes.js',import.meta.url);
const offsets=[-.2886751345948129,.2886751345948129];
const signs=[-1,1];
const mod=(n,d)=>n-d*Math.floor(n/d);

// The section is traversed with the empty half-space on the left. Use
// area-weighted reflectances for the ties and track bed. Small fittings are
// omitted. Including the raised walk and the inductive rail shadows the bed.
function room(){
  const half=[];
  function segment(x,y,rho) {
    half.push({x,y,rho});
  }
  segment(0,-.44,.15);
  segment(.772,-.44,.124);
  segment(.857,-.302,.118);
  segment(1.879,-.302,.086);
  segment(1.901,-.09,.079);
  segment(2.399,-.09,.086);
  segment(2.421,-.302,.118);
  segment(3.441,-.302,.117);
  segment(3.528,-.44,.145);
  segment(3.88,-.44,.313);
  segment(3.88,.385,.327);
  segment(3.915,.42,.252);
  segment(W,.42,.29);
  segment(W,1.017,.337);
  for(let i=0;i<=16;i++){
    const phi=i*pi/32;
    segment(W*Math.cos(phi),spring+rise*Math.sin(phi),.398-.096*Math.sin(phi)**2);
  }
  half.at(-1).x=0;
  const nodes=half.slice();
  for(let i=half.length-2;i>=0;i--)nodes.push({x:-half[i].x,y:half[i].y,rho:half[i].rho});
  const faces=[];
  for(let i=0;i<nodes.length-1;i++){
    const a=nodes[i],b=nodes[i+1];
    const r=i<half.length-1?a.rho:b.rho;
    const n=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/.49);
    const u=(b.x-a.x)/n,v=(b.y-a.y)/n,l=Math.hypot(u,v);
    for(let j=0;j<n;j++){
      const x=a.x+(j+.5)*u,y=a.y+(j+.5)*v;
      faces.push({x,y,u,v,l,nx:-v/l,ny:u/l,rho:r});
    }
  }
  return faces;
}

function nearest(faces,ox,oy,vx,vy){
  let pick=-1,distance=Infinity;
  for(let i=0;i<faces.length;i++){
    const {x,y,u,v}=faces[i];
    const det=vx*v-vy*u;
    if(det<=1e-11)continue;
    const dx=x-ox,dy=y-oy;
    const u0=dx*vy-dy*vx;
    if(Math.abs(u0)>.5*det+1e-10)continue;
    const t=(dx*v-dy*u)/det;
    if(t>1e-8&&t<distance){distance=t;pick=i;}
  }
  return {pick,distance};
}
function exchanges(faces) {
  const n=faces.length;
  const matrix=Array.from({length:n},()=>[]),rowSum=new Float64Array(n);
  // For parallel prisms with transverse separation r and longitudinal
  // separation t, integrate (r²+t²)^−2 exactly over each axial cell.
  for(let i=0;i<n;i++){
    const a=faces[i];
    for(let j=i+1;j<n;j++){
      const b=faces[j],row=new Float64Array(slices);
      for(const c of offsets)for(const d of offsets){
        const x=a.x+c*a.u,y=a.y+c*a.v;
        const vx=b.x+d*b.u-x,vy=b.y+d*b.v-y;
        const from=a.nx*vx+a.ny*vy,to=-b.nx*vx-b.ny*vy;
        if(from<=0||to<=0||nearest(faces,x,y,vx,vy).pick!==j)continue;
        const rr=vx*vx+vy*vy,r=Math.sqrt(rr),factor=from*to*a.l*b.l/(4*pi);
        const primitive=t=>(t/(rr+t*t)+Math.atan(t/r)/r)/(2*rr);
        let prev=primitive(-10*period-dz*.5);
        for(let k=-10*slices;k<=10*slices;k++){
          const now=primitive((k+.5)*dz);
          row[mod(k,slices)]+=factor*(now-prev);
          prev=now;
        }
      }
      if(row[0]===0)continue;
      const sum=row.reduce((a,b)=>a+b,0);
      rowSum[i]+=sum/a.l;rowSum[j]+=sum/b.l;
      matrix[i].push({j,norm:1/a.l,row,sum});
      matrix[j].push({j:i,norm:1/b.l,row,sum});
    }
  }
  const worstSpread=Math.max(...rowSum.map(x=>Math.abs(x-1)));
  // A single diagonal scaling on both sides preserves area reciprocity.
  // It also corrects the finite quadrature error near sharp concave edges.
  const k=new Float64Array(n).fill(1);
  let residual=Infinity;
  for(let pass=0;pass<90;pass++) {
    for(let i=0;i<n;i++){
      let s=0;
      for(const e of matrix[i])s+=e.sum*k[e.j];
      rowSum[i]=k[i]*s/faces[i].l;
    }
    residual=Math.max(...rowSum.map(x=>Math.abs(x-1)));
    if(residual<1e-11)break;
    for(let i=0;i<n;i++)k[i]/=Math.sqrt(rowSum[i]);
  }
  let reciprocity=0;
  for(let i=0;i<n;i++)for(const e of matrix[i]) {
    e.norm*=k[i]*k[e.j];
    if(e.j<i){
      const other=matrix[e.j].find(a=>a.j===i);
      for(let z=0;z<slices;z++){
        const l=faces[i].l*e.row[z]*e.norm;
        const r=faces[e.j].l*other.row[mod(-z,slices)]*other.norm;
        reciprocity=Math.max(reciprocity,Math.abs(l-r));
      }
    }
  }
  return {matrix,worstSpread,residual,reciprocity};
}

function power(faces){
  const light=new Float64Array(faces.length*slices);
  // Two quadrature nodes for each vertical diffuser and a smaller, downward
  // facing companion by the handrail. Integrate across each receiver as well.
  for(let i=0;i<faces.length;i++){
    const a=faces[i];
    for(const c of offsets){
      const x=a.x+c*a.u,y=a.y+c*a.v;
      for(const s of signs)for(const source of [
        [5.475,2.275-.913*offsets[1],1.86,.004],
        [5.475,2.275+.913*offsets[1],1.86,.004],
        [5.499,1.287,.153,.007]]) {
        const dx=s*source[0]-x,dy=source[1]-y;
        const facing=dx*a.nx+dy*a.ny;
        if(facing<=0||nearest(faces,x,y,dx,dy).distance<1-1e-6)continue;
        for(let k=0;k<slices;k++)for(const u of offsets) {
          const d=mod(k*dz+u*dz-(s<0?6:0)+period*.5,period)-period*.5;
          let total=0;
          for(let j=-8;j<=8;j++) {
            const z=d+period*j,r2=dx*dx+dy*dy+z*z+source[3],inv=1/Math.sqrt(r2);
            const axial=source[0]===5.499?Math.max(0,dy*inv):.18+.82*Math.sqrt(Math.max(0,1-dy*dy/r2));
            const forward=1-.73*Math.max(0,-s*dx*inv);
            total+=facing*inv*axial*forward/r2;
          }
          light[i*slices+k]+=total*source[2]/4;
        }
      }
    }
  }
  return light;
}
function radiance(faces,matrix,incident) {
  const rho=new Float64Array(incident.length),energy=[];
  const integrate=f=>{
    let total=0;
    for(let i=0;i<f.length;i++)total+=f[i]*faces[Math.floor(i/slices)].l*dz;
    return total;
  };
  let previous=new Float64Array(incident.length),next=new Float64Array(incident.length);
  for(let i=0;i<rho.length;i++){
    rho[i]=faces[Math.floor(i/slices)].rho;
    previous[i]=rho[i]*incident[i];
  }
  const total=previous.slice();
  energy.push(integrate(incident),integrate(previous));
  for(let pass=0;pass<18;pass++) {
    next.fill(0);
    for(let i=0;i<faces.length;i++){
      for(const {j,norm,row} of matrix[i]){
        for(let k=0;k<slices;k++) {
          let incoming=0;
          for(let p=0;p<slices;p++)incoming+=previous[j*slices+(k+p)%slices]*row[p];
          next[i*slices+k]+=incoming*norm;
        }
      }
    }
    for(let i=0;i<next.length;i++){next[i]*=rho[i];total[i]+=next[i];}
    energy.push(integrate(next));
    if(energy.at(-1)<1.e-7*energy[0])break;
    [next,previous]=[previous,next];
  }
  return {total,energy};
}

// Project incident radiance onto the constant and linear angular harmonics.
// The cosine-convolved first moment equals twice the spherical moment.
function integrateProbe(faces,light,x,y,rings=24,azimuths=112){
  const values=new Float64Array(4*slices),weight=1/(rings*azimuths);
  for(let j=0;j<azimuths;j++){
    const ang=(j+.29)*2*pi/azimuths,u=Math.cos(ang),v=Math.sin(ang);
    const {pick,distance}=nearest(faces,x,y,u,v);
    if(pick<0)throw new Error('Invalid probe ray at '+x+','+y);
    for(let a=0;a<rings;a++){
      const w=2*(a+.5)/rings-1,r=Math.sqrt(1-w*w);
      const along=distance*w/(r*dz);
      const start=Math.floor(along),p=along-start;
      for(let k=0;k<slices;k++){
        const i=mod(k+start,slices);
        const f=weight*((1-p)*light[pick*slices+i]+p*light[pick*slices+(i+1)%slices]);
        values[k*4]+=f;
        values[k*4+1]+=2*f*u*r;
        values[k*4+2]+=2*f*v*r;
        values[k*4+3]+=2*f*w;
      }
    }
  }
  return values;
}
function probePosition(i,j) {
  let x=(i/(width-1)*2-1)*W,y=-.44+j/(height-1)*(top+.44);
  x=Math.sign(x)*Math.min(Math.abs(x),5.637);
  const axial=Math.max(0,y-spring)/rise;
  const radial=Math.hypot(x/W,axial);
  if(radial>.975){
    x*=.975/radial;
    if(y>spring)y=spring+(y-spring)*.975/radial;
  }
  y=Math.max(Math.abs(x)>3.817?.53:.022,y);
  return [x,y];
}

export function transport(){
  const faces=room();
  const {matrix,...stats}=exchanges(faces);
  const incident=power(faces);
  const {total,energy}=radiance(faces,matrix,incident);
  const probes=new Uint8Array(width*height*slices*4);
  let low=Infinity,high=0,error=0,peak=0,uniform=0,noise=0,count=0;
  let repeated=0;
  for(let i=0;i<faces.length;i++)for(let z=0;z<slices;z++)
    repeated=Math.max(repeated,Math.abs(total[i*slices+z]-total[(faces.length-1-i)*slices+(z+slices/2)%slices]));
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const [x,y]=probePosition(i,j),field=integrateProbe(faces,total,x,y);
    // An independent constant-radiance cavity should return exactly the same
    // mean, with a vanishing first moment, everywhere in the transport volume.
    if(i===3&&j===5){
      const furnace=integrateProbe(faces,new Float64Array(total.length).fill(1),x,y);
      uniform=Math.max(...furnace.map((x,k)=>Math.abs(x-(k%4===0?1:0))));
    }
    const fine=i%4===1&&j%3===1?integrateProbe(faces,total,x,y,64,384):null;
    for(let z=0;z<slices;z++){
      const n=(i+width*(j+z*height))*4;
      const a=field[z*4];
      low=Math.min(a,low);high=Math.max(a,high);
      const byte=x=>Math.round(Math.max(0,Math.min(1,x))*255);
      probes[n]=byte(Math.sqrt(a));
      const reconstructed=(probes[n]/255)**2;
      for(let k=1;k<4;k++){
        const value=field[z*4+k];
        probes[n+k]=byte(.5+value/(4*a));
        const decoded=(4*probes[n+k]/255-2)*reconstructed;
        error=Math.max(error,Math.abs(value-decoded));
        peak=Math.max(peak,Math.abs(value)/a);
      }
      if(fine){
        for(let k=0;k<4;k++){noise+=(field[z*4+k]-fine[z*4+k])**2;count++;}
      }
    }
  }
  return {probes,width,height,slices,stats:{faces:faces.length,...stats,energy,low,high,peak,
    quantization:error,uniform,repeated,rms:Math.sqrt(noise/count)}};
}

export function content(result){
  const base=Buffer.from(result.probes).toString('base64');
  return '// Generated by node scripts/tracks/returns.mjs --install. Do not edit.\n'+
    'export const size=['+[width,height,slices].join(',')+'];\n'+
    "export const volume='"+base+"';\n";
}
export function verify({stats:s}){
  assert(s.worstSpread<.19);
  assert(s.residual<1.e-9&&s.reciprocity<1.e-9&&s.repeated<1.e-8);
  assert(s.uniform<1.e-10&&s.rms<.004);
  assert(s.quantization<.01&&s.low>0&&s.high<1&&s.peak<2);
  assert(s.energy.at(-1)<1.e-7*s.energy[0]);
  for(let i=1;i<s.energy.length;i++)assert(s.energy[i]<=s.energy[i-1]*.4);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const start=performance.now(),result=transport();
  console.log(result.stats,Math.round(performance.now()-start)+' ms');
  verify(result);
  const s=content(result);
  if(process.argv.includes('--install'))writeFileSync(target,s);
  else assert(readFileSync(target,'utf8')===s,'Regenerate the guideway probes');
}
