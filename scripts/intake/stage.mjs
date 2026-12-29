import {launch} from '../../tests/browser.mjs';
import {resolve} from 'node:path';

const target=process.env.URL||'http://127.0.0.1:5178/';
export async function enter(width,height,touch=false){
  const {browser,page,errors}=await launch({width,height,url:null,touch,debug:!!process.env.TRACE});
  try{
    // Optional local light table for comparing fresh solves. Without GI
    // the test visits the complete application and its normal assets.
    if(process.env.GI?.endsWith('.webp')){
      const path=resolve(process.env.GI);
      await page.route('**/intake/radiance.webp',route=>route.fulfill({path,contentType:'image/webp'}));
    }
    const start=Date.now();
    await page.goto(target+'?freeze&q='+(process.env.Q||2)+'&trace=1',{waitUntil:'domcontentloaded',timeout:90000});
    await page.waitForFunction(()=>window.app||document.querySelector('#curtain')?.innerText.includes('Unable'),{},{timeout:100000});
    const stops=await page.evaluate(()=>app.intake.stops);
    console.log('App loaded',(Date.now()-start)/1000,'s');
    return {browser,page,errors,stops};
  }catch(error){
    await browser.close();
    throw error;
  }
}
