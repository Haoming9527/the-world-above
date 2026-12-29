import {launch} from '../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const compact=process.argv.includes('--mobile');
const output=process.env.CIVIC_DIR||'../private/civic/recent';
const cases={
  cart:['cart',[-.947,1.307,1.344],[0,.547,.01],38,8.2],
  rear:['cart',[.615,.938,-1.282],[0,.57,-.043],45,7.8],
  straps:['cart',[.389,.969,.458],[0,.622,.04],46,8.47],
  wheel:['cart',[.553,.249,.385],[.085,.163,.014],38,7.33],
  seam:['cart',[-.239,.521,.557],[0,.347,.09],49,8.56],
  fold:['cart',[-.625,1.34,.064],[0,.78,-.013],42,7.71],
  returns:["recycle",[-1.251,1.546,2.134],[0,.679,0],37,8.54],
  chute:["recycle",[.491,1.326,1.081],[.117,.956,.102],43,7.8],
  lockers:["parcel",[1.457,1.473,3.163],[0,.927,0],40,7.9],
  kiosk:["parcel",[-.638,1.57,1.076],[-.179,1.267,.246],47,7.2],
  hinge:["parcel",[.857,1.461,.66],[.469,1.379,.271],47,8.4],
  utilityRear:["parcel",[-1.58,1.552,-2.76],[0,.971,0],44,8.6],
  fountain:['fountain',[-.951,1.403,1.752],[0,.706,0],44,8.5],
  tap:['fountain',[.321,1.214,.65],[0,.963,0],42,8.6],
  first:['fountain',[.168,.803,.433],[0,.917,.119],49,8.59,.117],
  last:['fountain',[.213,.922,.47],[0,.809,.122],52,8.59,4.007],
  dusk:['fountain',[-.211,1.11,.549],[0,.811,.122],52,18.12,1.446],
  flow:['fountain',[.321,1.214,.65],[0,.963,0],42,8.6,.628],
  fill:['fountain',[.043,1.55,.702],[0,.802,.103],59,7.4,1.325],
  drain:['fountain',[-.381,.997,.34],[0,.612,.129],44,8.7,.927],
  trap:['fountain',[-.705,.237,.572],[0,.433,.037],42,7.4],
  bench:["bench",[-1.499,1.31,2.522],[0,.501,0],36,8.7],
  joinery:["bench",[1.167,.88,.855],[.668,.52,.022],37,8.61],
  reverse:["bench",[1.682,.789,-2.04],[0,.509,0],40,8.6],
  bollard:["bollard",[.57,1.19,1.04],[0,.494,0],45,7.87],
  rim:["bollard",[.226,1.027,.306],[0,.76,0],40,8.6],
  cafe:["cafe",[1.315,1.284,2.48],[0,.489,0],39,8.44],
  inside:["cafe",[-.383,.878,.804],[-.69,.489,0],47,7.66],
  coffee:["cafe",[-.729,1.25,.331],[0,.586,0],53,8.6],
  courier:['bicycle',[.57,1.26,2.49],[0,.547,0],37,8.3],
  stand:['bicycle',[.46,.296,-.501],[.161,.171,0],38,8.2],
  load:['bicycle',[1.059,1.24,-.366],[.584,.749,.012],37,8.1],
  rack:['rack',[-1.742,1.48,2.875],[0,.536,0],41,7.8],
  rail:['rack',[2.18,1.22,-2.66],[0,.528,-.247],42,8.2],
  cycleStreet:['bicycle',[-1.3,1.67,7],[0,.65,0],23,8.4],
  cycleDistant:['bicycle',[3.41,1.67,17.2],[0,.65,0],12,8.4],
  cycleProfile:['bicycle',[4.2,1.67,34.2],[0,.65,0],7,8.4]
};
const selected=process.env.CIVIC_VIEWS?.split(',')??Object.keys(cases);
const kinds=[...new Set(selected.map(key=>cases[key][0]))];
const url=(process.env.CIVIC_URL||'http://127.0.0.1:5178')+'/scripts/civic/study.html?kinds='+kinds.join(',')+(compact?'&mobile':'');
const {browser,page,errors}=await launch({url,wait:false,width:compact?844:1456,height:compact?528:910,touch:compact});
try{
  if(output)await mkdir(output,{recursive:true});
  const info=await page.evaluate(()=>window.ready);
  const report={info,cases:{}};
  console.log(info);
  for(const key of selected){
    const {image,...meta}=await page.evaluate(data=>stage.capture(data),cases[key]);
    assert.equal(meta.error,0);
    assert.ok(meta.stats.visible>0);
    if(output)await writeFile(join(output,key+'.png'),Buffer.from(image,'base64'));
    report.cases[key]=meta;
    console.log(key,meta.calls,'draws',meta.triangles,'tris',meta.stats.tiers.join('/'));
  }
  if(output)await writeFile(join(output,'checks.json'),JSON.stringify(report,null,2));
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
