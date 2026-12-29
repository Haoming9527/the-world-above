// Run against either Vite dev or a production preview. No third-party requests.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';

const base=new URL(process.env.WORLD_URL || 'http://127.0.0.1:5178/');
const url=new URL('credits.html',base);
const captures=process.env.CREDITS_SHOTS;
if(captures) await mkdir(captures,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||'/usr/bin/google-chrome'});

try{
  for(const [width,height,zoom] of [[1440,960,100],[768,960,100],[390,844,100],[320,640,100],[390,844,200]]){
    const touch=width<500;
    const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch});
    const failures=[];
    page.on('pageerror',error=>failures.push(String(error)));
    page.on('requestfailed',r=>failures.push(r.url()));
    page.on('request',r=>{if(new URL(r.url()).origin!==url.origin) failures.push('Remote dependency '+r.url());});
    page.on('response',r=>{if(!r.ok()) failures.push(r.status()+' '+r.url());});
    try{
      const response=await page.goto(url.href);
      assert(response.ok());
      if(zoom!==100){
        await page.addStyleTag({content:':root{font-size:'+zoom+'%}'});
      }
      const intro=await page.evaluate(async()=>{
        await document.fonts.ready;
        const links=Array.from(document.links);
        return {
          anchors:links.filter(a=>a.hash).map(a=>document.getElementById(a.hash.slice(1))?.id),
          notices:links.filter(a=>a.pathname.endsWith('.txt')).map(a=>a.href),
          images:[...document.images].map(i=>i.complete&&i.naturalWidth===Number(i.getAttribute('width'))&&i.alt!==''),
          families:[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family).sort(),
          mobileWidth:window.innerWidth,
          pageWidth:document.documentElement.scrollWidth,
          linkCount:links.length,
          uniqueIDs:new Set([...document.querySelectorAll('[id]')].map(i=>i.id)).size===document.querySelectorAll('[id]').length
        };
      });
      assert(intro.anchors.every(Boolean)&&intro.uniqueIDs);
      assert.equal(intro.notices.length,4);
      assert.equal(intro.images.length,3);
      assert(intro.images.every(Boolean));
      assert.deepEqual(intro.families,['Manrope','Newsreader','Newsreader']);
      assert.equal(intro.mobileWidth,width);
      assert.equal(intro.pageWidth,width);
      if(!touch){
        for(const notice of intro.notices){
          const result=await page.request.get(notice);
          assert(result.ok(),notice);
          assert.match(result.headers()['content-type'],/text\/plain/);
          assert.match(await result.text(),/Copyright/i);
        }
      }
      const save=async name=>{
        if(captures) await page.screenshot({path:join(captures,width+'-'+zoom+'-'+name+'.png')});
      };
      await save('intro');
      await page.locator('.triptych a[href="#snyder"]').click();
      assert.equal(new URL(page.url()).hash,'#snyder');
      for(const id of ['materials','audio']){
        const item=page.locator('#'+id+' details');
        const summary=item.locator('summary');
        if(touch) await summary.tap();
        else {
          await summary.focus();
          await page.keyboard.press('Enter');
        }
        assert(await item.evaluate(el=>el.open));
        const expected=Number((await summary.locator('span').textContent()).replace(/[()]/g,''));
        assert.equal(await item.locator('a').count(),expected);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,'Expanded '+id);
        await summary.evaluate(el=>el.scrollIntoView());
        await save(id);
        if(touch) await summary.tap();
        else await page.keyboard.press('Space');
        assert.equal(await item.evaluate(el=>el.open),false);
      }
      await page.locator('footer a[href="#top"]').click();
      assert.equal(new URL(page.url()).hash,'#top');
      assert.equal(await page.evaluate(()=>scrollY),0);
      assert.deepEqual(failures,[]);
      console.log(width+' × '+height,zoom+'% text',intro.linkCount+' links',touch?'touch emulation':'keyboard','OK');
    } finally {await page.close();}
  }
} finally {await browser.close();}
