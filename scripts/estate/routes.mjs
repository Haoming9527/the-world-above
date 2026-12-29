import {resolve} from 'node:path';
import {existsSync,readFileSync} from 'node:fs';

// Exercise an alternate survey without altering what the server delivers
// to other browser contexts. The entry points stay native ES modules.
export async function estateRoutes(page,q){
  if(q.override||q.measure){
    const base=q.override&&resolve(q.override);
    const replacements=q.measure?[
      ['yards/index.js','base.update(camera);','housing'],
      ['yards/index.js','gardens.update(camera.position,quality);','grounds'],
      ['index.js','pool.update(camera.position,quality);','shells'],
      ['near.js','hardware.update(rank,quality,extras,loc);','tools']
    ]:[];
    const tc=q.override?await page.request.get(new URL('/src/land/estate/index.js',q.base).href):null;
    const three=tc&&(await tc.text()).match(/from "(\/node_modules\/.+?\/three\.js(?:\?[^"]*)?)"/)?.[1];
    await page.route(/\/src\/land\/estate\/[a-z0-9/-]+\.js(?:\?.*)?$/,async route=>{
      const name=new URL(route.request().url()).pathname.slice('/src/land/estate/'.length);
      const file=base&&resolve(base,name);
      const over=file&&existsSync(file);
      if(!over&&!replacements.some(([key])=>key===name))return route.continue();
      let body=over?readFileSync(file,'utf8'):(await (await route.fetch()).text());
      if(over){
        if(body.includes("from 'three'")&&!three)throw Error('The Vite three import is unavailable');
        body=body.replaceAll("from 'three'","from '"+three+"'");
      }
      for(const [key,find,what] of replacements){
        if(key!==name)continue;
        const target=what==='grounds'?body.match(/gardens\.update\([^;]*\);/)?.[0]:
          what==='shells'?body.match(/pool\.update\([^;]*\);/)?.[0]:find;
        if(!target||!body.includes(target))throw Error('Missing profiler anchor '+key+' '+find);
        body=body.replace(target,"{const now=performance.now();"+target+"if(window.benchEstate)window.benchEstate."+what+"+=performance.now()-now;}");
      }
      return route.fulfill({status:200,contentType:'text/javascript',body});
    });
  }
  if(!q.draft&&!q.plan)return;
  const entry=q.plan?'yards/index':'index';
  await page.route(/\/src\/land\/town\.js(?:\?.*)?$/,route=>route.fulfill({
    status:200,contentType:'text/javascript',
    body:"export {estate,settlements} from '/src/land/estate/"+entry+".js';"
  }));
  if(q.plan){
    for(const file of ['privet','pavilion']){
      await page.route('**/estate/'+file+'.webp',route=>route.fulfill({
        status:200,contentType:'image/webp',path:resolve(q.plan,file+'.webp')
      }));
    }
    for(const file of ['steps','plots']){
      await page.route('**/estate/'+file+'.bin',route=>route.fulfill({
        status:200,contentType:'application/octet-stream',path:resolve(q.plan,file+'.bin')
      }));
    }
  }
}

