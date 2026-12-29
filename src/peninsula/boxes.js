// One small chart per face. Reorder the axes of each box shortest first
// so all six faces fit one rectangle with only 2a² unused texels.
//
//  0             b         2b        2b+a       2b+2a
//  +-------------+----------+----------+----------+
//  |     -x      |    +x    |    -y    |    +y    |
//  |     b×c     |    b×c   |    a×c   |    a×c   |
// c+-------------+----------+----------+----------+
//  |     -z      |    +z    |                     |
//  +-------------+----------+                     |
// a+c  Caps are b×a. x,y,z here are the reordered axes.
const fine=[.237,.302,.516,1.03,2.47];
const coarse=[.387,.536,.912,1.84,4.1];
const round=x=>Math.round(x*10000);
function axis(m,k){
  const x=m[k],y=m[k+1],z=m[k+2];
  return round(Math.sqrt(x*x+y*y+z*z))*.0001;
}
const cells=(metres,pitch)=>Math.max(1,Math.min(96,Math.ceil(metres/pitch-1e-6)));

export function chartLayout(parts,compact=false,refine=[]){
  const width=compact?1536:2048,step=compact?coarse:fine;
  const count=parts.reduce((n,row)=>row.count+n,0);
  const charts=new Uint16Array(count*4),next=new Int32Array(count);
  const tight=new Uint8Array(count);
  for(const index of refine)tight[index]=1;
  const head=new Int32Array(193).fill(-1);
  let hash=0x811c9dc5,samples=0;
  for(const {matrices,level,count,first,tube} of parts){
    for(let i=0,k=0;i<count;i++,k+=16){
      const x=axis(matrices,k),y=axis(matrices,k+4),z=axis(matrices,k+8);
      const j=first+i,n=j*4;
      if(tube){
        const {sides,taper}=tube;
        const diameter=x*Math.max(taper,1),pitch=step[level];
        const ring=diameter>.1&&!compact?6:4;
        const w=Math.min(sides,Math.max(ring,cells(Math.PI*diameter,pitch)))+1;
        const cap=Math.min(5,(w-1)>>1,cells(diameter,pitch));
        const h=cells(y,pitch);
        samples+=w*h+2*cap*cap;
        charts[n+2]=w;
        charts[n+3]=32768+128*cap+h;
        next[j]=head[h+cap];head[h+cap]=j;
      }else{
        let a=x,b=y,c=z,ix=0,iy=1;
        if(a>b){a=y;b=x;ix=1;iy=0}
        if(b>c){c=b;b=z;iy=2}
        if(a>b){b=a;a=z;iy=ix;ix=2}
        const pitch=tight[j]?(compact?.055:.039):b>5?(compact?.96:.62):step[level];
        // The internal closure block is behind opaque wall and glazing.
        // The outer floors and roofs use a coarser grid than their parapets.
        const closed=a>2.75;
        const u=closed||a<.27&&!tight[j]?1:cells(a,pitch),v=closed?1:cells(b,pitch);
        const w=closed?1:b<.12&&!tight[j]?Math.min(compact?1:2,cells(c,pitch)):cells(c,pitch);
        samples+=2*(u*v+v*w+w*u);
        charts[n+2]=u+128*v;
        charts[n+3]=w+128*(ix+iy*3);
        next[j]=head[w+u];head[w+u]=j;
      }
      // Detect geometry edits before pairing a chart with a different
      // dwelling. Quantization tolerates roundoff across browser engines.
      hash=Math.imul(hash^charts[n+2],16777619);
      hash=Math.imul(hash^charts[n+3],16777619);
      for(let r=12;r<15;r++)hash=Math.imul(hash^Math.round(matrices[k+r]*100),16777619);
    }
  }
  let x=width,y=0,row=0;
  // Counting sort by height. Inserting at the head also defines the order
  // of equal-height charts, independent of WebGL renderer draw sorting.
  for(let h=head.length-1;h>0;h--){
    for(let i=head[h];i>=0;i=next[i]){
      const n=i*4,d=charts[n+2],w=charts[n+3]&32768?d:2*((d&127)+(d>>7));
      if(x+w>width){
        // Close the short end of a shelf with small fixings. These
        // already have two-row charts, so the fit is deterministic.
        for(let v=0;h>2&&v+2<=row&&head[2]>=0;v+=2){
          let u=x;
          while(head[2]>=0){
            const t=head[2],k=4*t;
            const extent=charts[k+3]&32768?charts[k+2]:4;
            if(u+extent>width)break;
            head[2]=next[t];
            charts[k]=u;charts[k+1]=y+v;u+=extent;
          }
        }
        x=0;y+=row;row=h;
      }
      charts[n]=x;charts[n+1]=y;x+=w;
    }
  }
  const height=32*Math.ceil((y+row)/32);
  if(height>4096)throw Error('Residential atlas too tall');
  return {count,charts,samples,width,height,signature:hash>>>0};
}

export function residentialParts(kit){
  const parts=[];
  let first=0;
  for(const {mesh,level} of kit.parts){
    const profile=/ · t(\d+):([\d.]+) × /.exec(mesh.name);
    const tube=profile?{sides:+profile[1],taper:+profile[2]}:null;
    if(!tube&&!mesh.name.includes(' · box × '))continue;
    const {array:matrices,count}=mesh.instanceMatrix;
    parts.push({mesh,matrices,level,count,first,tube});first+=count;
  }
  return parts;
}
