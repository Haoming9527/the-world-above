import {mix,smooth} from '../base/space.js';
import {COURT} from '../quay/address.js';
import {paving,shz,side,half,pi,mainAxis,westRail,axis,eastCentre,bridgeEnd,outer,crossZ,datum} from './paving.js';

export const truss='Viaduct Gardens',elm='Elm Street',bank='Spindle Walk';
export const ferry='Ferry Road',court='Tamarind Court',willow='Willow Street',cedar='Cedar Passage';
export const frontage='South Slope',avenue='The Long Garden',pier='The Landing';
export const west='Cistern Green',market='Swift House',boundary='Pine Prospect',bridle='The Rain Walk';
export const east='The Lido';
export const lineWest=-55.662,lineSouth=-40.338;
const E=mainAxis,X=westRail,C=COURT,G=datum;
const horizontal=4;
export function streets(ctx){
  const net=paving(ctx),{across:x,along:z,ribbon,path}=net;
  const fit={edges:false},compact={edges:false,step:.496};
  // The historic rights of way are all retained. Stone paving running
  // between districts is cross-cut at every construction joint.
  x(market,-14,-7.064,-91.5,4,'lane',.045,C,{step:.49});
  z(market,-38.5,-118,-110,4,'court',C,.045,{step:.51});
  z(market,-38.5,-73,-61.69,4,'court',.045,C,{step:.83});
  // Second approach links warm brick and zinc on the inlet to the flower
  // hall. The lateral shift of the two entrances is kept in a shallow S.
  const on=outer-2.621,off=outer+2.621;
  z(pier,outer,-118,-58.275,off-on,'lane',C,C,
    {height:(t,s,q)=>G+(C-G)*(1-smooth(-118,-113,q))});
  x(west,-78.006,on,-95,5.82,'lane',.006,G,{step:.42});
  x(market,off,-63,-91.5,4,'lane',G,.045,{step:.427});
  z(pier,outer,-58.275,lineWest,off-on,'quay',G,C,
    {height:(t,s)=>G+(C-G)*t*(s+80)/14.625});
  z(west,-119,-65.007,lineWest,7.02,'strand',.006,G,{step:.611});
  z(west,X,-118,lineWest,6.722,'strand',C,G,
    {height:(t,s,q)=>G+(C-G)*(1-smooth(-118,-112,q))});
  x(west,X+3.361,-165.994,-95,5.82,'lane',G,.006,{step:.492});

  // The west spine straddles the viaduct piers, then narrows to meet
  // the four metre spur from the public survey.
  x(truss,-212,-80,-48,lineSouth-lineWest,'road',G,G);
  x(truss,-80,-65.375,-48,lineSouth-lineWest,'road',G,C);
  // The south edge needs to reach full width before the intersection.
  // Keep the north curb on its surveyed line all the way to Clock Court.
  const a=-215.074,b=-54.811-.851*(a+219)/7;
  const join=[a,(b+lineSouth)*.5,0,(b-lineSouth)*.5,G];
  ribbon(truss,[-219,-48,0,-6.811,G],join,'road');
  ribbon(truss,join,[-212,-48,0,-7.662,G],'road');
  ribbon(truss,[-224,-48,0,-2,.008],[-219,-48,0,-6.811,G],'court',{step:.56});

  // Vertical strips between the Orchard, Spindle Bridge and East Lido.
  const ea=E-4.16,eb=E+4.16;
  z(bank,E,-118,-58.275,8.32,'strand',C,C,
    {height:(t,s,q)=>G+(C-G)*(1-smooth(-118,-111.83,q)+smooth(-65.444,-58.275,q))});
  x(cedar,63.703,ea,-91.5,3.96,'lane',.056,G,{step:.586});
  x(bank,68.21,eb,-48.0195,20.511,'court',C,C,fit);
  z(bank,E,-37.764,crossZ+4.362,8.32,'strand',C,G,
    {height:(t,s,q)=>G+(C-G)*(1-smooth(-37.764,-31.13,q))});
  x(truss,eb,136,-47.94,15.936,'road',C,G);
  // A shoulder on the river side skirts the railway as it turns towards
  // the water, with one escape lane kept clear of the columns.
  ribbon(truss,[136,-47.94,0,-7.968,G],[165.7,-42.714,0,-5.113,.027],'road');
  x(east,eb,115,horizontal,5.8,'strand',G,G);
  const [tx,tz]=bridgeEnd;
  ribbon(ferry,[eb,eastCentre(eb),0,-4.3/axis[0],G],
    [tx,tz,4.3*axis[1],-4.3*axis[0],G],'strand');
  // Toe of the Lido steps meets the splayed casing of the bridge landing.
  ribbon(east,[143,34,2,0,.08],[139.964,eastCentre(139.964)-4.3/axis[0],2,2*axis[1]/axis[0],.08],'court');

  // Wrap the old ground floor without doubling any part of the paving
  // under a shop, the public gallery or the lift.
  for(const sign of side){
    const edge=sign*(32.477+3.267);
    z(court,edge,-34.31,12.115,6.534,'court',C,C);
  }
  x(court,-39.011,39.011,15.482,6.734,'court',C,C,{step:.765});
  // Bands of warmer setts lead away from the arcade into residential
  // courts. The west road sets are graded to meet the free-draining turf.
  x(elm,39.011,ea,horizontal,7.053,'strand',C,G,
    {height:(t,s,q)=>G+(C-G)*(1-smooth(39.011,46.61,s))});
  x(elm,-204.871,-39.011,horizontal,7.053,'strand',G,C,
    {height:(t,s,q)=>G+(C-G)*smooth(-46.61,-39.011,s)});
  const outerA=horizontal-7.053*.5,outerB=horizontal+7.053*.5;
  const ranges=[[X,5.976],[-118.962,5.24],[outer,6.381],[60.971,5.546]];
  for(const [a,w] of ranges){
    const section=a===X?west:a===outer?willow:a>0?cedar:elm;
    const z1=a===60.971?-34.31:lineSouth;
    if(a===60.971){
      // Keep the existing east stair's uninterrupted landing.
      const l=60.90137007046948,r=a+w*.5;
      z(section,(l+r)*.5,-37.764,z1,r-l,'court',C,C,fit);
    }
    z(section,a,z1,outerA,w,'lane',G,G,{height:(t,s,q)=>a===60.971?
      G+(C-G)*(1-smooth(z1,z1+5.17,q)):a===outer?G+(C-G)*(1-smooth(z1,z1+5.48,q))*(s+80)/14.625:G});
    if(a===60.971)continue;
    z(section,a,outerB,crossZ-4.362,w,'lane');
  }
  z(frontage,4,18.849,crossZ-4.362,8.712,'strand',C,G,
    {height:(t,s,q)=>G+(C-G)*(1-smooth(18.849,25.191,q))});
  x(avenue,-189.13,ea,crossZ,8.724,'road',G,G);
  // The route to the nursery fields wanders between planted basins,
  // returning to the precise four-metre socket at 4,152.
  path(frontage,[[4,crossZ+4.362],[4,74.812],[3.896,80],[.674,91.341],
    [-.136,99.2],[1.387,108.297],[4.113,123.3],[4.349,138.7],[4,144.842,.072],[4,152,.007]],
    t=>mix(7.516,4,smooth(.01,.915,t)),'court',{
      samples:37,start:[3.758,0],end:[2,0],step:.997
    });
  return net;
}
