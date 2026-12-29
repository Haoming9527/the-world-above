// Nursery Bridge was built on a lowered bank. The old farm path reaches
// both aprons, but the service road beds need a grading run on either
// side. Share the horizontal curve between cut, paving and vegetation.
// First and last deck pegs in bridges.json, then two staked marks per
// bank measured in exact thirds of a metre in streets.bin.
export const abutments=[[29.15433,7724.02681],[-74.66799,8038.32273]];
const landings=[[39,7710,191,22064/3],[-220/3,8071,-356/3,24736/3]];

function approach(i){
  const [ax,az]=abutments[i],[bx,bz]=abutments[1-i];
  const [x,z,xe,ze]=landings[i];
  const dist=Math.hypot(ax-bx,az-bz);
  const ux=(ax-bx)/dist,uz=(az-bz)/dist;
  const length=(x-ax)*ux+(z-az)*uz;
  const drift=(z-az)*ux-(x-ax)*uz;
  const turn=((ze-z)*ux-(xe-x)*uz)/((xe-x)*ux+(ze-z)*uz);
  // A Hermite join with tangents fixed by the last deck panel and
  // first straight road. Keep the straight beyond for the cutting.
  const offset=u=>{
    if(u>=length)return drift+turn*(u-length);
    const t=Math.max(0,u/length);
    return t*t*((3-2*t)*drift+(t-1)*turn*length);
  };
  function rows(){
    const n=Math.ceil(length/(i?1.47:.938));
    return Array.from({length:n+1},(_,k)=>{
      const u=length*k/n,v=offset(u);
      return [ax+u*ux-v*uz,az+u*uz+v*ux];
    });
  }
  return {ax,az,ux,uz,length,offset,rows};
}
export const grades=abutments.map((_,i)=>approach(i));
export const nurseryEnds=()=>grades.map(g=>g.rows());

