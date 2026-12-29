import {estate} from '../../plans.js';

// Each strip is located relative to a measured house alignment. A return
// walk fits the old fence opening and passes the outlying plane tree.
// These are individual rear gardens, not part of the public circuit.
const curtilage=[
 // house, transverse and outward offsets, quarter turn, length, breadth,
 // sill level, section, gate-to-garden walk, path width
 [18383,6.67,-1.024,1,5.08,1.53,.577,'warm',
   [[0,-4.73],[3.866,-5.13],[5.307,-4.613],[5.246,-2.241],[5.242,1.823]],1.326],
 [6863,-8.586,.665,1,6.084,1.648,.487,'canes',
   [[0,5.232],[-3.201,5.615],[-6.998,5.448],[-6.961,2.723],[-6.986,-2.12]],1.56],
 [11228,5.241,-6.032,2,3.98,1.332,.432,'melon',
   [[7.941,-7.549],[4.681,-7.516],[3.471,-7.47]],1.47],
 [31642,9.338,-.988,1,6.501,1.797,.515,'open',
   [[3.607,6.707],[6.033,5.054],[7.642,4.215],[7.831,3.646],[7.823,.763],[7.798,-3.917]],1.414],
 [26816,-1.057,5.747,0,5.179,1.173,.369,'mint',
   [[9.845,2.651],[9.574,4.152],[9.533,5.983],[8.969,6.715],[7.581,6.546],[7.082,5.394],[6.917,4.636],[6.411,4.477],[5.213,4.628],[2.888,5.197],[2.391,6.92],[-3.516,7.087]],1.385],
 [12918,7.224,-.831,1,5.19,1.71,.557,'warm',
   [[-5.826,0],[-5.983,-2.471],[-6.012,-4.827],[-4.066,-5.522],[5.986,-5.583],
    [8.996,-4.797],[9.55,-2.824],[9.804,3.556],[7.855,5.713],[2.841,5.848],
    [.616,7.012],[.032,9.377],[-.344,10.812],[-2.382,12.821],[-2.243,14.912],
    [-.747,17.722],[-2.703,23.511],[-4.81,28.717],[-6.638,35.285]],1.847],
 [12918,12.513,1.786,1,7.684,1.554,.497,'canes'],
 [12918,15.365,1.173,1,6.435,1.266,.351,'leaf']
];
export function allotments(survey,ribbon,panel){
  const sections=[];
  for(const [id,x,z,t,w,d,h,section,line,width] of curtilage){
    const home=estate(survey,id);
    const yaw=home.yaw,s=Math.sin(yaw),c=Math.cos(yaw);
    const locate=([x,z])=>[home.x+x*c+z*s,home.z-x*s+z*c];
    const [a,b]=locate([x,z]),angle=yaw+t*Math.PI*.5;
    const tower=section==='canes'?1.891:0;
    sections.push({s:a,z:b,angle,w,d,h,tower,section});
    if(id!==12918)panel(2.5,a,b,w+1.771,d+1.754,angle,.72);
    else if(line){
      panel(2.5,...locate([11.299,.786]),11.473,11.166,yaw,1.813);
      panel(2.5,...locate([8.142,-2.686]),5.377,5.232,yaw,.713);
    }
    if(line)ribbon(2.5,width,line.map(locate),'allotment '+id);
  }
  return sections;
}

