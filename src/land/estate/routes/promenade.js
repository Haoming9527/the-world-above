import {Frame} from '../../../quay/works.js';
import {civicFrame,civicSeats} from '../../../civic/sites.js';

// Foot rights at the head of Spindle Bridge. These spans follow the
// domestic paths in the road index. The physical strokes include the
// three terminal lookouts, even where automated tours turn back earlier.
export const shoreLanes={
  west:[31,2.3],mill:[5,2.1],cut:[7,1.8],bypass:[16,1.9],garden:[12,1.8],
  bridgeWest:[8,2.1],bridgeEast:[15,2.1],avenue:[12,2.2],eastYard:[9,1.6],
  riverGate:[5,1.5],second:[7,1.6],east:[29,2.1],walk:[8,1.2],school:[10,1.9],ramp:[6,1.6]
};
const streets=38695,privateYards=999,privateFurniture=3400;
const count=Object.values(shoreLanes).reduce((n,[v])=>n+v,0);

export function promenade(app,graph){
  const {city,height}=app.land;
  const {xy,items,entrances}=app.ways.roads.map;
  const edges=[],seats=[],shelters=[],walks={},sites=city.amenities.slice(privateFurniture,city.stats?.courts?.itemCount),courts=[];
  const result={edges,seats,sites,shelters,walks,courts};
  if(entrances<streets+count)return result;
  let source=items-entrances+streets;
  for(const [name,[spans,width]] of Object.entries(shoreLanes)){
    const path=walks[name]=[];
    const point=(s,z)=>({s,h:height(s,z),z,width,source});
    for(let i=0;i<spans;i++,source++){
      const o=source*4;
      const s=xy[o],z=xy[o+1],ds=xy[o+2],dz=xy[o+3];
      path.push(point(s,z));
      if(i+1===spans)path.push(point(s+ds,z+dz));
      if(graph){
        const {ranges}=graph.data;
        for(let j=ranges[source];j<ranges[source+1];j++)if(graph.supports(j,'walk'))edges.push(j);
      }
    }
  }
  function contact(site,frame,x,y,z,turn=0){
    const p=frame.intrinsic(x,y,z);
    seats.push({s:p.x,h:p.y,z:p.z,yaw:frame.a+turn,site,frame:frame.offset(x,y,z,turn)});
  }
  for(const site of sites){
    if(!civicSeats[site.kind])continue;
    const frame=civicFrame(site);
    for(const pad of civicSeats[site.kind])contact(site,frame,...pad);
  }
  if(city.parcel?.court)for(let j=privateYards;j<city.stats.courts.padCount;j++){
    const {s,h,z,yaw,kind,width,depth,code}=city.parcel.court(j);
    const site={s,h,z,yaw,width,depth,kind:['bower','bikeport','court','planters','patio'][kind-8]};
    courts.push(site);
    if(kind===8||kind===9)shelters.push(site);
    if(kind===8||((kind===10||kind===12)&&code===0)){
      const frame=new Frame(s,h,z,yaw);
      const w=kind===8?width-.968:kind===10?3.617:2.367;
      const count=Math.floor(w/.8),seat=-depth*.5+(kind===8?.437:.393);
      for(let i=0;i<count;i++){
        const x=.88*(i+.5-count*.5);
        contact(site,frame,x,.458,seat);
      }
    }
  }
  return result;
}
