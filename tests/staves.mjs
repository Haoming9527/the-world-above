import {launch,capture} from './browser.mjs';
import {mkdir} from 'node:fs/promises';
const {page,browser,errors}=await launch({url:'http://127.0.0.1:5178/?freeze',width:832,height:520});
try{
 const dir='../private/checks/staves';
 await mkdir(dir,{recursive:true});
 const pose={pose:[[.603,54,-.57],2.365,-.97,1.337],exposure:2.4};
 for(const [k,mode] of [['ref',''],['spec','app.studio.uniforms.uStudioWeight.value=0'],['base','app.sun.key.intensity=0'],['pigment','app.indirect.uniforms.directEnergy.value.setRGB(0,0,0);app.indirect.uniforms.skyEnergy.value.setRGB(0,0,0)']]){
  if(mode)await page.evaluate(mode);
  await capture(page,dir+'/'+k+'.png',pose);
 }
}finally{await browser.close()}
if(errors.length)throw Error(errors.join('\n'))
