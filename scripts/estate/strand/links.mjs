import {district} from '../../../src/land/estate/yards/strand/plan.js';
import {measure} from '../survey.mjs';

// Start at the feathered joint. Use the compact paving survey as the
// route graph except at obstructions, where a walker takes the other
// side of an existing chair, trunk, column or bicycle.
export function itinerary(survey=measure()){
 const {lines,figures}=district(survey);
 const run=(name,n=0)=>lines.filter(l=>l.name===name)[n].points;
 const landing=run('landing');
 const front=run('bridgeE').slice(7);
 const east=[[82.667,-349.51],...landing.slice(4),...front];
 const left=[[82.667,-349.51],...landing.slice(0,5).reverse(),...run('bridgeW').slice(0,3).reverse()];
 const west=[...left,...run('marina',1).slice(0,-1).reverse(),...run('marina',0).slice(11,-1).reverse()];
 const walk=run('bend').slice();
 walk[7]=[254.928,-299.936];walk[8]=[256.819,-298.811];
 const first=[...east,...run('interchange').slice(1)];
 const cases=[
  ['western bank',west],
  ['eastern bank',[...first,...walk.slice(1)]],
  ['yard',run('yards')],
  ['school',run('school')],
  ['orchard',run('green')],
  ['market cut',run('market cut')],
  ['unloading',run('unloading')],
  ['stores',run('stores')],
  ['between courts',run('mill to cafe')]
 ];
 // Traverse the change of ownership at every junction in one
 // continuous sweep from the feathered bridge joint.
 const villas=[[82.667,-349.51],...landing.slice(4,7),...run('terrace green'),
   ...run('yards').slice(4).reverse(),...run('elms').slice(1),
   ...run('mews 3').slice(1),...run('entry 6863').slice(2,-1).reverse()];
 cases.push(['bridge to villa',[...villas,...run('entry 6863').slice(0,2).reverse()]]);
 cases.push(['bridge to steps',[...villas,...run('terrace incline').slice().reverse(),
   ...run('terrace ramp').slice().reverse()]]);
 const homes=[
  ['tea',[east.at(-1),...run('yards').slice(1,5)]],
  ['winter',[run('yards')[4]]],
  ['inn',[run('interchange')[7]]],
  ['grocer',[walk[2]]],
  ['sail',[walk[5]]],
  ['studio',[walk[16]]],
  ['workroom',[run('school')[4]],'school court'],
  ['table',[run('marina')[17]],'cafe'],
  ['mill',[west.at(-1),...run('mill').slice(1)],'mill court']
 ];
 for(const [type,join,tag=type] of homes){
  const row=figures.find(f=>f.type===type);
  const goal=row.spot(row.door?-row.shift:0,row.door?1.054:row.d-.436);
  cases.push([type,[...join,...run(tag).slice().reverse(),...(type==='grocer'?[row.spot(.65,2.332)]:[]),goal],row.id]);
 }
 for(const {name,points} of lines)if(name.startsWith('allotment ')||name.startsWith('entry ')||name.startsWith('mews ')||
   name.startsWith('terrace ')||name.startsWith('front ')||
   ['training','avenue','slot','elms','upper','bridgeW','bridgeE'].includes(name))cases.push([name,points]);
 const cut=run('workshop').slice();
 cut[5]=[245.812,-323.825];cut[6]=[246.908,-324.885];
 cases.push(['workshop',cut]);
 return cases;
}

export async function inspect(page,routes=itinerary()){
  return page.evaluate(async cases=>{
    const {world,barriers,land,ways}=app;
    const {streetAt}=cases.some(row=>row[3])?await import('/src/ways/survey.js'):{};
    const {plan}=land.city.riverFront;
    const out=[],hits=[];
    const where=(x,z)=>{
      let p=1e3,b=1e3;
      for(const row of plan.surface){
        if(row.kind>5)continue;
        const a=x-row.s,h=z-row.z;
        const ds=Math.abs(a*row.c-h*row.si)-.5*row.w+row.r;
        const dz=Math.abs(h*row.c+a*row.si)-.5*row.d+row.r;
        if(ds>2||dz>2)continue;
        const d=Math.hypot(Math.max(0,ds),Math.max(0,dz))+Math.min(0,Math.max(ds,dz))-row.r;
        if(row.kind<=3)p=Math.min(p,d);
        else b=Math.min(b,d);
      }
      return [p,b];
    };
    const round=v=>+v.toFixed(3);
    let count=0;
    for(const [name,points,id,municipal] of cases){
      const metrics={name,id,length:0,samples:0,riser:0,drift:0,bed:0,grass:0,missing:0,hits:[]};
      if(municipal)metrics.streetProbes=0;
      for(const side of [0,-.334,.334]){
        let prev;
        const issues={};
        for(let j=1;j<points.length;j++){
          const [s,t]=points[j-1],[u,v]=points[j],a=u-s,b=v-t;
          const len=Math.hypot(a,b);
          if(len<.001)continue;
          if(side===0)metrics.length+=len;
          const n=Math.ceil(len/.069);
          for(let k=0;k<=n;k++){
            const x=s+a*k/n+b*side/len,z=t+b*k/n-a*side/len;
            // Some walks begin on stone decking above the terrain.
            // Seed the first foot on its actual surface. Keep the search
            // below any overhead deck, then check each subsequent rise.
            const y=prev?.y??world.surface(x,z,world.height(x,z)+.46);
            const p={x,y,z};
            const mark=(key,v)=>{
              const key2=key+','+j;
              if(!issues[key2]||v>issues[key2].v)issues[key2]={key,x:round(x),z:round(z),side,j,v:round(v)};
            };
            barriers.resolve(p,world.obstacles(p));
            const drift=Math.hypot(p.x-x,p.z-z);
            if(drift>.0001)mark('hit',drift);
            metrics.drift=Math.max(metrics.drift,drift);
            p.x=x;p.z=z;
            const supported=world.support(p,prev?.x??x,y,prev?.z??z);
            if(!supported){metrics.missing++;mark('support',1)}
            const step=Math.abs(p.y-y);
            if(step>.165)mark('rise',step);
            metrics.riser=Math.max(metrics.riser,step);
            const [stone,bed]=where(x,z);
            if(municipal&&stone>.043&&streetAt(ways.roads.map,x,z)>=0)metrics.streetProbes++;
            else if(stone>.043){metrics.grass++;mark('grass',stone)}
            if(bed<-.023){metrics.bed++;mark('bed',-bed)}
            metrics.samples++;prev=p;
          }
        }
        metrics.hits.push(...Object.values(issues));
      }
      count+=metrics.samples;
      metrics.length=round(metrics.length);
      if(metrics.hits.length)hits.push({name,issues:metrics.hits});
      out.push(metrics);
    }
    return {count,cases:out,hits};
  },routes);
}
