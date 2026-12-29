import {readFileSync} from 'node:fs';
import {Group,MeshStandardMaterial} from 'three';
import {createRailTime} from '../../src/railtime/index.js';
import {landing} from '../../src/stations/axis.js';
import {plan,register} from '../../src/stations/stairs/plan.js';
import {support,balustrades} from '../../src/stations/platform.js';
import {fabric} from '../../src/stations/stairs/fabric.js';
import {rail} from '../../src/stations/stairs/rail.js';
import {decks} from '../../src/quay/plinth.js';
import {works} from '../../src/quay/works.js';
import {Barriers} from '../../src/controls/physics.js';
import {localWorld} from '../../src/controls/walk.js';
import {verifyGeometry} from './surfaces.js';
import {treads} from '../../src/stations/stairs/treads.js';
import {exercise} from './traverse.js';
import {inspectGardens} from './garden.mjs';
import {rng} from '../../src/base/space.js';
import {gardens} from '../../src/stations/stairs/shoulder.js';

const line=createRailTime({rim:JSON.parse(readFileSync('public/network/rim.json'))}).lines.rim;
const st=landing(line,line.station('tamarind'));
const world=localWorld({height:()=>0});
const barriers=new Barriers(),access=decks({world});
const mat=new MeshStandardMaterial({side:2});
const m=new Proxy({},{get:()=>mat});
const app={barriers,ward:{access},world,settings:{tier:2},scene:new Group(),quay:{m,light:{decorate(){}}},stations:{get:()=>st}};
const K=works(app),plans=[];
const plants=await inspectGardens(app,K);
access.rect(-60,70,-62,-31,.119,'Station');
for(const s of [-1,1]){
  support(app,st,s);
  const holes=[];
  for(const e of [-1,1]){
    const p=plan(st,s,e);
    holes.push(p.opening);plans.push(p);
    register(app,p);
    const rand=rng(412971+p.end*97+s*157);
    fabric(K,m,p,rand);
    rail(K,m,p);
    plants.start(p);
    gardens(app,K,m,p,rand);
  }
  balustrades(K,st,m,s,holes);
}
console.log(plants.check());
K.commit();
const wearing=new Group();
treads(app,wearing,m,plans);
console.log(exercise(app));
console.log(verifyGeometry(app,plans,[...K.stock,...wearing.children]));
