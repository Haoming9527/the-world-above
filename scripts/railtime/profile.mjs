// Local CPU timings only. Times cover scheduling, culling and all vehicle
// frames, independent of the scene and of GPU drawing or frame synchronization.
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { measure } from './bench.js';
import { sources } from './helpers.mjs';

async function browserProfile() {
  const {chromium}=await import('playwright-core');
  const browser=await chromium.launch({
    headless:true,executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',
    args:['--disable-gpu','--disable-dev-shm-usage']
  });
  try {
    const page=await browser.newPage();
    const root=fileURLToPath(new URL('../../',import.meta.url));
    await page.route('**/*',route=>{
      const {hostname,pathname}=new URL(route.request().url());
      if(hostname!=='rail.test')return route.abort();
      if (pathname==='/') return route.fulfill({
        contentType:'text/html',
        body:'<!doctype html><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>'
      });
      const path=pathname.slice(1);
      if (!/^(src|node_modules\/three|scripts\/railtime|public\/network)\//.test(path)) return route.abort();
      return route.fulfill({path:resolve(root,path)});
    });
    await page.goto('http://rail.test/');
    const result=await page.evaluate(async ()=>{
      const {measure}=await import('/scripts/railtime/bench.js');
      const fetchLine=id=>fetch('/public/network/'+id+'.json').then(r=>r.json());
      const [express,rim]=await Promise.all(['express','rim'].map(fetchLine));
      return measure({express,rim});
    });
    return {runtime:'Chromium '+browser.version(),...result};
  } finally {
    await browser.close();
  }
}

const result=process.argv.includes('--browser') ?
  await browserProfile() : {runtime:'Node '+process.version,...measure(sources)};
console.log(JSON.stringify(result,null,2));
