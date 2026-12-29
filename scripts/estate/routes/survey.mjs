import {readFileSync} from 'node:fs';
import {measure} from '../survey.mjs';
import {Barriers} from '../../../src/controls/physics.js';
import {alignments,portals} from '../../../src/ways/alignment.js';
import {apronEdges,indexStreets} from '../../../src/ways/survey.js';
import {serviceTrails} from '../../../src/sky/access.js';
import {supportPlan} from '../../../src/sky/anchors.js';
import {vergeSites} from '../../../src/ways/verges.js';

function load(file){
  const b=readFileSync(file);
  return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
}

export function routeSurvey(plan='public/estate'){
  const survey=measure({river:true});
  const network={bridges:JSON.parse(readFileSync('public/network/bridges.json'))};
  const routes=alignments(network,survey.height);
  const aprons=apronEdges(routes).concat(serviceTrails(supportPlan(survey)));
  const map=indexStreets(load('public/network/streets.bin'),aprons,load(plan+'/steps.bin'),vergeSites);
  const land={network,height:survey.height,survey};
  const barriers=new Barriers();
  for(const route of routes)portals({barriers},{register(){}},route);
  return {land,ways:{routes,roads:{map}},barriers};
}

