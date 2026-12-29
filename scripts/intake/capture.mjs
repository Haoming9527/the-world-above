import {capture} from '../../tests/browser.mjs';
import {enter} from './stage.mjs';
import {resolve} from 'node:path';
import {mkdir} from 'node:fs/promises';

const directory=resolve(process.argv[2]||'../private/intake/test');
await mkdir(directory,{recursive:true});
const width=+(process.env.WIDTH||1256);
const height=+(process.env.HEIGHT||Math.round(width*9/16));
const {browser,page,errors,stops}=await enter(width,height);
try{
 const shots=process.argv.slice(3);
 for(const name of shots.length?shots:Object.keys(stops)){
    const [id,day,gain]=name.split('@');
    if(!stops[id])throw Error('Unknown stop '+id);
    const exposure=gain?+gain:undefined;
    const shot={pose:stops[id],time:{hour:day?+day:6.3,elapsed:12.5,snap:true,meter:!gain},exposure};
    await page.evaluate(now=>{
      app.user.pose(...now.pose);Object.assign(app.time,now.time);app.user.align(0,true);app.draw(0);
    },shot);
    const result=await capture(page,directory+'/'+name+'.png',shot);
    console.info(name,result.calls,result.tris,await page.evaluate(()=>[app.intake.stats,app.intake.mirror.captures]));
 }
 if(errors.length)throw Error(errors.slice(0,2).join('\n'));
}finally{await browser.close()}
