import {mix,rng,smooth,WATER} from '../base/space.js';
import {shelfPoint} from '../land/riverpark.js';

// Reaches of the towpath restored with narrow shelves. Each starts and
// ends in the old wall. The first number is chainage in metres, the
// second the offset of the outer sill, the third the height of scrub.
// The open landings and the north bridge bearing stay clear.
export const bays=[
  [[-248,1.9,.3],[-244,2.7,.61],[-236,4.1,2.2],[-231,3.76,1.36],[-223,2.2,.58]],
  [[-208,1.74,.71],[-204,3.3,1.28],[-196,3.9,2.49],[-191,2.82,1.74],[-188,2.39,.47]],
  [[-185,2.08,.67],[-179,2.68,.85],[-174,1.96,.47]],
  [[-160,2.3,.46],[-156,2.75,2.2],[-148,3.47,1.51],[-140,4.75,2.72],[-134,4.36,2.24],[-128,2.77,.93],[-123,2.47,.48]],
  [[-117,1.8,.06],[-113,2.37,.71],[-110,2.3,.18]],
  [[-96,2.64,.4],[-91,3.74,1.46],[-85,4.24,2.51],[-81,5.76,2.32],[-74,4.9,1.69],[-67,4.4,1.81],[-63,2.56,.47]],
  [[-57,1.9,.34],[-52,2.54,.89],[-49,1.97,.13]],
  [[-42,2.61,.62],[-35,4.9,1.34],[-28,5.47,3.13],[-24,4.84,1.67],[-19,3.67,1.93],[-14,2.27,.68]],
  [[-11,2.17,.14],[-4,3.26,1.14],[1,2.94,.67],[7,3.89,1.76],[14,2.27,.41]],
  [[29,1.79,.3],[33,3.18,.88],[41,3.24,1.67],[47,2.47,.77]],
  [[99,2.24,.47],[105,3.71,1.09],[112,4.52,2.06],[119,3.47,1.14],[122,2.18,.67]],
  [[137,2.09,.62],[142,2.29,1.34],[148,1.89,.46]],
  [[174,2.74,.81],[179,4.27,1.97],[186,3.76,1.72],[194,4.14,1.03],[199,2.26,.71]]
];

const steps=8;

// A compacted gravel fill with a shallow silty surface. The water level
// is maintained by locks. The outer lip gets flooded by passing wakes.
// Rear verge overlaps the masonry, never opening a slit to the channel.
export function terracing(bay,index){
  const random=rng(47518+index*2693),rows=[],edges=[];
  const start=bay[0][0],end=bay.at(-1)[0];
  const section=(u,width,scrub)=>{
    const h=Math.sin(u*.47)*.031+.025*Math.sin(u*1.04+.9);
    const row={u,width,scrub,data:[]};
    for(let j=0;j<=steps;j++){
      const v=j/steps;
      const d=mix(-.115,width,v);
      const [s,z]=shelfPoint(u,-d);
      const rear=1-smooth(.19,1,v);
      const variation=h+.013*Math.sin(u*2.831+v*2.4)+random(-.016,.016);
      const soil=WATER+.065+rear*(.083+.074*scrub)+variation*(.49+.51*rear);
      row.data.push({s,z,h:soil,u,d,v,gain:random(.71,1.053)});
    }
    rows.push(row);
  };
  let area=0;
  for(let i=1;i<bay.length;i++){
    const a=bay[i-1],b=bay[i],length=b[0]-a[0];
    const n=Math.ceil(length/.49);
    area+=length*(a[1]+b[1])*.5;
    for(let j=0;j<n;j++)section(...a.map((v,k)=>mix(v,b[k],j/n)));
  }
  section(...bay.at(-1));
  // The same split as the indexed top triangles. An analytical average of
  // the four points can put the plants above the diagonal on small ridges.
  function sample(u,v){
    let i=0,b=rows.length-1;
    while(b-i>1){const mid=(i+b)>>1;if(rows[mid].u>u)b=mid;else i=mid}
    const x=(u-rows[i].u)/(rows[b].u-rows[i].u);
    const j=Math.min(steps-1,Math.floor(v*steps)),z=v*steps-j;
    const a=rows[i].data[j],c=rows[b].data[j+1];
    const d=x<z?rows[i].data[j+1]:rows[b].data[j];
    const interp=k=>a[k]*(1-Math.max(x,z))+c[k]*Math.min(x,z)+d[k]*Math.abs(x-z);
    return {s:interp('s'),h:interp('h'),z:interp('z'),u,d:interp('d'),v,
      scrub:mix(rows[i].scrub,rows[b].scrub,x),width:mix(rows[i].width,rows[b].width,x)};
  }
  const rear=(i)=>rows[i].data[0],front=(i)=>rows[i].data[steps];
  // Winding sill divided into pieces shorter than a single usable trunk.
  const last=rows.length-1;
  const extend=(a,b)=>{
    const n=Math.ceil(Math.hypot(a.s-b.s,a.z-b.z)/3.67);
    for(let j=0;j<n;j++)edges.push({s:mix(a.s,b.s,j/n),z:mix(a.z,b.z,j/n)});
  };
  extend(rear(0),front(0));
  for(let i=1;i<bay.length;i++)extend(sample(bay[i-1][0],1),sample(bay[i][0],1));
  extend(front(last),rear(last));
  edges.push(rear(last));
  return {index,start,end,area,rows,edges,sample};
}

