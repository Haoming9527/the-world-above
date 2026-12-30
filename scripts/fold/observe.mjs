// Start Vite first. Tests are isolated in a disposable Chrome tab.
import {launch} from '../../tests/browser.mjs';

const has=key=>process.argv.includes('--'+key);
const touch=has('touch');
const width=touch?390:1920,height=touch?844:1080;
const tier=touch?0:2;
const path=new URL(process.env.BASE??'http://127.0.0.1:5178/');
path.search=new URLSearchParams({q:tier,freeze:1,adaptive:0});
const {page,browser,errors}=await launch({width,height,touch,dpr:touch?2:1,url:path.href});
try{
  const summary=await page.evaluate(async options=>{
    const {observe}=await import('/scripts/fold/observe-web.mjs');
    return observe(window.app,options);
  },{hdr:has('hdr'),gpu:has('gpu'),tier});
  console.log(JSON.stringify(summary,null,2));
  if(errors.length)throw Error(errors.slice(0,3).join('\n'));
}finally{
  await browser.close();
}
