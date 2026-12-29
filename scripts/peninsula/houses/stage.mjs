import {resolve} from 'node:path';
import assert from 'node:assert/strict';

export const housingViews=[
 ['littleQuay',[-36.174,.08,58.231],0,.146,8.807],
 ['seedshop',[6.33,.08,86.77],-1.851,.153,7.397],
 ['terraces',[60.491,11.27,35.754],1.159,-.3,9.1],
 ['spire',[81.383,.08,10.178],-2.15,.398,8.807],
 ['morning',[38.512,.096,36.33],-2.771,.187,6.82],
 ['upper',[46.032,11.714,34.463],.391,.192,8.415],
 ['balcony',[44.718,10.342,33.82],-2.587,-.353,9.12],
 ['open',[72.87,18.177,23.38],-1.582,.048,11.838],
 ['dusk',[81.383,.08,10.178],-2.15,.398,17.67],
 ['night',[81.383,.08,10.178],-2.15,.398,22.017],
 ['nightCourt',[-36.174,.08,58.231],0,.146,22.088],
 ['nightRoom',[60.491,11.27,35.754],1.159,-.3,22.124],
 ['drain',[88.464,6.483,12.205],-2.051,.248,8.807],
 ['drainShade',[88.464,6.483,12.205],-2.051,.248,17.287],
 ['cabinet',[-44.356,.078,-15.635],1.571,-.052,7.17],
 ['cabinetNight',[-44.356,.078,-15.635],1.571,-.052,22.08],
 ['cabinetEast',[89.799,.087,-14.769],-1.571,-.052,21.7],
 ['cabinetCourt',[12.099,.087,42.62],-1.571,-.052,21.7],
 ['cabinetOrchard',[50.06,.088,88.924],0,-.052,22.07],
 ['threshold',[90.124,.104,23.305],-1.429,.668,8.807],
 ['porch',[90.124,.104,23.305],-1.429,.668,22.018]
];

export async function stageHouses(page,{mode='sun',check=false}={}){
  const path=process.env.HOUSING_DIR;
  if(path&&mode!=='base')for(const quality of ['compact','full'])for(const ext of ['bin','json']){
    const suffix=quality+'/'+(mode==='paired'?'sun':mode)+'.'+ext;
    await page.route('**/peninsula/houses/'+suffix,r=>r.fulfill({path:resolve(path,suffix)}));
  }
  if(mode==='fallback')await page.route('**/peninsula/houses/*/sun.json',async route=>{
    const response=await route.fetch();
    const meta=await response.json();
    meta.signature=(meta.signature+1)>>>0;
    await route.fulfill({response,json:meta});
  });
  const patch=async(file,changes,extra='')=>page.route('**/src/'+file+'.js*',async route=>{
    const response=await route.fetch();
    let body=await response.text();
    for(const [needle,after] of changes){
      assert.ok(body.includes(needle),'Updated housing hook in '+file+' '+needle);
      body=body.replace(needle,after);
    }
    await route.fulfill({response,body:extra+body});
  });
  if(mode==='sky'){
    assert.ok(path,'Set HOUSING_DIR for the optional two-channel comparison');
    await patch('main',[["loadHouses(depot)","loadHouses(depot,'sky')"]]);
  }
  const record=check?`
    globalThis.houseInitial=K.parts.filter(p=>p.mesh.geometry.attributes.houseChart).map(({mesh})=>({
      mesh,stream:mesh.geometry.attributes.houseChart.array.slice(),
      matrices:mesh.instanceMatrix.array.slice()
    }));`:'';
  if(check||mode==='base'||mode==='paired'){
    const call='app.houses?.prepare(K);';
    const pair=`
      const variants=K.parts.map(({mesh})=>{
        const direct=mesh.material,original=direct.clone();
        original.onBeforeCompile=direct.onBeforeCompile;
        original.customProgramCacheKey=direct.customProgramCacheKey;
        return {mesh,direct,original};
      });
      ${call}
      globalThis.houseVariants=variants.filter(v=>v.direct.userData.houseTransfer);
    `;
    await patch('quarter/residents',[[call,mode==='base'?'':mode==='paired'?pair:call+record]]);
  }
}
